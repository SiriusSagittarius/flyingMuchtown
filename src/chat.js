// Chat im Teamflug: kleines Fenster links, nur solange man im Erkundungsraum des Servers ist.
//
// PC: Enter öffnet das Eingabefeld. Die Maus wird dabei frei, damit man Nachrichten melden kann. Enter schickt ab,
// Esc oder ein Klick ins Bild schließt das Feld. Handy: Knopf „💬“ links oben.
// Lesen darf jeder, schreiben nur, wer mit Google angemeldet ist (der Server prüft das, siehe
// server/src/rooms/ExploreRoom.ts). Nachrichten verblassen nach 20 Sekunden; mit offenem Feld stehen die letzten 30 da.
// „Chat ausblenden“ merkt sich der Browser (rod.chat). Fremde Nachrichten haben ⚑ zum Melden.
// Alle Namen und Texte kommen nur als Text ins Fenster, nie als HTML.

const SHOW_MS = 20_000;      // so lange bleibt eine Nachricht bei geschlossenem Feld stehen
const SHOW_MAX = 6;          // höchstens so viele bei geschlossenem Feld
const KEEP = 30;             // so viele hebt das Fenster auf
const MUTE_KEY = 'rod.chat';

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

/**
 * net: Verbindung (src/net.js), auth: Google-Anmeldung (src/auth.js), loginBox: Anmelde-Baustein aus main.js,
 * touch: Handy/Tablet, onOpen/onClose: main.js gibt die Maus frei bzw. fängt sie wieder ein.
 */
export function createChat({ net, auth, loginBox, touch = false, onOpen, onClose }) {
  const root = el('div');
  root.id = 'chat';
  root.innerHTML = `
    <div class="ch-list" aria-live="polite"></div>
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

  let active = false, open = false, canWrite = false, banned = false, others = false, hinted = false;
  let loginFor = null;         // Anmeldestand, für den der Anmelde-Baustein zuletzt gezeichnet wurde
  let muted = localStorage.getItem(MUTE_KEY) === 'aus';
  let msgs = [];               // { id, from, name, text, t, sys }
  let shownKey = '', timer = 0;

  function lines() {
    if (open) return msgs.slice(-KEEP);
    if (muted) return [];
    const now = Date.now();
    return msgs.filter((m) => now - m.t < SHOW_MS).slice(-SHOW_MAX);
  }
  function render(force = false) {
    const ls = lines();
    const key = (open ? 'o' : 'c') + ls.map((m) => m.id + (m.sys ? 's' : '')).join(',');
    if (!force && key === shownKey) return;
    shownKey = key;
    list.replaceChildren(...ls.map((m) => {
      const row = el('div', 'ch-line' + (m.sys ? ' sys' : '') + (m.from && m.from === net.sessionId ? ' me' : ''));
      if (m.sys) { row.textContent = m.text; return row; }
      row.append(el('b', null, m.name + ': '), el('span', null, m.text));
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
    input.placeholder = canWrite ? 'Nachricht … (Enter schickt ab)' : banned ? 'Du bist gesperrt.' : 'Zum Schreiben mit Google anmelden';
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
    render();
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

  function send() {
    const text = input.value.replace(/\s+/g, ' ').trim();
    if (text && canWrite) net.sendChat(text);
    input.value = '';
    api.close();
  }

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
      msgs = []; shownKey = ''; loginFor = null;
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
      sync();
    },
    /** Jemand anderes ist im Raum: einmal zeigen, wie der Chat aufgeht. */
    hint() {
      if (!active) return;
      others = true;
      if (!hinted) { hinted = true; sys(touch ? '💬 Tippe auf 💬 zum Schreiben' : '💬 Enter drücken zum Schreiben'); }
      sync();
    },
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
      input.blur();
      sync();
      if (!silent) onClose?.();
    },
  };
  sync();
  return api;
}
