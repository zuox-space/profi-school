from PIL import Image
src = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\public\mascots-source.png"
img = Image.open(src).convert("RGBA")
w, h = img.size
# обрезаем прозрачный низ: оставляем полосу со зверьками (до линии среза)
bbox = img.getbbox()
print("size", img.size, "bbox", bbox)
crop = img.crop((0, 0, w, bbox[3]))
crop.save(r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\public\mascots.png", optimize=True)
print("cropped", crop.size)