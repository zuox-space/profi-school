from PIL import Image
p = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\public\tiger.png"
img = Image.open(p).convert("RGBA")
flipped = img.transpose(Image.FLIP_LEFT_RIGHT)
flipped.save(r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\public\tiger-right.png", optimize=True)
print("saved", flipped.size)