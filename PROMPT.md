# Auftrag: Raygun-Nachladen reparieren, alle Ärmel als Kampfanzug

Projekt: Flying Much (Three.js, Browser). Es geht nur um die Ego-Sicht: Arme, Hände und das Nachladen der Raygun.

Videos kannst du nicht abspielen, deshalb liegt die Aufnahme hier als Bilder. **Sieh dir zuerst alle Bilder in `bilder/` an, bevor du Code anfasst.** Bei Bedarf liegen in `einzelbilder/` die unbearbeiteten Originale.

| Datei in `bilder/` | Zeigt |
|---|---|
| `01_ganzes_video.jpg` | Überblick: Schießen, Nachladen, Schießen |
| `02` bis `04_nachladen_teil…` | Nachladen Bild für Bild |
| `05` bis `11_fehler_A` bis `G` | je ein Fehler, mit Pfeilen markiert |
| `12_soll_skizze.jpg` | so muss es am Ende aussehen |

Bild-Nummern zählen Videobilder bei 30 Bildern pro Sekunde. Pixelangaben gelten für 1920 Pixel Breite. „Lauf“ meint das vordere Klappteil der Raygun mit goldenen Ringen und dunkelrotem Kopf.

## Was falsch läuft

- **A. Linke Hand ohne Arm** (Bild 101 bis 125 und 134 bis 163): Sie ist ein loser, hohler Handschuh. Man schaut in die offene Stulpe. Handgelenk, Unterarm und Ärmel fehlen.
- **B. Die Arme passen nicht zusammen:** Der rechte Arm sieht aus wie der aus der `Soldier.glb` von Three.js (gleiche Daumenplatte, gleiche Kratzer, gleicher Schuppenstoff). Seine beige Unterarmpanzerung wirkt aus der Nähe wie nackte Haut. Die linke Hand ist ein anderes Modell.
- **C. Falsche Seite, falsch herum:** Die linke Hand kommt rechts unten unter dem rechten Arm hervor (Bild 101, 135) und verschwindet auch dort (Bild 123, 124). Die Stulpe zeigt zur Kamera, die Finger zeigen nach rechts unten statt zum Lauf.
- **D. Die Finger greifen nichts:** Lauf und Batterie liegen nur vor der offenen Hand (Bild 117 bis 121, 136 bis 155). In Bild 163 ragt eine Fingerspitze rechts neben der Waffe heraus. Eine alte Batterie sieht man nie, die Hand geht in Bild 122 leer weg.
- **E. Die Hand springt und verschwindet:** Von Bild 135 auf 136 springt sie rund 440 Pixel. Die Aufnahme hat einzelne doppelte Bilder, trotzdem dauert der ganze Weg vom Bildrand zur Waffe nur rund 0,1 s. In Bild 163 klebt die Hand noch an der Waffe, in Bild 164 ist sie weg.
- **F. Der rechte Arm kippt starr mit:** Waffe, Hand und Unterarm drehen sich wie ein Stück um rund 40 Grad. Der Ellbogen steigt bis über die Hand, der Arm liegt quer über der rechten Bildhälfte (Bild 103 bis 155).
- **G. Rosa Streifen beim Schießen** (Bild 15, 23, 54, 61, 84, 91, 216): Vermutlich zeichnet das Mündungslicht die Streifen auf den Arm. Er sieht dabei aus wie Plastik.

Die Bewegung von Waffe, Lauf und Batterie ist brauchbar und bleibt. Kaputt sind nur Hände und Arme.

## Das Ziel

**Ärmel: überall derselbe Kampfanzug**

- Gilt für den linken und den rechten Arm und für jede Waffe in der Ego-Sicht. Beide Arme haben dasselbe Modell und dasselbe Material.
- Stoffärmel bis zum Handgelenk, Oliv wie der Stoff am Ellbogen vom Soldier, mit Tarnmuster und leichten Falten.
- Keine beigen Flächen mehr. Panzerplatten dürfen bleiben, aber dunkeloliv. Nichts darf wie nackte Haut aussehen.
- Schwarze Handschuhe, alle Finger geschlossen, auch Daumen und Handrücken.
- Matter Stoff: `roughness` etwa 0,9 und `metalness` 0.

**Bewegung**

- Der linke Arm kommt von links unten ins Bild und geht dort wieder raus, immer mit Ärmel und Handgelenk.
- Die linke Hand umschließt den Lauf und hält die Batterie sichtbar mit Daumen und Fingern.
- Der rechte Ellbogen bleibt unten rechts. Beim Kippen der Waffe knickt nur das Handgelenk.

## So gehst du vor

### 1. Bestand aufnehmen, noch nichts ändern

- Finde im Code: wo die Raygun für die Ego-Sicht geladen wird, woher der rechte Arm kommt, welche Datei der linke Handschuh ist, welcher Code ihn bewegt, ob Waffe, Lauf und Batterie einen eigenen Clip haben und wann die Munition gesetzt wird.
- Prüfe, ob Blender läuft (`blender --version`, sonst unter `C:\Program Files\Blender Foundation\` suchen). Schreib die Skripte passend zu dieser Version.
- Schreib mir in wenigen Zeilen, was du gefunden hast, und mach dann direkt weiter.

### 2. Beide Arme in Blender neu bauen

Leg ein Skript an, zum Beispiel `tools/blender/build_fp_arms.py`, und starte es mit `blender --background --python <skript>`.

- Nimm die `Soldier.glb` aus dem Projekt. Sie hat beide Arme mit allen Fingerknochen (`mixamorig:LeftHandIndex1` und so weiter), der linke Arm muss also nicht neu modelliert werden.
- Lösch in der Blender-Szene alles außer den beiden Armen samt Skelett. Behalte den Oberarm, damit das offene Ende nie ins Bild kommt.
- Mach die Arme glatter (eine Stufe Subdivision, Shade Smooth). Unterarm und Hand haben nur rund 1.450 Dreiecke pro Seite.
- Gib den Armen ein eigenes Material mit eigener Textur in 2048 × 2048. Die Soldier-Textur hat 1024 × 1024 für den ganzen Körper und wird aus der Nähe matschig. Das Körpermaterial selbst nicht ändern, sonst färbt sich die ganze Figur um.
- Achtung Maßstab: Die Datei ist in Zentimetern gebaut, der Wurzelknoten `Character` hat Skalierung 0,01 und ist um 90 Grad gedreht.
- Rendere beide Arme nebeneinander, sieh dir das Bild selbst an, zeig es mir und arbeite weiter.

### 3. Nachladen in Blender animieren

- Lade die Raygun mit ihrer Nachlade-Bewegung in dieselbe Szene. Die Hände richten sich nach der Waffe, nicht umgekehrt.
- Leg eine Kamera mit demselben Blickwinkel und derselben Position wie im Spiel an. Dein Render der Ruhehaltung muss zu `einzelbilder/bild_098_3.27s_ruhehaltung.jpg` passen. Erst dann weiter.
- Verankere die Schultern an der Kamera, nicht an der Waffe. Steuere die Unterarme per IK, mit Ellbogen-Zielen links unten und rechts unten außerhalb des Bildes.
- Binde die rechte Hand fest an den Griff. Häng die Zielpunkte der linken Hand an Lauf und Batterie, damit sie genau mitgeht.
- Leg für die linke Hand drei Fingerhaltungen an: locker offen, Lauf umschlossen, Batterie gehalten.
- Bewegungen weich anfahren und abbremsen, keine linearen Rucke.

| Zeit ab Start | Videobild | Waffe (bleibt) | Linke Hand (neu) |
|---|---|---|---|
| 0,00 bis 0,30 s | 99 bis 108 | kippt | kommt von links unten, Finger locker offen |
| 0,30 bis 0,65 s | 108 bis 118 | Lauf klappt nach unten | umschließt den Lauf und zieht ihn auf |
| 0,65 bis 1,00 s | 118 bis 129 | Lauf hängt offen | nimmt die alte Batterie heraus und geht nach links unten aus dem Bild |
| 1,00 bis 1,25 s | 129 bis 136 | Lauf hängt offen | kommt von links unten mit der neuen Batterie |
| 1,25 bis 1,60 s | 136 bis 147 | Batterie geht in den Lauf | drückt sie hinein |
| 1,60 bis 1,90 s | 147 bis 156 | noch gekippt | lässt los und umschließt den Lauf |
| 1,90 bis 2,05 s | 156 bis 160 | kippt zurück, Lauf klappt zu | drückt den Lauf hoch |
| 2,05 bis 2,25 s | 160 bis 166 | Ruhehaltung, Munition wird gesetzt | geht nach links unten aus dem Bild |

- Die Batterie muss auch unterwegs in der Hand zu sehen sein. Nimm dafür dasselbe Modell wie in der Waffe und übergib ohne sichtbaren Sprung. Dasselbe Modell dient auch als alte Batterie. Wird das zu aufwendig, lass die Hand beim ersten Weg leer weggehen und sag es mir.
- Rendere aus der Spielkamera mindestens ein Bild pro Tabellenzeile, sieh dir jedes an und korrigiere, bevor du exportierst.
- GLB speichert weder IK noch Constraints. Backe vor dem Export alles auf Keyframes, dann kommt die Bewegung sicher im Spiel an.
- Exportiere als neue GLB neben die vorhandenen Modelle, zum Beispiel `fp_arms.glb`. Nichts überschreiben.

### 4. In Three.js einbauen

- Nimm den alten Handschuh und seinen Bewegungscode aus dem Raygun-Nachladen heraus. Die Modelldatei bleibt liegen.
- Spiel die Arme mit `AnimationMixer`, `LoopOnce` und `clampWhenFinished = true` ab, mit gleichem Start und gleichem Tempo wie die Waffe.
- Rückstoß und Laufbewegung wirken wie bisher auf Waffe und Arme zusammen. Nur das Kippen beim Nachladen kommt aus der Animation.
- Bei Abbruch (Waffe wechseln, sterben, auf ein Fahrzeug oder den Besen steigen) gehen die Arme sauber in die Ruhehaltung zurück.
- Setz `frustumCulled = false` an den Arm-Meshes, sonst können sie während der Animation verschwinden.
- Der GLTFLoader entfernt den Doppelpunkt aus Knochennamen: im Code `mixamorigLeftHand`, in Blender `mixamorig:LeftHand`.
- Blende den linken Arm nur aus, wenn er ganz außerhalb des Bildes ist.
- Andere Waffen in der Ego-Sicht bekommen dieselben Ärmel und Handschuhe. Ihre Animationen baust du nicht um.
- Sind die rosa Streifen danach noch da, verringere Stärke oder Reichweite des Mündungslichts, bis der Arm höchstens leicht rosa aufhellt.

### 5. Prüfen, bevor du „fertig“ sagst

Starte das Spiel, halte das Nachladen bei 0,15 / 0,45 / 0,85 / 1,15 / 1,45 / 1,75 / 2,00 / 2,20 s an, mach je einen Screenshot und sieh ihn dir an. Ein Debug-Schalter dafür ist erlaubt, muss am Ende aber wieder raus.

- [ ] Nirgends eine offene Stulpe oder ein abgeschnittenes Armende
- [ ] Linker Arm kommt und geht nur links unten
- [ ] Beide Ärmel gleich, Kampfanzug bis zum Handgelenk, kein Hautton
- [ ] Finger umschließen Lauf und Batterie, nichts steckt in der Waffe oder in der rechten Hand
- [ ] Rechter Ellbogen liegt nie höher als die Hand
- [ ] Keine Sprünge: Der Weg vom Bildrand zur Waffe dauert mindestens 0,25 s
- [ ] Linke Hand verschwindet nie mitten im Bild
- [ ] Nachladen dauert weiter rund 2,2 s, die Munition stimmt (im Video 7/75 auf 15/67)
- [ ] Ruhehaltung der Waffe ist unverändert
- [ ] Schießen, Laufen, Waffenwechsel und Abbruch mitten im Nachladen funktionieren

## Grenzen

- Nicht ändern: Raygun-Modell, Bewegung von Waffe, Lauf und Batterie, Schaden, Feuerrate, Munitionslogik, HUD, Karte, Mehrspieler-Code und die Spielfigur in der Außenansicht.
- Keine Dateien löschen, keine neuen Pakete installieren, nichts committen, pushen oder auf den Server laden.
- Läuft Blender nicht, fehlt die `Soldier.glb` oder kommt der rechte Arm aus einem anderen Modell, dann halt an und frag mich. Bau keine Notlösung aus losen Teilen.

## Zum Schluss

Sag mir kurz: welche Dateien neu oder geändert sind, wie ich es teste, welche anderen Waffen noch falsche Hände haben und ob die Ärmel der Spielfigur von außen noch zu den neuen passen.
