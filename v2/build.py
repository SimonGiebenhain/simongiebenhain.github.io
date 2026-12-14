import json
"""Build v2/index.html from _data/publist.yml + the extras below.  Run: python v2/build.py"""
import html, re, pathlib, yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
pubs = yaml.safe_load((ROOT / "_data/publist.yml").read_text())

# venue + extra links per paper (keyed by a title prefix). None venue -> placeholder.
EXTRA = {
    "Video Diffusion Avatars": ("Preprint 2026", [("arXiv", "https://arxiv.org/abs/2610.23772"), ("Code", "https://github.com/SimonGiebenhain/video-diffusion-avatars/"), ("Video", "https://youtu.be/llai-LGR6DI")]),
    "Pix2NPHM": ("ECCV 2026", [("Code", "https://github.com/SimonGiebenhain/Pix2NPHM")]),
    "FlexAvatar": ("CVPR 2026", [("Code", "https://github.com/tobias-kirschstein/flexavatar")]),
    "Pixel3DMM": ("ICLR 2026", [("Code", "https://github.com/SimonGiebenhain/pixel3dmm")]),
    "BecomingLit": ("NeurIPS 2025", [("Code", "https://github.com/jonathsch/becominglit")]),
    "NPGA": ("SIGGRAPH Asia 2024", []),
    "GGHead": ("SIGGRAPH Asia 2024", [("Code", "https://github.com/tobias-kirschstein/gghead")]),
    "MonoNPHM": ("CVPR 2024 · Highlight", [("Code", "https://github.com/SimonGiebenhain/MonoNPHM")]),
    "DiffusionAvatars": ("CVPR 2024", [("Code", "https://github.com/tobias-kirschstein/diffusion-avatars")]),
    "NeRSemble": ("SIGGRAPH 2023 · ACM TOG", [("Code", "https://github.com/tobias-kirschstein/nersemble"), ("Data", "https://github.com/tobias-kirschstein/nersemble-data")]),
    "Learning Neural Parametric": ("CVPR 2023", [("Code + Data", "https://github.com/SimonGiebenhain/NPHM")]),
    "Neural Puppeteer": ("ACCV 2022", [("Project Page", "https://urs-waldmann.github.io/NePu/"), ("Code", "https://github.com/urs-waldmann/NePu/")]),
    "AIR-Nets": ("3DV 2021", [("Code", "https://github.com/SimonGiebenhain/AIR-Nets")]),
    "Radar Ghost": ("RA-L 2021", []),
}
THEMES = {  # P parametric models, R neural rendering, G generative, D capture & data, S 3D shape learning
    "Video Diffusion Avatars": "G,R", "Pix2NPHM": "P,S", "FlexAvatar": "P,G,R", "Pixel3DMM": "P,S",
    "BecomingLit": "R,D", "NPGA": "P,R", "GGHead": "R,G", "MonoNPHM": "P,R", "DiffusionAvatars": "P,R,G",
    "NeRSemble": "R,D", "Learning Neural Parametric": "P,D,S", "Neural Puppeteer": "R,S", "AIR-Nets": "S", "Radar Ghost": "S",
}
TITLE_FIX = {"NPGA: Neural Parametric Gaussian Avata": "NPGA: Neural Parametric Gaussian Avatars",
             "Gghead: Fast and generalizable 3d gaussian heads": "GGHead: Fast and Generalizable 3D Gaussian Heads"}
TYPO = {"hypbrid": "hybrid", "geonmetric": "geometric", "Monoculuar": "Monocular", "geomery": "geometry",
        "prvides": "provides", "compeeling": "compelling", "cononical": "canonical", "movments": "movements",
        "depndent": "dependent", "sillhouettes": "silhouettes", "synthtetic": "synthetic", "autonmous": "autonomous",
        "SChmidt": "Schmidt", "lightning invariant": "lighting invariant", "to approach single": "to single"}


def fix(s):
    s = " ".join(str(s).split())
    for a, b in TYPO.items():
        s = s.replace(a, b)
    return s


def media_size(img):
    """Pixel size of a teaser (video via ffprobe, image via PIL)."""
    path = ROOT / "images/pubpic" / img
    if img.endswith(".mp4"):
        import subprocess
        out = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                                       "stream=width,height", "-of", "csv=p=0", str(path)], text=True)
        return tuple(int(x) for x in out.strip().split(","))
    from PIL import Image
    return Image.open(path).size


_PL = pathlib.Path(__file__).with_name("pub_links.json")
PUB_LINKS = json.loads(_PL.read_text()) if _PL.exists() else []   # arXiv + BibTeX per paper, taken from the project pages


def pub_html(p):
    title = fix(TITLE_FIX.get(p["title"], p["title"]))
    venue, links = next((v for k, v in EXTRA.items() if title.startswith(k)), (None, []))
    if p.get("link", {}).get("url") and p["link"]["display"] == "Project Page":
        links = [("Project Page", p["link"]["url"])] + links
    elif p.get("link", {}).get("url"):
        links = [("Paper", p["link"]["url"])] + links
    authors = fix(p["authors"]).replace("<sup>*</sup>", "*")
    authors = re.sub(r"Simon Giebenhain\*?", lambda m: f"<b>{m.group(0)}</b>", html.escape(authors).replace("&amp;", "&"))
    img = p["image"]
    src = f"../images/pubpic/{img}"
    w, h = media_size(img)
    fit = ""
    if w / h < 1.4:  # square-ish sources: show whole frame in a wide box instead of a tall one
        w, h, fit = 2, 1, " contain"
    if img.endswith(".mp4"):
        poster = f"../images/pubpic/posters/{img[:-4]}.webp"
        media = (f'<div class="media{fit}" data-video style="aspect-ratio:{w}/{h};--pt:{100 * h / w:.2f}%"><img src="{poster}" alt="" loading="lazy">'
                 f'<video muted loop playsinline webkit-playsinline disableremoteplayback preload="metadata" src="{src}"></video><span class="hint">▶</span></div>')
    else:
        media = f'<div class="media{fit}" style="aspect-ratio:{w}/{h};--pt:{100 * h / w:.2f}%"><img src="{src}" alt="" loading="lazy"></div>'
    themes = next((v for k, v in THEMES.items() if title.startswith(k)), "")
    v = f'<div class="venue">{venue}</div>' if venue else '<div class="venue tbd">[venue]</div>'
    meta = next((m for m in PUB_LINKS if title.lower().startswith(m["key"].lower()) or (m["key"] == "NPHM" and title.startswith("Learning Neural Parametric"))), {})
    if meta.get("arxiv") and not any(t == "arXiv" for t, _ in links):
        links.insert(1 if links and links[0][0] == "Project Page" else 0, ("arXiv", meta["arxiv"]))
    links = [(t, u) for t, u in links if not (t == "Paper" and "arxiv.org" in u and any(t2 == "arXiv" for t2, _ in links))]
    lk = "".join(f'<a class="btn" href="{u}">{t}</a>' for t, u in links)
    bib = ""
    if meta.get("bibtex"):
        lk += '<button class="btn bib-btn" type="button" aria-expanded="false">BibTeX</button>'
        bib = f'<div class="bib" hidden><button class="btn bib-copy" type="button">Copy</button><pre>{html.escape(meta["bibtex"].strip())}</pre></div>'
    lead = "1" if re.match(r"\s*Simon Giebenhain", fix(p["authors"])) else "0"   # first or shared-first author
    return f"""
      <article class="pub" data-themes="{themes}" data-lead="{lead}">
        <div class="top">{media}<div class="plinks">{lk}</div></div>
        <div class="txt">
          {v}
          <h4>{html.escape(title)}</h4>
          <p class="authors">{authors}</p>
          <p class="desc">{html.escape(fix(p['description']))}</p>
          {bib}
        </div>
      </article>"""


REPOS = [  # (repo, label, what, stars as of 2026-12-07)
    ("SimonGiebenhain/pixel3dmm", "Pixel3DMM", "Single-image 3D face reconstruction", 547),
    ("SimonGiebenhain/NPHM", "NPHM", "Neural parametric head model + dataset", 287),
    ("SimonGiebenhain/MonoNPHM", "MonoNPHM", "Monocular dynamic head reconstruction", 190),
    ("SimonGiebenhain/video-diffusion-avatars", "Video Diffusion Avatars", "Controllable avatars from VDMs", 73),
    ("SimonGiebenhain/Pix2NPHM", "Pix2NPHM", "Single-image NPHM regression", 72),
    ("SimonGiebenhain/AIR-Nets", "AIR-Nets", "Attention-based implicit shape representation", 34),
]
repo_html = "".join(
    f'<a class="repo" href="https://github.com/{r}"><div class="top"><span class="name">{n}</span>'
    f'<span class="stars" data-repo="{r}">★ {s:,}</span></div></a>'
    for r, n, w, s in REPOS)
total = sum(s for *_, s in REPOS)


for x in json.loads((ROOT / "v2/extra_pubs.json").read_text()):
    i = next(i for i, p in enumerate(pubs) if TITLE_FIX.get(p["title"], p["title"]).startswith(x["after"]))
    pubs.insert(i if x.get("before") else i + 1, x)
    EXTRA[x["title"].split(":")[0].split("?")[0]] = (x["venue"], [("Code", x["code"])] if x.get("code") else [])


SELECTED = ["Video Diffusion Avatars", "Pixel3DMM", "NPGA", "MonoNPHM", "Learning Neural Parametric"]
_sel = [next(p for p in pubs if p["title"].startswith(k)) for k in SELECTED]
pubs = _sel + [p for p in pubs if p not in _sel]
N_LEAD = sum(1 for p in pubs if re.match(r"\s*Simon Giebenhain", fix(p["authors"])))


def zones(pubs):
    """Research is split into art zones (one composition each) grouped by topic."""
    idx = lambda key: next(i for i, p in enumerate(pubs) if p["title"].startswith(key))
    c1, c2, c3 = len(SELECTED), idx("Gghead"), idx("Neural Puppeteer")   # selected | light stage | coordinates | machines
    cuts = [(0, c1), (c1, c2), (c2, c3), (c3, len(pubs))]
    out = []
    for z, (a, e) in enumerate(cuts):
        head = HEAD + BRIEF + FILTER + '<h3 class="sub">Selected work</h3>' if z == 0 else '<h3 class="sub">More publications</h3>' if z == 1 else ""
        out.append(f'<div class="zone" data-comp>{head}' + "".join(pub_html(p) for p in pubs[a:e]) + "</div>")
    return "".join(out)


tpl = (ROOT / "v2/template.html").read_text()
m = re.search(r'(<div class="sec-head"><canvas class="orn banner" data-orn="banner" data-text="Research"[^>]*>.*?</div>)', tpl, re.S)
HEAD = m.group(1)
tpl = tpl.replace(HEAD, "", 1)
m = re.search(r'\s*<div class="card pad brief".*?</div>\s*</div>', tpl, re.S)
BRIEF = m.group(0).replace("{{N_PUBS}}", str(len(pubs))).replace("{{N_LEAD}}", str(N_LEAD)).replace("{{TOTAL_STARS}}", f"{total:,}")
tpl = tpl.replace(m.group(0), "", 1)
m = re.search(r'\s*<div class="pub-filter".*?</div>', tpl, re.S)
FILTER = m.group(0)
tpl = tpl.replace(FILTER, "", 1)
HEAD = re.sub(r'data-sub="[^"]*"', f'data-sub="{len(pubs)} papers · 2021 – 2026"', HEAD)
out = (tpl.replace("{{PUBS}}", zones(pubs))
          .replace("{{REPOS}}", repo_html)
          .replace("{{TOTAL_STARS}}", f"{total:,}"))
(ROOT / "v2/index.html").write_text(out)
# level-2 prototype page: same content, theme streams + bubble layout
l2 = (out.replace("<body>", "<body class=\"l2\">")
         .replace('<script src="art.js"></script>', '<script>window.ART_CONFIG = { cx: 0.84, wScale: 0.36, hScale: 0.85, streams: true };</script>\n  <script src="art.js"></script>')
         .replace("<title>Simon Giebenhain</title>", "<title>Simon Giebenhain (level 2)</title>"))
(ROOT / "v2/level2.html").write_text(l2)
print("wrote v2/index.html,", len(pubs), "pubs,", total, "stars")
