// Waffen-Manifest: assets/models/weapons/weapons.json ist die einzige Stelle, an der steht,
// welche Waffenmodelle es gibt und wie sie heißen. Eine neue Waffe braucht keinen Code mehr:
// GLB-Datei nach assets/models/weapons/ legen, Eintrag ins Manifest, fertig.
//
// Was das Manifest NICHT enthalten kann, sind die eingemessenen Knotenpunkte eines Modells
// (Mündung, Patronenlager, Auswurf, Kimme, Magazinsitz, Handschutz) und die Handhaltung.
// Die beiden von Hand eingemessenen Waffen (pistol_meshy, hand_pistole) behalten ihre Werte in
// arsenal.js; alle Manifest-Waffen bekommen sie über `autoFit` aus der Bounding Box geschätzt.

const URL_MANIFEST = './assets/models/weapons/weapons.json';

let cached = null;

/** Lädt das Manifest einmal. Fehlt oder bricht die Datei, gibt es ein leeres Manifest. */
export async function loadWeaponManifest() {
  if (cached) return cached;
  try {
    const res = await fetch(URL_MANIFEST, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const m = await res.json();
    cached = {
      basePath: m.basePath || './assets/models/weapons/',
      attachmentPath: m.attachmentPath || './assets/models/attachments/',
      weapons: Array.isArray(m.weapons) ? m.weapons : [],
      builtin: Array.isArray(m.builtin) ? m.builtin : [],
      // Geschuetztuerme zum Aufstellen - stehen bewusst nicht in der Waffenauswahl
      turrets: Array.isArray(m.turrets) ? m.turrets : [],
      attachments: Array.isArray(m.attachments) ? m.attachments : [],
      props: Array.isArray(m.props) ? m.props : [],
    };
  } catch (err) {
    console.warn('[weapons] Manifest nicht geladen:', err?.message ?? err);
    cached = { basePath: './assets/models/weapons/', attachmentPath: './assets/models/attachments/',
      weapons: [], builtin: [], turrets: [], attachments: [], props: [] };
  }
  return cached;
}

/** Pfad zur GLB-Datei eines Manifest-Eintrags (auch der `builtin`-Liste) oder null. */
export function modelUrl(manifest, id) {
  const e = [...manifest.weapons, ...manifest.builtin, ...manifest.turrets,
    ...manifest.attachments, ...manifest.props].find((x) => x.id === id);
  return e ? manifest.basePath + e.file : null;
}

// Zielgrößen für autoFit: so lang (in Metern) soll das Modell im Blickfeld sein.
// Maß über die längste Kante der Bounding Box, damit die Skalierung des Exports keine Rolle spielt.
const TARGET_LEN = {
  pistol: 0.22, revolver: 0.25, crossbow: 0.62, blaster: 0.52,
  rifle: 0.82, assault_rifle: 0.86, lmg: 0.95, launcher: 1.05, shotgun: 0.78,
};

/**
 * Baut aus einem Manifest-Eintrag das, was arsenal.js für einen Katalogeintrag braucht.
 * `def` erbt vom passenden Grund-Def (Gewehr/MP/Pistole), die Zahlen kommen aus dem Manifest.
 */
export function entryToWeapon(manifest, e, defs) {
  const twoHand = e.hands !== 1;
  const base = twoHand ? (e.class === 'lmg' ? defs.rifle : defs.rifle) : defs.pistol;
  const st = e.stats || {};
  const def = {
    ...base,
    id: e.id,
    label: e.label,
    rpm: st.rpm || base.rpm,
    magSize: st.magSize ?? base.magSize,
    reserve: st.reserve ?? base.reserve,
    damage: st.damage ?? base.damage,
    // Zweihaender zielen wie die Taiga-47, an der sie ausgerichtet werden: Auge 34 cm hinter
    // der Kimme (Wangenanschlag). Der Grundwert des Code-Gewehrs (11,5 cm) ist fuer dessen
    // Zielfernrohr-Tubus gedacht - bei Kimme und Korn steckte die Kamera damit im Modell.
    ...(twoHand ? { eyeRelief: 0.34, viewFov: 0.9, adsTime: 0.26, magLen: 0.19 } : {}),
    // Einhaendig gefuehrt ("hands": 1): die Stuetzhand ist nur beim Nachladen im Bild,
    // sonst haelt sie nichts (viewmodel.js, _solveHands).
    einhand: !twoHand,
    // Eigene Art zu laden. Im Manifest: "nachladen": "klappe" — das Vorderteil klappt
    // herunter, eine Energiezelle kommt hinein (clips.js, klappeNachladen). Die Armbrust
    // braucht keinen Eintrag: kein Magazin, stattdessen Sehne spannen und Bolzen auflegen.
    ...(e.nachladen ? { reloadKind: e.nachladen }
      : e.class === 'crossbow' ? { reloadKind: 'armbrust' } : {}),
  };
  return {
    id: e.id,
    name: e.label,
    class: e.slot === 'secondary' ? 'secondary' : 'primary',
    role: e.role || e.class,
    build: null,
    def,
    fireMode: e.fireMode === 'semi' ? 'semi' : 'auto',
    sound: e.sound || 'rifle',
    camKick: twoHand ? 1.2 : 1.1,
    flashScale: twoHand ? 1 : 0.7,
    fxClass: twoHand ? 'carbine' : 'pistol',
    magazineSize: def.magSize,
    reserveAmmo: def.reserve,
    roundsPerMinute: def.rpm,
    damage: def.damage,
    // Vorschaubild: im Manifest "card" setzen (die Bilder von Meshy sind PNG),
    // sonst wird ui/armory/<id>.webp erwartet wie bei den aelteren Waffen.
    cardArt: e.card ? `./ui/armory/${e.card}` : `./ui/armory/${e.id}.webp`,
    // Erst beim Ausrüsten laden: die Modelle sind groß, der Spielstart soll nicht darauf warten.
    deferred: true,
    // Angegossenes Zielfernrohr: beim Zielen zoomt die Kamera und die Fernrohr-Maske legt sich
    // uebers Bild (wie beim M98). Ohne das schaut das Auge ueber das Rohr statt hindurch.
    ...(e.scope ? { scope: { zoomFov: e.scope.zoomFov ?? 30, overlay: e.scope.overlay ?? '' } } : {}),
    // Sichtbares Geschoss (src/projectiles.js): Art, Farbe, Tempo, Groesse, Schrotkugeln.
    // Ohne Eintrag fliegt eine Leuchtspur; die Armbrust verschiesst Bolzen und hat kein Muendungsfeuer.
    projectile: e.projectile ? { ...e.projectile } : (e.class === 'crossbow' ? { type: 'bolzen' } : null),
    // Munition (Waffenkammer): jede Waffe verschiesst ihre eigene, z. B. "7,62 x 39 mm" oder "Plasmazelle".
    ammo: e.ammo ?? null,
    // Der Manifest-Eintrag selbst: die Waffenkammer liest daraus Bauart, Haende und angegossenes Visier,
    // um die passenden Aufsatz-Plaetze zu bestimmen (attachments.js, passendeAufsaetze).
    quelle: e,
    glb: {
      url: manifest.basePath + e.file,
      autoFit: true,
      // "len" im Manifest schlaegt die Klasse: eine einhaendige Raygun ist keine 52-cm-Waffe.
      targetLen: e.len ?? TARGET_LEN[e.class] ?? (twoHand ? 0.85 : 0.24),
      twoHand,
      // Bauart fuer die Hoehengrenze in autoFitGlb: Gewehre duerfen hoeher sein als Blaster.
      klasse: e.class,
      // Bringt das Modell sein Magazin als eigenen Knoten mit ("magTeil": "Magazin"), nimmt
      // das Nachladen genau dieses Teil heraus - ganz, ohne Schnittebene ("fit": { "mag" }).
      magPart: e.magTeil ?? null,
      // Nachkorrektur je Waffe, falls autoFit danebenliegt: im Manifest "fit" setzen.
      // rotY/rotX/rotZ in Radiant (nach der automatischen Ausrichtung), scale als Faktor,
      // offset als [x, y, z] in Metern. flipZ: true dreht eine falsch herum liegende Waffe.
      fit: e.fit || {},
    },
  };
}

/** Alle Manifest-Waffen als Katalogeinträge. */
export function manifestWeapons(manifest, defs) {
  // "versteckt": true nimmt eine Waffe aus der Auswahl, ohne den Eintrag zu loeschen
  return manifest.weapons.filter((e) => !e.versteckt).map((e) => entryToWeapon(manifest, e, defs));
}
