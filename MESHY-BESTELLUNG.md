# Was bei Meshy zu holen ist

Stand 05.12.2026. Reihenfolge = Wirkung im Spiel. Jede Nummer ist eine eigene
Bestellung; was zusammen in ein Modell gehört, steht dabei.

---

## Erst zwei Dinge, die für ALLES gelten

**1. Meshy verschweißt alles zu EINEM Netz.** Jede bisherige Waffe kommt als ein
einziges Mesh namens `output_unwrapped` an. Deshalb muss das Magazin mit einem
Kasten aus der Waffe herausgeschnitten werden (`fit.mag` in `weapons.json`), und
deshalb hat die Armbrust eine Sehne, die sich nicht spannen lässt.
→ **Was sich bewegen soll, muss als eigenes Modell bestellt werden.**

**2. Texturen kommen als 2048er PNG, das sind 15 MB pro Figur.** Darum musst du
dich nicht kümmern: ich packe sie auf 1024er WebP um (gerade beim neuen Soldaten
von 21,8 MB auf 3,76 MB, ohne sichtbaren Verlust). Nimm bei Meshy also ruhig die
höchste Texturstufe, die dein Tarif hergibt.

---

## 1. HÄNDE — das Wichtigste

> **Stand 05.12., 01:19 — Geometrie geliefert und gemessen: sie passt.**
> `images/Meshy_AI_Open_Arms_20261205_animate.glb`, 280.000 Dreiecke,
> **5.782 Eckpunkte je Hand** (vorher 375), davon 81 % in den Fingerknochen,
> volles Mixamo-Skelett mit 4 Gelenken je Finger. Arme herausgeschnitten, je
> Seite eine Datei: `assets/models/hands/arm_r.glb` (1,11 MB) und `arm_l.glb`
> (1,09 MB).
>
> **Stand 05.12., 02:00 — im Spiel eingebaut.** `src/weapons/hands-modell.js`
> stellt die Knochen des Modells, ein Schalter in `viewmodel.js`
> (`ARME_AUS_MODELL`) führt zurück zu den gebauten Händen. Nachgerechnet:
> Finger liegen auf 1,8° in der Griffrichtung, Handfläche auf 0,01°.
> Ansehen: `pruef/hand3d.html`.
>
> **Es fehlt nur noch die Farbtextur.** In der Datei steckt eine einzige Textur,
> und die ist als Normalmap eingetragen (Mittelwert 127/127/254) — eine
> Farbtextur gibt es nicht, das Material hat kein `baseColorTexture`. Die Hände
> wären im Spiel weiß. Dazu ist die Normalmap praktisch leer: 104
> verschiedene Farben in einer 64×64-Verkleinerung, eine mit Struktur hätte
> Tausende.
>
> **Zu tun: dasselbe Modell in Meshy texturieren lassen** — die Geometrie ist
> fertig und gut, die bitte NICHT neu erzeugen — und neu herunterladen. Richtig
> ist es, wenn 2–3 Bilder drin sind, darunter eine Farbtextur. Beim Soldaten vom
> 04.12. waren es genau drei: `normal`, `texture_0`, `texture_0_metallic_roughness`.

Das Problem ist gemessen und es ist kein Schönheitsfehler: der Soldat, den wir
haben, hat **rund 250 Eckpunkte pro ganzer Hand**. Aus 30 cm Entfernung — und da
sitzt die Hand in der Ich-Ansicht — ist jeder Finger damit ein flacher Splitter.
Der ganze Körper hat nur 11.547 Dreiecke, und auf der 1024er Textur bleibt für
eine Hand grob geschätzt 150 Pixel Breite übrig.

### Was du bestellen musst

**Eine ganze Figur, keine abgetrennten Hände.** Grund: Meshys automatisches
Verknöchern (Animate) funktioniert nur bei einer menschlichen Figur. Nur daraus
bekommen wir die Fingerknochen (`mixamorig:RightHandIndex1` … `4`), und genau die
braucht unser Code, um die Finger um den jeweiligen Griff zu krümmen. Die Arme
schneide ich danach ab, das habe ich schon einmal gemacht.

| Einstellung | Wert | warum |
|---|---|---|
| Polygonzahl | **so hoch wie möglich, Ziel ≥ 150.000 Dreiecke** | 13× mehr als jetzt → statt 250 rund 3.000 Eckpunkte je Hand |
| Textur | **4096², PBR** (Farbe + Normal + Metall/Rauheit) | 4× schärfer, Hand ~600 statt ~150 Pixel |
| Verknöchern | **Animate an**, mindestens eine Animation | sonst kommt kein Skelett mit |
| Stil | realistisch | |

### Im Bild/Prompt muss drinstehen

- **Hände offen, Finger gespreizt und einzeln sichtbar** — keine Fäuste, keine
  Hände in den Taschen, keine hinter dem Rücken.
- **Dünne taktische Handschuhe oder nackte Hände** — keine dicken Fäustlinge,
  keine Panzerhandschuhe. Was verschmolzen aussieht, kommt auch verschmolzen an.
- **Unterarme frei** — kurze Ärmel oder eng anliegend. Ein weiter Ärmel verdeckt
  genau das Stück, das man in der Ich-Ansicht sieht.
- Ganzkörper, aufrecht, Arme vom Körper weg (A-Pose).

### Woran du vor dem Abschicken erkennst, ob es taugt

In der Meshy-Vorschau ganz nah an eine Hand heranzoomen. **Vier Finger und ein
Daumen einzeln erkennbar, mit Spalten dazwischen?** Dann ist es gut. Sieht es aus
wie ein Fäustling mit eingeritzten Linien, noch mal würfeln — das kommt bei
Meshy häufiger vor, es ist kein Fehler von dir.

### Wenn das nicht reicht

Dann der zweite Weg: **nur ein Paar Unterarme mit Händen**, abgeschnitten am
Ellenbogen, nichts sonst im Bild. Dann geht die ganze Polygon- und Texturmenge in
die Hände statt in einen Körper, den man nie sieht. Nachteil: Meshy kann das nicht
verknöchern, die Fingerknochen müsste ich selbst einbauen — ungefähr ein Tag
Arbeit. Also erst Weg 1 probieren.

---

## 2. MAGAZINE UND ENERGIEZELLEN — 18 von 25 Waffen

Nur **7 von 25** Waffen haben ein Magazin, das man herausnehmen kann. Bei den
anderen 18 zieht die Figur beim Nachladen an etwas, das es nicht gibt. Das ist der
Grund, warum dir das Nachladen bei der Pistole und der Armbrust komisch vorkam.

Jedes Stück **einzeln bestellen**, ohne Waffe daneben, aufrecht stehend, **ohne
Sockel oder Podest** (Meshy stellt Gegenstände gern auf eine Platte — die muss ich
sonst wegschneiden). Textur ja, Polygonzahl ist hier egal, das sind kleine Teile.

| Stück | für welche Waffen |
|---|---|
| **Pistolenmagazin**, doppelreihig, gerade | `desert_eagle`, `iron_warden_pistol` |
| **Speedloader** für einen Revolver (6 Patronen im Stern) | `ir50_magnum` — die Trommel lässt sich bei einem verschweißten Netz nicht ausschwenken, ein Speedloader ist der Weg |
| **Gerades Sturmgewehr-Magazin** (AR-Form) | `neon_graffiti_rifle`, `no_mercy_rifle` |
| **Eine einzelne Schrotpatrone** | `voidbreaker_shotgun` — eine reicht, die vervielfache ich |
| **Eine Energiezelle / ein Akkupack**, am besten leuchtend | die 11 Energiewaffen (`plasma_blaster`, `mark2_raygun`, `violet_requiem`, `neon_requiem`, `crimson_coil_blaster`, `crimson_pulse_rifle`, `stellar_vortex_blaster`, `ironwrought_steam_blaster`, `cyberpunk_neon_blaster`, `futuristic_energy_rifle`, `retro_plasma_blaster`) — eine Zelle für alle |

Dass das Format passt, weißt du schon: in `assets/models/attachments/` liegen
bereits drei brauchbare Magazine (7,62×39, Kimber 1911, AK74-Trommel).

---

## 3. ZWEI AUFSÄTZE, DIE IM SPIEL SCHON ANGEKÜNDIGT SIND

In `src/attachments.js` stehen beide als Unterlauf-Aufsatz drin, mit dem Vermerk
„Modell fehlt noch" — im Spiel sind sie deshalb ausgegraut:

- **Granatwerfer** zum Unterschnallen (M203-Art), einzeln, ohne Gewehr
- **Flammenwerfer**-Düse zum Unterschnallen, einzeln, ohne Gewehr

---

## 4. EINE TEXTUR FEHLT

`retro_plasma_blaster` hat 40.000 Dreiecke, aber **keine einzige Textur** — die
Waffe ist im Spiel grau. Entweder in Meshy nachtexturieren lassen oder neu
erzeugen, diesmal mit Textur.

---

## Was ich daraus mache

- GLB herunterladen und irgendwohin legen, mir den Pfad sagen — Umpacken,
  Vermessen und Einbauen mache ich.
- Für Figuren messe ich vorher immer nach, was wirklich drin ist (Höhe,
  Blickrichtung, Schrittlänge je Animation, ruhige Stellen zum Stehen) und sage
  dir das Ergebnis, bevor etwas eingebaut wird.
- `images/` darf nicht auf den Server. Fertige Modelle kommen nach
  `assets/models/…`.
