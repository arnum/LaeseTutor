"""The app's icons: an open book on a blue rounded square, as SVG and as PNG (192 and 512), without any library.

    python3 tools/icons.py      writes web/icon.svg, web/icon-192.png, web/icon-512.png
"""
import os, struct, zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BG, FG = (0x25, 0x7D, 0xE0), (255, 255, 255)
RADIUS = 0.2
# the two pages (x, y from 0 to 1)
PAGES = [
    [(0.17, 0.29), (0.48, 0.35), (0.48, 0.79), (0.17, 0.73)],
    [(0.52, 0.35), (0.83, 0.29), (0.83, 0.73), (0.52, 0.79)],
]


def inside(poly, x, y):
    c = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def in_square(x, y):
    r = RADIUS
    cx = min(max(x, r), 1 - r)
    cy = min(max(y, r), 1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def png(size, path, ss=3):
    rows = []
    for py in range(size):
        row = bytearray([0])
        for px in range(size):
            cov_bg = cov_fg = 0
            for sy in range(ss):
                for sx in range(ss):
                    x, y = (px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size
                    if in_square(x, y):
                        cov_bg += 1
                        if any(inside(p, x, y) for p in PAGES):
                            cov_fg += 1
            n = ss * ss
            a = cov_bg / n
            f = cov_fg / max(1, cov_bg)
            rgb = [round(BG[i] * (1 - f) + FG[i] * f) for i in range(3)]
            row += bytes(rgb + [round(255 * a)])
        rows.append(bytes(row))
    raw = zlib.compress(b"".join(rows), 9)
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    data = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)) + chunk(b"IDAT", raw) + chunk(b"IEND", b"")
    open(path, "wb").write(data)


def svg(path):
    pts = lambda p: " ".join(f"{x * 100:g},{y * 100:g}" for x, y in p)
    s = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="{RADIUS * 100:g}" '
         f'fill="#{BG[0]:02x}{BG[1]:02x}{BG[2]:02x}"/>' + "".join(f'<polygon points="{pts(p)}" fill="#fff"/>' for p in PAGES) + "</svg>\n")
    open(path, "w").write(s)


if __name__ == "__main__":
    svg(os.path.join(ROOT, "web", "icon.svg"))
    png(192, os.path.join(ROOT, "web", "icon-192.png"))
    png(512, os.path.join(ROOT, "web", "icon-512.png"), ss=2)
    print("web/icon.svg, web/icon-192.png, web/icon-512.png")
