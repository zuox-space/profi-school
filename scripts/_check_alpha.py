from PIL import Image
img = Image.open(r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\public\mascots.png").convert("RGBA")
w, h = img.size
# есть ли прозрачные строки внизу?
alpha = img.split()[-1]
rows = [max(alpha.crop((0, y, w, y + 1)).getdata()) for y in range(h - 1, max(0, h - 30), -1)]
print("size", img.size, "bottom alphas:", rows[:12])