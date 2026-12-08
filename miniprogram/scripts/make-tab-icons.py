"""Generate the tab bar icons (WeChat requires PNG, ≤40 KB, 81×81 recommended).

Run: uv run --with pillow python miniprogram/scripts/make-tab-icons.py
Each icon is drawn at 4× and downsampled for smooth edges; grey = idle, blue = selected.
"""

from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "assets" / "tab"
SIZE, SCALE = 81, 4
COLORS = {"": (138, 148, 166, 255), "-active": (31, 111, 255, 255)}
W = 7 * SCALE  # stroke width


def canvas():
    image = Image.new("RGBA", (SIZE * SCALE, SIZE * SCALE), (0, 0, 0, 0))
    return image, ImageDraw.Draw(image)


def s(value):
    return value * SCALE


def train(color):
    """Taiji: outer ring, S-curve and the two dots."""
    image, d = canvas()
    box = (s(12), s(12), s(69), s(69))
    d.ellipse(box, outline=color, width=W)
    d.pieslice(box, 270, 90, fill=color)  # right half filled
    d.ellipse((s(26), s(12), s(55), s(41)), fill=color)  # upper bulge filled
    d.ellipse((s(26), s(40), s(55), s(69)), fill=(0, 0, 0, 0))  # lower bulge cleared
    d.ellipse((s(36), s(51), s(45), s(60)), fill=color)
    d.ellipse((s(36), s(22), s(45), s(31)), fill=(0, 0, 0, 0))
    d.ellipse(box, outline=color, width=W)
    return image


def records(color):
    """Checklist: three rows of a dot and a line."""
    image, d = canvas()
    for y in (20, 40, 60):
        d.ellipse((s(12), s(y - 5), s(22), s(y + 5)), fill=color)
        d.line((s(31), s(y), s(68), s(y)), fill=color, width=W)
    return image


def mine(color):
    """Person: head and open shoulders."""
    image, d = canvas()
    d.ellipse((s(26), s(9), s(55), s(38)), outline=color, width=W)
    d.arc((s(12), s(45), s(69), s(102)), 200, 340, fill=color, width=W)
    return image


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, draw in {"train": train, "records": records, "mine": mine}.items():
        for suffix, color in COLORS.items():
            icon = draw(color).resize((SIZE, SIZE), Image.LANCZOS)
            path = OUT / f"{name}{suffix}.png"
            icon.save(path, optimize=True)
            print(path.name, path.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
