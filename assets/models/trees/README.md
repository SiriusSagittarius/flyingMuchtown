# Aktive Baum-Modelle für Flying Much (`C1–C5`, CC0)

Dieser Ordner enthält die 5 ausgewählten texturierten Baum-Modelle aus dem **Quaternius Stylized Nature MegaKit (CC0 1.0 Public Domain)** (ohne die rote knorrige Eiche):

- **Laubbäume (`C1–C3`):**
  - `quaternius-textured/CommonTree_1.glb` (`6.265` Dreiecke)
  - `quaternius-textured/CommonTree_2.glb` (`5.648` Dreiecke)
  - `quaternius-textured/CommonTree_3.glb` (`3.505` Dreiecke)
- **Nadelbäume / Tannen (`C4–C5`):**
  - `quaternius-textured/Pine_1.glb` (`3.947` Dreiecke)
  - `quaternius-textured/Pine_2.glb` (`3.648` Dreiecke)

Alle 5 Modelle werden im Spiel automatisch über `src/tree-pack.js` in **Muchtown** (`src/nrw-level.js`) und auf der **Rennstrecke Much → Overath** (`src/track-level.js`) per `InstancedMesh` genutzt.

## Vorschau im Browser öffnen

Mit laufendem lokalen Server (`python -m http.server 8080 --bind 127.0.0.1`):

- `http://localhost:8080/tools/tree-gallery.html`
