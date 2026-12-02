#!/usr/bin/env python3
"""
Erzeugt abschnittweise gestreamte OpenStreetMap- + Höhen-Korridor-Chunks
für die ~12 km Strecke Much -> Overath unter:
  assets/tracks/much_overath_chunks/manifest.json
  assets/tracks/much_overath_chunks/chunk_00.json ... chunk_11.json

Jeder ~1-km-Abschnitt enthält:
  - echtes Open-Meteo DEM-Höhenraster im gemeinsamen 48m-Weltgitter
  - alle echten OSM-Gebäude im Korridor (±360 m) inkl. Geschoss-/Dach-/Nutzungs-Tags
  - alle echten OSM-Seitenstraßen, Wege & Bäche/Flüsse (Agger/Wahnbach)
  - alle echten OSM-Flächen (Wald, Wiese, Acker, Wasser, Parkplatz/Platz) & Baumstandorte
"""
import json
import math
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

UA = "flying-much-corridor-builder/2.0"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "assets", "tracks", "much_overath_chunks")
BASE_TRACK = os.path.join(ROOT, "assets", "tracks", "much_overath.json")

MUCH_CENTER = (50.904981, 7.402773)
START_LL = (50.9054155, 7.4056455)
END_LL = (50.9345, 7.2855)

CORRIDOR_R = 360.0       # Korridorbreite ±360 m links/rechts der Strecke
GRID_STEP = 72.0         # globales DEM-Höhenraster (72 m -> im Spiel zu 24 m unterteilt)
NUM_CHUNKS = 12

KEEP_BLDG_TAGS = {
    "building", "building:part", "building:levels", "building:min_level",
    "roof:shape", "roof:levels", "height", "min_height", "location",
}
SKIP_HW = {"proposed", "construction", "abandoned", "razed", "elevator", "corridor"}
AREA_MAP = {
    "grass": "grass", "meadow": "grass", "village_green": "grass", "park": "grass",
    "garden": "grass", "recreation_ground": "grass", "cemetery": "grass",
    "playground": "grass", "pitch": "grass", "allotments": "grass",
    "orchard": "farmland", "farmland": "farmland", "heath": "farmland",
    "farmyard": "farmland",
    "forest": "forest", "wood": "forest", "scrub": "forest",
    "water": "water", "reservoir": "water", "basin": "water",
}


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


def inv_utm32(E, Nn):
    """Inverse UTM Zone 32N -> (lat, lon) für exakte DEM/OSM-Bbox-Abfragen."""
    a = 6378137.0
    f = 1.0 / 298.257222101
    e2 = f * (2.0 - f)
    ep2 = e2 / (1.0 - e2)
    k0 = 0.9996
    e1 = (1.0 - math.sqrt(1.0 - e2)) / (1.0 + math.sqrt(1.0 - e2))
    M = Nn / k0
    mu = M / (a * (1.0 - e2 / 4.0 - 3.0 * e2 ** 2 / 64.0 - 5.0 * e2 ** 3 / 256.0))
    phi1 = (
        mu
        + (3.0 * e1 / 2.0 - 27.0 * e1 ** 3 / 32.0) * math.sin(2.0 * mu)
        + (21.0 * e1 ** 2 / 16.0 - 55.0 * e1 ** 4 / 32.0) * math.sin(4.0 * mu)
        + (151.0 * e1 ** 3 / 96.0) * math.sin(6.0 * mu)
    )
    N1 = a / math.sqrt(1.0 - e2 * math.sin(phi1) ** 2)
    T1 = math.tan(phi1) ** 2
    C1 = ep2 * math.cos(phi1) ** 2
    R1 = a * (1.0 - e2) / ((1.0 - e2 * math.sin(phi1) ** 2) ** 1.5)
    D = (E - 500000.0) / (N1 * k0)
    lat = phi1 - (N1 * math.tan(phi1) / R1) * (
        D * D / 2.0
        - (5.0 + 3.0 * T1 + 10.0 * C1 - 4.0 * C1 * C1 - 9.0 * ep2) * D ** 4 / 24.0
        + (61.0 + 90.0 * T1 + 298.0 * C1 + 45.0 * T1 * T1 - 252.0 * ep2 - 3.0 * C1 * C1) * D ** 6 / 720.0
    )
    lon = math.radians(9.0) + (
        D
        - (1.0 + 2.0 * T1 + C1) * D ** 3 / 6.0
        + (5.0 - 2.0 * C1 + 28.0 * T1 - 3.0 * C1 * C1 + 8.0 * ep2 + 24.0 * T1 * T1) * D ** 5 / 120.0
    ) / math.cos(phi1)
    return math.degrees(lat), math.degrees(lon)


E0, N0 = utm32(*MUCH_CENTER)


def to_local(lat, lon):
    E, N = utm32(lat, lon)
    return round(E - E0, 2), round(-(N - N0), 2)


def local_to_ll(x, z):
    return inv_utm32(E0 + x, N0 - z)


def get_json(url, data=None, timeout=60):
    wait = 3.0
    for attempt in range(6):
        try:
            req = urllib.request.Request(url, data=data, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 400:
                raise
            if attempt == 5:
                raise
            ra = float(e.headers.get("Retry-After") or (18.0 if e.code == 429 else wait))
            print(f"  HTTP {e.code}, warte {ra:.1f}s...", flush=True)
            time.sleep(ra)
            wait = min(60.0, wait * 2)
        except Exception:
            if attempt == 5:
                raise
            time.sleep(wait)
            wait = min(60.0, wait * 2)


def fetch_osm_bbox(lat_s, lon_w, lat_n, lon_e, depth=0):
    url = f"https://api.openstreetmap.org/api/0.6/map.json?bbox={lon_w:.6f},{lat_s:.6f},{lon_e:.6f},{lat_n:.6f}"
    try:
        return get_json(url, timeout=90)
    except urllib.error.HTTPError as e:
        if e.code == 400 and depth < 2:
            # Zu viele Nodes (>50k) -> sauber vierteln und zusammenführen
            lat_m = 0.5 * (lat_s + lat_n)
            lon_m = 0.5 * (lon_w + lon_e)
            merged = {}
            for a, b, c, d in [
                (lat_s, lon_w, lat_m, lon_m),
                (lat_s, lon_m, lat_m, lon_e),
                (lat_m, lon_w, lat_n, lon_m),
                (lat_m, lon_m, lat_n, lon_e),
            ]:
                sub = fetch_osm_bbox(a, b, c, d, depth + 1)
                for el in sub.get("elements", []):
                    merged[(el["type"], el["id"])] = el
            return {"elements": list(merged.values())}
        # Fallback Overpass
        q = (
            f"[out:json][timeout:90][bbox:{lat_s:.6f},{lon_w:.6f},{lat_n:.6f},{lon_e:.6f}];"
            "(way[building];way[\"building:part\"];way[highway];way[landuse];way[leisure];"
            "way[natural];way[waterway];way[water];way[amenity=parking];way[place=square];node[natural=tree];);"
            "out body;>;out skel qt;"
        )
        body = urllib.parse.urlencode({"data": q}).encode()
        return get_json("https://overpass-api.de/api/interpreter", data=body, timeout=120)


def fetch_route_and_spine():
    if os.path.exists(BASE_TRACK):
        d = json.load(open(BASE_TRACK, "r", encoding="utf-8"))
        return d["points"], d.get("steps", []), d.get("length_m", 11900)
    url = (
        f"https://router.project-osrm.org/route/v1/driving/"
        f"{START_LL[1]},{START_LL[0]};{END_LL[1]},{END_LL[0]}?overview=full&geometries=geojson&steps=true"
    )
    rt = get_json(url)["routes"][0]
    coords = rt["geometry"]["coordinates"]
    # Höhen entlang Strecke
    elevs = []
    for i in range(0, len(coords), 90):
        ch = coords[i:i + 90]
        res = get_json(
            "https://api.open-meteo.com/v1/elevation?"
            + "latitude=" + ",".join(f"{c[1]:.6f}" for c in ch)
            + "&longitude=" + ",".join(f"{c[0]:.6f}" for c in ch)
        )
        elevs.extend(res["elevation"])
    pts = [(to_local(c[1], c[0])[0], el, to_local(c[1], c[0])[1]) for c, el in zip(coords, elevs)]
    y0 = pts[0][1]
    pts = [[round(x, 2), round(y - y0, 2), round(z, 2)] for x, y, z in pts]
    return pts, [], round(rt["distance"])


def fetch_elevations_batch(ll_list):
    out = []
    for i in range(0, len(ll_list), 95):
        ch = ll_list[i:i + 95]
        lats = ",".join(f"{p[0]:.5f}" for p in ch)
        lons = ",".join(f"{p[1]:.5f}" for p in ch)
        res = get_json(f"https://api.open-meteo.com/v1/elevation?latitude={lats}&longitude={lons}")
        out.extend(res["elevation"])
        if len(ll_list) > 95:
            time.sleep(0.75)
    return out


def signed_area(ring):
    a = 0.0
    n = len(ring)
    for i in range(0, n, 2):
        j = (i - 2) % n
        a += ring[j] * ring[i + 1] - ring[i] * ring[j + 1]
    return a * 0.5


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    pts, steps, length_m = fetch_route_and_spine()
    N = len(pts)

    # Start-Absolut-Höhe von Much Startpunkt bestimmen (damit DEM exakt auf track y=0 kalibriert ist)
    lat0, lon0 = local_to_ll(pts[0][0], pts[0][2])
    base_abs_y = fetch_elevations_batch([(lat0, lon0)])[0]
    print(f"Route: {N} pts, {length_m} m, Start-Höhe NN: {base_abs_y:.1f} m", flush=True)

    # Schnelle Distanz- und Besitzer-Chunk-Funktion über grobes 64m-Raster
    CELL = 64.0
    seg_grid = {}
    for i in range(N - 1):
        ax, az = pts[i][0], pts[i][2]
        bx, bz = pts[i + 1][0], pts[i + 1][2]
        mnx, mxx = min(ax, bx) - CORRIDOR_R - 80, max(ax, bx) + CORRIDOR_R + 80
        mnz, mxz = min(az, bz) - CORRIDOR_R - 80, max(az, bz) + CORRIDOR_R + 80
        for cx in range(math.floor(mnx / CELL), math.floor(mxx / CELL) + 1):
            for cz in range(math.floor(mnz / CELL), math.floor(mxz / CELL) + 1):
                seg_grid.setdefault((cx, cz), []).append(i)

    def nearest_track(x, z):
        cx, cz = math.floor(x / CELL), math.floor(z / CELL)
        best_d2 = 1e18
        best_i = 0
        best_y = 0.0
        for i in seg_grid.get((cx, cz), ()):
            ax, ay, az = pts[i]
            bx, by, bz = pts[i + 1]
            dx, dz = bx - ax, bz - az
            ll = dx * dx + dz * dz or 1.0
            t = max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / ll))
            px, pz = ax + dx * t, az + dz * t
            d2 = (x - px) ** 2 + (z - pz) ** 2
            if d2 < best_d2:
                best_d2 = d2
                best_i = i
                best_y = ay + (by - ay) * t
        return best_i, best_d2, best_y

    def owner_of_idx(i):
        return min(NUM_CHUNKS - 1, (i * NUM_CHUNKS) // max(1, N - 1))

    # 1. Globales 48m-DEM-Raster rund um den gesamten Korridor einmalig effizient abfragen
    all_dem_cells = set()
    for i in range(N - 1):
        ax, az = pts[i][0], pts[i][2]
        bx, bz = pts[i + 1][0], pts[i + 1][2]
        mnx, mxx = min(ax, bx) - CORRIDOR_R - 60, max(ax, bx) + CORRIDOR_R + 60
        mnz, mxz = min(az, bz) - CORRIDOR_R - 60, max(az, bz) + CORRIDOR_R + 60
        for ix in range(math.floor(mnx / GRID_STEP), math.ceil(mxx / GRID_STEP) + 1):
            for iz in range(math.floor(mnz / GRID_STEP), math.ceil(mxz / GRID_STEP) + 1):
                wx, wz = ix * GRID_STEP, iz * GRID_STEP
                _, d2, _ = nearest_track(wx, wz)
                if d2 <= (CORRIDOR_R + 60.0) ** 2:
                    all_dem_cells.add((ix, iz))

    dem_keys = sorted(all_dem_cells)
    print(f"Fetching real DEM grid ({len(dem_keys)} points @ {GRID_STEP:.0f}m)...", flush=True)
    dem_lls = [local_to_ll(ix * GRID_STEP, iz * GRID_STEP) for ix, iz in dem_keys]
    dem_vals_abs = fetch_elevations_batch(dem_lls)
    dem_map = {k: round(v - base_abs_y, 2) for k, v in zip(dem_keys, dem_vals_abs)}
    print("  DEM ready.", flush=True)

    # Chunk-Grenzen berechnen
    chunk_ranges = []
    for c in range(NUM_CHUNKS):
        p0 = (c * (N - 1)) // NUM_CHUNKS
        p1 = ((c + 1) * (N - 1)) // NUM_CHUNKS
        cpts = pts[p0:p1 + 1]
        mnx = min(p[0] for p in cpts) - CORRIDOR_R - 48
        mxx = max(p[0] for p in cpts) + CORRIDOR_R + 48
        mnz = min(p[2] for p in cpts) - CORRIDOR_R - 48
        mxz = max(p[2] for p in cpts) + CORRIDOR_R + 48
        chunk_ranges.append((p0, p1, mnx, mxx, mnz, mxz))

    # 2. Pro Abschnitt OpenStreetMap holen + eindeutig zuordnen
    manifest_chunks = []
    for c in range(NUM_CHUNKS):
        p0, p1, mnx, mxx, mnz, mxz = chunk_ranges[c]
        lat_a, lon_a = local_to_ll(mnx, mxz)  # SW
        lat_b, lon_b = local_to_ll(mxx, mnz)  # NE
        lat_s, lat_n = min(lat_a, lat_b), max(lat_a, lat_b)
        lon_w, lon_e = min(lon_a, lon_b), max(lon_a, lon_b)

        print(f"Fetching OSM chunk {c:02d}/{NUM_CHUNKS - 1:02d} (pts {p0}..{p1})...", flush=True)
        raw = fetch_osm_bbox(lat_s, lon_w, lat_n, lon_e)

        nodes = {}
        tree_pts = []
        for el in raw.get("elements", []):
            if el.get("type") != "node":
                continue
            lx, lz = to_local(el["lat"], el["lon"])
            nodes[el["id"]] = (lx, lz)
            t = el.get("tags") or {}
            if t.get("natural") == "tree":
                ni, d2, _ = nearest_track(lx, lz)
                if d2 <= CORRIDOR_R ** 2 and owner_of_idx(ni) == c:
                    tree_pts.append([lx, lz])

        buildings = []
        roads = []
        areas = []
        streams = []

        for el in raw.get("elements", []):
            if el.get("type") != "way":
                continue
            t = el.get("tags") or {}
            nds = el.get("nodes") or []
            if not t or len(nds) < 2:
                continue

            closed = len(nds) >= 4 and nds[0] == nds[-1]
            # Gebäude
            if t.get("building") or t.get("building:part"):
                if t.get("building") == "no" or t.get("location") == "underground" or not closed:
                    continue
                ring = []
                ok = True
                for nid in nds[:-1]:
                    pt = nodes.get(nid)
                    if not pt:
                        ok = False
                        break
                    if not ring or abs(ring[-2] - pt[0]) >= 0.05 or abs(ring[-1] - pt[1]) >= 0.05:
                        ring.extend(pt)
                if not ok or len(ring) < 6:
                    continue
                if signed_area(ring) > 0:
                    rev = []
                    for k in range(len(ring) - 2, -1, -2):
                        rev.extend((ring[k], ring[k + 1]))
                    ring = rev
                cx = sum(ring[0::2]) / (len(ring) // 2)
                cz = sum(ring[1::2]) / (len(ring) // 2)
                ni, d2, _ = nearest_track(cx, cz)
                # Renn-Fahrbahn (d <= 9m) bleibt sauber frei, Besitzer-Chunk exakt eindeutig
                if d2 > CORRIDOR_R ** 2 or d2 < 9.5 ** 2 or owner_of_idx(ni) != c:
                    continue
                slim_t = {k: t[k] for k in KEEP_BLDG_TAGS if k in t}
                buildings.append({"g": ring, "t": slim_t})
                continue

            hw = t.get("highway")
            if hw in SKIP_HW:
                continue

            # Geschlossene Flächen (Wald, Wiese, Acker, Wasser, Platz, Parkplatz)
            area_kind = None
            if closed and (t.get("area") == "yes" or not hw):
                if hw in ("pedestrian", "footway") or t.get("place") == "square":
                    area_kind = "paving"
                elif t.get("amenity") == "parking":
                    area_kind = "parking"
                else:
                    area_kind = AREA_MAP.get(t.get("landuse")) or AREA_MAP.get(t.get("leisure")) or AREA_MAP.get(t.get("natural")) or ("water" if t.get("water") else None)
            if area_kind:
                ring = []
                ok = True
                for nid in nds[:-1]:
                    pt = nodes.get(nid)
                    if not pt:
                        ok = False
                        break
                    ring.extend(pt)
                if not ok or len(ring) < 6:
                    continue
                if abs(signed_area(ring)) < 35.0:
                    continue
                # Fläche in diesem Chunk behalten, wenn Schwerpunkt oder Knoten in Korridor-Nähe dieses Chunks liegen
                in_chunk = False
                for k in range(0, len(ring), 2):
                    ni, d2, _ = nearest_track(ring[k], ring[k + 1])
                    if d2 <= (CORRIDOR_R + 60) ** 2 and owner_of_idx(ni) == c:
                        in_chunk = True
                        break
                if in_chunk:
                    areas.append({"k": area_kind, "g": ring})
                continue

            # Offene Linien (Straßen, Wege, Bäche/Flüsse)
            if hw and t.get("tunnel") != "yes":
                line = []
                for nid in nds:
                    pt = nodes.get(nid)
                    if pt:
                        line.extend(pt)
                if len(line) < 4:
                    continue
                # Segmente einzeln dem Besitzer-Chunk zuordnen (sauberer Schnitt an gemeinsamen OSM-Knoten!)
                cur_seg = []
                for k in range(0, len(line) - 2, 2):
                    mx = 0.5 * (line[k] + line[k + 2])
                    mz = 0.5 * (line[k + 1] + line[k + 3])
                    ni, d2, _ = nearest_track(mx, mz)
                    if d2 <= CORRIDOR_R ** 2 and owner_of_idx(ni) == c:
                        if not cur_seg:
                            cur_seg.extend((line[k], line[k + 1]))
                        cur_seg.extend((line[k + 2], line[k + 3]))
                    elif cur_seg:
                        roads.append({"hw": hw, "n": t.get("name", ""), "pts": cur_seg})
                        cur_seg = []
                if cur_seg:
                    roads.append({"hw": hw, "n": t.get("name", ""), "pts": cur_seg})
            elif t.get("waterway") and t.get("tunnel") != "culvert":
                line = []
                for nid in nds:
                    pt = nodes.get(nid)
                    if pt:
                        line.extend(pt)
                if len(line) < 4:
                    continue
                ww = 9.0 if t.get("waterway") == "river" else (2.4 if t.get("waterway") == "stream" else 1.4)
                cur_seg = []
                for k in range(0, len(line) - 2, 2):
                    mx = 0.5 * (line[k] + line[k + 2])
                    mz = 0.5 * (line[k + 1] + line[k + 3])
                    ni, d2, _ = nearest_track(mx, mz)
                    if d2 <= CORRIDOR_R ** 2 and owner_of_idx(ni) == c:
                        if not cur_seg:
                            cur_seg.extend((line[k], line[k + 1]))
                        cur_seg.extend((line[k + 2], line[k + 3]))
                    elif cur_seg:
                        streams.append({"w": ww, "pts": cur_seg})
                        cur_seg = []
                if cur_seg:
                    streams.append({"w": ww, "pts": cur_seg})
            elif t.get("natural") == "tree_row":
                for nid in nds:
                    pt = nodes.get(nid)
                    if pt:
                        ni, d2, _ = nearest_track(pt[0], pt[1])
                        if d2 <= CORRIDOR_R ** 2 and owner_of_idx(ni) == c:
                            tree_pts.append([pt[0], pt[1]])

        # Chunk-DEM + globale 24m-Gelände-Quads (disjunkt nach owner_of_idx!)
        gx0 = math.floor(mnx / GRID_STEP)
        gx1 = math.ceil(mxx / GRID_STEP)
        gz0 = math.floor(mnz / GRID_STEP)
        gz1 = math.ceil(mxz / GRID_STEP)
        gcols = gx1 - gx0 + 1
        grows = gz1 - gz0 + 1
        gvals = []
        for gz in range(gz0, gz1 + 1):
            for gx in range(gx0, gx1 + 1):
                if (gx, gz) in dem_map:
                    gvals.append(dem_map[(gx, gz)])
                else:
                    _, _, wy = nearest_track(gx * GRID_STEP, gz * GRID_STEP)
                    gvals.append(round(wy, 2))

        chunk_file = f"chunk_{c:02d}.json"
        chunk_obj = {
            "id": c,
            "ptStart": p0,
            "ptEnd": p1,
            "bounds": [round(mnx, 1), round(mxx, 1), round(mnz, 1), round(mxz, 1)],
            "dem": {
                "x0": gx0 * GRID_STEP,
                "z0": gz0 * GRID_STEP,
                "step": GRID_STEP,
                "cols": gcols,
                "rows": grows,
                "vals": gvals,
            },
            "buildings": buildings,
            "roads": roads,
            "areas": areas,
            "streams": streams,
            "trees": tree_pts,
        }
        chunk_path = os.path.join(OUT_DIR, chunk_file)
        with open(chunk_path, "w", encoding="utf-8") as f:
            json.dump(chunk_obj, f, ensure_ascii=False, separators=(",", ":"))
        kb = os.path.getsize(chunk_path) / 1024.0
        print(f"  -> {chunk_file}: {kb:.1f} KB | bldgs={len(buildings)}, roads={len(roads)}, areas={len(areas)}, streams={len(streams)}, trees={len(tree_pts)}", flush=True)

        manifest_chunks.append({
            "id": c,
            "file": chunk_file,
            "ptStart": p0,
            "ptEnd": p1,
            "bounds": chunk_obj["bounds"],
            "stats": {"buildings": len(buildings), "roads": len(roads), "areas": len(areas), "kb": round(kb, 1)},
        })
        time.sleep(0.25)

    manifest = {
        "name": "Much → Overath (OSM Abschnitt-Streaming)",
        "length_m": length_m,
        "corridor_r": CORRIDOR_R,
        "grid_step": GRID_STEP,
        "points": pts,
        "steps": steps,
        "chunks": manifest_chunks,
        "attribution": "Strecke & Kulisse: © OpenStreetMap-Mitwirkende (ODbL) · Routing: OSRM · Höhen: Open-Meteo DEM",
    }
    mpath = os.path.join(OUT_DIR, "manifest.json")
    with open(mpath, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Manifest saved: {mpath} ({os.path.getsize(mpath)/1024:.1f} KB)", flush=True)


if __name__ == "__main__":
    main()
