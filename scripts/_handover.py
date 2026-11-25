from PIL import Image
src = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\scripts\_handover-src.jpg"
img = Image.open(src).convert("RGBA")
w, h = img.size
px = img.load()
for y in range(h):
    for x in range(w):
        r, g, b, a = px[x, y]
        m = min(r, g, b)
        if m > 246:
            px[x, y] = (r, g, b, 0)
        elif m > 232:
            px[x, y] = (r, g, b, int((246 - m) / 14 * 255))
img = img.crop(img.getbbox())
out = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\public\handover.png"
img.save(out, optimize=True)
print("saved", img.size)