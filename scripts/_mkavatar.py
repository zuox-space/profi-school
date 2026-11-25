from PIL import Image, ImageDraw
img = Image.new("RGB", (600, 600), (0, 61, 88))
d = ImageDraw.Draw(img)
d.ellipse((120, 120, 480, 480), fill=(0, 134, 9))
img.save(r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\scripts\_avatar_src.png")
print("ok")