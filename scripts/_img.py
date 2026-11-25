import os
from PIL import Image, ImageDraw, ImageFont

out = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\public\uploads"
os.makedirs(out, exist_ok=True)

items = [
    ("notebook", (243, 247, 250), (0, 61, 88), "Блокнот"),
    ("frontrow", (232, 241, 247), (0, 134, 9), "1 ряд"),
    ("pizza", (250, 244, 232), (200, 120, 20), "Пицца"),
    ("museum", (236, 240, 246), (0, 61, 88), "Музей"),
    ("book", (240, 246, 240), (0, 110, 60), "Книга"),
    ("3dprint", (238, 242, 248), (0, 61, 88), "3D"),
]

font_path = "C:/Windows/Fonts/segoeuib.ttf"
for name, bg, fg, label in items:
    size = 400
    img = Image.new("RGB", (size, size), bg)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([16, 16, size - 16, size - 16], radius=28, outline=fg, width=6)
    font = ImageFont.truetype(font_path, 44)
    bbox = d.textbbox((0, 0), label, font=font)
    w, h = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text(((size - w) / 2 - bbox[0], (size - h) / 2 - bbox[1]), label, font=font, fill=fg)
    img.save(os.path.join(out, f"{name}.png"), optimize=True)
print("ok", len(items))