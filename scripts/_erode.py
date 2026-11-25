from PIL import Image, ImageFilter
p = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\public\tiger-right.png"
img = Image.open(p).convert("RGBA")
r, g, b, a = img.split()
# эрозия альфы на ~1px убирает белую окантовку от вырезания фона
a = a.filter(ImageFilter.MinFilter(3))
img = Image.merge("RGBA", (r, g, b, a))
img.save(p, optimize=True)
print("alpha eroded", img.size)