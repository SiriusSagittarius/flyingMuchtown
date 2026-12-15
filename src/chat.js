// Chat im Teamflug: kleines Fenster links, nur solange man im Erkundungsraum des Servers ist.
//
// PC: Enter öffnet das Eingabefeld. Die Maus wird dabei frei, damit man Nachrichten melden kann. Enter schickt ab,
// Esc oder ein Klick ins Bild schließt das Feld. Handy: Knopf „💬“ links oben.
// Lesen darf jeder, schreiben nur, wer mit Google angemeldet ist (der Server prüft das, siehe
// server/src/rooms/ExploreRoom.ts). Nachrichten verblassen nach 20 Sekunden; mit offenem Feld stehen die letzten 30 da.
// „Chat ausblenden“ merkt sich der Browser (rod.chat). Fremde Nachrichten haben ⚑ zum Melden.
// Alle Namen und Texte kommen nur als Text ins Fenster, nie als HTML.
// Neue Nachrichten der anderen machen „pip“ (audio.pip, nicht bei ausgeblendetem Chat). Wer gerade tippt, meldet das
// alle 2 s; die anderen sehen „Name schreibt gerade …“, bis die Nachricht kommt oder 4,5 s nichts mehr kam
// (Sven, 14.12.2026).

const SHOW_MS = 20_000;      // so lange bleibt eine Nachricht bei geschlossenem Feld stehen
const SHOW_MAX = 6;          // höchstens so viele bei geschlossenem Feld
const KEEP = 30;             // so viele hebt das Fenster auf
const MUTE_KEY = 'rod.chat';
const TYPING_MS = 4500;      // so lange gilt „schreibt gerade“ nach dem letzten Lebenszeichen
const TYPING_SEND = 2000;    // so oft meldet man es selbst, solange man tippt
const PIP_PAUSE = 400;       // zwei Nachrichten kurz hintereinander: nur ein Pip

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

/**
 * net: Verbindung (src/net.js), auth: Google-Anmeldung (src/auth.js), loginBox: Anmelde-Baustein aus main.js,
 * touch: Handy/Tablet, onOpen/onClose: main.js gibt die Maus frei bzw. fängt sie wieder ein,
 * pip: Ton bei einer neuen Nachricht der anderen.
 */
export function createChat({ net, auth, loginBox, touch = false, onOpen, onClose, pip }) {
  const root = el('div');
  root.id = 'chat';
  root.innerHTML = `
    <div class="ch-list" aria-live="polite"></div>
    <div class="ch-typing"></div>
    <div class="ch-panel">
      <div class="ch-login login-box"></div>
      <div class="ch-bar">
        <input class="ch-in" maxlength="160" autocomplete="off" spellcheck="true" enterkeyhint="send">
        <button type="button" class="ch-send" aria-label="Senden">➤</button>
      </div>
      <div class="ch-foot">
        <span class="ch-note"></span><span class="ch-flex"></span>
        <a class="ch-mute" href="#"></a><a class="ch-close" href="#">Schließen</a>
      </div>
    </div>`;
  const btn = el('button', 'ch-btn', '💬');
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Chat');
  document.body.append(root, btn);
  const list = root.querySelector('.ch-list'), input = root.querySelector('.ch-in');
  const loginEl = root.querySelector('.ch-login'), note = root.querySelector('.ch-note'), muteEl = root.querySelector('.ch-mute');
  const typingEl = root.querySelector('.ch-typing');

  let active = false, open = false, canWrite = false, banned = false, others = false, hinted = false;
  // Jemanden direkt ansprechen (src/ansprechen.js): solange ein Ziel gesetzt ist, geht jede Nachricht
  // nur an diesen einen Spieler. Sven, 15.12.2026: "wenn man vor jemand steht das man sein name sieht
  // und ihn anchatten kann".
  let ziel = null;             // { id, name } oder null fuer den offenen Chat
  let tippGezeigt = false;     // der Hinweis aufs Telefonieren kommt nur einmal je Flug
  let loginFor = null;         // Anmeldestand, für den der Anmelde-Baustein zuletzt gezeichnet wurde
  let muted = localStorage.getItem(MUTE_KEY) === 'aus';
  let msgs = [];               // { id, from, name, text, t, sys }
  let shownKey = '', timer = 0;
  const typers = new Map();    // Sitzung → { name, until }: wer bei den anderen gerade tippt
  let typingOn = false, typingSent = 0, lastPip = 0;

  function lines() {
    if (open) return msgs.slice(-KEEP);
    if (muted) return [];
    const now = Date.now();
    return msgs.filter((m) => now - m.t < SHOW_MS).slice(-SHOW_MAX);
  }
  /** „Anna schreibt gerade …“ unter den Nachrichten; abgelaufene Einträge fallen hier heraus (Takt: 1 s). */
  function renderTyping() {
    const now = Date.now();
    for (const [id, t] of typers) if (now > t.until) typers.delete(id);
    const names = muted && !open ? [] : [...typers.values()].map((t) => t.name);
    const text = !names.length ? ''
      : names.length === 1 ? `${names[0]} schreibt gerade …`
      : names.length === 2 ? `${names[0]} und ${names[1]} schreiben gerade …`
      : `${names.length} Leute schreiben gerade …`;
    if (typingEl.textContent !== text) typingEl.textContent = text;
    typingEl.style.display = text ? 'block' : 'none';
  }
  function render(force = false) {
    renderTyping();
    const ls = lines();
    const key = (open ? 'o' : 'c') + ls.map((m) => m.id + (m.sys ? 's' : '')).join(',');
    if (!force && key === shownKey) return;
    shownKey = key;
    list.replaceChildren(...ls.map((m) => {
      const row = el('div', 'ch-line' + (m.sys ? ' sys' : '') + (m.from && m.from === net.sessionId ? ' me' : ''));
      if (m.sys) { row.textContent = m.text; return row; }
      if (m.an) row.classList.add('nur');
      row.append(el('b', null, (m.an ? '🔒 ' : '') + m.name + (m.an && m.from === net.sessionId ? ` → ${m.anName}` : '') + ': '),
        el('span', null, m.text));
      if (open && m.from !== net.sessionId) {
        const rep = el('button', 'ch-rep', '⚑');
        rep.type = 'button'; rep.title = 'Nachricht melden'; rep.dataset.id = m.id;
        row.append(rep);
      }
      return row;
    }));
    list.scrollTop = list.scrollHeight;
    root.classList.toggle('empty', !ls.length);
  }
  function sync() {
    root.style.display = active ? 'flex' : 'none';
    root.classList.toggle('open', open);
    btn.style.display = active && touch && others && !open ? 'block' : 'none';
    muteEl.textContent = muted ? '🔔 Chat einblenden' : '🔕 Chat ausblenden';
    input.disabled = !canWrite;
    input.placeholder = !canWrite ? (banned ? 'Du bist gesperrt.' : 'Zum Schreiben mit Google anmelden')
      : ziel ? `Nur an ${ziel.name} … (Enter schickt ab)` : 'Nachricht … (Enter schickt ab)';
    root.classList.toggle('nur', Boolean(ziel));
    root.querySelector('.ch-send').disabled = !canWrite;
    if (open && !canWrite && !banned) {
      loginEl.style.display = 'flex';
      if (loginFor !== auth.signedIn) {                    // nur neu zeichnen, wenn sich die Anmeldung geändert hat
        loginFor = auth.signedIn;                          // (sonst ginge ein halb geöffneter Google-Knopf verloren)
        loginBox(loginEl, { note: 'Zum Schreiben mit Google anmelden (freiwillig). Im Chat steht nur dein Spielname.' });
      }
    } else loginEl.style.display = 'none';
    render(true);
  }
  let sysId = 0;
  function sys(text) {
    msgs.push({ id: 'x' + (++sysId), text, t: Date.now(), sys: true });
    if (msgs.length > KEEP) msgs.shift();
    render();
  }
  function setNote(text) { note.textContent = text || ''; }

  net.on('chat', (m) => {
    if (!active || !m || typeof m.text !== 'string') return;
    msgs.push({ id: m.id, from: m.from, name: String(m.name || ''), text: m.text, t: Date.now() });
    if (msgs.length > KEEP) msgs.shift();
    typers.delete(m.from);                                 // die Nachricht ist da: tippt nicht mehr
    if (m.from !== net.sessionId && !muted) {
      const now = Date.now();
      if (now - lastPip > PIP_PAUSE) { lastPip = now; pip?.(); }
    }
    render();
  });
  net.on('direkt', (m) => {
    if (!active || !m || typeof m.text !== 'string') return;
    msgs.push({ id: m.id, from: m.from, name: String(m.name || ''), text: m.text, t: Date.now(),
      an: String(m.an || ''), anName: String(m.anName || '') });
    if (msgs.length > KEEP) msgs.shift();
    typers.delete(m.from);
    if (m.from !== net.sessionId && !muted) {
      const now = Date.now();
      if (now - lastPip > PIP_PAUSE) { lastPip = now; pip?.(); }
    }
    render();
  });
  net.on('chatTyping', (d) => {
    if (!active || !d || typeof d.from !== 'string' || d.from === net.sessionId) return;
    if (d.on) typers.set(d.from, { name: String(d.name || 'Jemand').slice(0, 24), until: Date.now() + TYPING_MS });
    else typers.delete(d.from);
    renderTyping();
  });
  net.on('chatState', (s) => {
    if (!active || !s) return;
    canWrite = !!s.canWrite; banned = !!s.banned;
    if (Array.isArray(s.log) && !msgs.some((m) => !m.sys)) {           // Verlauf nur beim ersten Mal übernehmen
      const old = s.log.map((m) => ({ id: m.id, from: m.from, name: String(m.name || ''), text: String(m.text || ''), t: 0 }));
      msgs = [...old, ...msgs].slice(-KEEP);
    }
    if (canWrite) setNote('');
    sync();
  });
  net.on('chatErr', (d) => { if (active) sys('⚠️ ' + String(d?.error || 'Das ging nicht.')); });
  net.on('chatInfo', (d) => { if (active) sys('✓ ' + String(d?.text || '')); });
  auth.onChange(() => { if (active) net.sendChatHello(auth.token); });   // nach der Anmeldung: Schreibrecht holen

  /** Selbst nicht mehr am Tippen. melden = false: die anderen merken es schon an der Nachricht. */
  function stopTyping(melden = true) {
    if (typingOn && melden) net.sendChatTyping(false);
    typingOn = false; typingSent = 0;
  }
  function send() {
    const text = input.value.replace(/\s+/g, ' ').trim();
    if (text && canWrite) {
      if (ziel) net.sendDirekt(ziel.id, text); else net.sendChat(text);
      stopTyping(false);
    }
    input.value = '';
    api.close();
  }

  input.addEventListener('input', () => {
    if (!canWrite) return;
    const now = Date.now();
    if (input.value.trim()) {
      if (!typingOn || now - typingSent > TYPING_SEND) { net.sendChatTyping(true); typingOn = true; typingSent = now; }
    } else stopTyping();
  });

  input.addEventListener('keydown', (e) => {
    e.stopPropagation();                                   // Tippen steuert nicht den Besen
    if (e.key === 'Enter') { e.preventDefault(); send(); }
    else if (e.key === 'Escape') { e.preventDefault(); api.close(); }
  });
  root.addEventListener('click', (e) => {
    e.stopPropagation();
    const rep = e.target.closest('.ch-rep');
    if (rep) {
      net.sendChatReport(Number(rep.dataset.id));
      rep.disabled = true; rep.textContent = '✓';
      return;
    }
    if (e.target.closest('.ch-send')) { send(); return; }
    if (e.target.closest('.ch-close')) { e.preventDefault(); api.close(); return; }
    if (e.target.closest('.ch-mute')) {
      e.preventDefault();
      muted = !muted;
      localStorage.setItem(MUTE_KEY, muted ? 'aus' : 'an');
      sync();
    }
  });
  btn.addEventListener('click', (e) => { e.stopPropagation(); api.open(); });
  // Esc schließt auch, wenn das Eingabefeld keinen Fokus hat (z. B. ohne Anmeldung ist es gesperrt)
  addEventListener('keydown', (e) => { if (open && e.key === 'Escape' && e.target !== input) api.close(); });

  const api = {
    get active() { return active; },
    get isOpen() { return open; },
    /** Im Erkundungsraum angekommen: Verlauf holen und, wenn angemeldet, Schreibrecht. */
    start() {
      active = true; open = false; canWrite = false; banned = false; others = false; hinted = false;
      msgs = []; shownKey = ''; loginFor = null; ziel = null; tippGezeigt = false;
      typers.clear(); typingOn = false; typingSent = 0;
      net.sendChatHello(auth.token);
      clearInterval(timer);
      timer = setInterval(() => render(), 1000);         // alte Nachrichten verblassen lassen
      sync();
    },
    /** Verbindung weg oder Flug beendet. */
    stop() {
      if (open) api.close(true);
      active = false; others = false;
      clearInterval(timer); timer = 0;
      msgs = [];
      typers.clear(); typingOn = false; typingSent = 0;
      sync();
    },
    /** Jemand anderes ist im Raum: einmal zeigen, wie der Chat aufgeht. */
    hint() {
      if (!active) return;
      others = true;
      if (!hinted) { hinted = true; sys(touch ? '💬 Tippe auf 💬 zum Schreiben' : '💬 Enter drücken zum Schreiben'); }
      sync();
    },
    /** Jemanden direkt ansprechen: das Feld geht auf und schickt nur an ihn. z = null hebt das auf. */
    ansprechen(z) {
      if (!active) return;
      ziel = z && z.id ? { id: String(z.id), name: String(z.name || 'Jemand').slice(0, 24) } : null;
      if (ziel) {
        sys(`🔒 Du sprichst ${ziel.name} an - das liest nur er.`);
        if (!tippGezeigt) {
          tippGezeigt = true;
          sys('📞 Tipp: Wenn ihr euch länger unterhalten wollt, ruf deinen Kumpel einfach an und lass das Handy auf Freisprech laufen. Das ist viel schneller als tippen.');
        }
        api.open();
      }
      sync();
    },
    /** Der Angesprochene selbst, oder null. */
    get ziel() { return ziel; },
    open() {
      if (!active || open) return;
      open = true;
      setNote('');
      sync();
      onOpen?.();
      if (canWrite) input.focus();                         // gleich im Klick/Tastendruck, sonst kommt am Handy keine Tastatur
    },
    /** silent: ohne onClose (z. B. weil das Spiel gerade ohnehin pausiert). */
    close(silent = false) {
      if (!open) return;
      open = false;
      ziel = null;                                         // naechstes Mal wieder offener Chat
      stopTyping();                                        // zu ohne Abschicken: bei den anderen verschwindet es
      input.blur();
      sync();
      if (!silent) onClose?.();
    },
  };
  sync();
  return api;
}
