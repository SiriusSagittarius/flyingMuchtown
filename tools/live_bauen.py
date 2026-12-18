"""Stellt die Dateien zusammen, die online gehören (Cloudflare Pages und Ersatzkopie auf Oracle).

Ergebnis: Ordner ../flying_live neben dem Projekt (wird jedes Mal geleert und neu gefüllt).
Aufruf aus dem Projektordner:  python tools/live_bauen.py

Was nie hoch darf, steht in NIE (siehe auch die Liste beim Live-Server). Am 16.12.2026 ergab das genau die
647 Dateien, die auf netcup liegen (ohne dessen *.prev-* Sicherungen), plus _headers für Cloudflare.
"""
import fnmatch
import shutil
import sys
from pathlib import Path

PROJEKT = Path(__file__).resolve().parent.parent
ZIEL = PROJEKT.parent / 'flying_live'

ORDNER = ['assets', 'audio', 'deathmatch', 'src', 'ui', 'vendor']
EINZELN = ['index.html', 'credits.html', 'datenschutz.html', 'favicon.ico', 'favicon.svg',
           'wunschliste.json', '_headers']

# Muster gegen den Pfad mit / (relativ zum Projekt). Ordner enden auf /*.
NIE = [
    'assets/imgmuch/*',                    # Rohfotos (evtl. Personen/Kennzeichen)
    'assets/models/zombie/*',              # Lizenz
    'assets/models/autos/*',               # gekaufte Modelle, noch nicht freigegeben
    'assets/models/gallery/catalog.json',  # Werkzeug-Daten, lädt das Spiel nicht
    'assets/models/gallery/weapons/mod_*',
    'assets/models/trees/catalog.json',
    'assets/nrw/much/addresses.json',
    'audio/free/*',                        # Rohquellen für tools/sfx_build.py
    'ui/armory/_offen_*',
    'src/weapons/Neuer Ordner/*',          # Rohmodelle
    '*.prev-*',                            # alte Sicherungen
    '*/.*', '.*',                          # versteckte Dateien
]


def verboten(rel: str) -> bool:
    return any(fnmatch.fnmatchcase(rel, m) for m in NIE)


def main() -> int:
    if ZIEL.exists():
        shutil.rmtree(ZIEL)
    ZIEL.mkdir()
    n = 0
    groesse = 0
    dateien = [PROJEKT / e for e in EINZELN]
    for o in ORDNER:
        dateien += [p for p in (PROJEKT / o).rglob('*') if p.is_file()]
    for p in dateien:
        rel = p.relative_to(PROJEKT).as_posix()
        if not p.is_file():
            print('fehlt:', rel)
            return 1
        if verboten(rel):
            continue
        z = ZIEL / rel
        z.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(p, z)
        n += 1
        groesse += p.stat().st_size
        if p.stat().st_size > 25 * 1024 * 1024:
            print('zu groß für Cloudflare Pages (über 25 MiB):', rel)
            return 1
    print(f'{n} Dateien, {groesse / 1024 / 1024:.0f} MB in {ZIEL}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
