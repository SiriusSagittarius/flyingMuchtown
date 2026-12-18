#!/usr/bin/env python3
"""
Holt die Kreisverkehre (junction=roundabout/circular) eines Kartenausschnitts aus OpenStreetMap
und speichert die Weg-IDs nach assets/osm/<name>_kreisel.json. osm_fetch.py verwirft den
junction-Tag; src/osm-level.js erkennt die Kreisel-Bögen über diese IDs.

    python tools/kreisel_fetch.py much
    python tools/kreisel_fetch.py wersch

Mitte und Radius kommen aus assets/osm/<name>.json. Daten © OpenStreetMap-Mitwirkende (ODbL).
"""
import json
import math
import os
import sys
import urllib.parse
import urllib.request

UA = "rabbit-of-duty-osm-extract/1.0"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    name = sys.argv[1]
    src = json.load(open(os.path.join(ROOT, "assets", "osm", name + ".json"), encoding="utf-8"))
    lat, lon = src["center"]
    r = src.get("radius", 400)
    dlat, dlon = r / 110574.0, r / (111320.0 * math.cos(math.radians(lat)))
    bbox = f"{lat - dlat},{lon - dlon},{lat + dlat},{lon + dlon}"
    q = f'[out:json][timeout:60];way["junction"~"^(roundabout|circular)$"]({bbox});out ids;'
    last = None
    for ep in ("https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"):
        try:
            req = urllib.request.Request(ep, data=urllib.parse.urlencode({"data": q}).encode(), headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=90) as resp:
                data = json.loads(resp.read())
            break
        except Exception as e:  # nächsten Server versuchen
            last = e
    else:
        raise SystemExit(f"Overpass nicht erreichbar: {last}")
    ids = sorted(e["id"] for e in data.get("elements", []) if e.get("type") == "way")
    have = {e["id"] for e in src["elements"] if e.get("type") == "way"}
    out = os.path.join(ROOT, "assets", "osm", name + "_kreisel.json")
    json.dump({"attribution": "© OpenStreetMap-Mitwirkende (ODbL)", "ways": [i for i in ids if i in have]}, open(out, "w"))
    print(f"{name}: {len(ids)} Kreisel-Wege, davon {len([i for i in ids if i in have])} in {name}.json -> {out}")


if __name__ == "__main__":
    main()
