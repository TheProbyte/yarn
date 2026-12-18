"""Inline all game assets so the WebView needs no file or network access."""
from base64 import b64encode
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[1] / 'game'
html = (root / 'index.html').read_text(encoding='utf-8')
for src in re.findall(r'<script src="([^"]+)"></script>', html):
    source = (root / src).read_text(encoding='utf-8')
    html = html.replace(f'<script src="{src}"></script>', f'<script>{source}</script>')
for font in re.findall(r'url\((fonts/[^)]+)\)', html):
    data = b64encode((root / font).read_bytes()).decode('ascii')
    html = html.replace(font, f'data:font/woff2;base64,{data}')
Path(sys.argv[1]).write_text(html, encoding='utf-8')
