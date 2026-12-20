/**
 * Spieler-Profil, Coins, Lebenspunkte, Panzerung, Fahrzeuge & Outfits (gespeichert in localStorage).
 * Mit Google-Konto kommt der Stand zusätzlich vom Spielserver und geht dorthin zurück (setAccount, exportData,
 * src/spielstand.js). Als Gast (setGuest(true)) beginnt jeder Besuch mit einem frischen Profil, und nichts davon
 * wird gespeichert.
 */

const STORAGE_KEY = 'rod.profile.v1';

export const VEHICLE_CATALOG = [
  {
    id: 'broom',
    name: 'Hexenbesen',
    icon: '🧹',
    price: 0,
    topSpeedKmh: 161,
    desc: 'Frei über Dächer fliegen, Loopings, Energieball, Schild & Minigun.',
  },
  {
    id: 'moto',
    name: 'Bergische Enduro',
    icon: '🏍️',
    price: 400,
    topSpeedKmh: 138,
    desc: 'Wendiges Motorrad mit starker Beschleunigung und Kurven-Schräglage.',
  },
  {
    id: 'car',
    name: 'Ferrari 458 Italia',
    icon: '🏎️',
    price: 850,
    topSpeedKmh: 210,
    desc: 'Supersportwagen aus der Garage: Metallic-Lack, Glasdach, lenkbare Vorderräder & Turbo.',
  },
  {
    id: 'bike',
    name: 'Carbon-Mountainbike',
    icon: '🚲',
    price: 180,
    topSpeedKmh: 58,
    desc: 'Hochdetailliertes Carbon-Rad (CarbonFrameBike) mit Federgabel und Kurvenlage.',
  },
  {
    id: 'hover',
    name: 'Hoverbike',
    icon: '🚀',
    price: 0,
    topSpeedKmh: 200,
    desc: 'Schwebt über Straßen, Wiesen und Wasser – jeder hat eins in der Garage. Modell: TuppsM (CC-BY-4.0).',
  },
  {
    id: 'sleigh',
    name: 'Weihnachtsschlitten',
    icon: '🛷',
    price: 650,
    topSpeedKmh: 155,
    desc: 'Festlicher Rot-Gold-Schlitten mit zwei Rentieren inkl. Rudolph & Geschenkesack.',
  },
];

export const OUTFIT_CATALOG = {
  suit: [
    { id: 'suit_default', name: 'Soldaten-Oliv', color: '#ffffff', price: 0 },
    { id: 'suit_red', name: 'Feuerwehr-Rot', color: '#e23b2e', price: 90 },
    { id: 'suit_blue', name: 'Racer-Blau', color: '#2b7fff', price: 90 },
    { id: 'suit_green', name: 'Bergisch Grün', color: '#39a85b', price: 90 },
    { id: 'suit_black', name: 'Nacht-Stealth', color: '#262b33', price: 120 },
    { id: 'suit_white', name: 'Alpin-Weiß', color: '#eef3f8', price: 110 },
    { id: 'suit_gold', name: 'Champion-Gold', color: '#f3b72f', price: 220 },
  ],
  visor: [
    { id: 'visor_cyan', name: 'Eis-Cyan', color: '#4ee6ff', price: 0 },
    { id: 'visor_amber', name: 'Gold-Orange', color: '#ff9d2e', price: 60 },
    { id: 'visor_crimson', name: 'Rubin-Rot', color: '#ff385c', price: 60 },
    { id: 'visor_mint', name: 'Neon-Mint', color: '#4eff9e', price: 60 },
    { id: 'visor_purple', name: 'Cyber-Violett', color: '#b46cff', price: 80 },
  ],
  hat: [
    { id: 'none', name: 'Ohne Kopfbedeckung', price: 0 },
    { id: 'hat_cap', name: 'Basecap', color: '#d93829', price: 80 },
    { id: 'hat_helmet', name: 'Rennhelm', color: '#2a7bff', price: 140 },
    { id: 'hat_wizard', name: 'Zauberhut', color: '#3b2c68', price: 160 },
    { id: 'hat_crown', name: 'Goldkrone', color: '#ffd23f', price: 280 },
  ],
  glasses: [
    { id: 'none', name: 'Keine Brille', price: 0 },
    { id: 'gl_shades', name: 'Sonnenbrille', color: '#111418', price: 70 },
    { id: 'gl_goggles', name: 'Fliegerbrille', color: '#c4813d', price: 110 },
  ],
  cape: [
    { id: 'none', name: 'Kein Umhang', price: 0 },
    { id: 'cape_red', name: 'Rotes Cape', color: '#cc2929', price: 150 },
    { id: 'cape_gold', name: 'Gold-Umhang', color: '#e6b42e', price: 240 },
  ],
};

const LEVEL_XP = [0, 200, 500, 900, 1400, 2000, 2800, 3800, 5000, 6500];

export function levelFromXp(xp = 0) {
  const v = Math.max(0, Math.round(Number(xp) || 0));
  let level = 1;
  for (let i = 1; i < LEVEL_XP.length; i++) {
    if (v >= LEVEL_XP[i]) level = i + 1;
  }
  const prevXp = LEVEL_XP[level - 1] ?? 0;
  const nextXp = LEVEL_XP[level] ?? (prevXp + 1800);
  const progress = Math.max(0, Math.min(1, (v - prevXp) / Math.max(1, nextXp - prevXp)));
  return { level, xp: v, prevXp, nextXp, progress };
}

function defaultData() {
  return {
    coins: 600,
    bankBalance: 0,
    bankProvider: 'vrbank',
    xp: 0,
    hp: 100,
    maxHp: 100,
    armor: 50,
    maxArmor: 100,
    ownedVehicles: ['broom', 'hover'],   // Besen und Hoverbike hat jeder
    activeVehicle: 'broom',
    ownedItems: ['suit_default', 'visor_cyan', 'none'],
    outfit: {
      suit: 'suit_default',
      visor: 'visor_cyan',
      hat: 'none',
      glasses: 'none',
      cape: 'none',
    },
    spawnPoint: null,
    showShops: false,
    bestRaces: {},
    bestGhosts: {},
    stats: {
      gatesPassed: 0,
      racesWon: 0,
      billiardWins: 0,
      shopsVisited: 0,
      deliveries: 0,
    },
  };
}

function loadRaw() {
  try {
    return normalize(JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'));
  } catch {
    return defaultData();
  }
}

/** Gespeicherten Stand (aus dem Browser oder vom Server) mit den Vorgaben auffüllen und auf gültige Werte bringen. */
function normalize(raw) {
  const def = defaultData();
  try {
    if (!raw || typeof raw !== 'object') return def;
    const merged = {
      ...def,
      ...raw,
      outfit: { ...def.outfit, ...(raw.outfit || {}) },
      bestRaces: { ...(raw.bestRaces || {}) },
      bestGhosts: { ...(raw.bestGhosts || {}) },
      stats: { ...def.stats, ...(raw.stats || {}) },
    };
    if (!Array.isArray(merged.ownedVehicles) || !merged.ownedVehicles.includes('broom')) {
      merged.ownedVehicles = ['broom', ...(Array.isArray(merged.ownedVehicles) ? merged.ownedVehicles : [])];
    }
    if (!merged.ownedVehicles.includes('hover')) merged.ownedVehicles.push('hover');   // auch alte Profile
    if (!Array.isArray(merged.ownedItems)) merged.ownedItems = def.ownedItems.slice();
    for (const baseId of ['suit_default', 'visor_cyan', 'none']) {
      if (!merged.ownedItems.includes(baseId)) merged.ownedItems.push(baseId);
    }
    if (!merged.ownedVehicles.includes(merged.activeVehicle)) merged.activeVehicle = 'broom';
    merged.coins = Math.max(0, Math.round(Number(merged.coins) || 0));
    merged.bankBalance = Math.max(0, Math.round(Number(merged.bankBalance) || 0));
    merged.bankProvider = merged.bankProvider === 'sparkasse' ? 'sparkasse' : 'vrbank';
    merged.xp = Math.max(0, Math.round(Number(merged.xp) || 0));
    merged.showShops = !!merged.showShops;
    if (merged.spawnPoint && (!Number.isFinite(merged.spawnPoint.x) || !Number.isFinite(merged.spawnPoint.z))) {
      merged.spawnPoint = null;
    }
    merged.maxHp = 100;
    merged.maxArmor = 100;
    merged.hp = Math.max(1, Math.min(merged.maxHp, Number(merged.hp) || 100));
    merged.armor = Math.max(0, Math.min(merged.maxArmor, Number.isFinite(Number(merged.armor)) ? Number(merged.armor) : 50));
    return merged;
  } catch {
    return def;
  }
}

export function createProfile() {
  let d = loadRaw();
  let guest = false;               // Gast: Fortschritt nur im Speicher, nichts landet in localStorage
  const listeners = new Set();

  function save() {
    if (!guest) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
      } catch {
        /* Speicher voll / privat */
      }
    }
    for (const cb of listeners) cb(api);
  }

  const api = {
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    get guest() { return guest; },
    /** true: als Gast mit frischem Profil spielen (wird nicht gespeichert). false: gespeichertes Profil laden. */
    setGuest(on) {
      guest = !!on;
      d = guest ? defaultData() : loadRaw();
      for (const cb of listeners) cb(api);
    },
    /** Stand des Google-Kontos (vom Server, src/spielstand.js) übernehmen. Geisterfahrten bleiben die aus diesem Browser. */
    setAccount(data) {
      const ghosts = loadRaw().bestGhosts;
      guest = false;
      d = normalize({ ...(data && typeof data === 'object' ? data : {}), bestGhosts: ghosts });
      save();
    },
    /** Stand zum Hochladen auf den Server: alles außer den Geisterfahrten (die sind groß und bleiben im Browser). */
    exportData() {
      const { bestGhosts: _g, ...rest } = d;
      return rest;
    },
    get coins() { return d.coins; },
    get bankBalance() { return d.bankBalance; },
    get bankProvider() { return d.bankProvider; },
    get xp() { return d.xp; },
    get level() { return levelFromXp(d.xp).level; },
    levelInfo() { return levelFromXp(d.xp); },
    get hp() { return d.hp; },
    get maxHp() { return d.maxHp; },
    get armor() { return d.armor; },
    get maxArmor() { return d.maxArmor; },
    get activeVehicle() { return d.activeVehicle; },
    get ownedVehicles() { return d.ownedVehicles.slice(); },
    get ownedItems() { return d.ownedItems.slice(); },
    get outfit() { return { ...d.outfit }; },
    get spawnPoint() { return d.spawnPoint ? { ...d.spawnPoint } : null; },
    get showShops() { return !!d.showShops; },
    get bestRaces() { return { ...d.bestRaces }; },
    get stats() { return { ...d.stats }; },

    ownsVehicle(id) { return d.ownedVehicles.includes(id); },
    ownsItem(id) { return id === 'none' || d.ownedItems.includes(id); },

    addCoins(amount) {
      const n = Math.round(Number(amount) || 0);
      if (n <= 0) return false;
      d.coins += n;
      save();
      return true;
    },
    addXp(amount) {
      const n = Math.round(Number(amount) || 0);
      if (n <= 0) return { leveledUp: false, level: levelFromXp(d.xp).level };
      const before = levelFromXp(d.xp).level;
      d.xp += n;
      const after = levelFromXp(d.xp).level;
      save();
      return { leveledUp: after > before, level: after, gained: n };
    },
    setBankProvider(p) {
      d.bankProvider = p === 'sparkasse' ? 'sparkasse' : 'vrbank';
      save();
    },
    deposit(amount) {
      const n = amount === 'all' ? d.coins : Math.min(d.coins, Math.max(0, Math.round(Number(amount) || 0)));
      if (n <= 0) return { ok: false, reason: 'Kein Bargeld zum Einzahlen' };
      d.coins -= n;
      d.bankBalance += n;
      save();
      return { ok: true, amount: n };
    },
    withdraw(amount) {
      const n = amount === 'all' ? d.bankBalance : Math.min(d.bankBalance, Math.max(0, Math.round(Number(amount) || 0)));
      if (n <= 0) return { ok: false, reason: 'Kein Guthaben zum Abheben' };
      d.bankBalance -= n;
      d.coins += n;
      save();
      return { ok: true, amount: n };
    },
    setSpawnPoint(sp) {
      if (!sp || !Number.isFinite(sp.x) || !Number.isFinite(sp.z)) return;
      d.spawnPoint = {
        x: Math.round(sp.x * 10) / 10,
        z: Math.round(sp.z * 10) / 10,
        yaw: Number.isFinite(sp.yaw) ? Math.round(sp.yaw * 100) / 100 : Math.PI,
        label: String(sp.label || 'Meine Wohnung').slice(0, 48),
      };
      save();
    },
    setShowShops(vis) {
      d.showShops = !!vis;
      save();
    },
    getGhost(trackId) {
      return d.bestGhosts?.[trackId] || null;
    },
    recordGhost(trackId, timeSec, samples) {
      if (!Array.isArray(samples) || samples.length < 3) return false;
      const prev = d.bestGhosts?.[trackId];
      if (!prev || timeSec <= prev.timeSec + 0.01) {
        d.bestGhosts = { ...(d.bestGhosts || {}), [trackId]: { timeSec: +timeSec.toFixed(2), samples } };
        save();
        return true;
      }
      return false;
    },
    spendCoins(amount) {
      const n = Math.round(Number(amount) || 0);
      if (n < 0 || d.coins < n) return false;
      d.coins -= n;
      save();
      return true;
    },
    heal(hpGain = 0, armorGain = 0) {
      const prevHp = d.hp;
      const prevArmor = d.armor;
      d.hp = Math.min(d.maxHp, Math.max(0, d.hp + hpGain));
      d.armor = Math.min(d.maxArmor, Math.max(0, d.armor + armorGain));
      if (d.hp !== prevHp || d.armor !== prevArmor) save();
      return d.hp !== prevHp || d.armor !== prevArmor;
    },
    setVitals(hp, armor) {
      d.hp = Math.min(d.maxHp, Math.max(0, hp));
      d.armor = Math.min(d.maxArmor, Math.max(0, armor));
      save();
    },
    /** Aufprallschaden: Panzerung fängt 75% ab, solange sie > 0 ist. Gibt true bei HP <= 0 zurück. */
    takeDamage(rawDmg) {
      const dmg = Math.max(0, Number(rawDmg) || 0);
      if (dmg <= 0) return false;
      let hpLoss = dmg;
      if (d.armor > 0) {
        const absorbed = Math.min(d.armor, dmg * 0.75);
        d.armor = Math.max(0, d.armor - absorbed);
        hpLoss = dmg - absorbed;
      }
      d.hp = Math.max(0, d.hp - hpLoss);
      save();
      return d.hp <= 0;
    },
    respawnVitals() {
      d.hp = 100;
      d.armor = Math.max(d.armor, 25);
      save();
    },

    buyVehicle(id) {
      const v = VEHICLE_CATALOG.find((x) => x.id === id);
      if (!v) return { ok: false, reason: 'Unbekanntes Fahrzeug' };
      if (d.ownedVehicles.includes(id)) {
        d.activeVehicle = id;
        save();
        return { ok: true, already: true };
      }
      if (d.coins < v.price) return { ok: false, reason: `Es fehlen ${v.price - d.coins} Coins` };
      d.coins -= v.price;
      d.ownedVehicles.push(id);
      d.activeVehicle = id;
      save();
      return { ok: true };
    },
    selectVehicle(id) {
      if (!d.ownedVehicles.includes(id)) return false;
      d.activeVehicle = id;
      save();
      return true;
    },

    buyOrEquipOutfit(category, itemId) {
      const list = OUTFIT_CATALOG[category];
      if (!list) return { ok: false, reason: 'Kategorie unbekannt' };
      const item = list.find((x) => x.id === itemId);
      if (!item) return { ok: false, reason: 'Artikel nicht gefunden' };
      if (!this.ownsItem(itemId)) {
        if (d.coins < item.price) return { ok: false, reason: `Es fehlen ${item.price - d.coins} Coins` };
        d.coins -= item.price;
        d.ownedItems.push(itemId);
      }
      d.outfit[category] = itemId;
      save();
      return { ok: true, item };
    },

    recordRaceTime(trackId, timeSec) {
      const prev = d.bestRaces[trackId];
      const isRecord = !prev || timeSec < prev;
      if (isRecord) d.bestRaces[trackId] = +timeSec.toFixed(2);
      d.stats.racesWon++;
      save();
      return isRecord;
    },
    bumpStat(key, delta = 1) {
      d.stats[key] = (d.stats[key] || 0) + delta;
      save();
    },
  };
  return api;
}
