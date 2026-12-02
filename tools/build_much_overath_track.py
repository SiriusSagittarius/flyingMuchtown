#!/usr/bin/env python3
"""
Erzeugt assets/tracks/much_overath.json für die gesperrte Rennstrecke Much -> Overath:
- Echte Straßenroute (OSRM) von Much Hauptstraße bis Overath Hauptstraße (~11,9 km)
- Echte Höhenwerte (Open-Meteo DEM) entlang aller Routenpunkte
- Echte Start- und Zielgebäude aus OSM (Much + Overath) im einheitlichen UTM32-Meterkoordinatensystem
"""
import json
import math
import os
import urllib.parse
import urllib.request

UA = "flying-much-track-builder/1.0"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "assets", "tracks", "much_overath.json")

MUCH_CENTER = (50.904981, 7.402773)
START_LL = (50.9054155, 7.4056455)   # Much Hauptstraße (vor Hazal / Tourist-Info)
END_LL = (50.9345, 7.2855)           # Overath Hauptstraße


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


E0, N0 = utm32(*MUCH_CENTER)


def to_local(lat, lon):
    E, N = utm32(lat, lon)
    return round(E - E0, 2), round(-(N - N0), 2)


def get_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def fetch_route():
    url = (
        f"https://router.project-osrm.org/route/v1/driving/"
        f"{START_LL[1]},{START_LL[0]};{END_LL[1]},{END_LL[0]}"
        f"?overview=full&geometries=geojson&steps=true"
    )
    data = get_json(url)
    rt = data["routes"][0]
    coords = rt["geometry"]["coordinates"]  # [lon, lat]
    steps = []
    for s in rt["legs"][0]["steps"]:
        nm = (s.get("name") or "").strip()
        loc = s.get("maneuver", {}).get("location")
        if loc and (nm or s.get("distance", 0) > 200):
            x, z = to_local(loc[1], loc[0])
            steps.append({"name": nm or "Landstraße L312", "x": x, "z": z})
    return coords, round(rt["distance"]), steps


def fetch_elevations(coords):
    # Open-Meteo erlaubt bis zu 100 Punkte pro Aufruf -> in 90er-Blöcken abfragen
    elevs = []
    for i in range(0, len(coords), 90):
        chunk = coords[i : i + 90]
        lats = ",".join(f"{c[1]:.6f}" for c in chunk)
        lons = ",".join(f"{c[0]:.6f}" for c in chunk)
        url = f"https://api.open-meteo.com/v1/elevation?latitude={lats}&longitude={lons}"
        res = get_json(url)
        elevs.extend(res["elevation"])
    return elevs


def resample_track(pts, step_m=16.0):
    """Gleichmäßige Abstände entlang der Strecke für flüssiges Rendering & Höheninterpolation."""
    cum = [0.0]
    for i in range(1, len(pts)):
        dx = pts[i][0] - pts[i - 1][0]
        dy = pts[i][1] - pts[i - 1][1]
        dz = pts[i][2] - pts[i - 1][2]
        cum.append(cum[-1] + math.sqrt(dx * dx + dz * dz))
    total = cum[-1]
    out = []
    idx = 0
    s = 0.0
    while s < total:
        while idx < len(cum) - 2 and cum[idx + 1] < s:
            idx += 1
        span = max(1e-6, cum[idx + 1] - cum[idx])
        t = max(0.0, min(1.0, (s - cum[idx]) / span))
        x = pts[idx][0] + (pts[idx + 1][0] - pts[idx][0]) * t
        y = pts[idx][1] + (pts[idx + 1][1] - pts[idx][1]) * t
        z = pts[idx][2] + (pts[idx + 1][2] - pts[idx][2]) * t
        out.append([round(x, 2), round(y, 2), round(z, 2)])
        s += step_m
    out.append([round(pts[-1][0], 2), round(pts[-1][1], 2), round(pts[-1][2], 2)])

    # Sanftes Glätten der Höhe (3-fach gleitender Mittelwert), Startpunkt bleibt 0
    ys = [p[1] for p in out]
    for _ in range(3):
        nxt = ys[:]
        for i in range(1, len(ys) - 1):
            nxt[i] = 0.25 * ys[i - 1] + 0.5 * ys[i] + 0.25 * ys[i + 1]
        ys = nxt
    y0 = ys[0]
    for i, p in enumerate(out):
        p[1] = round(ys[i] - y0, 2)
    return out, round(total)


def fetch_osm_buildings(lat_s, lon_w, lat_n, lon_e, track_pts):
    url = f"https://api.openstreetmap.org/api/0.6/map.json?bbox={lon_w:.5f},{lat_s:.5f},{lon_e:.5f},{lat_n:.5f}"
    data = get_json(url)
    nodes = {}
    for el in data.get("elements", []):
        if el.get("type") == "node":
            nodes[el["id"]] = to_local(el["lat"], el["lon"])
    buildings = []
    for el in data.get("elements", []):
        if el.get("type") != "way":
            continue
        tags = el.get("tags") or {}
        if not tags.get("building") or tags.get("building") == "no":
            continue
        nds = el.get("nodes") or []
        if len(nds) < 4 or nds[0] != nds[-1]:
            continue
        ring = []
        ok = True
        for nid in nds[:-1]:
            pt = nodes.get(nid)
            if not pt:
                ok = False
                break
            ring.append(pt)
        if not ok or len(ring) < 3:
            continue
        cx = sum(p[0] for p in ring) / len(ring)
        cz = sum(p[1] for p in ring) / len(ring)
        # Nächsten Streckenpunkt suchen, um plausible Bodenhöhe und Abstand zur Straße zu haben
        best_d2 = 1e18
        best_y = 0.0
        for px, py, pz in track_pts[::2]:
            d2 = (px - cx) ** 2 + (pz - cz) ** 2
            if d2 < best_d2:
                best_d2 = d2
                best_y = py
        if best_d2 > 220 * 220:
            continue
        if best_d2 < 14 * 14:
            continue  # nicht mitten auf die Fahrbahn stellen
        lv = tags.get("building:levels")
        try:
            h = float(tags.get("height")) if tags.get("height") else (float(lv) * 3.1 + 1.5 if lv else 7.0)
        except Exception:
            h = 7.0
        h = max(3.5, min(28.0, h))
        flat = [v for p in ring for v in p]
        buildings.append({"g": flat, "y": round(best_y, 2), "h": round(h, 1)})
    return buildings


def main():
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    print("Fetching OSRM route Much -> Overath...")
    coords, dist_m, steps = fetch_route()
    print(f"  {len(coords)} raw points, {dist_m} m")

    print("Fetching real elevations...")
    elevs = fetch_elevations(coords)
    raw_pts = []
    for (lon, lat), el in zip(coords, elevs):
        x, z = to_local(lat, lon)
        raw_pts.append((x, el, z))

    track_pts, length_m = resample_track(raw_pts, step_m=16.0)
    print(f"  Resampled to {len(track_pts)} points ({length_m} m)")

    print("Fetching OSM buildings around Much start & Overath finish...")
    b_much = fetch_osm_buildings(50.9035, 7.3990, 50.9070, 7.4090, track_pts)
    b_over = fetch_osm_buildings(50.9325, 7.2820, 50.9368, 7.2900, track_pts)
    buildings = b_much + b_over
    print(f"  Buildings: {len(b_much)} Much + {len(b_over)} Overath = {len(buildings)}")

    out = {
        "name": "Much → Overath",
        "length_m": length_m,
        "points": track_pts,
        "steps": steps,
        "buildings": buildings,
        "attribution": "Strecke: OSRM / OpenStreetMap · Höhen: Open-Meteo DEM",
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    size_kb = os.path.getsize(OUT_PATH) / 1024
    print(f"Saved {OUT_PATH} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
