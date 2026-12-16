#!/usr/bin/env python3
"""Reference PDF answer-key extractor (validation tool for cross-checking the
canonical Node extractor in scripts/extract-pdfs.mjs).

Two phases per page:
  A) pypdf visitors -> text runs (composed page coords, fill color, font size)
     + own content-stream parse -> image placements.
  B) line clustering -> session/section/question segmentation -> figure attachment
     (tick/cross icons by pixel color; content figures by position).

Outputs data/raw/<slug>.json, data/raw/figures/<slug>/* and prints a validation
summary (color-vs-tick agreement, numbering continuity, missing content).
"""
from __future__ import annotations

import hashlib
import io
import json
import re
import sys
from collections import Counter
from pathlib import Path

from pypdf import PdfReader

GREEN_MIN = 0.15
# line clustering tolerance (composed pt): inter-line spacing is ~10.2pt at 12pt
# font while raised characters (superscripts) sit ~4-5pt above their baseline,
# so 6 merges superscripts into their line without merging adjacent lines.
LINE_TOL = 6.0
LETTERS = ["A", "B", "C", "D"]


# ---------------------------------------------------------------- helpers ---
def compose(cm, tm):
    a, b, c, d, e, f = cm
    a2, b2, c2, d2, e2, f2 = tm
    ox = a * e2 + c * f2 + e
    oy = b * e2 + d * f2 + f
    return ox, oy


def mul(m1, m2):
    a, b, c, d, e, f = m1
    a2, b2, c2, d2, e2, f2 = m2
    return [
        a * a2 + b * c2,
        a * b2 + b * d2,
        c * a2 + d * c2,
        c * b2 + d * d2,
        e * a2 + f * c2 + e2,
        e * b2 + f * d2 + f2,
    ]


def is_green(c):
    if not c or len(c) != 3 or isinstance(c[0], str):
        return False
    r, g, b = c
    return g - max(r, b) > GREEN_MIN and g > 0.5


def is_red(c):
    if not c or len(c) != 3 or isinstance(c[0], str):
        return False
    r, g, b = c
    return r - max(g, b) > 0.3 and r > 0.7


def is_white(c):
    return bool(c) and len(c) == 3 and not isinstance(c[0], str) and all(v > 0.95 for v in c)


TOKEN_RE = re.compile(
    r"/[^\s/\[\]<>()]+|[-+]?\d*\.?\d+|[A-Za-z*'\"]+|\((?:\\.|[^\\)])*\)|<[^>]*>|\[|\]"
)


def parse_image_placements(page):
    try:
        stream = page.get_contents().get_data().decode("latin-1")
    except Exception:
        return []
    toks = TOKEN_RE.findall(stream)
    stack, ctm, saved, out = [], [1.0, 0, 0, 1.0, 0, 0], [], []
    xobjs = (page.get("/Resources", {}) or {}).get("/XObject", {}) or {}
    dims = {}
    for k in xobjs:
        try:
            o = xobjs[k].get_object()
            dims[str(k)] = (int(o.get("/Width", 0)), int(o.get("/Height", 0)), str(o.get("/Subtype", "")))
        except Exception:
            pass
    for t in toks:
        if t.startswith("/") or t.startswith("(") or t.startswith("<") or t in ("[", "]"):
            if t not in ("[", "]"):
                stack.append(t)
            continue
        try:
            stack.append(float(t))
            continue
        except ValueError:
            pass
        op = t
        if op == "q":
            saved.append(ctm[:])
        elif op == "Q":
            if saved:
                ctm = saved.pop()
        elif op == "cm":
            vals = [x for x in stack if isinstance(x, float)][-6:]
            if len(vals) == 6:
                ctm = mul(vals, ctm)
        elif op == "Do":
            names = [x for x in stack if isinstance(x, str) and x.startswith("/")]
            if names and names[-1] in dims and dims[names[-1]][2] == "/Image":
                name = names[-1]
                w, h, _ = dims[name]
                xs, ys = [], []
                for px, py in ((0, 0), (1, 0), (0, 1), (1, 1)):
                    xs.append(ctm[0] * px + ctm[2] * py + ctm[4])
                    ys.append(ctm[1] * px + ctm[3] * py + ctm[5])
                out.append(
                    {
                        "name": name,
                        "bbox": [round(min(xs), 2), round(min(ys), 2), round(max(xs), 2), round(max(ys), 2)],
                        "px": [w, h],
                    }
                )
        stack = []
    return out


def page_text_runs(page):
    """Text runs via pypdf visitors with composed coords + fill color."""
    runs = []
    color = [0.0, 0.0, 0.0]

    def vop(operator, operands, cm, tm):
        op = operator.decode("latin-1") if isinstance(operator, bytes) else operator
        try:
            if op == "rg":
                color[:] = [float(x) for x in operands]
            elif op == "g":
                v = float(operands[0])
                color[:] = [v, v, v]
            elif op in ("sc", "scn"):
                vals = [float(x) for x in operands if not isinstance(x, (bytes, str))]
                if len(vals) >= 3:
                    color[:] = vals[-3:]
                elif len(vals) == 1:
                    color[:] = [vals[0]] * 3
        except Exception:
            pass

    def vtext(text, cm, tm, fd, fs):
        if text == "" or "\n" in text or "\r" in text:
            return
        ox, oy = compose(cm, tm)
        size = round(fs * (cm[0] ** 2 + cm[1] ** 2) ** 0.5, 2)
        ts = text.strip()
        # filters: watermark/banner (large rotated purple text), telegram footer
        if size >= 25:
            return
        if ts.startswith("Click to Join"):
            return
        if ts == "Railway News Room":
            return
        if not ts:
            return
        runs.append(
            {
                "x": round(ox, 2),
                "y": round(oy, 2),
                "size": size,
                "color": tuple(round(v, 3) for v in color),
                "text": text,
            }
        )

    page.extract_text(visitor_operand_before=vop, visitor_text=vtext)
    return runs


def cluster_lines(runs):
    items = sorted(runs, key=lambda r: (-r["y"], r["x"]))
    lines = []
    for r in items:
        if lines and abs(lines[-1]["y"] - r["y"]) <= LINE_TOL:
            lines[-1]["items"].append(r)
        else:
            lines.append({"y": r["y"], "items": [r]})
    out_lines = []
    for ln in lines:
        ln["items"].sort(key=lambda i: i["x"])
        ln["x"] = ln["items"][0]["x"]
        ln["text"] = "".join(i["text"] for i in ln["items"])
        colors = [i["color"] for i in ln["items"] if i["text"].strip()]
        ln["color"] = Counter(colors).most_common(1)[0][0] if colors else None
        ln["y"] = round(sum(i["y"] for i in ln["items"]) / len(ln["items"]), 2)
        # split 'Ans' rows: the Ans label sits at x<50 on the same row as option A
        first = ln["items"][0]
        if first["x"] < 50 and first["text"].strip().startswith("Ans") and len(ln["items"]) > 1:
            ans_item = dict(first)
            ans_item["text"] = "Ans"
            rest = [i for i in ln["items"][1:]]
            rest_text = "".join(i["text"] for i in rest)
            rest_colors = [i["color"] for i in rest if i["text"].strip()]
            out_lines.append(
                {
                    "y": ln["y"],
                    "x": first["x"],
                    "text": "Ans",
                    "color": first["color"],
                    "items": [ans_item],
                }
            )
            out_lines.append(
                {
                    "y": round(sum(i["y"] for i in rest) / len(rest), 2),
                    "x": rest[0]["x"],
                    "text": rest_text,
                    "color": Counter(rest_colors).most_common(1)[0][0] if rest_colors else None,
                    "items": rest,
                }
            )
        else:
            out_lines.append(ln)
    out_lines.sort(key=lambda l: -l["y"])
    return out_lines


# ------------------------------------------------------------ image utils ---
def _decode_icon(page, name):
    from PIL import Image

    xobj = page["/Resources"]["/XObject"][name].get_object()
    w, h = int(xobj["/Width"]), int(xobj["/Height"])
    filt = str(xobj.get("/Filter", ""))
    data = xobj.get_data()
    if filt == "/DCTDecode":
        return Image.open(io.BytesIO(data)).convert("RGB")
    if len(data) >= w * h * 3:
        return Image.frombytes("RGB", (w, h), data[: w * h * 3])
    if len(data) >= w * h:
        return Image.frombytes("L", (w, h), data[: w * h]).convert("RGB")
    return None


def icon_is_tick(page, name):
    try:
        im = _decode_icon(page, name)
        if im is None:
            return False
        px = list(im.getdata())
        greenish = sum(1 for p in px if p[1] > p[0] + 20 and p[1] > p[2] + 20)
        reddish = sum(1 for p in px if p[0] > p[1] + 20 and p[0] > p[2] + 20)
        return greenish >= reddish
    except Exception:
        return False


def save_figure(page, name, bbox, figures_dir, page_no, idx):
    try:
        from PIL import Image

        xobj = page["/Resources"]["/XObject"][name].get_object()
        w, h = int(xobj["/Width"]), int(xobj["/Height"])
        filt = str(xobj.get("/Filter", ""))
        data = xobj.get_data()
        key = hashlib.sha1(f"{page_no}:{name}:{len(data)}".encode()).hexdigest()[:10]
        if filt == "/DCTDecode":
            out = figures_dir / f"p{page_no:03d}_{key}.jpg"
            if not out.exists():
                out.write_bytes(data)
            return out.name
        cs = str(xobj.get("/ColorSpace", ""))
        if len(data) >= w * h * 3:
            im = Image.frombytes("RGB", (w, h), data[: w * h * 3])
        elif len(data) >= w * h:
            im = Image.frombytes("L", (w, h), data[: w * h])
        else:
            return None
        inv = Image.eval(im, lambda v: 255 - v)
        bb = inv.getbbox()
        if bb:
            pad = 2
            bb = (max(0, bb[0] - pad), max(0, bb[1] - pad), min(im.width, bb[2] + pad), min(im.height, bb[3] + pad))
            im = im.crop(bb)
        out = figures_dir / f"p{page_no:03d}_{key}.png"
        if not out.exists():
            im.save(out)
        return out.name
    except Exception:
        return None


# ------------------------------------------------------------ segmentation ---
Q_RE = re.compile(r"^Q\.(\d+)\s*(.*)$")


def segment_page(lines):
    """Split page lines into header dict / section marker / question chunks.

    Returns (header, section_name, events) where events is a list of
    ('question', qno, line) or ('text', line) in reading order.
    """
    header = {}
    section = None
    events = []
    header_done = False
    for ln in lines:
        ts = ln["text"].strip()
        x = ln["x"]
        # session header rows
        if not header_done and ts.startswith(("Test Date", "Test Time", "Subject")) and x < 200:
            key = " ".join(ts.split()[:2])
            vals = [i for i in ln["items"] if i["x"] > x + 40]
            header[key] = "".join(i["text"] for i in vals).strip() if vals else ""
            continue
        if ts.startswith("Section"):
            name = ts.split(":", 1)[1].strip() if ":" in ts else ""
            if not name:
                rest = [i["text"] for i in ln["items"][1:]]
                name = "".join(rest).strip()
            section = name
            header_done = True
            continue
        if header and not header_done and not ts.startswith("Q."):
            # lines between header and section marker (notes) -> ignore
            if x < 60 and ts.startswith(("* Note", "Correct Answer", "Incorrect Answer", "1.", "2.", "Join", "Click")):
                continue
        header_done = True
        m = Q_RE.match(ts)
        if m and x < 50:
            events.append(("question", int(m.group(1)), m.group(2).strip(), ln))
        else:
            events.append(("text", ln))
    return header, section, events


def extract_pdf(path: Path, slug: str, exam_code: str, exam_name: str, outdir: Path):
    reader = PdfReader(str(path))
    figures_dir = outdir / "figures" / slug
    figures_dir.mkdir(parents=True, exist_ok=True)
    fig_idx = 0
    questions = []
    sessions_meta = []
    validation = {
        "pages": len(reader.pages),
        "color_tick_mismatch": [],
        "no_green": [],
        "multiple_green": [],
        "missing_options": [],
        "missing_text": [],
        "numbering_gaps": [],
        "page_continuations": [],
        "white_codes": 0,
        "orphan_figures": 0,
    }

    cur_session = None
    cur_section = None
    cur_q = None
    prev_q_no = 0

    def close_q():
        nonlocal cur_q, prev_q_no
        if cur_q is None:
            return
        opts = cur_q["options"]
        have = [l for l in LETTERS if l in opts]
        green = [l for l in have if opts[l]["green"]]
        tick = [l for l in have if opts[l]["tick"]]
        answer, src = None, None
        if len(green) == 1:
            answer, src = green[0], "official_key_green"
        elif len(green) > 1:
            validation["multiple_green"].append(cur_q["qid"])
        if not green and len(tick) == 1:
            answer, src = tick[0], "official_key_tick"
        if green and tick and set(green) != set(tick):
            validation["color_tick_mismatch"].append(
                {"qid": cur_q["qid"], "green": green, "tick": tick}
            )
        if not green:
            validation["no_green"].append(cur_q["qid"])
        cur_q["answer"] = answer
        cur_q["answer_source"] = src
        flags = []
        if not cur_q["text"].strip():
            flags.append("missing_text")
            validation["missing_text"].append(cur_q["qid"])
        if len(have) < 4:
            flags.append("missing_options")
            validation["missing_options"].append(cur_q["qid"])
        img_opts = [
            l for l in have if not opts[l]["text"].strip() and not opts[l]["figures"]
        ]
        if img_opts:
            flags.append("image_options:" + ",".join(img_opts))
        if not answer:
            flags.append("missing_answer")
        if cur_q["white_code"]:
            validation["white_codes"] += 1
        cur_q["flags"] = flags
        cur_q["needs_review"] = bool(
            "missing_text" in flags
            or "missing_options" in flags
            or "missing_answer" in flags
            or any(f.startswith("image_options") for f in flags)
            or not answer
        )
        # keep option _y / question _ylines: figure attachment still needs them
        # (they are stripped at the very end of extraction)
        for l in have:
            opts[l]["text"] = opts[l]["text"].strip()
        questions.append(cur_q)
        prev_q_no = cur_q["q_no"]
        cur_q = None

    for pno, page in enumerate(reader.pages, start=1):
        runs = page_text_runs(page)
        images = parse_image_placements(page)
        lines = cluster_lines(runs)

        header = {}
        # session header rows are always at the very top of a session-start page
        for ln in lines[:20]:
            ts = ln["text"].strip()
            if ts.startswith(("Test Date", "Test Time", "Subject")) and ln["x"] < 200:
                key = " ".join(ts.split()[:2])
                vals = [i for i in ln["items"] if i["x"] > ln["x"] + 40]
                header[key] = "".join(i["text"] for i in vals).strip() if vals else ""
        # a session header block is only real when Test Date + Subject are present
        if not header.get("Test Date"):
            header = {}

        if header:
            close_q()
            if cur_session:
                sessions_meta.append(cur_session)
            cur_session = {
                "session_index": len(sessions_meta) + 1,
                "test_date": header.get("Test Date", ""),
                "test_time": header.get("Test Time", ""),
                "subject": header.get("Subject", exam_name),
                "sections": [],
            }
            cur_section = None
            prev_q_no = 0
        elif cur_session is None:
            cur_session = {
                "session_index": len(sessions_meta) + 1,
                "test_date": "",
                "test_time": "",
                "subject": exam_name,
                "sections": [],
            }

        # detect pages that start mid-question (for validation reporting only;
        # normal event processing below handles continuations transparently
        # because the current question stays open across page boundaries)
        content_lines = [
            ln for ln in lines
            if ln["text"].strip()
            and not ln["text"].strip().startswith(("Test Date", "Test Time", "Subject"))
            and not re.match(r"^Section\s*:", ln["text"].strip())
            and not is_white(ln["color"])
        ]
        if not header and content_lines:
            first_ts = content_lines[0]["text"].strip()
            first_x = content_lines[0]["x"]
            if not (Q_RE.match(first_ts) and first_x < 50):
                validation["page_continuations"].append(pno)
                if cur_q is None:
                    validation["orphan_continuations"] = validation.get("orphan_continuations", 0) + 1

        for kind, *rest in _iter_events(lines, header):
            if kind == "section":
                name = rest[0]
                close_q()
                cur_section = name
                if name and name not in cur_session["sections"]:
                    cur_session["sections"].append(name)
                continue
            if kind == "question":
                qno, rest_text, ln = rest
                close_q()
                expected = prev_q_no + 1
                if qno != expected:
                    # safety repair: a stray same-row character can corrupt the
                    # label (e.g. 'Q.112' where '2' is a raised 'cm2' superscript)
                    if str(qno).startswith(str(expected)) and len(str(qno)) > len(str(expected)):
                        validation.setdefault("repaired_labels", []).append(
                            {"page": pno, "raw": qno, "repaired": expected}
                        )
                        qno = expected
                    else:
                        validation["numbering_gaps"].append(
                            {
                                "session": cur_session["session_index"],
                                "page": pno,
                                "expected": expected,
                                "got": qno,
                            }
                        )
                cur_q = {
                    "qid": f"{slug}-s{cur_session['session_index']:02d}-q{qno:03d}",
                    "exam_code": exam_code,
                    "exam_name": exam_name,
                    "test_date": cur_session["test_date"],
                    "test_time": cur_session["test_time"],
                    "section": cur_section,
                    "session_index": cur_session["session_index"],
                    "q_no": qno,
                    "page": pno,
                    "text": rest_text,
                    "options": {},
                    "figures": {"question": [], "options": {}},
                    "white_code": None,
                    "source_pdf": path.name,
                    "language": "en",
                    "_ylines": [ln["y"]],
                }
            else:
                ln = rest[0]
                if cur_q is None:
                    continue
                ts = ln["text"].strip()
                x = ln["x"]
                if ts == "Ans" and x < 50:
                    continue
                if is_white(ln["color"]):
                    if re.fullmatch(r"\d{4}", ts):
                        cur_q["white_code"] = ts
                    continue
                om = re.match(r"^([A-D])\.\s*(.*)$", ts)
                if om and x > 55:
                    letter, body = om.group(1), om.group(2)
                    cur_q["options"][letter] = {
                        "text": body,
                        "green": is_green(ln["color"]),
                        "red": is_red(ln["color"]),
                        "tick": False,
                        "figures": [],
                        "_y": ln["y"],
                    }
                    cur_q["_ylines"].append(ln["y"])
                    continue
                if re.fullmatch(r"[A-D]\.", ts) and x > 55:
                    letter = ts[0]
                    cur_q["options"][letter] = {
                        "text": "",
                        "green": is_green(ln["color"]),
                        "red": is_red(ln["color"]),
                        "tick": False,
                        "figures": [],
                        "_y": ln["y"],
                    }
                    cur_q["_ylines"].append(ln["y"])
                    continue
                # option continuation?
                if cur_q["options"] and x > 70:
                    last = list(cur_q["options"])[-1]
                    last_o = cur_q["options"][last]
                    if ln["y"] <= last_o.get("_y", -1e9) + LINE_TOL:
                        last_o["text"] += " " + ts
                        cur_q["_ylines"].append(ln["y"])
                        continue
                if x >= 45:
                    cur_q["text"] = (cur_q["text"] + " " + ts).strip()
                    cur_q["_ylines"].append(ln["y"])

        # ---- figure attachment for this page ----------------------------
        page_qs = [q for q in questions if q["page"] == pno]
        if cur_q is not None:
            page_qs = page_qs + [cur_q]
        for img in images:
            x0, y0, x1, y1 = img["bbox"]
            w, h = x1 - x0, y1 - y0
            cy = (y0 + y1) / 2
            cx = (x0 + x1) / 2
            # icon detection
            owner_opt = None
            if w <= 20 and h <= 20 and x1 <= 80:
                for q in page_qs:
                    for letter, o in q["options"].items():
                        oy = o.get("_y")
                        if oy is not None and abs(cy - oy) <= 8:
                            owner_opt = (q, letter)
                            break
                    if owner_opt:
                        break
            if owner_opt:
                q, letter = owner_opt
                if icon_is_tick(page, img["name"]):
                    q["options"][letter]["tick"] = True
                continue
            # content figure
            target, tletter = None, None
            for q in page_qs:
                for letter, o in q["options"].items():
                    oy = o.get("_y")
                    if oy is not None and abs(cy - oy) <= 12 and cx > 70:
                        target, tletter = q, letter
                        break
                if target:
                    break
            if target is None:
                best, bestd = None, 1e9
                for q in page_qs:
                    ys = q.get("_ylines") or []
                    if not ys:
                        continue
                    lo, hi = min(ys) - 12, max(ys) + 12
                    if lo <= cy <= hi:
                        best = q
                        break
                    d = 0 if lo <= cy <= hi else min(abs(cy - lo), abs(cy - hi))
                    if d < bestd:
                        best, bestd = q, d
                target = best
            if target is None:
                validation["orphan_figures"] += 1
                continue
            fname = save_figure(page, img["name"], img["bbox"], figures_dir, pno, fig_idx)
            fig_idx += 1
            if not fname:
                continue
            if tletter:
                target["figures"]["options"].setdefault(tletter, []).append(fname)
                target["options"][tletter]["figures"].append(fname)
            else:
                target["figures"]["question"].append(fname)

    close_q()
    if cur_session:
        sessions_meta.append(cur_session)

    # strip internal layout keys
    for q in questions:
        q.pop("_ylines", None)
        for l, o in q["options"].items():
            o.pop("_y", None)

    out = {
        "meta": {
            "source_pdf": path.name,
            "slug": slug,
            "exam_code": exam_code,
            "exam_name": exam_name,
            "pages": len(reader.pages),
            "session_count": len(sessions_meta),
            "extractor": "python-reference",
        },
        "sessions": sessions_meta,
        "questions": questions,
        "validation": validation,
    }
    return out


def _iter_events(lines, header):
    """Yield ('section', name, line) / ('question', qno, text, line) / ('text', line).

    Skips the session header rows and instruction notes that precede content.
    Section markers can occur anywhere (sections start mid-page) and are always
    yielded so the caller can switch the active section at the right position.
    """
    seen_content = False
    for ln in lines:
        ts = ln["text"].strip()
        x = ln["x"]
        if re.match(r"^Section\s*:", ts) and x < 50:
            name = ts.split(":", 1)[1].strip()
            yield ("section", name, ln)
            seen_content = True
            continue
        if not seen_content:
            if ts.startswith(("Test Date", "Test Time", "Subject")) and x < 200:
                continue
            if ts.startswith(("* Note", "Correct Answer", "Incorrect Answer")):
                continue
            if re.match(r"^[12]\.\s", ts) and x < 60:
                continue
        seen_content = True
        m = Q_RE.match(ts)
        if m and x < 50:
            yield ("question", int(m.group(1)), m.group(2).strip(), ln)
        else:
            yield ("text", ln)


def main():
    jobs = [
        (
            Path("/tmp/arena-coding-uploads/RRB_Technician_III_Answer_Key_English.pdf"),
            "rrb-technician-iii",
            "RRB_TECHNICIAN_III",
            "RRB Technician Grade III",
        ),
        (
            Path("/tmp/arena-coding-uploads/RRB_NTPC_UG_CBT01_Answer_Key_English.pdf"),
            "rrb-ntpc-ug-cbt1",
            "RRB_NTPC_UG",
            "RRB NTPC Undergraduate CBT 1",
        ),
    ]
    outdir = Path("data/raw")
    outdir.mkdir(parents=True, exist_ok=True)
    summary = []
    import shutil

    for path, slug, code, name in jobs:
        # clean previous figure output to avoid stale files
        figs = outdir / "figures" / slug
        if figs.exists():
            shutil.rmtree(figs)
        data = extract_pdf(path, slug, code, name, outdir)
        outp = outdir / f"{slug}.json"
        outp.write_text(json.dumps(data, ensure_ascii=False, indent=1))
        v = data["validation"]
        sec_counts = Counter(q["section"] for q in data["questions"])
        summary.append(
            {
                "slug": slug,
                "questions": len(data["questions"]),
                "sessions": data["meta"]["session_count"],
                "sections": dict(sec_counts),
                "mismatch": len(v["color_tick_mismatch"]),
                "mismatch_sample": v["color_tick_mismatch"][:5],
                "no_green": len(v["no_green"]),
                "no_green_sample": v["no_green"][:5],
                "multiple_green": len(v["multiple_green"]),
                "missing_text": len(v["missing_text"]),
                "missing_options": len(v["missing_options"]),
                "gaps": v["numbering_gaps"][:10],
                "repaired": len(v.get("repaired_labels", [])),
                "repaired_sample": v.get("repaired_labels", [])[:5],
                "page_continuations": v["page_continuations"][:20],
                "white_codes": v["white_codes"],
                "orphan_figures": v["orphan_figures"],
                "needs_review": sum(1 for q in data["questions"] if q["needs_review"]),
            }
        )
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
