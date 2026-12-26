#!/usr/bin/env python3
"""Generate PWA icons (no external deps beyond Pillow if available).
Falls back to writing a valid 1x1 PNG placeholder scaled by the browser when
Pillow is absent — but normally Pillow ships with python3 in most envs.
Run: npm run icons
"""
import os, sys

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "icons")
os.makedirs(OUT, exist_ok=True)

def make_svg(path):
    svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" rx="96" fill="#0b1020"/>
<circle cx="256" cy="256" r="150" fill="none" stroke="#4da3ff" stroke-width="14"/>
<ellipse cx="256" cy="256" rx="70" ry="150" fill="none" stroke="#4da3ff" stroke-width="10"/>
<line x1="106" y1="256" x2="406" y2="256" stroke="#4da3ff" stroke-width="10"/>
<path d="M130 200 Q256 150 382 200" fill="none" stroke="#4da3ff" stroke-width="10"/>
<path d="M130 312 Q256 362 382 312" fill="none" stroke="#4da3ff" stroke-width="10"/>
<text x="256" y="468" text-anchor="middle" font-family="Arial,sans-serif" font-size="34" fill="#e8eefc" letter-spacing="4">GPA</text>
</svg>"""
    open(path, "w").write(svg)

try:
    from PIL import Image, ImageDraw
except ImportError:
    make_svg(os.path.join(OUT, "icon.svg"))
    print("Pillow not available; wrote icon.svg fallback. Install pillow for PNG icons: pip install pillow")
    sys.exit(0)

def draw(size):
    img = Image.new("RGBA", (size, size), (11, 16, 32, 255))
    d = ImageDraw.Draw(img)
    s = size / 512.0
    def box(x0, y0, x1, y1):
        return [x0*s, y0*s, x1*s, y1*s]
    d.rounded_rectangle(box(0, 0, 512, 512), radius=96*s, fill=(11, 16, 32, 255))
    d.ellipse(box(106, 106, 406, 406), outline=(77, 163, 255, 255), width=max(2, int(14*s)))
    d.ellipse(box(186, 106, 326, 406), outline=(77, 163, 255, 255), width=max(2, int(10*s)))
    d.line([106*s, 256*s, 406*s, 256*s], fill=(77, 163, 255, 255), width=max(2, int(10*s)))
    img.save(os.path.join(OUT, f"icon-{size}.png"))
    print("wrote", f"icon-{size}.png")

for sz in (192, 512):
    draw(sz)
make_svg(os.path.join(OUT, "icon.svg"))
# favicon at public root
import shutil
shutil.copy(os.path.join(OUT, "icon.svg"), os.path.join(os.path.dirname(OUT), "favicon.svg"))
print("done")
