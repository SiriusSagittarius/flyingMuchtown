#!/usr/bin/env python3
"""
Erzeugt Variante B (echtes NRW-Geobasis-Korridor-Streaming Much -> Overath) unter:
  assets/tracks/much_overath_nrw/
    manifest.json
    chunk_00.json ... chunk_11.json   (DGM1 8m-Raster, echte LoD2-Gebäude, echte DOM1-DGM1-Bäume)
    dop_00.jpg   ... dop_11.jpg       (echtes Geobasis-NRW-Luftbild je Abschnitt)

Quellen: OpenGeodata.NRW (DGM1, DOM1, LoD2-GML) & WMS nw_dop_rgb, Lizenz dl-de/zero-2-0.
Nutzt %TEMP%/rod_nrw_cache und parallele Downloads für zügige Ausführung.
"""
import base64
from concurrent.futures import ThreadPoolExecutor
import io
import json
import math
import os
import sys
import tempfile
import time
import urllib.request
import xml.etree.ElementTree as ET

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

Image.MAX_IMAGE_PIXELS = None

UA = "flying-much-nrw-corridor/1.0"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE_TRACK = os.path.join(ROOT, "assets", "tracks", "much_overath.json")
OUT_DIR = os.path.join(ROOT, "assets", "tracks", "much_overath_nrw")
CACHE = os.path.join(tempfile.gettempdir(), "rod_nrw_cache")

OGD = "https://www.opengeodata.nrw.de/produkte/geobasis/"
SRC = {
    "lod2": OGD + "3dg/lod2_gml/lod2_gml/",
    "dgm1": OGD + "hm/dgm1_tiff/dgm1_tiff/",
    "dom1": OGD + "hm/dom1_tiff/dom1_tiff/",
}
WMS_DOP = "https://www.wms.nrw.de/geobasis/wms_nw_dop"
NS = {"bldg": "http://www.opengis.net/citygml/building/1.0", "gml": "http://www.opengis.net/gml"}

MUCH_CENTER = (50.904981, 7.402773)
CORRIDOR_R = 380.0
DEM_STEP = 8.0          # DGM1 im 8m-Raster je Abschnitt (als Uint16 base64)
TERRAIN_SNAP = 16.0     # Luftbild-/Chunk-Rand auf globale 16m-Linien einrasten
NUM_CHUNKS = 12


def log(*a):
    print(*a, flush=True)


def http_get(url, timeout=180):
    wait = 2.0
    for att in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception:
            if att == 3:
                raise
            time.sleep(wait)
            wait *= 2


def cached(url, name=None):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name or url.rsplit("/", 1)[-1])
    if not os.path.exists(path):
        data = http_get(url)
        tmp = f"{path}.{os.getpid()}.part"
        with open(tmp, "wb") as f:
            f.write(data)
        try:
            os.replace(tmp, path)
        except FileExistsError:
            os.remove(tmp)
    return path


def utm32(lat, lon):
    a = 6378137.0
    f = 1.0 / 298.257222101
    e2 = f * (2.0 - f)
    k0 = 0.9996
    lon0 = math.radians(9.0)
    phi, lam = math.radians(lat), math.radians(lon)
    ep2 = e2 / (1.0 - e2)
    N = a / math.sqrt(1.0 - e2 * math.sin(phi) ** 2)
    T = math.tan(phi) ** 2
    C = ep2 * math.cos(phi) ** 2
    A = math.cos(phi) * (lam - lon0)
    M = a * (
        (1.0 - e2 / 4.0 - 3.0 * e2 ** 2 / 64.0 - 5.0 * e2 ** 3 / 256.0) * phi
        - (3.0 * e2 / 8.0 + 3.0 * e2 ** 2 / 32.0 + 45.0 * e2 ** 3 / 1024.0) * math.sin(2.0 * phi)
        + (15.0 * e2 ** 2 / 256.0 + 45.0 * e2 ** 3 / 1024.0) * math.sin(4.0 * phi)
        - (35.0 * e2 ** 3 / 3072.0) * math.sin(6.0 * phi)
    )
    E = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120) + 500000.0
    Nn = k0 * (M + N * math.tan(phi) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720))
    return E, Nn


def index_files(kind):
    raw = http_get(SRC[kind] + "index.json", timeout=120).decode("utf-8")
    data = json.loads(raw)
    return [f["name"] for ds in data.get("datasets", []) for f in ds.get("files", [])]


def pick_tile(files, ex, ny):
    key = f"_32_{ex}_{ny}_1_"
    cand = sorted(n for n in files if key in n)
    return cand[-1] if cand else None


class Mosaic:
    """1-m-Raster über alle Korridor-Kacheln (parallel geladen)."""

    def __init__(self, kind, tiles):
        files = index_files(kind)
        urls = [(ex, ny, SRC[kind] + name) for ex, ny in tiles if (name := pick_tile(files, ex, ny))]
        log(f"Lade {len(urls)} {kind.upper()}-Kacheln...")
        with ThreadPoolExecutor(max_workers=6) as pool:
            paths = list(pool.map(lambda u: (u[0], u[1], cached(u[2])), urls))
        exs = [t[0] for t in tiles]
        nys = [t[1] for t in tiles]
        self.e_min = min(exs) * 1000
        self.n_max = (max(nys) + 1) * 1000
        w = (max(exs) - min(exs) + 1) * 1000
        h = (max(nys) - min(nys) + 1) * 1000
        self.a = np.full((h, w), np.nan, dtype=np.float32)
        for ex, ny, p in paths:
            im = Image.open(p)
            x0, y0 = im.tag_v2[33922][3], im.tag_v2[33922][4]
            arr = np.array(im, dtype=np.float32)
            arr[arr < -1000] = np.nan
            c, r = int(round(x0 - self.e_min)), int(round(self.n_max - y0))
            self.a[r:r + arr.shape[0], c:c + arr.shape[1]] = arr
        if np.isnan(self.a).any():
            self.a[np.isnan(self.a)] = np.nanmean(self.a)

    def sample(self, E, N):
        c = E - self.e_min - 0.5
        r = self.n_max - N - 0.5
        c0 = np.clip(np.floor(c).astype(int), 0, self.a.shape[1] - 2)
        r0 = np.clip(np.floor(r).astype(int), 0, self.a.shape[0] - 2)
        fc = np.clip(c - c0, 0, 1)
        fr = np.clip(r - r0, 0, 1)
        a = self.a
        return (
            (a[r0, c0] * (1 - fc) + a[r0, c0 + 1] * fc) * (1 - fr)
            + (a[r0 + 1, c0] * (1 - fc) + a[r0 + 1, c0 + 1] * fc) * fr
        )


def parse_all_lod2(tiles, E0, N0, base):
    files = index_files("lod2")
    urls = [SRC["lod2"] + name for ex, ny in tiles if (name := pick_tile(files, ex, ny))]
    log(f"Lade {len(urls)} LoD2-Kacheln...")
    with ThreadPoolExecutor(max_workers=6) as pool:
        paths = list(pool.map(cached, urls))

    out = []
    seen_ids = set()
    tag_b = "{%s}Building" % NS["bldg"]
    for path in paths:
        log("  parse", os.path.basename(path))
        for _, el in ET.iterparse(path, events=("end",)):
            if el.tag != tag_b:
                continue
            bid = el.get("{%s}id" % NS["gml"], "")
            if bid and bid in seen_ids:
                el.clear()
                continue
            fn = el.findtext("bldg:function", default="", namespaces=NS)
            rt = el.findtext("bldg:roofType", default="", namespaces=NS)
            b = {"id": bid, "fn": fn, "rt": int(rt) if rt.isdigit() else 0, "g": [], "r": [], "w": []}
            ys = []
            for kind, key in (("RoofSurface", "r"), ("WallSurface", "w"), ("GroundSurface", "g")):
                for surf in el.iter("{%s}%s" % (NS["bldg"], kind)):
                    for pl in surf.iter("{%s}posList" % NS["gml"]):
                        v = np.array(pl.text.split(), dtype=np.float64).reshape(-1, 3)
                        if len(v) > 1 and np.allclose(v[0], v[-1]):
                            v = v[:-1]
                        if len(v) < 3:
                            continue
                        x = v[:, 0] - E0
                        y = v[:, 2] - base
                        z = -(v[:, 1] - N0)
                        ys.extend(y.tolist())
                        if key == "g":
                            b["g"].append([round(float(t), 2) for p in zip(x, z) for t in p])
                        else:
                            b[key].append([round(float(t), 2) for p in zip(x, y, z) for t in p])
            el.clear()
            if not b["g"] or not ys:
                continue
            if bid:
                seen_ids.add(bid)
            gx = b["g"][0][0::2]
            gz = b["g"][0][1::2]
            b["cx"] = sum(gx) / len(gx)
            b["cz"] = sum(gz) / len(gz)
            b["y0"] = round(min(ys), 2)
            b["y1"] = round(max(ys), 2)
            out.append(b)
    return out


def fetch_dop_rect(E0, N0, bx0, bx1, bz0, bz1, path):
    """Lädt echtes NRW-Luftbild exakt für [bx0..bx1] x [bz0..bz1] (~0,7m/px, max 2048px)."""
    w_m = bx1 - bx0
    h_m = bz1 - bz0
    scale = min(2048.0 / max(w_m, h_m), 1.6)
    pw = max(256, int(round(w_m * scale)))
    ph = max(256, int(round(h_m * scale)))
    e_min, e_max = E0 + bx0, E0 + bx1
    n_min, n_max = N0 - bz1, N0 - bz0
    url = (
        f"{WMS_DOP}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=nw_dop_rgb&STYLES="
        f"&CRS=EPSG:25832&BBOX={e_min:.2f},{n_min:.2f},{e_max:.2f},{n_max:.2f}"
        f"&WIDTH={pw}&HEIGHT={ph}&FORMAT=image/jpeg"
    )
    im = Image.open(io.BytesIO(http_get(url, timeout=120))).convert("RGB")
    im.save(path, "JPEG", quality=85, optimize=True, progressive=True)
    return im


def extract_chunk_trees(dgm, dom, E0, N0, bx0, bx1, bz0, bz1, bldgs, dop_im, nearest_fn, owner_fn, cid):
    """Baumkronen aus DOM1 - DGM1 auf 2m-Raster + reale Kronenfarbe aus dop_im."""
    step = 2.0
    xs = np.arange(bx0, bx1 + 0.1, step)
    zs = np.arange(bz0, bz1 + 0.1, step)
    nx, nz = len(xs), len(zs)
    EE, NN = np.meshgrid(E0 + xs, N0 - zs)
    ndom = dom.sample(EE, NN) - dgm.sample(EE, NN)

    # Gebäude ausmaskieren
    mask = Image.new("L", (nx, nz), 0)
    dr = ImageDraw.Draw(mask)
    for b in bldgs:
        for g in b["g"]:
            poly = [((g[i] - bx0) / step, (g[i + 1] - bz0) / step) for i in range(0, len(g), 2)]
            if len(poly) >= 3:
                dr.polygon(poly, fill=255, outline=255)
    m_arr = np.array(mask.filter(ImageFilter.MaxFilter(3))) > 0
    veg = np.where(m_arr, 0.0, ndom)
    veg[veg < 2.2] = 0.0

    pad = 2
    P = np.pad(veg, pad)
    mx = np.zeros_like(veg)
    cnt = np.zeros_like(veg)
    for dy in range(-pad, pad + 1):
        for dx in range(-pad, pad + 1):
            s = P[pad + dy:pad + dy + nz, pad + dx:pad + dx + nx]
            mx = np.maximum(mx, s)
            if abs(dx) <= 1 and abs(dy) <= 1:
                cnt += s > 2.2
    cand = np.argwhere((veg >= mx) & (veg > 3.2) & (cnt >= 5))
    order = np.argsort(-veg[cand[:, 0], cand[:, 1]])

    dw, dh_im = dop_im.size
    trees = []
    grid = {}
    for idx in order:
        r, c = int(cand[idx][0]), int(cand[idx][1])
        x = float(xs[c])
        z = float(zs[r])
        ni, d2 = nearest_fn(x, z)
        if d2 > CORRIDOR_R ** 2 or d2 < 8.5 ** 2 or owner_fn(ni) != cid:
            continue
        h = float(veg[r, c])
        key = (r // 3, c // 3)
        ok = True
        for kr in (key[0] - 1, key[0], key[0] + 1):
            for kc in (key[1] - 1, key[1], key[1] + 1):
                for rr, cc, hh in grid.get((kr, kc), ()):
                    if (rr - r) ** 2 + (cc - c) ** 2 < max(4.0, (0.12 * max(h, hh)) ** 2):
                        ok = False
                        break
                if not ok:
                    break
            if not ok:
                break
        if not ok:
            continue
        grid.setdefault(key, []).append((r, c, h))
        u = min(dw - 1, max(0, int(((x - bx0) / (bx1 - bx0)) * dw)))
        v = min(dh_im - 1, max(0, int(((z - bz0) / (bz1 - bz0)) * dh_im)))
        cr, cg, cb = dop_im.getpixel((u, v))
        col_hex = (cr << 16) | (cg << 8) | cb
        trees.append([round(x, 1), round(z, 1), round(min(h, 36.0), 1), round(min(6.0, max(1.6, h * 0.24)), 1), col_hex])
        if len(trees) >= 480:
            break
    return trees


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    track = json.load(open(BASE_TRACK, "r", encoding="utf-8"))
    pts = track["points"]
    steps = track.get("steps", [])
    length_m = track.get("length_m", 11979)
    N = len(pts)

    E0, N0 = utm32(*MUCH_CENTER)
    tiles = sorted({
        (ex, ny)
        for px, _, pz in pts
        for ex in range(int((E0 + px - 450) // 1000), int((E0 + px + 450) // 1000) + 1)
        for ny in range(int((N0 - pz - 450) // 1000), int((N0 - pz + 450) // 1000) + 1)
    })
    log(f"Korridor deckt {len(tiles)} NRW-1km-Kacheln ab.")

    dgm = Mosaic("dgm1", tiles)
    base = float(dgm.sample(np.array([E0 + pts[0][0]]), np.array([N0 - pts[0][2]]))[0])
    log(f"Start-DGM1 in Much: {base:.2f} m ü. NHN")

    # Alle Streckenpunkte auf echtes 1m-DGM1 heben und sanft glätten
    spE = np.array([E0 + p[0] for p in pts])
    spN = np.array([N0 - p[2] for p in pts])
    spY = (dgm.sample(spE, spN) - base).tolist()
    for _ in range(3):
        nxt = spY[:]
        for i in range(1, N - 1):
            nxt[i] = 0.25 * spY[i - 1] + 0.5 * spY[i] + 0.25 * spY[i + 1]
        spY = nxt
    y0_s = spY[0]
    pts_nrw = [[p[0], round(spY[i] - y0_s, 2), p[2]] for i, p in enumerate(pts)]
    base_cal = base + y0_s

    all_bldgs = parse_all_lod2(tiles, E0, N0, base_cal)
    log(f"Gesamte LoD2-Gebäude im Kachelband: {len(all_bldgs)}")

    dom = Mosaic("dom1", tiles)

    # Strecken-Raster für schnelle Eigentümer-Zuordnung
    CELL = 64.0
    seg_grid = {}
    for i in range(N - 1):
        ax, az = pts_nrw[i][0], pts_nrw[i][2]
        bx, bz = pts_nrw[i + 1][0], pts_nrw[i + 1][2]
        for cx in range(math.floor((min(ax, bx) - CORRIDOR_R - 80) / CELL), math.floor((max(ax, bx) + CORRIDOR_R + 80) / CELL) + 1):
            for cz in range(math.floor((min(az, bz) - CORRIDOR_R - 80) / CELL), math.floor((max(az, bz) + CORRIDOR_R + 80) / CELL) + 1):
                seg_grid.setdefault((cx, cz), []).append(i)

    def nearest_track(x, z):
        best_d2, best_i = 1e18, 0
        for i in seg_grid.get((math.floor(x / CELL), math.floor(z / CELL)), ()):
            ax, _, az = pts_nrw[i]
            bx, _, bz = pts_nrw[i + 1]
            dx, dz = bx - ax, bz - az
            ll = dx * dx + dz * dz or 1.0
            t = max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / ll))
            d2 = (x - (ax + dx * t)) ** 2 + (z - (az + dz * t)) ** 2
            if d2 < best_d2:
                best_d2, best_i = d2, i
        return best_i, best_d2

    def owner_of_idx(i):
        return min(NUM_CHUNKS - 1, (i * NUM_CHUNKS) // max(1, N - 1))

    # Gebäude vorab exakt nach owner_of_idx auf Chunks verteilen
    chunk_bldgs = [[] for _ in range(NUM_CHUNKS)]
    for b in all_bldgs:
        ni, d2 = nearest_track(b["cx"], b["cz"])
        if d2 > CORRIDOR_R ** 2 or d2 < 5.0 ** 2:
            continue
        # Keine Gebäudewand direkt auf die Mitte der Fahrspur stellen (d < 4.8m)
        ring = b["g"][0]
        on_road = False
        for k in range(0, len(ring), 2):
            _, vd2 = nearest_track(ring[k], ring[k + 1])
            if vd2 < 4.6 ** 2:
                on_road = True
                break
        if on_road:
            continue
        cid = owner_of_idx(ni)
        chunk_bldgs[cid].append({"id": b["id"], "fn": b["fn"], "rt": b["rt"], "g": b["g"], "r": b["r"], "w": b["w"], "y0": b["y0"], "y1": b["y1"]})

    manifest_chunks = []
    for cid in range(NUM_CHUNKS):
        p0 = (cid * (N - 1)) // NUM_CHUNKS
        p1 = ((cid + 1) * (N - 1)) // NUM_CHUNKS
        cpts = pts_nrw[p0:p1 + 1]
        bx0 = math.floor((min(p[0] for p in cpts) - CORRIDOR_R - 32) / TERRAIN_SNAP) * TERRAIN_SNAP
        bx1 = math.ceil((max(p[0] for p in cpts) + CORRIDOR_R + 32) / TERRAIN_SNAP) * TERRAIN_SNAP
        bz0 = math.floor((min(p[2] for p in cpts) - CORRIDOR_R - 32) / TERRAIN_SNAP) * TERRAIN_SNAP
        bz1 = math.ceil((max(p[2] for p in cpts) + CORRIDOR_R + 32) / TERRAIN_SNAP) * TERRAIN_SNAP

        dop_name = f"dop_{cid:02d}.jpg"
        log(f"Chunk {cid:02d}/{NUM_CHUNKS - 1:02d}: Luftbild & Bäume ({bx1 - bx0:.0f}×{bz1 - bz0:.0f} m)...")
        dop_im = fetch_dop_rect(E0, N0, bx0, bx1, bz0, bz1, os.path.join(OUT_DIR, dop_name))

        # 8m DGM1-Gitter exakt über [bx0..bx1] x [bz0..bz1] -> Uint16 (2cm Schritt, base64)
        dx_arr = np.arange(bx0, bx1 + 0.1, DEM_STEP)
        dz_arr = np.arange(bz0, bz1 + 0.1, DEM_STEP)
        gcols, grows = len(dx_arr), len(dz_arr)
        EE, NN = np.meshgrid(E0 + dx_arr, N0 - dz_arr)
        Hgrid = dgm.sample(EE, NN) - base_cal
        hmin = float(np.floor(Hgrid.min() * 50) / 50)
        q = np.clip(np.round((Hgrid - hmin) / 0.02), 0, 65535).astype("<u2")
        dem_b64 = base64.b64encode(q.tobytes()).decode("ascii")

        trees = extract_chunk_trees(dgm, dom, E0, N0, bx0, bx1, bz0, bz1, chunk_bldgs[cid], dop_im, nearest_track, owner_of_idx, cid)

        ch_file = f"chunk_{cid:02d}.json"
        ch_obj = {
            "id": cid,
            "ptStart": p0,
            "ptEnd": p1,
            "bounds": [bx0, bx1, bz0, bz1],
            "dop": dop_name,
            "dem": {
                "x0": bx0, "z0": bz0, "step": DEM_STEP,
                "cols": gcols, "rows": grows,
                "hmin": round(hmin, 2), "scale": 0.02,
                "b64": dem_b64,
            },
            "buildings": chunk_bldgs[cid],
            "trees": trees,
        }
        ch_path = os.path.join(OUT_DIR, ch_file)
        with open(ch_path, "w", encoding="utf-8") as f:
            json.dump(ch_obj, f, ensure_ascii=False, separators=(",", ":"))
        kb = os.path.getsize(ch_path) / 1024.0
        dkb = os.path.getsize(os.path.join(OUT_DIR, dop_name)) / 1024.0
        log(f"  -> {ch_file}: {kb:.1f} KB + {dop_name}: {dkb:.1f} KB | LoD2={len(chunk_bldgs[cid])}, Bäume={len(trees)}")

        manifest_chunks.append({
            "id": cid, "file": ch_file, "dop": dop_name,
            "ptStart": p0, "ptEnd": p1, "bounds": [bx0, bx1, bz0, bz1],
        })

    manifest = {
        "name": "Much → Overath (NRW Luftbild + DGM1 + LoD2)",
        "mode": "nrw",
        "length_m": length_m,
        "points": pts_nrw,
        "steps": steps,
        "chunks": manifest_chunks,
        "attribution": "Gelände, LoD2-Gebäude, Luftbild: Geobasis NRW (dl-de/zero-2-0) · Routing: OSRM",
    }
    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, separators=(",", ":"))
    log("FERTIG: assets/tracks/much_overath_nrw/manifest.json")


if __name__ == "__main__":
    main()
