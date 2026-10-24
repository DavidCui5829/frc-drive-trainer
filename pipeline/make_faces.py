"""Head textures for four AwtyBots teammates standing on the sidelines (assets/faces.jpg).

Each head is a sphere with three.js' default UVs, so its texture is an equirectangular wrap (512 x 256, longitude across,
top of the head at the top): hair colour all round, the face photo blended in at the front (longitude +z, x = 128),
centred just below the equator, with skin colour under the jaw. The four wraps are stacked top to bottom.
Sources: the photos in assets/ (EXIF orientation applied), cropped hairline to chin and cheek to cheek.
    python3 pipeline/make_faces.py
"""
import os
from PIL import Image, ImageOps, ImageDraw, ImageFilter
A = os.path.join(os.path.dirname(__file__), '..', 'assets')
FACES = [  # photo, crop box (x0, y0, x1, y1) after EXIF rotation, hair colour (read off the photo)
    ('IMG_4280.jpg', (316, 365, 901, 1108), (24, 23, 23)),
    ('IMG_9002.JPG', (128, 553, 815, 1404), (62, 42, 33)),
    ('cachedMedia.jpg', (296, 391, 757, 970), (18, 15, 12)),
    ('dd18fac6-608f-4f33-9142-663d68618c48.JPG', (322, 1208, 2170, 2686), (26, 23, 29)),
]
W, H = 512, 256
CX, CY, RX, RY = 128, 140, 86, 96          # face ellipse in the wrap (about +-60 deg of longitude)

def median(im, box):
    c = im.crop(box).resize((24, 24))
    px = sorted((c.getpixel((x, y)) for y in range(24) for x in range(24)), key=lambda q: sum(q))
    return px[len(px) // 2]

def ellipse_mask(w, h, feather):
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).ellipse((feather, feather, w - feather, h - feather), fill=255)
    return m.filter(ImageFilter.GaussianBlur(feather / 2))

atlas = Image.new('RGB', (W, H * len(FACES)))
for i, (name, (x0, y0, x1, y1), hair) in enumerate(FACES):
    im = ImageOps.exif_transpose(Image.open(os.path.join(A, name))).convert('RGB')
    # brighten dim photos (one is an event photo) so the faces read alike on the field
    face = im.crop((x0, y0, x1, y1))
    if sum(ImageOps.grayscale(face).resize((16, 16)).getpixel((x, y)) for y in range(16) for x in range(16)) / 256 < 110:
        face = ImageOps.autocontrast(face, cutoff=1)
    face = face.resize((2 * RX, 2 * RY), Image.LANCZOS)
    skin = median(face, (int(RX * .40), int(RY * 1.10), int(RX * .70), int(RY * 1.40)))   # left cheek
    tex = Image.new('RGB', (W, H), hair)
    # skin under the jaw and ears, blended so it reads as neck rather than a ring
    sk = Image.new('RGB', (W, H), skin)
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).ellipse((CX - RX + 4, CY + 20, CX + RX - 4, CY + RY + 22), fill=255)
    tex.paste(sk, (0, 0), m.filter(ImageFilter.GaussianBlur(14)))
    tex.paste(face, (CX - RX, CY - RY), ellipse_mask(2 * RX, 2 * RY, 10))
    atlas.paste(tex, (0, i * H))
    print(name, 'skin', skin, 'hair', hair)
atlas.save(os.path.join(A, 'faces.jpg'), quality=86)
print('assets/faces.jpg', atlas.size)
