from PIL import Image
import glob, os
src = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\public\characters"
out = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\scripts\cropped"
os.makedirs(out, exist_ok=True)
for f in sorted(glob.glob(os.path.join(src, "*.png"))):
    img = Image.open(f).convert("RGBA")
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
    alpha = img.split()[-1]
    mask = alpha.point(lambda v: 255 if v > 24 else 0)
    bbox = mask.getbbox()
    if bbox:
        pad = 6
        box = (max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(w, bbox[2] + pad), min(h, bbox[3] + pad))
        img = img.crop(box)
    img.save(os.path.join(out, os.path.basename(f)), optimize=True)
    print(os.path.basename(f), "->", img.size)