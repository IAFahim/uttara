import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

ROOT = Path(sys.argv[1]).resolve()
PREFIX = '/uttara/'
ORIGIN = 'https://iafahim.github.io'

def asset(doc, href):
    parsed = urlsplit(href)
    if parsed.scheme or parsed.netloc or not parsed.path:
        return
    path = unquote(urlsplit(urljoin(ORIGIN + PREFIX + doc.relative_to(ROOT).as_posix(), href)).path)
    if not path.startswith(PREFIX):
        raise ValueError(f'{doc.name}: asset escapes the GitHub project path: {href}')
    target = (ROOT / path[len(PREFIX):]).resolve()
    if not target.is_relative_to(ROOT):
        raise ValueError(f'{doc.name}: escaped public folder: {href}')
    if target.is_dir():
        target /= 'index.html'
    if not target.is_file():
        raise ValueError(f'{doc.name}: missing public asset: {href}')

class Links(HTMLParser):
    def __init__(self, doc):
        super().__init__()
        self.doc = doc
    def handle_starttag(self, tag, attrs):
        for name, val in attrs:
            if name in ('href', 'src', 'poster') and val:
                asset(self.doc, val)

for doc in ROOT.rglob('*'):
    if doc.is_symlink():
        raise ValueError('No symlinks in Pages artifact')
    if doc.suffix == '.html':
        Links(doc).feed(doc.read_text(encoding='utf-8'))
    if doc.suffix == '.js':
        for href in re.findall(r"""(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.[^'"]+)['"]""", doc.read_text(encoding='utf-8')):
            asset(doc, href)

for name in ['index.html', 'data/world.json', 'data/street-evidence.json', 'data/block-audit.json',
             'landmark-study/index.html', 'uu-study/index.html', 'build.json']:
    if not (ROOT / name).is_file():
        raise ValueError('Missing required artifact: ' + name)
if not re.fullmatch('[a-f0-9]{40}', json.loads((ROOT / 'build.json').read_text())['source']):
    raise ValueError('Invalid Pages source stamp')
if {p.name for p in (ROOT / 'textures').glob('*.png')} != {'base.png', 'emission.png', 'attributes.png'}:
    raise ValueError('Publication must contain the three original texture names')
print('PASS static assets under the /uttara/ GitHub Pages project and original texture envelope')
