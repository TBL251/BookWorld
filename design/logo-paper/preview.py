from pathlib import Path
import re
import xml.etree.ElementTree as ET
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).parent
S = 2
PAPER, INK, INDIGO, LIME, SOFT = "#F3F4F8", "#14162B", "#262B63", "#E3FF3B", "#B4B8D0"

def font(size, bold=False):
    return ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf", size * S)

def polygon_paths(data):
    tokens = re.findall(r"[A-Za-z]|-?\d+(?:\.\d+)?", data)
    i, x, y, command = 0, 0, 0, ""
    points, paths = [], []
    while i < len(tokens):
        if tokens[i].isalpha():
            command = tokens[i]
            i += 1
            if command in "Zz":
                paths.append(points)
                x, y = points[0]
                points = []
                continue
        relative = command.islower()
        op = command.upper()
        if op in ("M", "L"):
            a, b = float(tokens[i]), float(tokens[i + 1])
            i += 2
            x, y = (x + a, y + b) if relative else (a, b)
            if op == "M":
                if points:
                    paths.append(points)
                points = []
                command = "l" if relative else "L"
        elif op == "H":
            a = float(tokens[i])
            i += 1
            x = x + a if relative else a
        elif op == "V":
            a = float(tokens[i])
            i += 1
            y = y + a if relative else a
        else:
            raise ValueError(command)
        points.append((x, y))
    if points:
        paths.append(points)
    return paths

def box(draw, coords, color, radius=0):
    coords = tuple(int(v * S) for v in coords)
    draw.rounded_rectangle(coords, radius=radius * S, fill=color)

def label(draw, x, y, value, size, color, bold=False):
    draw.text((x * S, y * S), value, font=font(size, bold), fill=color, anchor="lt")

def logo(draw, name, mode, x, y, scale):
    root = ET.parse(ROOT / f"{name}-icon-{mode}.svg").getroot()
    for path in root:
        for points in polygon_paths(path.attrib["d"]):
            draw.polygon([((x + a * scale) * S, (y + b * scale) * S) for a, b in points], fill=path.attrib["fill"])
    label(draw, x + 82 * scale, y + 10 * scale, "BookWorld", round(42 * scale), PAPER if mode == "dark" else INK, True)

canvas = Image.new("RGB", (1200 * S, 650 * S), INK)
d = ImageDraw.Draw(canvas)
label(d, 32, 27, "BOOKWORLD / LOGO", 13, LIME, True)
label(d, 32, 52, "Ba phương án theo bảng màu mới", 36, PAPER, True)
label(d, 32, 105, "Ink  #14162B     Indigo  #262B63     Highlight  #E3FF3B     Paper  #F3F4F8", 16, SOFT)
for i, (name, title, description) in enumerate([
    ("01-highlight", "01  Highlight", "Sách mở · vệt dạ quang"),
    ("02-bookmark", "02  Bookmark", "Dấu trang · góc gấp"),
    ("03-page-stack", "03  Page Stack", "Trang giấy · lớp nghiêng"),
]):
    x = 32 + i * 384
    box(d, (x, 154, x + 368, 619), INDIGO, 12)
    box(d, (x + 1, 155, x + 367, 337), PAPER, 10)
    logo(d, name, "light", x + 25, 214, 0.88)
    box(d, (x + 1, 341, x + 367, 488), INDIGO, 8)
    logo(d, name, "dark", x + 25, 390, 0.88)
    label(d, x + 18, 511, title, 24, PAPER, True)
    label(d, x + 18, 549, description, 16, SOFT)
    root = ET.parse(ROOT / f"{name}-icon-light.svg").getroot()
    box(d, (x + 18, 578, x + 53, 611), PAPER, 5)
    for path in root:
        for points in polygon_paths(path.attrib["d"]):
            d.polygon([((x + 23 + a * .35) * S, (582 + b * .35) * S) for a, b in points], fill=path.attrib["fill"])
    label(d, x + 62, 588, "Biểu tượng nhỏ", 13, SOFT)
canvas.resize((1200, 650), Image.Resampling.LANCZOS).save(ROOT / "preview.png")
