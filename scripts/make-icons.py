#!/usr/bin/env python3
"""Generate PWA icons (PNG + SVG) for RailPrep Nexus: navy rounded square,
sky train-front glyph. Idempotent — overwrites public/icon-*.png."""
import os
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(os.path.dirname(__file__), "..", "public")
NAVY = (11, 31, 58)
SKY = (56, 189, 248)
SKY_DARK = (2, 132, 199)
WHITE = (255, 255, 255)
AMBER = (251, 191, 36)


def draw_icon(size: int) -> Image.Image:
    s = size / 512.0
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def rr(box, r, fill):
        d.rounded_rectangle([c * s for c in box], radius=r * s, fill=fill)

    # background rounded square (full bleed for maskable safety)
    rr((0, 0, 512, 512), 96, NAVY + (255,))

    # train front body
    rr((116, 96, 396, 400), 56, SKY + (255,))
    # roof strip
    rr((146, 76, 366, 130), 30, SKY_DARK + (255,))
    # windshield (two windows)
    rr((150, 150, 246, 250), 24, WHITE + (255,))
    rr((266, 150, 362, 250), 24, WHITE + (255,))
    # headlight bar
    rr((150, 286, 362, 320), 16, NAVY + (255,))
    d.ellipse([172 * s, 292 * s, 204 * s, 324 * s], fill=AMBER + (255,))
    d.ellipse([308 * s, 292 * s, 340 * s, 324 * s], fill=AMBER + (255,))
    # buffer beam
    rr((136, 356, 376, 400), 20, SKY_DARK + (255,))
    # rails
    rr((96, 428, 416, 452), 12, WHITE + (255,))
    rr((140, 464, 372, 484), 10, SKY + (255,))
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    for size, name in [
        (512, "icon-512.png"),
        (192, "icon-192.png"),
        (180, "apple-touch-icon.png"),
        (32, "favicon-32.png"),
        (16, "favicon-16.png"),
    ]:
        img = draw_icon(size)
        if size <= 32:  # favicons: simple solid square reads better tiny
            img = Image.new("RGBA", (size, size), NAVY + (255,))
            d = ImageDraw.Draw(img)
            m = max(2, size // 8)
            d.rounded_rectangle([m, m, size - m, size - m], radius=m, fill=SKY + (255,))
            try:
                font = ImageFont.truetype(
                    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", int(size * 0.55)
                )
            except OSError:
                font = ImageFont.load_default()
            d.text((size / 2, size / 2), "N", font=font, fill=WHITE + (255,), anchor="mm")
        img.save(os.path.join(OUT, name))
        print("wrote", name, img.size)

    # vector version for the manifest + browser tab
    svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" rx="96" fill="#0b1f3a"/>
<rect x="116" y="96" width="280" height="304" rx="56" fill="#38bdf8"/>
<rect x="146" y="76" width="220" height="54" rx="30" fill="#0284c7"/>
<rect x="150" y="150" width="96" height="100" rx="24" fill="#fff"/>
<rect x="266" y="150" width="96" height="100" rx="24" fill="#fff"/>
<rect x="150" y="286" width="212" height="34" rx="16" fill="#0b1f3a"/>
<circle cx="188" cy="308" r="16" fill="#fbbf24"/>
<circle cx="324" cy="308" r="16" fill="#fbbf24"/>
<rect x="136" y="356" width="240" height="44" rx="20" fill="#0284c7"/>
<rect x="96" y="428" width="320" height="24" rx="12" fill="#fff"/>
<rect x="140" y="464" width="232" height="20" rx="10" fill="#38bdf8"/>
</svg>"""
    with open(os.path.join(OUT, "icon.svg"), "w") as f:
        f.write(svg)
    print("wrote icon.svg")


if __name__ == "__main__":
    main()
