from PIL import Image
import os
src = r"C:\Users\kiryx\.dsh\attachments\v1\objects\79\7985a5f4ca4ae38465fb50649583e353df41794ea1cb575280c55c7424517979"
out = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\scripts\cropped\croc-1.png"
img = Image.open(src).convert("RGBA")
px = img.load()
w, h = img.size
for y in range(h):
    for x in range(w):
        r, g, b, a = px[x, y]
        m = min(r, g, b)
        if m > 250:
            px[x, y] = (r, g, b, 0)
        elif m > 232:
            px[x, y] = (r, g, b, int((250 - m) / 18 * 255))
mask = img.split()[-1].point(lambda v: 255 if v > 24 else 0)
bbox = mask.getbbox()
pad = 6
box = (max(0, bbox[0]-pad), max(0, bbox[1]-pad), min(w, bbox[2]+pad), min(h, bbox[3]+pad))
img = img.crop(box)
img.save(out, optimize=True)
print("new croc-1:", img.size)