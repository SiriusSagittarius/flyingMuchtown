// Autos zum Fahren: BMW M5 (E39) und Mercedes CLK 55 AMG.
//
// Die Modelle kommen aus tools/car_build.py (Blender): Ursprung = Boden zwischen den Achsen, vorne = +z, links = +x.
// Gelenke im glTF: door_FL/FR/RL/RR, hood, trunk (Extras openAxis/openAngle/label), wheel_XX (lenkt) mit spin_XX
// (dreht), steering (Extras spinAxis). Am Wurzelknoten CAR stehen wheelRadius, wheelBase, track und eye (Fahrerauge).
//
// Steuerung (PC): zu Fuß F = einsteigen, E = Tür / Haube / Kofferraum öffnen, auf die man schaut.
// Im Auto: Maus lenkt wie beim Besen (dahin, wohin man schaut), W/S Gas/Bremse (rückwärts), A/D lenken zusätzlich,
// V Blick zurück hinter das Auto, Leertaste Handbremse, Shift Boost, F aussteigen, C Kamera,
// L Licht, H Hupe, 1–6 Türen/Haube/Kofferraum, R Auto aufrichten, B aussteigen und auf den Besen.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODELS = [
  { id: 'bmw', name: 'BMW M5', url: './assets/models/autos/bmw_m5.glb?v=1', vmax: 52, accel: 9.0 },
  { id: 'mercedes', name: 'Mercedes CLK 55 AMG', url: './assets/models/autos/mercedes_clk55.glb?v=1', vmax: 54, accel: 9.6 },
];
const PART_KEYS = { Digit1: 'door_FL', Digit2: 'door_FR', Digit3: 'door_RL', Digit4: 'door_RR', Digit5: 'hood', Digit6: 'trunk' };
const GRAV = 18;
const ENTER_DIST = 4.2;              // m vom Auto (Kastenrand) für „F: einsteigen“
const PART_SPEED = 1.8;              // Öffnen/Schließen in 1/1.8 s
const MAUS_VOLL = 0.45;              // rad zwischen Blick und Auto, ab dem die Maus voll einschlägt

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const AX_Y = new THREE.Vector3(0, 1, 0), AX_X = new THREE.Vector3(1, 0, 0);
const ease = (t) => t * t * (3 - 2 * t);

/** an = false: Autos ausgeblendet – die Modelle werden gar nicht erst geladen, geparkt wird nichts. */
export function createCars({ scene, camera, renderer, audio, groundAt, pushOut, bounds, an = true }) {
  const cars = [];
  let driving = null;
  let camMode = 'chase';                                   // 'chase' | 'cockpit'
  const look = { yaw: 0, pitch: 0, idle: 0 };
  const camPos = new THREE.Vector3();
  let pendingPlace = null;
  let lightsOn = false, hornOn = false;
  let engine = null, horn = null;
  let shake = 0;
  let fov = 75;

  // ---------- Anzeige ----------
  const css = document.createElement('style');
  css.textContent = `
    #carHint{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:16;display:none;padding:7px 16px;border-radius:10px;
      background:rgba(8,14,20,.8);border:1px solid rgba(255,204,64,.55);color:#ffe7a0;font:700 14px/1.4 system-ui,sans-serif;pointer-events:none;text-align:center}
    body.driving #cockpitHud,body.driving #interactPrompt{display:none!important}   /* eigener Tacho im Auto */
    #carHud{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:16;display:none;flex-direction:column;align-items:center;gap:4px;pointer-events:none}
    #carHud .ch-speed{font:900 42px/1 "Courier New",monospace;color:#fff;text-shadow:0 0 14px rgba(255,138,61,.7)}
    #carHud .ch-speed small{font-size:16px;color:#ffcf9a;margin-left:6px}
    #carHud .ch-name{font:800 12px system-ui,sans-serif;letter-spacing:2px;color:#ffcf9a;text-transform:uppercase}
    #carHud .ch-help{max-width:94vw;padding:5px 12px;border-radius:8px;background:rgba(8,14,20,.72);color:#d9f3ff;font:600 12px/1.45 system-ui,sans-serif;text-align:center}
    body.driving #broomHelp, body.driving #flyHud, body.driving #broomView{display:none !important}`;
  document.head.appendChild(css);
  const hint = document.createElement('div'); hint.id = 'carHint'; document.body.appendChild(hint);
  const hud = document.createElement('div'); hud.id = 'carHud';
  hud.innerHTML = '<div class="ch-name"></div><div class="ch-speed">0<small>km/h</small></div><div class="ch-help">'
    + 'Maus lenken · W/S Gas · Bremse · A/D lenken · Leertaste Handbremse · Shift Boost · F aussteigen · V Blick zurück · C Innen/Außen · L Licht · H Hupe'
    + ' · 1–6 Türen, Haube, Kofferraum · R aufrichten · B aussteigen</div>';
  document.body.appendChild(hud);
  const hudSpeed = hud.querySelector('.ch-speed'), hudName = hud.querySelector('.ch-name');
  let hintText = '';
  function setHint(t){ if (t === hintText) return; hintText = t; hint.textContent = t; hint.style.display = t ? 'block' : 'none'; }

  // ---------- Scheinwerfer: ein Spot für das gefahrene Auto (fest in der Szene, damit kein Shader neu baut) ----------
  const spot = new THREE.SpotLight('#fff3dc', 0, 70, 0.55, 0.45, 1.2);
  const spotTarget = new THREE.Object3D();
  spot.target = spotTarget;
  scene.add(spot, spotTarget);

  // ---------- Umgebungs-Spiegelung für Lack und Chrom ----------
  let envTex = null;
  if (renderer) {
    const pm = new THREE.PMREMGenerator(renderer);
    const es = new THREE.Scene();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 p; void main(){ float h = normalize(p).y; vec3 top = vec3(0.55,0.62,0.78); vec3 hor = vec3(1.0,0.78,0.55);'
        + ' vec3 gr = vec3(0.12,0.11,0.12); vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.6)) : mix(hor*0.5, gr, pow(-h, 0.4)); gl_FragColor = vec4(c,1.0); }',
    }));
    es.add(sky);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.6, 3.2) }));
    panel.position.set(0, 7, -3); panel.lookAt(0, 0, 0); es.add(panel);
    envTex = pm.fromScene(es, 0.03).texture;
    pm.dispose();
  }

  // ---------- Laden ----------
  const loader = new GLTFLoader();
  const ready = Promise.all((an ? MODELS : []).map((def) => loader.loadAsync(def.url).then((g) => setup(def, g.scene)).catch((err) => {
    console.warn('Auto nicht geladen:', def.url, err);
  }))).then(() => { if (pendingPlace) place(pendingPlace); });

  function setup(def, gscene) {
    const root = gscene.getObjectByName('CAR') || gscene;
    const ud = root.userData || {};
    const holder = new THREE.Group(); holder.name = 'car_' + def.id;
    const chassis = new THREE.Group();                      // alles außer Rädern: neigt sich in Kurven und beim Bremsen
    holder.add(chassis);
    const parts = {}, wheels = {};
    let steering = null, steerAxis = null;
    for (const ch of [...root.children]) {
      if (ch.name.startsWith('wheel_')) {
        holder.add(ch);
        const q = ch.name.slice(6);
        wheels[q] = { node: ch, spin: ch.getObjectByName('spin_' + q), base: ch.position.clone() };
        continue;
      }
      chassis.add(ch);
      if (ch.userData && ch.userData.part) {
        const u = ch.userData;
        parts[ch.name] = { name: ch.name, node: ch, label: u.label || ch.name, axis: new THREE.Vector3().fromArray(u.openAxis || [0, 1, 0]).normalize(),
          angle: +u.openAngle || 1, t: 0, target: 0, base: ch.quaternion.clone(), closeAt: 0 };
      }
      if (ch.name === 'steering') {
        steering = ch; steerAxis = new THREE.Vector3().fromArray(ch.userData.spinAxis || [0, 0, 1]).normalize();
        ch.userData.base = ch.quaternion.clone();
      }
    }
    const meshes = [];
    const mats = { head: [], tail: [], reverse: [] };
    holder.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      meshes.push(o);
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) fixMaterial(m, mats);
    });
    const box = new THREE.Box3().setFromObject(holder);
    const size = box.getSize(new THREE.Vector3());
    const eye = new THREE.Vector3().fromArray(ud.eye || [0.37, 1.18, -0.15]);
    eye.y -= 0.1; eye.z += 0.05;                             // etwas tiefer: mehr Straße, weniger Dachhimmel
    const car = {
      def, holder, chassis, parts, wheels, steering, steerAxis, meshes, mats, eye,
      half: { x: Math.max(0.85, size.x / 2 - 0.08), z: size.z / 2, h: size.y },
      radius: +ud.wheelRadius || 0.33, wheelBase: +ud.wheelBase || 2.8, track: +ud.track || 1.5,
      pos: new THREE.Vector3(), heading: 0, vel: new THREE.Vector2(), vF: 0, vy: 0, steer: 0, spin: 0,
      pitch: 0, roll: 0, lean: 0, dive: 0, air: false, placed: false, home: null, braking: false, reversing: false,
    };
    holder.visible = false;
    scene.add(holder);
    cars.push(car);
    cars.sort((a, b) => MODELS.indexOf(a.def) - MODELS.indexOf(b.def));
  }

  /** Material-Aufräumen: undurchsichtig außer Glas, Scheiben durchsichtig, Spiegelung, Leuchten merken. */
  function fixMaterial(m, mats) {
    if (!m || m.userData.carFixed) return;
    m.userData.carFixed = true;
    const n = (m.name || '').toLowerCase();
    const glass = /glass|window|transp|glass_surr/.test(n);
    if (glass) {
      m.transparent = true; m.depthWrite = false;
      if (/window|black_glass|glass_surr/.test(n)) { m.opacity = Math.min(m.opacity, 0.38); if (m.color) m.color.multiplyScalar(0.6); }
      else m.opacity = Math.min(m.opacity, 0.55);
      if ('roughness' in m) m.roughness = 0.05;
    } else {
      m.transparent = false; m.depthWrite = true;
      if (/gril|bumper_?frame|frame/.test(n) && m.map) { m.alphaTest = 0.5; m.side = THREE.DoubleSide; }
      else m.alphaTest = 0;
    }
    if (envTex && 'envMap' in m) { m.envMap = envTex; m.envMapIntensity = /body|paint|chrome|metal|rim/.test(n) ? 1.0 : 0.45; }
    if (/head_light|^light$/.test(n)) mats.head.push(m);
    if (/tail_light/.test(n)) mats.tail.push(m);
    if (/reverse/.test(n)) mats.reverse.push(m);
    if (m.emissive && (/head_light|^light$|tail_light|reverse/.test(n))) {
      if (!m.emissiveMap && m.map && /^light$/.test(n)) m.emissiveMap = m.map;
      m.userData.emBase = m.emissiveIntensity;
    }
    m.needsUpdate = true;
  }

  // ---------- Parken nahe dem Startpunkt, am Straßenrand ----------
  /** spawn {x,z,yaw}, roads [{pts,width,main}], free(x,z,r) → bool */
  function place(opt) {
    pendingPlace = opt;
    if (!cars.length) return;
    const { spawn, roads = [], free = () => true } = opt;
    const placed = [];
    const ok = (x, z, h) => {
      const fx = Math.sin(h), fz = Math.cos(h);
      for (const off of [-1.7, 0, 1.7]) if (!free(x + fx * off, z + fz * off, 1.05)) return false;
      if (Math.abs(groundAt(x + fx * 1.4, z + fz * 1.4) - groundAt(x - fx * 1.4, z - fz * 1.4)) > 0.7) return false;
      if (Math.hypot(x - spawn.x, z - spawn.z) < 6) return false;
      for (const p of placed) if (Math.hypot(x - p.x, z - p.z) < 6) return false;
      const B = bounds(); if (x < (B.minX ?? -B.x) + 6 || x > (B.maxX ?? B.x) - 6 || z < (B.minZ ?? -B.z) + 6 || z > (B.maxZ ?? B.z) - 6) return false;
      return true;
    };
    const cands = [];
    for (const r of roads) {
      if (!r.main) continue;
      const p = r.pts, w = r.width || 6;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, len = Math.hypot(dx, dz);
        if (len < 1) continue;
        const ux = dx / len, uz = dz / len;
        for (let s = 0; s <= len; s += 3) {
          const x = ax + ux * s, z = az + uz * s, d = Math.hypot(x - spawn.x, z - spawn.z);
          if (d < 8 || d > 120) continue;
          cands.push({ x, z, ux, uz, w, d });
        }
      }
    }
    cands.sort((a, b) => a.d - b.d);
    let ci = 0;
    for (const car of cars) {
      let spot = null;
      // zweites Auto direkt hinter das erste (gleiche Straßenseite)
      if (placed.length) {
        const f = placed[placed.length - 1];
        for (const k of [-6.2, 6.2]) {
          const x = f.x + Math.sin(f.h) * k, z = f.z + Math.cos(f.h) * k;
          if (ok(x, z, f.h)) { spot = { x, z, h: f.h }; break; }
        }
      }
      for (; !spot && ci < cands.length; ci++) {
        const c = cands[ci];
        for (const side of [1, -1]) {
          const off = Math.max(0, c.w / 2 - 1.15) * side;
          const x = c.x - c.uz * off, z = c.z + c.ux * off;
          const h = Math.atan2(c.ux, c.uz) + (side < 0 ? Math.PI : 0);
          if (ok(x, z, h)) { spot = { x, z, h }; break; }
        }
      }
      if (!spot) {                                          // keine Straße: Ring um den Startpunkt
        const h0 = (spawn.yaw ?? Math.PI) + Math.PI;
        outer: for (let r = 8; r < 60; r += 3) for (let a = 0; a < 16; a++) {
          const ang = h0 + (a / 16) * Math.PI * 2, x = spawn.x + Math.sin(ang) * r, z = spawn.z + Math.cos(ang) * r;
          if (ok(x, z, h0)) { spot = { x, z, h: h0 }; break outer; }
        }
      }
      if (!spot) spot = { x: spawn.x + 6 + placed.length * 4, z: spawn.z, h: 0 };
      placed.push(spot);
      car.home = spot;
      resetCar(car, spot.x, spot.z, spot.h);
      car.holder.visible = true; car.placed = true;
    }
  }

  function resetCar(car, x, z, h) {
    car.pos.set(x, groundAt(x, z), z); car.heading = h;
    car.vel.set(0, 0); car.vF = 0; car.vy = 0; car.steer = 0; car.air = false;
    car.pitch = 0; car.roll = 0; car.lean = 0; car.dive = 0;
    for (const p of Object.values(car.parts)) { p.t = 0; p.target = 0; p.closeAt = 0; p.node.quaternion.copy(p.base); }
    settle(car, 1);
  }

  // ---------- Teile öffnen ----------
  function togglePart(car, name, open) {
    const p = car.parts[name]; if (!p) return false;
    p.target = open === undefined ? (p.target > 0.5 ? 0 : 1) : (open ? 1 : 0);
    p.closeAt = 0;
    thunk(p.target ? 0.7 : 1);
    return true;
  }
  function animParts(car, dt, now) {
    for (const p of Object.values(car.parts)) {
      if (p.closeAt && now >= p.closeAt) { p.closeAt = 0; p.target = 0; thunk(1); }
      if (p.t === p.target) continue;
      p.t = p.target > p.t ? Math.min(p.target, p.t + dt * PART_SPEED) : Math.max(p.target, p.t - dt * PART_SPEED);
      p.node.quaternion.copy(p.base).multiply(_q.setFromAxisAngle(p.axis, p.angle * ease(p.t)));
    }
  }

  // ---------- Kasten-Kollision (Auto als gedrehtes Rechteck) ----------
  /** Schiebt den Kreis (pos, r) aus dem Auto heraus. Gibt true zurück, wenn verschoben. */
  function pushOutOfCar(pos, r, car, footY) {
    if (!car.placed) return false;
    if (footY !== undefined && (footY > car.pos.y + car.half.h - 0.1 || footY < car.pos.y - 2)) return false;
    const s = Math.sin(car.heading), c = Math.cos(car.heading);
    const dx = pos.x - car.pos.x, dz = pos.z - car.pos.z;
    const lx = dx * c - dz * s, lz = dx * s + dz * c;          // in Autokoordinaten (x links, z vorne)
    const hx = car.half.x + r, hz = car.half.z + r;
    if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) return false;
    const px = hx - Math.abs(lx), pz = hz - Math.abs(lz);
    let nx = 0, nz = 0;
    if (px < pz) nx = Math.sign(lx) * px; else nz = Math.sign(lz) * pz;
    pos.x += nx * c + nz * s; pos.z += -nx * s + nz * c;
    return true;
  }
  function distToCar(p, car) {
    const s = Math.sin(car.heading), c = Math.cos(car.heading);
    const dx = p.x - car.pos.x, dz = p.z - car.pos.z;
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    return Math.hypot(Math.max(0, Math.abs(lx) - car.half.x), Math.max(0, Math.abs(lz) - car.half.z));
  }

  // ---------- Gelände: Höhe, Neigung ----------
  function settle(car, k) {
    const s = Math.sin(car.heading), c = Math.cos(car.heading);
    const hb = car.wheelBase / 2, ht = car.track / 2;
    const fx = s * hb, fz = c * hb, lx = c * ht, lz = -s * ht;   // vorne, links
    const x = car.pos.x, z = car.pos.z;
    const hFL = groundAt(x + fx + lx, z + fz + lz), hFR = groundAt(x + fx - lx, z + fz - lz);
    const hRL = groundAt(x - fx + lx, z - fz + lz), hRR = groundAt(x - fx - lx, z - fz - lz);
    const front = (hFL + hFR) / 2, rear = (hRL + hRR) / 2, left = (hFL + hRL) / 2, right = (hFR + hRR) / 2;
    const ground = Math.max((front + rear) / 2, groundAt(x, z) - 0.15);
    const tp = Math.atan2(rear - front, car.wheelBase), tr = Math.atan2(left - right, car.track);
    car.pitch += (tp - car.pitch) * k; car.roll += (tr - car.roll) * k;
    return ground;
  }

  // ---------- Fahren ----------
  function drive(dt, inp) {
    const car = driving; if (!car) return;
    const def = car.def;
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    const lx = Math.cos(car.heading), lz = -Math.sin(car.heading);
    let vF = car.vel.x * fx + car.vel.y * fz;
    let vL = car.vel.x * lx + car.vel.y * lz;
    const vmax = def.vmax * (inp.boost ? 1.22 : 1);
    let acc = 0;
    car.braking = false; car.reversing = false;
    if (!car.air) {
      if (inp.throttle && !inp.brake) {
        if (vF < -0.5) { acc = 16; car.braking = true; }
        else acc = def.accel * (inp.boost ? 1.35 : 1) * Math.max(0, 1 - Math.pow(Math.max(0, vF) / vmax, 2));
      } else if (inp.brake && !inp.throttle) {
        if (vF > 0.5) { acc = -16; car.braking = true; }
        else { acc = -5.5 * Math.max(0, 1 - Math.max(0, -vF) / 10); car.reversing = true; }
      }
      // Rollwiderstand und Luft
      const drag = (inp.throttle || inp.brake ? 0.3 : 1.4) + 0.0009 * vF * vF;
      vF += acc * dt;
      if (!inp.throttle && !inp.brake) vF -= Math.sign(vF) * Math.min(Math.abs(vF), drag * dt);
      else vF -= Math.sign(vF) * Math.min(Math.abs(vF), 0.0009 * vF * vF * dt);
      if (inp.handbrake) { vF -= Math.sign(vF) * Math.min(Math.abs(vF), 7 * dt); car.braking = true; }
      // Seitenhaftung: Handbremse lässt das Heck rutschen
      const grip = inp.handbrake ? 1.6 : 10 - Math.min(5, Math.abs(vF) * 0.06);
      vL *= Math.exp(-grip * dt);
    }
    // Lenkung: bei Fahrt weniger Einschlag. PC (inp.mausLenkt): Die Maus lenkt wie beim Besen, die Nase dreht dorthin,
    // wohin man schaut (look.yaw = Blick gegen Auto, auch rückwärts). A/D haben Vorrang, V stellt den Blick zurück.
    const maxSteer = 0.58 / (1 + Math.abs(vF) / 13);
    const tasten = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
    const maus = !!inp.mausLenkt && !tasten && !look.reset;
    const lenk = maus ? THREE.MathUtils.clamp(look.yaw / MAUS_VOLL, -1, 1) * (vF < -0.3 ? -1 : 1) : tasten;
    const target = lenk * maxSteer;
    car.steer += (target - car.steer) * (1 - Math.exp(-(target === 0 ? 7 : 5) * dt));
    if (!car.air) {
      let yawRate = vF * Math.tan(car.steer) / car.wheelBase;
      if (inp.handbrake) yawRate *= 1.35;
      let dYaw = yawRate * dt;
      if (maus) {
        if (Math.sign(dYaw) === Math.sign(look.yaw) && Math.abs(dYaw) > Math.abs(look.yaw)) dYaw = look.yaw;
        look.yaw -= dYaw;                                    // der Blick bleibt, wo er ist
      }
      car.heading += dYaw;
      car.lean += (THREE.MathUtils.clamp(vF * yawRate * 0.011, -0.07, 0.07) - car.lean) * (1 - Math.exp(-5 * dt));
      car.dive += (THREE.MathUtils.clamp(-acc * 0.004, -0.05, 0.05) - car.dive) * (1 - Math.exp(-6 * dt));
    }
    const nfx = Math.sin(car.heading), nfz = Math.cos(car.heading), nlx = Math.cos(car.heading), nlz = -Math.sin(car.heading);
    car.vel.set(nfx * vF + nlx * vL, nfz * vF + nlz * vL);
    car.vF = vF;
    car.pos.x += car.vel.x * dt; car.pos.z += car.vel.y * dt;

    collideCar(car);

    // Höhe: am Boden kleben, über Kuppen springen
    const prevY = car.pos.y;
    const ground = settle(car, 1 - Math.exp(-10 * dt));
    if (car.air) {
      car.vy -= GRAV * dt; car.pos.y += car.vy * dt;
      if (car.pos.y <= ground) {
        if (car.vy < -6) { thunk(1.4); shake = Math.min(1, -car.vy / 14); }
        car.pos.y = ground; car.vy = 0; car.air = false;
      }
    } else if (ground < prevY - 0.35 && Math.abs(vF) > 9) {
      car.air = true; car.vy = Math.max(0, car.vyGround || 0);
    } else {
      car.vyGround = (ground - prevY) / Math.max(dt, 1e-4);
      car.pos.y = ground;
    }
    car.spin += vF * dt / car.radius;
  }

  function collideCar(car) {
    const B = bounds();
    const s = Math.sin(car.heading), c = Math.cos(car.heading);
    const probes = [car.half.z - 0.95, 0, -(car.half.z - 0.95)];
    const r = car.half.x;
    let best = null, bestL = 0;
    for (const off of probes) {
      const p = { x: car.pos.x + s * off, y: car.pos.y + 1.7, z: car.pos.z + c * off };
      const ox = p.x, oz = p.z;
      pushOut(p, r);
      for (const o of cars) if (o !== car) pushOutOfCar(p, r, o);
      const dx = p.x - ox, dz = p.z - oz, L = Math.hypot(dx, dz);
      if (L > bestL) { bestL = L; best = { dx, dz }; }
    }
    if (best && bestL > 1e-4) {
      car.pos.x += best.dx; car.pos.z += best.dz;
      const nx = best.dx / bestL, nz = best.dz / bestL;
      const vn = car.vel.x * nx + car.vel.y * nz;
      if (vn < 0) {
        car.vel.x -= nx * vn * 1.25; car.vel.y -= nz * vn * 1.25;
        if (vn < -5) { crash(Math.min(1, -vn / 20)); }
      }
      const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
      car.vF = car.vel.x * fx + car.vel.y * fz;
    }
    const rx = Math.max((B.minX ?? -B.x) + 2, Math.min((B.maxX ?? B.x) - 2, car.pos.x)), rz = Math.max((B.minZ ?? -B.z) + 2, Math.min((B.maxZ ?? B.z) - 2, car.pos.z));
    if (rx !== car.pos.x) { car.pos.x = rx; car.vel.x *= -0.3; }
    if (rz !== car.pos.z) { car.pos.z = rz; car.vel.y *= -0.3; }
  }

  // ---------- Darstellung eines Autos ----------
  function pose(car) {
    car.holder.position.copy(car.pos);
    _e.set(car.pitch, car.heading, car.roll, 'YXZ');
    car.holder.quaternion.setFromEuler(_e);
    car.chassis.rotation.set(car.dive, 0, car.lean);
    for (const [q, w] of Object.entries(car.wheels)) {
      if (q[0] === 'F') w.node.rotation.y = car.steer;
      if (w.spin) w.spin.rotation.x = car.spin;
    }
    if (car.steering) car.steering.quaternion.copy(car.steering.userData.base).multiply(_q.setFromAxisAngle(car.steerAxis, -car.steer * 6));
  }

  function setEmissive(list, on, color, intensity) {
    for (const m of list) {
      if (!m.emissive) continue;
      if (on) { m.emissive.set(color); m.emissiveIntensity = intensity; }
      else { m.emissive.setRGB(0, 0, 0); m.emissiveIntensity = m.userData.emBase ?? 1; }
    }
  }
  function lights(car) {
    const on = car === driving && lightsOn;
    setEmissive(car.mats.head, on, '#fff4dc', 1.6);
    setEmissive(car.mats.tail, car === driving && (car.braking || lightsOn), '#ff2a1a', car.braking ? 2.2 : 0.8);
    setEmissive(car.mats.reverse, car === driving && car.reversing && car.vF < -0.2, '#ffffff', 1.4);
  }

  // ---------- Kamera ----------
  function placeCamera(dt) {
    const car = driving;
    // Maus dreht frei (kein Zurückfedern); V stellt die Kamera wieder hinter das Auto bzw. nach vorne
    if (look.reset) {
      const k = 1 - Math.exp(-8 * dt);
      look.yaw += (Math.atan2(Math.sin(-look.yaw), Math.cos(-look.yaw))) * k; look.pitch -= look.pitch * k;
      if (Math.abs(look.yaw) < 0.01 && Math.abs(look.pitch) < 0.01) { look.yaw = 0; look.pitch = 0; look.reset = false; }
    }
    const shx = shake > 0 ? (Math.random() - 0.5) * shake * 0.25 : 0, shy = shake > 0 ? (Math.random() - 0.5) * shake * 0.25 : 0;
    shake = Math.max(0, shake - dt * 2.5);
    if (camMode === 'cockpit') {
      camera.position.copy(car.eye); car.chassis.localToWorld(camera.position);
      car.chassis.getWorldQuaternion(_q);
      _e.set(look.pitch + shy, Math.PI + look.yaw + shx, 0, 'YXZ');
      camera.quaternion.copy(_q).multiply(_q2.setFromEuler(_e));
      fov = 72;
      return;
    }
    const back = car.heading + look.yaw;
    const speed = Math.abs(car.vF);
    const d = 6.4 + speed * 0.045;
    const elev = THREE.MathUtils.clamp(0.2 - look.pitch * 0.8, 0.02, 1.25);
    _v.set(car.pos.x - Math.sin(back) * Math.cos(elev) * d, car.pos.y + 1.2 + Math.sin(elev) * d, car.pos.z - Math.cos(back) * Math.cos(elev) * d);
    const g = groundAt(_v.x, _v.z) + 0.6;
    if (_v.y < g) _v.y = g;
    if (camPos.distanceToSquared(_v) > 400) camPos.copy(_v);
    else camPos.lerp(_v, 1 - Math.exp(-9 * dt));
    camera.position.copy(camPos);
    camera.position.x += shx; camera.position.y += shy;
    _v2.set(car.pos.x + Math.sin(car.heading) * 1.2, car.pos.y + 1.15, car.pos.z + Math.cos(car.heading) * 1.2);
    camera.up.set(0, 1, 0);
    camera.lookAt(_v2);
    fov = 72 + Math.min(16, speed * 0.28);
  }

  // ---------- Klang (Web Audio, ohne Dateien) ----------
  function ctx() { return audio && audio.ctx && !audio.muted ? audio.ctx : null; }
  function startEngine() {
    const a = ctx(); if (!a || engine) return;
    const o1 = a.createOscillator(), o2 = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = -1200;
    f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 3;
    g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g).connect(a.destination);
    o1.start(); o2.start();
    engine = { o1, o2, f, g };
    // Anlasser
    audio.blip?.(70, 0.25, 'sawtooth', 0.05);
  }
  function stopEngine() {
    if (!engine) return;
    const a = audio.ctx, t = a.currentTime;
    engine.g.gain.setTargetAtTime(0, t, 0.08);
    const e = engine; engine = null;
    setTimeout(() => { try { e.o1.stop(); e.o2.stop(); } catch (_) {} }, 400);
  }
  function engineSound(car, inp) {
    if (!engine) { if (ctx()) startEngine(); return; }
    if (!ctx()) { engine.g.gain.value = 0; return; }
    const v = Math.abs(car.vF), gears = [0, 9, 18, 28, 39, 52, 70];
    let gi = 0; while (gi < gears.length - 2 && v > gears[gi + 1]) gi++;
    const frac = (v - gears[gi]) / (gears[gi + 1] - gears[gi]);
    const thr = inp.throttle || inp.brake ? 1 : 0;
    const f = 42 + frac * 95 + gi * 6 + thr * 12;
    const t = audio.ctx.currentTime;
    engine.o1.frequency.setTargetAtTime(f, t, 0.05);
    engine.o2.frequency.setTargetAtTime(f, t, 0.05);
    engine.f.frequency.setTargetAtTime(450 + f * 6 + thr * 500, t, 0.08);
    engine.g.gain.setTargetAtTime(0.03 + thr * 0.03 + frac * 0.01, t, 0.08);
  }
  function hornStart() {
    const a = ctx(); if (!a || horn) return;
    const g = a.createGain(); g.gain.value = 0.06;
    const os = [415, 520].map((fq) => { const o = a.createOscillator(); o.type = 'square'; o.frequency.value = fq; o.connect(g); o.start(); return o; });
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
    g.disconnect(); g.connect(f).connect(a.destination);
    horn = { g, os };
  }
  function hornStop() {
    if (!horn) return;
    const h = horn; horn = null;
    h.g.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.03);
    setTimeout(() => h.os.forEach((o) => { try { o.stop(); } catch (_) {} }), 200);
  }
  function thunk(k = 1) { if (ctx()) audio.blip?.(85 * k, 0.09, 'square', 0.05); }
  function crash(k) {
    shake = Math.max(shake, 0.5 + k);
    if (ctx()) { audio.blip?.(55, 0.25, 'sawtooth', 0.1 * (0.5 + k)); audio.blip?.(140, 0.12, 'square', 0.05); }
  }

  // ---------- Ein- und Aussteigen ----------
  function nearest(p) {
    let best = null, bd = Infinity;
    for (const c of cars) {
      if (!c.placed || !c.holder.visible) continue;
      const d = distToCar(p, c);
      if (Math.abs(p.y - (c.pos.y + 1.2)) > 4) continue;
      if (d < bd) { bd = d; best = c; }
    }
    return best ? { car: best, dist: bd } : null;
  }
  function enter(car) {
    driving = car;
    look.yaw = 0; look.pitch = 0; look.idle = 0;
    camPos.set(Infinity, 0, 0);
    const door = car.parts.door_FL;
    if (door) { door.target = 1; door.closeAt = performance.now() + 750; thunk(0.7); }
    startEngine();
    hudName.textContent = car.def.name;
    hud.style.display = 'flex';
    document.body.classList.add('driving');
    setHint('');
  }
  /** Aussteigen: gibt die Stelle neben der Fahrertür zurück (Augenhöhe macht main.js). */
  function exit() {
    const car = driving; if (!car) return null;
    driving = null;
    hornStop(); stopEngine();
    hud.style.display = 'none';
    document.body.classList.remove('driving');
    car.vel.multiplyScalar(0); car.vF = 0; car.braking = false; car.reversing = false;
    lights(car);
    spot.intensity = 0;
    const door = car.parts.door_FL;
    if (door) { door.target = 1; door.closeAt = performance.now() + 1300; thunk(0.7); }
    car.holder.updateMatrixWorld(true);
    // Seite des Fahrers, sonst Beifahrer, sonst aufs Dach
    for (const side of [1, -1]) {
      const p = new THREE.Vector3(side * (car.half.x + 0.75), 0, car.eye.z);
      car.holder.localToWorld(p);
      const q = { x: p.x, y: car.pos.y + 1.7, z: p.z };
      const bx = q.x, bz = q.z;
      pushOut(q, 0.4);
      if (Math.hypot(q.x - bx, q.z - bz) < 0.05) return { x: q.x, z: q.z, y: groundAt(q.x, q.z), yaw: car.heading + Math.PI };
    }
    return { x: car.pos.x, z: car.pos.z, y: car.pos.y + car.half.h + 0.05, yaw: car.heading + Math.PI };
  }

  // ---------- Was man ansieht (zu Fuß): Tür, Haube, Kofferraum ----------
  const ray = new THREE.Raycaster();
  function lookedPart(eyePos, dir) {
    const near = nearest(eyePos);
    if (!near || near.dist > 3.5) return null;
    const car = near.car;
    ray.set(eyePos, dir); ray.far = 6;
    const hits = ray.intersectObjects(car.meshes, false);
    let pt = null;
    for (const h of hits) {
      let o = h.object;
      while (o && o !== car.holder) { if (car.parts[o.name]) return { car, part: car.parts[o.name] }; o = o.parent; }
      pt = h.point; break;
    }
    // Auf die Karosserie geschaut: das nächste Teil am Trefferpunkt (oder an der eigenen Position)
    const ref = pt || eyePos;
    let best = null, bd = Infinity;
    for (const p of Object.values(car.parts)) {
      p.node.getWorldPosition(_v);
      const box = new THREE.Box3().setFromObject(p.node);
      const d = box.distanceToPoint(ref);
      if (d < bd) { bd = d; best = p; }
    }
    return best && bd < (pt ? 0.9 : 2.2) ? { car, part: best } : null;
  }

  // ---------- je Bild ----------
  /** ctx: { onFoot, onBroomLow, eye (Vector3), dir (Vector3), input } */
  function update(dt, c) {
    const now = performance.now();
    for (const car of cars) {
      if (!car.placed) continue;
      animParts(car, dt, now);
      if (car !== driving) {
        // stehende Autos: sanft ausrollen und auf dem Boden bleiben
        if (car.vel.lengthSq() > 0.01) {
          car.vel.multiplyScalar(Math.exp(-2.5 * dt));
          car.pos.x += car.vel.x * dt; car.pos.z += car.vel.y * dt;
          car.spin += (car.vel.x * Math.sin(car.heading) + car.vel.y * Math.cos(car.heading)) * dt / car.radius;
          collideCar(car);
        }
        car.steer *= Math.exp(-3 * dt);
        car.lean *= Math.exp(-4 * dt); car.dive *= Math.exp(-4 * dt);
        if (!car.air) car.pos.y = settle(car, 1 - Math.exp(-8 * dt));
      }
      pose(car);
      lights(car);
    }
    if (driving) {
      engineSound(driving, c.input || {});
      placeCamera(dt);
      // Scheinwerfer folgen dem Auto
      if (lightsOn) {
        spot.intensity = 60;
        spot.position.set(0, 0.75, driving.half.z - 0.2); driving.chassis.localToWorld(spot.position);
        spotTarget.position.set(0, -0.6, 22); driving.chassis.localToWorld(spotTarget.position);
        spotTarget.updateMatrixWorld();
      } else spot.intensity = 0;
      const kmh = Math.round(Math.abs(driving.vF) * 3.6);
      const txt = `${kmh}<small>km/h${driving.vF < -0.3 ? ' R' : ''}</small>`;
      if (hudSpeed.dataset.t !== txt) { hudSpeed.innerHTML = txt; hudSpeed.dataset.t = txt; }
      return;
    }
    // Hinweise
    if (c.onFoot) {
      const n = nearest(c.eye);
      if (n && n.dist < ENTER_DIST) {
        const lp = lookedPart(c.eye, c.dir);
        const part = lp ? ` · E: ${lp.part.label} ${lp.part.target > 0.5 ? 'schließen' : 'öffnen'}` : '';
        setHint(`F: einsteigen (${n.car.def.name})${part}`);
      } else setHint('');
    } else if (c.onBroom) {
      const n = nearest(c.eye);
      const low = c.eye.y - groundAt(c.eye.x, c.eye.z) < 8;
      setHint(n && n.dist < 12 && low ? `B: absteigen, dann F: einsteigen (${n.car.def.name})` : '');
    } else setHint('');
  }

  /** Tasten. Gibt true zurück, wenn die Taste zum Auto gehört. */
  function key(e, c) {
    if (driving) {
      const car = driving;
      if (e.code === 'KeyF') return e.repeat ? true : 'exit';
      if (e.repeat) return /^(KeyW|KeyA|KeyS|KeyD|Space|KeyH|KeyC|KeyL|KeyR|Digit\d|ShiftLeft|ShiftRight|ControlLeft|ControlRight|KeyE|KeyQ|KeyV|KeyX|KeyG|KeyT|KeyZ|KeyY|KeyU)$/.test(e.code);
      if (e.code === 'KeyC') { camMode = camMode === 'chase' ? 'cockpit' : 'chase'; look.yaw = 0; look.pitch = 0; camPos.set(Infinity, 0, 0); return true; }
      if (e.code === 'KeyV') { look.reset = true; return true; }
      if (e.code === 'KeyL') { lightsOn = !lightsOn; thunk(1.6); return true; }
      if (e.code === 'KeyH') { hornStart(); return true; }
      if (e.code === 'KeyR') { resetCar(car, car.pos.x, car.pos.z, car.heading); camPos.set(Infinity, 0, 0); return true; }
      if (PART_KEYS[e.code]) { togglePart(car, PART_KEYS[e.code]); return true; }
      // alles andere, was sonst Waffen/Haltung/Besen-Tricks wäre, im Auto schlucken
      return /^(KeyW|KeyA|KeyS|KeyD|Space|ShiftLeft|ShiftRight|ControlLeft|ControlRight|KeyE|KeyQ|KeyV|KeyX|KeyG|KeyT|KeyZ|KeyY|KeyU|Digit\d)$/.test(e.code);
    }
    if (!c.onFoot) return false;
    if (e.code === 'KeyF' && !e.repeat) {
      const n = nearest(c.eye);
      if (n && n.dist < ENTER_DIST) return 'enter:' + cars.indexOf(n.car);
      return false;
    }
    if (e.code === 'KeyE' && !e.repeat) {
      const lp = lookedPart(c.eye, c.dir);
      if (lp) { togglePart(lp.car, lp.part.name); return true; }
      return false;
    }
    return false;
  }
  function keyup(e) { if (e.code === 'KeyH') hornStop(); }

  return {
    ready,
    get driving() { return driving; },
    get fov() { return fov; },
    place,
    update,
    drive,
    key, keyup,
    enter: (i) => { const car = cars[i]; if (car) enter(car); },
    exit,
    look(mx, my) {
      look.reset = false;
      look.yaw -= mx * 0.0024; look.pitch -= my * 0.0024;
      look.yaw = Math.atan2(Math.sin(look.yaw), Math.cos(look.yaw));          // rundum frei, Winkel bleibt klein
      look.pitch = THREE.MathUtils.clamp(look.pitch, -1.3, 1.2);
    },
    /** Spieler zu Fuß aus den Autos schieben */
    pushFoot(pos, r, height) { for (const c of cars) pushOutOfCar(pos, r, c, pos.y - height); },
    /** Sofort raus (Neustart, Kartenwechsel), Autos zurück an ihren Parkplatz */
    reset() {
      if (driving) exit();
      for (const c of cars) if (c.home) resetCar(c, c.home.x, c.home.z, c.home.h);
      setHint('');
    },
    /** Kartenwechsel: raus, ausblenden, bis place() sie neu abstellt */
    clear() {
      if (driving) exit();
      pendingPlace = null;
      for (const c of cars) { c.placed = false; c.holder.visible = false; c.home = null; }
      setHint('');
    },
    hideHint() { setHint(''); },
    /** Pause/Menü: Motor stumm, Hupe aus (läuft beim Weiterfahren wieder an) */
    quiet() { hornStop(); if (engine && audio.ctx) engine.g.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05); },
    /** Fahrerplatz in der Welt (für die Mitflieger im Team) */
    seat(out) { if (!driving) return null; out.copy(driving.eye); driving.chassis.localToWorld(out); return out; },
    get heading() { return driving ? driving.heading : 0; },
    /** für Radar/Karte */
    list: () => cars.filter((c) => c.placed).map((c) => ({ x: c.pos.x, z: c.pos.z, heading: c.heading, name: c.def.name, driving: c === driving })),
  };
}
