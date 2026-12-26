"""Generate assets/icon.png + icon.ico (flat dark tile, blue bolt) with Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
ASSETS.mkdir(parents=True, exist_ok=True)
SIZE = 1024

img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle([4, 4, SIZE - 5, SIZE - 5], radius=180, fill=(23, 23, 23, 255),
                    outline=(70, 70, 70, 255), width=6)
bolt = [(575, 130), (305, 560), (465, 560), (425, 895), (725, 445), (550, 445)]
d.polygon(bolt, fill=(76, 194, 255, 255))

img.save(ASSETS / "icon.png")
img.save(ASSETS / "icon.ico", sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
print("wrote", ASSETS / "icon.png")
