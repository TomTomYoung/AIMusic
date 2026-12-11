"""Build the standalone recording comparison using only the Python standard library."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
destination = root / 'examples/recorded-bells-audition.zip'
page = (root / 'bells.html').read_text(encoding='utf-8')
nav_start = page.index('<nav>')
page = page[:nav_start] + page[page.index('</nav>', nav_start) + len('</nav>'):]
# Chromium treats local files as distinct origins. Allow local media, style and script.
for directive in ['media-src', 'style-src', 'script-src']:
    page = page.replace(directive + " 'self'", directive + " 'self' file:")

entries = {'bells.html': page.encode()}
for path in [root / 'src/bells.css', root / 'src/bells-preview.js', *sorted((root / 'assets/bells').glob('*'))]:
    entries[path.relative_to(root).as_posix()] = path.read_bytes()
with ZipFile(destination, 'w') as archive:
    for name, data in entries.items():
        archive.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
