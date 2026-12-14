"""Write a self-contained copy of the page: index.html at the top level, media underneath it.

Safari refuses to load files from a parent folder when a page is opened straight from disk, so the
exported page must not use '../' paths. This is also the layout the live site will have.

    python v2/export.py <out_dir>
"""
import pathlib, re, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
out = pathlib.Path(sys.argv[1]).resolve()
out.mkdir(parents=True, exist_ok=True)
html = (ROOT / "v2/index.html").read_text()
refs = sorted(set(re.findall(r'\.\./((?:images|docs)/[^"\' )]+)', html)))
(out / "index.html").write_text(html.replace("../images/", "images/").replace("../docs/", "docs/"))
for f in ("style.css", "art.js", "docart.js", "serve.py", "start.command"):
    shutil.copy2(ROOT / "v2" / f, out / f)
for r in refs:
    (out / r).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ROOT / r, out / r)
left = re.findall(r'\.\./', (out / "index.html").read_text())
print(f"exported {len(refs)} media files to {out}; parent-folder paths left: {len(left)}")
