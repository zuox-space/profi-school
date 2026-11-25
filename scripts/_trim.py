from PIL import Image
p = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\public\mascots.png"
img = Image.open(p).convert("RGBA")
w, h = img.size
img.crop((0, 0, w, h - 2)).save(p, optimize=True)
print("trimmed to", (w, h - 2))