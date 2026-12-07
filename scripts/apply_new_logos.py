#!/usr/bin/env python3
"""
Applies the new LADIDA (#fffacd Lemon Chiffon & #b81104 Milano Red) logo assets
to public/, ios/, and android/ using built-in macOS sips + Python stdlib.
Run from /Users/fredmax/Desktop/CODE/LADIDA:
  python3 scripts/apply_new_logos.py
"""
import os
import shutil
import subprocess
import struct
import zlib

UPLOADS = '/Users/fredmax/.gemini/antigravity/brain/554ed052-18ed-48da-804d-2d99c1721371/.user_uploaded'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SRC = {
    'cream_mascot': os.path.join(UPLOADS, 'media_1796623864291_73239975.png'),
    'cream_wordmark': os.path.join(UPLOADS, 'media_1796623864291_c099eb62.png'),
    'cream_full': os.path.join(UPLOADS, 'media_1796623864292_4da8ec0c.png'),
    'red_full': os.path.join(UPLOADS, 'media_1796623864295_cb310aa6.png'),
    'red_mascot': os.path.join(UPLOADS, 'media_1796623864298_05af3d7d.png'),
}

def sips_resize(src, dst, max_dim=None, w=None, h=None):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    cmd = ['sips']
    if max_dim is not None:
        cmd += ['-Z', str(max_dim)]
    elif w is not None and h is not None:
        cmd += ['-z', str(h), str(w)]
    cmd += [src, '--out', dst]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL)

def write_ico(png_paths_and_sizes, out_path):
    entries = bytearray()
    data_blob = bytearray()
    offset = 6 + 16 * len(png_paths_and_sizes)
    for size, p in png_paths_and_sizes:
        with open(p, 'rb') as f:
            b = f.read()
        dim = size if size < 256 else 0
        entries.extend(struct.pack('<BBBBHHII', dim, dim, 0, 0, 1, 32, len(b), offset + len(data_blob)))
        data_blob.extend(b)
    header = struct.pack('<HHH', 0, 1, len(png_paths_and_sizes))
    with open(out_path, 'wb') as f:
        f.write(header + entries + data_blob)

def main():
    # 1. Dark mode horizontal logos (#fffacd Lemon Chiffon)
    for rel in [
        'public/logo-dark.png',
        'public/logo.png',
        'public/logo-web.png',
        'public/mobile-logo.png',
        'public/brand-logo-dark.png',
        'public/brand-logo-dark-full.png',
        'ios/App/App/Assets.xcassets/LaunchLogo.imageset/launch-logo.png',
    ]:
        sips_resize(SRC['cream_full'], os.path.join(ROOT, rel), max_dim=1024)
        print('Updated', rel)

    # 2. Light mode horizontal logos (#b81104 Milano Red)
    for rel in [
        'public/logo-light.png',
        'public/brand-logo-light.png',
        'public/brand-logo-light-full.png',
    ]:
        sips_resize(SRC['red_full'], os.path.join(ROOT, rel), max_dim=1024)
        print('Updated', rel)

    # 3. Icons & Intro Screen assets
    sips_resize(SRC['cream_mascot'], os.path.join(ROOT, 'public/logo-icon-dark.png'), max_dim=548)
    sips_resize(SRC['cream_mascot'], os.path.join(ROOT, 'public/intro_drum.png'), max_dim=544)
    sips_resize(SRC['cream_wordmark'], os.path.join(ROOT, 'public/intro_sound.png'), max_dim=566)
    sips_resize(SRC['red_mascot'], os.path.join(ROOT, 'public/logo-icon-light.png'), max_dim=548)
    print('Updated intro and icon assets')

    # 4. Favicons & App Icons (using Milano Red mascot)
    sips_resize(SRC['red_mascot'], os.path.join(ROOT, 'public/favicon-source.png'), w=1024, h=1024)
    sips_resize(SRC['red_mascot'], os.path.join(ROOT, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'), w=1024, h=1024)
    sips_resize(SRC['red_mascot'], os.path.join(ROOT, 'public/apple-touch-icon.png'), w=180, h=180)
    sips_resize(SRC['red_mascot'], os.path.join(ROOT, 'public/android-chrome-192x192.png'), w=192, h=192)
    sips_resize(SRC['red_mascot'], os.path.join(ROOT, 'public/android-chrome-512x512.png'), w=512, h=512)

    fav32 = os.path.join(ROOT, 'public/favicon-32x32.png')
    fav16 = os.path.join(ROOT, 'public/favicon-16x16.png')
    sips_resize(SRC['red_mascot'], fav32, w=32, h=32)
    sips_resize(SRC['red_mascot'], fav16, w=16, h=16)
    write_ico([(16, fav16), (32, fav32)], os.path.join(ROOT, 'public/favicon.ico'))
    print('Updated favicons and PWA icons')

    # 5. Android mipmaps
    for dir_rel, sz in [
        ('android/app/src/main/res/mipmap-mdpi', 48),
        ('android/app/src/main/res/mipmap-hdpi', 72),
        ('android/app/src/main/res/mipmap-xhdpi', 96),
        ('android/app/src/main/res/mipmap-xxhdpi', 144),
        ('android/app/src/main/res/mipmap-xxxhdpi', 192),
    ]:
        d = os.path.join(ROOT, dir_rel)
        if os.path.exists(d):
            for name in ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']:
                sips_resize(SRC['red_mascot'], os.path.join(d, name), w=sz, h=sz)
            print('Updated Android mipmaps in', dir_rel)

    print('All LADIDA logos and icons applied successfully!')

if __name__ == '__main__':
    main()
