# -*- coding: utf-8 -*-
"""Иконки PWA и аватар приложения «Школьные дела» из присланного логотипа."""
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "public", "logo.png")
OUT = os.path.join(ROOT, "public", "icons")
os.makedirs(OUT, exist_ok=True)


def load_square():
    """Обрезает прозрачные поля вокруг плашки логотипа."""
    im = Image.open(SRC).convert("RGBA")
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    side = max(im.size)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(im, ((side - im.width) // 2, (side - im.height) // 2), im)
    return canvas


def bg_color(square):
    """Светлый фон плашки — чтобы maskable-иконка не имела прозрачных краёв."""
    px = square.convert("RGB").getpixel((int(square.width * 0.12), int(square.height * 0.12)))
    return px


def make(size, name, mode="any"):
    square = load_square()
    color = bg_color(square)

    if mode == "any":
        out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        pad = int(size * 0.04)
        inner = square.resize((size - pad * 2, size - pad * 2), Image.LANCZOS)
        out.paste(inner, (pad, pad), inner)
    else:
        pad_ratio = 0.10 if mode == "maskable" else 0.06
        out = Image.new("RGBA", (size, size), color + (255,))
        inner_side = int(size * (1 - pad_ratio * 2))
        inner = square.resize((inner_side, inner_side), Image.LANCZOS)
        off = (size - inner_side) // 2
        out.paste(inner, (off, off), inner)

    path = os.path.join(OUT, name)
    out.save(path)
    return path


if __name__ == "__main__":
    make(192, "icon-192.png")
    make(512, "icon-512.png")
    make(512, "maskable-512.png", mode="maskable")
    make(180, "apple-touch-icon.png", mode="apple")
    make(32, "favicon-32.png")
    for f in sorted(os.listdir(OUT)):
        im = Image.open(os.path.join(OUT, f))
        print(f, im.size, im.mode)
