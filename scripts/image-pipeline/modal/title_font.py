"""OpenType validation and a bounded preview for the isolated CPU worker."""

import base64
import binascii
import io
import subprocess
import unicodedata
from pathlib import Path
from tempfile import TemporaryDirectory

FONT_MAX_BYTES = 512 * 1024
REQUEST_MAX_BYTES = 750 * 1024
TITLE_MAX_CHARS = 200
NAME_MAX_CHARS = 100
FONT_MAGICS = (b"\x00\x01\x00\x00", b"OTTO")
PREVIEW_FONT_SIZE = 32
PREVIEW_PADDING = 12
PREVIEW_COLUMNS = 28
PREVIEW_MAX_EDGE = 1200
SANITIZE_TIMEOUT_SECONDS = 4
BLOCKED_TABLES = {"fvar", "SVG ", "COLR", "CBDT", "sbix"}


def sanitize_font(font_base64: str, title: str) -> dict | None:
    from fontTools.ttLib import TTFont, TTLibError
    from PIL import Image, ImageDraw, ImageFont
    from textwrap import fill

    if not isinstance(font_base64, str) or not isinstance(title, str):
        return None
    if not title.strip() or len(title) > TITLE_MAX_CHARS or len(font_base64) > REQUEST_MAX_BYTES:
        return None
    try:
        raw = base64.b64decode(font_base64, validate=True)
    except (ValueError, binascii.Error):
        return None
    if not raw.startswith(FONT_MAGICS) or len(raw) > FONT_MAX_BYTES:
        return None

    with TemporaryDirectory() as directory:
        original = Path(directory) / "source"
        output = Path(directory) / "sanitized"
        original.write_bytes(raw)
        try:
            result = subprocess.run(
                ["ots-sanitize", str(original), str(output)],
                check=False,
                timeout=SANITIZE_TIMEOUT_SECONDS,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        except subprocess.TimeoutExpired:
            return None
        if result.returncode or not output.exists() or output.stat().st_size > FONT_MAX_BYTES:
            return None
        clean = output.read_bytes()

    if not clean.startswith(FONT_MAGICS):
        return None
    try:
        with TTFont(io.BytesIO(clean)) as font:
            if not {"OS/2", "cmap", "name"}.issubset(font.keys()) or BLOCKED_TABLES.intersection(font.keys()):
                return None
            # Require unrestricted embedding and reject symbol/specimen fonts with missing glyphs.
            if font["OS/2"].fsType != 0:
                return None
            weight = font["OS/2"].usWeightClass
            name = font["name"].getBestFamilyName()
            cmap = font.getBestCmap() or {}
            display_chars = [char for char in title if not char.isspace() and unicodedata.category(char) != "Cf"]
            if not name or len(name) > NAME_MAX_CHARS or not 1 <= weight <= 1000 or any(
                cmap.get(ord(char), ".notdef") == ".notdef" for char in display_chars
            ):
                return None

        sample = fill(title, width=PREVIEW_COLUMNS)
        face = ImageFont.truetype(io.BytesIO(clean), PREVIEW_FONT_SIZE)
        canvas = Image.new("RGB", (1, 1))
        measure = ImageDraw.Draw(canvas)
        left, top, right, bottom = measure.multiline_textbbox((0, 0), sample, font=face)
        width = right - left + 2 * PREVIEW_PADDING
        height = bottom - top + 2 * PREVIEW_PADDING
        if not (2 * PREVIEW_PADDING < width <= PREVIEW_MAX_EDGE and 2 * PREVIEW_PADDING < height <= PREVIEW_MAX_EDGE):
            return None
        canvas = Image.new("RGB", (width, height), "white")
        ImageDraw.Draw(canvas).multiline_text((PREVIEW_PADDING - left, PREVIEW_PADDING - top), sample, font=face, fill="black")
        preview = io.BytesIO()
        canvas.save(preview, format="PNG")
        return {
            "font": base64.b64encode(clean).decode("ascii"),
            "preview": base64.b64encode(preview.getvalue()).decode("ascii"),
            "name": name,
            "weight": weight,
        }
    except (TTLibError, ValueError, OSError, KeyError, OverflowError):
        return None
