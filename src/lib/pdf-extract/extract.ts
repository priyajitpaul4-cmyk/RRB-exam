/**
 * Node/TS port of tools/extract_reference.py (the canonical, validated
 * extractor). Parses official RRB answer-key PDFs via pdfjs-dist operator
 * lists into the exact package shape that scripts/seed.mjs consumes.
 *
 * Used by the admin PDF-upload API. The Python tool remains the offline
 * reference used to produce the seeded bank.
 */
import { getDocument, OPS, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import zlib from "node:zlib";
import crypto from "node:crypto";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

/*
 * pdf.js loads its worker relative to its own module URL ("./pdf.worker.mjs").
 * When Next.js inlines pdf.mjs into an API-route bundle, that resolves to a
 * non-existent path under .next/ and the fake-worker setup fails. Pin the
 * worker to the real file in node_modules so both `npm run extract` (plain
 * Node) and the admin PDF-upload route (bundled) work.
 */
try {
  // Specifier is assembled at runtime so webpack can't rewrite req.resolve().
  const req = createRequire(import.meta.url);
  const pkg = ["pdfjs-dist", "package.json"].join("/");
  GlobalWorkerOptions.workerSrc = pathToFileURL(
    path.join(path.dirname(req.resolve(pkg)), "legacy", "build", "pdf.worker.mjs")
  ).href;
} catch {
  try {
    GlobalWorkerOptions.workerSrc = pathToFileURL(
      path.join(process.cwd(), "node_modules", "pdfjs-dist", "legacy", "build", "pdf.worker.mjs")
    ).href;
  } catch {
    /* keep pdf.js's default resolution */
  }
}

/* ------------------------------------------------------------------ matrix */
type M = [number, number, number, number, number, number];
const flat6 = (a: unknown): M => {
  const x = a as ArrayLike<number> | ArrayLike<ArrayLike<number>>;
  const inner =
    Array.isArray(x[0]) || ArrayBuffer.isView(x[0]) ? (x[0] as ArrayLike<number>) : (x as ArrayLike<number>);
  return [inner[0], inner[1], inner[2], inner[3], inner[4], inner[5]];
};
const mul = (m: M, n: M): M => [
  m[0] * n[0] + m[1] * n[2],
  m[0] * n[1] + m[1] * n[3],
  m[2] * n[0] + m[3] * n[2],
  m[2] * n[1] + m[3] * n[3],
  m[4] * n[0] + m[5] * n[2] + n[4],
  m[4] * n[1] + m[5] * n[3] + n[5],
];
const ID: M = [1, 0, 0, 1, 0, 0];

/* ------------------------------------------------------------------- color */
type RGB = [number, number, number]; // 0..255
const hexToRgb = (h: string): RGB | null => {
  const m = /^#?([0-9a-f]{6})$/i.exec(h || "");
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
// port of is_green: g - max(r,b) > 0.15 and g > 0.5 (floats 0..1)
const isGreen = (c: RGB | null): boolean => !!c && c[1] - Math.max(c[0], c[2]) > 38.25 && c[1] > 127.5;
const isRed = (c: RGB | null): boolean => !!c && c[0] - Math.max(c[1], c[2]) > 76.5 && c[0] > 178.5;
const isWhite = (c: RGB | null): boolean => !!c && c[0] > 242.25 && c[1] > 242.25 && c[2] > 242.25;

/* -------------------------------------------------------------------- png */
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
const crc32 = (buf: Buffer): number => {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const chunk = (type: string, data: Buffer): Buffer => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
};
const encodePngRGBA = (width: number, height: number, rgba: Uint8Array): Buffer => {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};

/* ------------------------------------------------------ pdfjs page reading */
interface Run {
  text: string;
  x: number;
  y: number;
  size: number;
  color: RGB;
  adv: number; // page-space advance width (for gap-based space synthesis)
}
interface ImageObj {
  width: number;
  height: number;
  rgba: Uint8Array | null; // decoded RGBA when available
  jpeg: Buffer | null; // original JPEG bytes when available
}
interface Placed {
  bbox: [number, number, number, number];
  img: ImageObj | null;
}

async function readPage(page: any): Promise<{ runs: Run[]; images: Placed[] }> {
  const OPSx = OPS as any;
  const ol = await page.getOperatorList();
  const runs: Run[] = [];
  const images: Placed[] = [];

  let ctm: M = ID;
  let tm: M = ID;
  let tlm: M = ID;
  let fontSize = 10;
  let colorHex = "#000000";
  const stack: { ctm: M; color: string }[] = [];

  const decodeObj = (obj: any): ImageObj | null => {
    if (!obj) return null;
    const { kind, width, height, data } = obj;
    if (!width || !height || !data) return null;
    if (kind === 2) return { width, height, rgba: null, jpeg: Buffer.from(data) };
    if (kind === 1) return { width, height, rgba: data as Uint8Array, jpeg: null };
    if (kind === 3) {
      // bitmask: unpack 1bpp (MSB) to RGBA black-on-transparent
      const rgba = new Uint8Array(width * height * 4);
      const stride = Math.ceil(width / 8);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const bit = (data[y * stride + (x >> 3)] >> (7 - (x & 7))) & 1;
          const o = (y * width + x) * 4;
          rgba[o] = 0;
          rgba[o + 1] = 0;
          rgba[o + 2] = 0;
          rgba[o + 3] = bit ? 255 : 0;
        }
      }
      return { width, height, rgba, jpeg: null };
    }
    return null;
  };

  for (let i = 0; i < ol.fnArray.length; i++) {
    const fn = ol.fnArray[i];
    const a = ol.argsArray[i];
    if (fn === OPSx.save) stack.push({ ctm, color: colorHex });
    else if (fn === OPSx.restore) {
      const s = stack.pop();
      if (s) {
        ctm = s.ctm;
        colorHex = s.color;
      }
    } else if (fn === OPSx.transform) ctm = mul(flat6(a), ctm);
    else if (fn === OPSx.beginText) {
      tlm = ID;
      tm = ID;
    } else if (fn === OPSx.setTextMatrix) {
      tm = flat6(a);
      tlm = tm.slice() as M;
    } else if (fn === OPSx.moveText) {
      const f = flat6(a);
      tlm = mul([1, 0, 0, 1, f[0], f[1]], tlm);
      tm = tlm.slice() as M;
    } else if (fn === OPSx.setFont) fontSize = a[1];
    else if (fn === OPSx.setFillRGBColor) {
      colorHex =
        typeof a[0] === "string"
          ? a[0]
          : "#" + a.map((v: number) => Math.round(v).toString(16).padStart(2, "0")).join("");
    } else if (fn === OPSx.paintFormXObjectBegin) {
      stack.push({ ctm, color: colorHex });
      if (a && a[0] && (Array.isArray(a[0]) || ArrayBuffer.isView(a[0]))) ctm = mul(flat6(a[0]), ctm);
    } else if (fn === OPSx.paintFormXObjectEnd) {
      const s = stack.pop();
      if (s) {
        ctm = s.ctm;
        colorHex = s.color;
      }
    } else if (fn === OPSx.showText) {
      const glyphs = (a?.[0] ?? []) as Array<{ unicode?: string; isSpace?: boolean; width?: number }>;
      const text = glyphs.map((g) => g.unicode ?? (g.isSpace ? " " : "")).join("");
      const x = tm[4] * ctm[0] + tm[5] * ctm[2] + ctm[4];
      const y = tm[4] * ctm[1] + tm[5] * ctm[3] + ctm[5];
      const size = Math.abs(fontSize * Math.sqrt(ctm[0] * ctm[0] + ctm[1] * ctm[1]));
      const rgb = hexToRgb(colorHex) ?? [0, 0, 0];
      let advText = 0;
      for (const g of glyphs) advText += g.width || 0;
      const adv = (advText / 1000) * size; // page-space advance
      runs.push({ text, x, y, size, color: rgb, adv });
      tm = mul([1, 0, 0, 1, (advText / 1000) * fontSize, 0], tm);
    } else if (
      fn === OPSx.paintImageXObject ||
      fn === OPSx.paintImageMaskXObject ||
      fn === OPSx.paintInlineImageXObject
    ) {
      const x0 = ctm[4];
      const y0 = ctm[5];
      const xs = [x0, ctm[0] + ctm[4], ctm[2] + ctm[4], ctm[0] + ctm[2] + ctm[4]];
      const ys = [y0, ctm[1] + ctm[5], ctm[3] + ctm[5], ctm[1] + ctm[3] + ctm[5]];
      const bbox: [number, number, number, number] = [
        Math.min(...xs),
        Math.min(...ys),
        Math.max(...xs),
        Math.max(...ys),
      ];
      const arg = a?.[0];
      let img: ImageObj | null = null;
      if (typeof arg === "string") {
        try {
          img = decodeObj(page.objs.get(arg));
        } catch {
          img = null;
        }
      } else if (arg && typeof arg === "object") {
        img = decodeObj(arg);
      }
      images.push({ bbox, img });
    }
  }
  return { runs, images };
}

/* ------------------------------------------------------------------ lines */
const LINE_TOL = 6;
interface Line {
  y: number;
  x: number;
  text: string;
  color: RGB | null;
  items: Run[];
}
function clusterLines(runs: Run[]): Line[] {
  // run-level filters (port of page_text_runs). Space-only runs are KEPT —
  // pdfjs splits runs more finely than pypdf, and dropping spaces would
  // collapse words ('The odd one' -> 'Theoddoneout').
  const valid = runs.filter((r) => {
    if (!r.text) return false;
    const ts = r.text.trim();
    if (r.text.includes("\n") || r.text.includes("\r")) return false;
    if (r.size >= 25) return false; // watermark/banner
    if (ts.startsWith("Click to Join")) return false;
    if (ts === "Railway News Room") return false;
    if (!isFinite(r.x) || !isFinite(r.y)) return false;
    return true;
  });
  const sorted = [...valid].sort((a, b) => b.y - a.y || a.x - b.x);
  const clusters: Run[][] = [];
  for (const r of sorted) {
    const last = clusters[clusters.length - 1];
    if (last && Math.abs(last[0].y - r.y) <= LINE_TOL) last.push(r);
    else clusters.push([r]);
  }
  const out: Line[] = [];
  for (const group of clusters) {
    group.sort((a, b) => a.x - b.x);
    // join with pypdf-compatible gap-based space synthesis: a horizontal gap
    // > 0.475 * space_width (~0.132 * size for a 278/1000 space glyph) between
    // runs on the same line becomes a space (tables, separate Tm cells).
    let text = "";
    let cursor = -Infinity;
    for (const r of group) {
      if (text && r.x - cursor > 0.132 * r.size && !text.endsWith(" ")) text += " ";
      text += r.text;
      cursor = r.x + r.adv;
    }
    const nonblank = group.filter((r) => r.text.trim() !== "");
    if (!nonblank.length) continue; // space-only line
    // dominant color: length-weighted votes (robust to pdfjs splitting one
    // pypdf chunk into several runs), first-inserted tiebreak (Counter parity)
    const counts = new Map<string, { c: RGB; n: number }>();
    for (const r of nonblank) {
      const k = r.color.join(",");
      const w = Math.max(1, r.text.trim().length);
      const e = counts.get(k);
      if (e) e.n += w;
      else counts.set(k, { c: r.color, n: w });
    }
    let color: RGB | null = null;
    let best = 0;
    for (const e of counts.values()) if (e.n > best) (best = e.n), (color = e.c);
    const line: Line = {
      y: nonblank.reduce((s, r) => s + r.y, 0) / nonblank.length,
      x: nonblank[0].x,
      text,
      color,
      items: group,
    };
    // split 'Ans' rows sharing the row with option A
    const first = nonblank[0];
    if (first.x < 50 && first.text.trim().startsWith("Ans") && nonblank.length > 1) {
      const rest = nonblank.slice(1);
      // dominant color recomputed from REST items only (length-weighted)
      const restCounts = new Map<string, { c: RGB; n: number }>();
      for (const r of rest.filter((r) => r.text.trim() !== "")) {
        const k = r.color.join(",");
        const w = Math.max(1, r.text.trim().length);
        const e = restCounts.get(k);
        if (e) e.n += w;
        else restCounts.set(k, { c: r.color, n: w });
      }
      let restColor: RGB | null = null;
      let restBest = 0;
      for (const e of restCounts.values()) if (e.n > restBest) (restBest = e.n), (restColor = e.c);
      out.push({
        y: line.y,
        x: first.x,
        text: "Ans",
        color: first.color,
        items: [first],
      });
      let restText = "";
      let restCursor = -Infinity;
      for (const r of rest) {
        if (restText && r.x - restCursor > 0.132 * r.size && !restText.endsWith(" ")) restText += " ";
        restText += r.text;
        restCursor = r.x + r.adv;
      }
      out.push({
        y: rest.reduce((s, r) => s + r.y, 0) / rest.length,
        x: rest[0].x,
        text: restText,
        color: restColor,
        items: rest,
      });
    } else {
      out.push(line);
    }
  }
  out.sort((a, b) => b.y - a.y);
  return out;
}

/* ------------------------------------------------------------ event stream */
const Q_RE = /^Q\.(\d+)\s*(.*)$/;
type Event =
  | { kind: "section"; name: string }
  | { kind: "question"; qno: number; text: string }
  | { kind: "text"; line: Line };

function iterEvents(lines: Line[]): Event[] {
  const events: Event[] = [];
  let seenContent = false;
  for (const ln of lines) {
    const ts = ln.text.trim();
    const x = ln.x;
    if (/^Section\s*:/.test(ts) && x < 50) {
      const name = ts.includes(":") ? ts.split(":").slice(1).join(":").trim() : "";
      events.push({ kind: "section", name });
      seenContent = true;
      continue;
    }
    if (!seenContent) {
      if ((ts.startsWith("Test Date") || ts.startsWith("Test Time") || ts.startsWith("Subject")) && x < 200)
        continue;
      if (ts.startsWith("* Note") || ts.startsWith("Correct Answer") || ts.startsWith("Incorrect Answer"))
        continue;
      if (/^[12]\.\s/.test(ts) && x < 60) continue;
    }
    seenContent = true;
    const m = Q_RE.exec(ts);
    if (m && x < 50) events.push({ kind: "question", qno: parseInt(m[1]), text: m[2].trim() });
    else events.push({ kind: "text", line: ln });
  }
  return events;
}

/* ------------------------------------------------------------ figures */
const greenishReddish = (img: ImageObj): boolean => {
  const d = img.rgba;
  if (!d) return false; // JPEG icon: treat as non-tick (python decoded via PIL; rare)
  let green = 0;
  let red = 0;
  for (let i = 0; i + 3 < d.length; i += 4) {
    const r = d[i],
      g = d[i + 1],
      b = d[i + 2];
    if (g > r + 20 && g > b + 20) green++;
    else if (r > g + 20 && r > b + 20) red++;
  }
  return green >= red;
};

const cropNonWhite = (img: ImageObj): Buffer | null => {
  if (img.jpeg) return img.jpeg; // DCT: save raw (python parity)
  const d = img.rgba;
  if (!d) return null;
  const { width: w, height: h } = img;
  let minX = w,
    minY = h,
    maxX = -1,
    maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      if (d[o] < 255 || d[o + 1] < 255 || d[o + 2] < 255) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return encodePngRGBA(w, h, d);
  const pad = 2;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad);
  maxY = Math.min(h - 1, maxY + pad);
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const out = new Uint8Array(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    const src = ((y + minY) * w + minX) * 4;
    out.set(d.subarray(src, src + cw * 4), y * cw * 4);
  }
  return encodePngRGBA(cw, ch, out);
};

/* --------------------------------------------------------------- package */
export interface ExtractFigure {
  name: string;
  bytes: Buffer;
}
export interface ExtractResult {
  pkg: {
    meta: Record<string, unknown>;
    sessions: any[];
    questions: any[];
    validation: Record<string, any>;
  };
  figures: ExtractFigure[];
}

export async function parseAnswerKeyPdf(
  pdfBuffer: Uint8Array,
  meta: { slug: string; exam_code: string; exam_name: string; source_pdf: string }
): Promise<ExtractResult> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const doc = await (getDocument as any)({
    data: pdfBuffer,
    verbosity: 0,
    isEvalSupported: false,
    useSystemFonts: false,
  }).promise;

  const questions: any[] = [];
  const sessionsMeta: any[] = [];
  const figures: ExtractFigure[] = [];
  const validation: Record<string, any> = {
    pages: doc.numPages,
    color_tick_mismatch: [],
    no_green: [],
    multiple_green: [],
    missing_options: [],
    missing_text: [],
    numbering_gaps: [],
    page_continuations: [],
    white_codes: 0,
    orphan_figures: 0,
    repaired_labels: [],
    orphan_continuations: 0,
  };

  let curSession: any = null;
  let curSection: string | null = null;
  let curQ: any = null;
  let prevQNo = 0;

  const closeQ = () => {
    if (!curQ) return;
    const opts = curQ.options;
    const have = ["A", "B", "C", "D"].filter((l) => l in opts);
    const green = have.filter((l) => opts[l].green);
    const tick = have.filter((l) => opts[l].tick);
    let answer: string | null = null;
    let src: string | null = null;
    if (green.length === 1) {
      answer = green[0];
      src = "official_key_green";
    } else if (green.length > 1) validation.multiple_green.push(curQ.qid);
    if (!green.length && tick.length === 1) {
      answer = tick[0];
      src = "official_key_tick";
    }
    if (green.length && tick.length && green.join() !== tick.join())
      validation.color_tick_mismatch.push({ qid: curQ.qid, green, tick });
    if (!green.length) validation.no_green.push(curQ.qid);
    curQ.answer = answer;
    curQ.answer_source = src;
    const flags: string[] = [];
    if (!curQ.text.trim()) {
      flags.push("missing_text");
      validation.missing_text.push(curQ.qid);
    }
    if (have.length < 4) {
      flags.push("missing_options");
      validation.missing_options.push(curQ.qid);
    }
    const imgOpts = have.filter((l) => !opts[l].text.trim() && !(opts[l].figures || []).length);
    if (imgOpts.length) flags.push("image_options:" + imgOpts.join(","));
    if (!answer) flags.push("missing_answer");
    if (curQ.white_code) validation.white_codes++;
    curQ.flags = flags;
    curQ.needs_review = !!(
      flags.includes("missing_text") ||
      flags.includes("missing_options") ||
      flags.includes("missing_answer") ||
      flags.some((f) => f.startsWith("image_options")) ||
      !answer
    );
    for (const l of have) opts[l].text = opts[l].text.trim();
    questions.push(curQ);
    prevQNo = curQ.q_no;
    curQ = null;
  };

  const numPages: number = doc.numPages;
  for (let pno = 1; pno <= numPages; pno++) {
    const page = await doc.getPage(pno);
    const { runs, images } = await readPage(page);
    const lines = clusterLines(runs);

    // session header (top-20 lines; real only with Test Date present)
    let header: Record<string, string> = {};
    for (const ln of lines.slice(0, 20)) {
      const ts = ln.text.trim();
      if (ln.x >= 200) continue;
      // explicit labels: pdfjs joins label+value without spaces ('Test Date06/03/2026')
      const key = ts.startsWith("Test Date")
        ? "Test Date"
        : ts.startsWith("Test Time")
          ? "Test Time"
          : ts.startsWith("Subject")
            ? "Subject"
            : null;
      if (!key) continue;
      const value = ts.slice(key.length).replace(/^[\s:]+/, "").trim();
      if (value) header[key] = value;
    }
    if (!header["Test Date"]) header = {};
    const hasHeader = Object.keys(header).length > 0; // python: `if header:` (empty dict is falsy)

    if (hasHeader) {
      closeQ();
      if (curSession) sessionsMeta.push(curSession);
      curSession = {
        session_index: sessionsMeta.length + 1,
        test_date: header["Test Date"] || "",
        test_time: header["Test Time"] || "",
        subject: header["Subject"] || meta.exam_name,
        sections: [],
      };
      curSection = null;
      prevQNo = 0;
    } else if (!curSession) {
      curSession = {
        session_index: sessionsMeta.length + 1,
        test_date: "",
        test_time: "",
        subject: meta.exam_name,
        sections: [],
      };
    }

    // page-continuation validation (reporting only)
    const contentLines = lines.filter((ln) => {
      const ts = ln.text.trim();
      if (!ts) return false;
      if (ts.startsWith("Test Date") || ts.startsWith("Test Time") || ts.startsWith("Subject")) return false;
      if (/^Section\s*:/.test(ts)) return false;
      return !isWhite(ln.color);
    });
    if (!hasHeader && contentLines.length) {
      const first = contentLines[0];
      const fts = first.text.trim();
      const m = Q_RE.exec(fts);
      if (!(m && first.x < 50)) {
        validation.page_continuations.push(pno);
        if (!curQ) validation.orphan_continuations++;
      }
    }

    for (const ev of iterEvents(lines)) {
      if (ev.kind === "section") {
        closeQ();
        curSection = ev.name;
        if (ev.name && curSession && !curSession.sections.includes(ev.name)) curSession.sections.push(ev.name);
        continue;
      }
      if (ev.kind === "question") {
        closeQ();
        const expected = prevQNo + 1;
        let qno = ev.qno;
        if (qno !== expected) {
          if (String(qno).startsWith(String(expected)) && String(qno).length > String(expected).length) {
            validation.repaired_labels.push({ page: pno, raw: qno, repaired: expected });
            qno = expected;
          } else {
            validation.numbering_gaps.push({
              session: curSession.session_index,
              page: pno,
              expected,
              got: qno,
            });
          }
        }
        curQ = {
          qid: `${meta.slug}-s${String(curSession.session_index).padStart(2, "0")}-q${String(qno).padStart(3, "0")}`,
          exam_code: meta.exam_code,
          exam_name: meta.exam_name,
          test_date: curSession.test_date,
          test_time: curSession.test_time,
          section: curSection,
          session_index: curSession.session_index,
          q_no: qno,
          page: pno,
          text: ev.text,
          options: {},
          figures: { question: [], options: {} },
          white_code: null,
          source_pdf: meta.source_pdf,
          language: "en",
          _ylines: [lines.find((l) => l.text.trim().startsWith(`Q.${qno}`))?.y ?? 0],
        };
        continue;
      }
      // text event
      if (!curQ) continue;
      const ln = ev.line;
      const ts = ln.text.trim();
      const x = ln.x;
      if (ts === "Ans" && x < 50) continue;
      if (isWhite(ln.color)) {
        if (/^\d{4}$/.test(ts)) curQ.white_code = ts;
        continue;
      }
      const om = /^([A-D])\.\s*(.*)$/.exec(ts);
      if (om && x > 55) {
        const letter = om[1];
        curQ.options[letter] = {
          text: om[2],
          green: isGreen(ln.color),
          red: isRed(ln.color),
          tick: false,
          figures: [],
          _y: ln.y,
        };
        curQ._ylines.push(ln.y);
        continue;
      }
      if (/^[A-D]\.$/.test(ts) && x > 55) {
        const letter = ts[0];
        curQ.options[letter] = {
          text: "",
          green: isGreen(ln.color),
          red: isRed(ln.color),
          tick: false,
          figures: [],
          _y: ln.y,
        };
        curQ._ylines.push(ln.y);
        continue;
      }
      // option continuation
      const optKeys = Object.keys(curQ.options);
      if (optKeys.length && x > 70) {
        const last = optKeys[optKeys.length - 1];
        const lastO = curQ.options[last];
        if (ln.y <= (lastO._y ?? -1e9) + LINE_TOL) {
          lastO.text += " " + ts;
          curQ._ylines.push(ln.y);
          continue;
        }
      }
      if (x >= 45) {
        curQ.text = (curQ.text + " " + ts).trim();
        curQ._ylines.push(ln.y);
      }
    }

    // ---- figure attachment --------------------------------------------
    const pageQs = questions.filter((q) => q.page === pno);
    if (curQ) pageQs.push(curQ);
    for (const im of images) {
      const [x0, y0, x1, y1] = im.bbox;
      const w = x1 - x0;
      const h = y1 - y0;
      const cy = (y0 + y1) / 2;
      const cx = (x0 + x1) / 2;
      if (!im.img || w <= 0 || h <= 0) continue;

      // icon detection (tick / cross markers)
      let owner: [any, string] | null = null;
      if (w <= 20 && h <= 20 && x1 <= 80) {
        for (const q of pageQs) {
          for (const letter of Object.keys(q.options)) {
            const oy = q.options[letter]._y;
            if (oy !== undefined && Math.abs(cy - oy) <= 8) {
              owner = [q, letter];
              break;
            }
          }
          if (owner) break;
        }
      }
      if (owner) {
        if (greenishReddish(im.img)) owner[0].options[owner[1]].tick = true;
        continue;
      }

      // content figure
      let target: any = null;
      let tletter: string | null = null;
      for (const q of pageQs) {
        for (const letter of Object.keys(q.options)) {
          const oy = q.options[letter]._y;
          if (oy !== undefined && Math.abs(cy - oy) <= 12 && cx > 70) {
            target = q;
            tletter = letter;
            break;
          }
        }
        if (target) break;
      }
      if (!target) {
        let best: any = null;
        let bestD = 1e9;
        for (const q of pageQs) {
          const ys: number[] = q._ylines || [];
          if (!ys.length) continue;
          const lo = Math.min(...ys) - 12;
          const hi = Math.max(...ys) + 12;
          if (cy >= lo && cy <= hi) {
            best = q;
            break;
          }
          const d = Math.min(Math.abs(cy - lo), Math.abs(cy - hi));
          if (d < bestD) {
            best = q;
            bestD = d;
          }
        }
        target = best;
      }
      if (!target) {
        validation.orphan_figures++;
        continue;
      }
      const bytes = cropNonWhite(im.img);
      if (!bytes) continue;
      const key = crypto
        .createHash("sha1")
        .update(`${pno}:${bytes.length}:${im.img.width}x${im.img.height}`)
        .digest("hex")
        .slice(0, 10);
      const ext = im.img.jpeg ? "jpg" : "png";
      const fname = `p${String(pno).padStart(3, "0")}_${key}.${ext}`;
      if (!figures.some((f) => f.name === fname)) figures.push({ name: fname, bytes });
      if (tletter) {
        target.figures.options[tletter] = target.figures.options[tletter] || [];
        target.figures.options[tletter].push(fname);
        target.options[tletter].figures.push(fname);
      } else {
        target.figures.question.push(fname);
      }
    }

    page.cleanup?.();
  }
  closeQ();
  if (curSession) sessionsMeta.push(curSession);

  // strip layout keys
  for (const q of questions) {
    delete q._ylines;
    for (const l of Object.keys(q.options)) delete q.options[l]._y;
  }

  const pkg = {
    meta: {
      source_pdf: meta.source_pdf,
      slug: meta.slug,
      exam_code: meta.exam_code,
      exam_name: meta.exam_name,
      pages: numPages,
      session_count: sessionsMeta.length,
      extractor: "node",
    },
    sessions: sessionsMeta,
    questions,
    validation,
  };
  await doc.destroy?.();
  return { pkg, figures };
}
