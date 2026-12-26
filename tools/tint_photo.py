#!/usr/bin/env python3
"""Prepare a photo for the About page: cut a square, turn it gray, even out the brightness, and tint it with the
site's sea green. The page rounds it. Needs Pillow. From the repository root:
    python3 tools/tint_photo.py photo.jpg assets/people/first-last.jpg LEFT TOP SIZE
"""
import sys
from PIL import Image, ImageOps

DARK, MIDDLE, LIGHT = '#062830', '#4F8089', '#EEF6F5'


def tint(source, left, top, size):
    image = ImageOps.exif_transpose(Image.open(source)).convert('L').crop((left, top, left + size, top + size))
    image = ImageOps.autocontrast(image.resize((min(size, 480),) * 2, Image.LANCZOS), cutoff=1)
    return ImageOps.colorize(image, DARK, LIGHT, MIDDLE)


if __name__ == '__main__':
    tint(sys.argv[1], *map(int, sys.argv[3:6])).save(sys.argv[2], quality=90)
