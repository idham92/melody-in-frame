#!/usr/bin/env python3
"""Frame the SYMPHONY Prelude "Your Melody" capture for the make.fun entry.

Reads capture.png (a screenshot of the Your Melody section) and
MELODY.json (the eight notes and the Melody No), and writes melody.png:
a 1024x1024 presentation card with the capture framed on a quiet staff,
the eight notes set large beneath it, and the Prelude Pass number where
a judge can read it at a glance. Nothing in the capture itself is
altered; the frame, captions and staff are drawn around it.
"""

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
SIZE = 1024

INK = (16, 20, 38)          # deep navy background
PANEL = (24, 30, 54)        # card panel
GOLD = (212, 175, 105)      # frame and accents
PAPER = (240, 236, 224)     # primary text
MUTED = (150, 158, 182)     # secondary text
STAFF = (52, 60, 92)        # staff lines


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    candidates = (
        ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]
        if bold
        else ["/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
    )
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def fit_font(draw: ImageDraw.ImageDraw, text: str, start: int, max_width: int, bold: bool = True):
    """Largest bold size at or under `start` whose text fits max_width."""
    size = start
    while size > 12:
        fnt = font(size, bold=bold)
        box = draw.textbbox((0, 0), text, font=fnt)
        if box[2] - box[0] <= max_width:
            return fnt
        size -= 2
    return font(12, bold=bold)


def centered(draw: ImageDraw.ImageDraw, y: int, text: str, fnt, fill) -> None:
    box = draw.textbbox((0, 0), text, font=fnt)
    x = (SIZE - (box[2] - box[0])) // 2
    draw.text((x, y), text, font=fnt, fill=fill)


def draw_staff(draw: ImageDraw.ImageDraw, top: int, bottom: int) -> None:
    # Five-line staves drifting across the background, kept faint so the
    # capture and the notes stay the brightest things on the card.
    y = top
    while y < bottom:
        for i in range(5):
            draw.line([(48, y + i * 9), (SIZE - 48, y + i * 9)], fill=STAFF, width=1)
        y += 128


def fit_capture(capture: Image.Image, box_w: int, box_h: int) -> Image.Image:
    scale = min(box_w / capture.width, box_h / capture.height)
    new_size = (max(1, int(capture.width * scale)), max(1, int(capture.height * scale)))
    return capture.resize(new_size, Image.LANCZOS)


def main() -> None:
    record = json.loads((HERE / "MELODY.json").read_text())
    capture = Image.open(HERE / "capture.png").convert("RGB")

    canvas = Image.new("RGB", (SIZE, SIZE), INK)
    draw = ImageDraw.Draw(canvas)
    draw_staff(draw, 150, SIZE - 60)

    # Double gold frame around the whole card.
    draw.rectangle([18, 18, SIZE - 19, SIZE - 19], outline=GOLD, width=3)
    draw.rectangle([30, 30, SIZE - 31, SIZE - 31], outline=GOLD, width=1)

    centered(draw, 58, "SYMPHONY PRELUDE", font(30, bold=True), GOLD)
    centered(draw, 102, "Your Melody", font(54, bold=True), PAPER)

    # The capture, framed: panel, gold keyline, then the screenshot itself.
    card_x0, card_y0, card_x1, card_y1 = 72, 196, SIZE - 72, 640
    draw.rounded_rectangle([card_x0, card_y0, card_x1, card_y1], radius=18, fill=PANEL)
    fitted = fit_capture(capture, card_x1 - card_x0 - 32, card_y1 - card_y0 - 32)
    px = card_x0 + (card_x1 - card_x0 - fitted.width) // 2
    py = card_y0 + (card_y1 - card_y0 - fitted.height) // 2
    canvas.paste(fitted, (px, py))
    draw.rounded_rectangle(
        [px - 2, py - 2, px + fitted.width + 1, py + fitted.height + 1],
        radius=10,
        outline=GOLD,
        width=2,
    )

    # The eight notes, large enough to read across a judging pair, sized
    # to fit the card's inner width so no note is ever clipped.
    notes_line = "  ·  ".join(record["notes"])
    centered(draw, 684, notes_line, fit_font(draw, notes_line, 52, SIZE - 120), PAPER)

    centered(
        draw,
        772,
        f"Melody No {record['melodyNo']}  ·  Prelude Pass",
        font(40, bold=True),
        GOLD,
    )
    centered(draw, 836, f"Binance Agent ID: {record['agentId']}", font(30), MUTED)
    centered(draw, 916, "eight notes, one prelude", font(24), MUTED)

    out = HERE / "melody.png"
    canvas.save(out, "PNG", optimize=True)
    print(f"wrote {out} ({out.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
