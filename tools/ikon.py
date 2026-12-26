# Uygulama simgeleri: saydam zeminde Popeye + altın yığını -> android-res/mipmap-*, assets/icon.png, assets/icon-512.png
# Kullanım: python3 tools/ikon.py
from PIL import Image, ImageDraw
import os
ROOT = os.path.join(os.path.dirname(__file__), '..')
src = Image.open(os.path.join(ROOT, 'assets/src/hero.png')).convert('RGBA')
cw, ch = src.width / 4, src.height / 3
cell = src.crop((round(3 * cw), round(2 * ch), round(4 * cw), round(3 * ch)))  # kare 11: kol kası (kazandı)
hero = cell.crop(cell.split()[3].point(lambda v: 255 if v > 24 else 0).getbbox())

items = Image.open(os.path.join(ROOT, 'assets/src/items.png')).convert('RGBA')
iw, ih = items.width / 4, items.height / 3
cc = items.crop((round(3 * iw), round(2 * ih), round(4 * iw), round(3 * ih)))  # kare 11: altın para
coin = cc.crop(cc.split()[3].point(lambda v: 255 if v > 24 else 0).getbbox())

def coins(w):
    # üç altından küçük yığın
    im = Image.new('RGBA', (w, w))
    for (x, y, k, rot) in ((0.02, 0.38, 0.56, 12), (0.42, 0.40, 0.56, -10), (0.2, 0.02, 0.62, 0)):
        c = coin.resize((round(w * k), round(w * k * coin.height / coin.width)), Image.LANCZOS).rotate(rot, expand=True, resample=Image.BICUBIC)
        im.alpha_composite(c, (round(w * x), round(w * y)))
    return im.crop(im.getbbox())

def art(size=1024):
    im = Image.new('RGBA', (size, size))
    s = size / 1024
    k = 900 * s / max(hero.size)
    hh = hero.resize((round(hero.width * k), round(hero.height * k)), Image.LANCZOS)
    im.alpha_composite(hh, (round(40 * s), round(1000 * s - hh.height)))
    b = coins(round(560 * s))
    im.alpha_composite(b, (round(470 * s), round(1010 * s - b.height)))
    return im.crop(im.getbbox())

base = art()
def fit(size, fill):
    im = Image.new('RGBA', (size, size))
    k = fill * size / max(base.size)
    c = base.resize((round(base.width * k), round(base.height * k)), Image.LANCZOS)
    im.alpha_composite(c, ((size - c.width) // 2, (size - c.height) // 2))
    return im

dens = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
for dn, sz in dens.items():
    out = os.path.join(ROOT, 'android-res', 'mipmap-' + dn)
    os.makedirs(out, exist_ok=True)
    fit(sz, 0.96).save(os.path.join(out, 'ic_launcher.png'))
    fit(sz, 0.96).save(os.path.join(out, 'ic_launcher_round.png'))
    fs = sz * 108 // 48  # uyarlanabilir simge ön katmanı (güvenli alan %66)
    fit(fs, 0.64).save(os.path.join(out, 'ic_launcher_foreground.png'))
os.makedirs(os.path.join(ROOT, 'android-res/values'), exist_ok=True)
open(os.path.join(ROOT, 'android-res/values/ic_launcher_background.xml'), 'w').write(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#00000000</color>\n</resources>\n')
fit(192, 0.96).save(os.path.join(ROOT, 'assets/icon.png'))
fit(512, 0.96).save(os.path.join(ROOT, 'assets/icon-512.png'))
print('ok')
