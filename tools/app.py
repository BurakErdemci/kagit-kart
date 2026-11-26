"""Build the offline app bundle into app-www/ for the Capacitor iOS shell (webDir 'app-www').

Same wrapper as tools/pages.py, but three.js is vendored from a local npm unpack instead of the
jsDelivr CDN, so the game boots with no network. The addon list is computed by scanning src/.
The three dir defaults to ~/.cache/kagit-kart/three-0.186.0 (override: env KK_THREE_DIR).

Usage: python3 tools/app.py
"""
import os
import re
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from serve import HEAD, ROOT, TAIL  # noqa: E402

OUT = os.path.join(ROOT, 'app-www')
THREE_DIR = os.environ.get('KK_THREE_DIR') or os.path.join(
    os.path.expanduser('~'), '.cache', 'kagit-kart', 'three-0.186.0')
CDN_MAIN = 'https://cdn.jsdelivr.net/npm/three@0.186.0/build/three.module.js'
CDN_ADDONS = 'https://cdn.jsdelivr.net/npm/three@0.186.0/examples/jsm/'
LOCAL_MAIN = './vendor/three/three.module.js'
LOCAL_ADDONS = './vendor/three/addons/'

REL_IMPORT = re.compile(r"""(?:from|import)\s*['"](\.{1,2}/[^'"]+)['"]""")
ADDON_IMPORT = re.compile(r"""['"]three/addons/([^'"]+)['"]""")


def die(msg):
    print('app.py: ' + msg, file=sys.stderr)
    sys.exit(1)


def find_addons():
    found = set()
    for d, _, files in os.walk(os.path.join(ROOT, 'src')):
        for n in files:
            if n.endswith(('.js', '.mjs')):
                with open(os.path.join(d, n), encoding='utf-8') as f:
                    found.update(ADDON_IMPORT.findall(f.read()))
    return sorted(found)


def copy_with_deps(src, dst):
    """Copy src to dst, then every relative import (transitively), keeping relative layout."""
    todo = [(src, dst)]
    seen = set()
    while todo:
        s, d = todo.pop()
        if s in seen:
            continue
        seen.add(s)
        if not os.path.isfile(s):
            die('three file not found: %s (three dir: %s)' % (s, THREE_DIR))
        os.makedirs(os.path.dirname(d), exist_ok=True)
        shutil.copyfile(s, d)
        with open(s, encoding='utf-8') as f:
            text = f.read()
        for rel in REL_IMPORT.findall(text):
            todo.append((os.path.normpath(os.path.join(os.path.dirname(s), rel)),
                         os.path.normpath(os.path.join(os.path.dirname(d), rel))))


def main():
    if not os.path.isfile(os.path.join(THREE_DIR, 'build', 'three.module.js')):
        die('three dir not found or incomplete: looked for %s (set KK_THREE_DIR)'
            % os.path.join(THREE_DIR, 'build', 'three.module.js'))
    with open(os.path.join(ROOT, 'index.html'), encoding='utf-8') as f:
        body = f.read()
    for url in (CDN_MAIN, CDN_ADDONS):
        if url not in body:
            die('CDN URL not found in index.html (three upgraded?): ' + url)
    body = body.replace(CDN_MAIN, LOCAL_MAIN).replace(CDN_ADDONS, LOCAL_ADDONS)

    shutil.rmtree(OUT, ignore_errors=True)
    shutil.copytree(os.path.join(ROOT, 'src'), os.path.join(OUT, 'src'))
    vendor = os.path.join(OUT, 'vendor', 'three')
    copy_with_deps(os.path.join(THREE_DIR, 'build', 'three.module.js'),
                   os.path.join(vendor, 'three.module.js'))
    for a in find_addons():
        copy_with_deps(os.path.join(THREE_DIR, 'examples', 'jsm', a),
                       os.path.join(vendor, 'addons', a))

    page = os.path.join(OUT, 'index.html')
    with open(page, 'w', encoding='utf-8', newline='\n') as f:
        f.write(HEAD + body + TAIL)
    with open(page, encoding='utf-8') as f:
        if 'cdn.jsdelivr.net' in f.read():
            die('cdn.jsdelivr.net still present in ' + page)


if __name__ == '__main__':
    main()
