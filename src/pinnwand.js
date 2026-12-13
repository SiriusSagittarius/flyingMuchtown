// Pinnwand: Beiträge der Spieler, die stehen bleiben. Knopf „💬 Pinnwand“ im Startmenü und in der Pause.
//
// Lesen darf jeder. Schreiben, Melden und eigene Beiträge löschen nur mit Google-Anmeldung; dabei steht nur der
// Spielname am Beitrag. Server: server/src/board.ts (online /api/board, lokal :2567/board), Textprüfung dort in
// moderation.ts. Verwalter (BOARD_ADMINS auf dem Server) sehen zusätzlich ausgeblendete Beiträge, die gemeldeten
// Chat-Nachrichten und die Sperrliste und können sperren und löschen.
// Alle Namen und Texte kommen nur als Text ins Fenster, nie als HTML.
import { auth } from './auth.js?v=1';

const MAIL = 'flyingmuch@hapaluv.de';

/** Wie in src/highscore.js: online über nginx (/api), lokal Port 2567, ?server= zeigt auf einen anderen Server. */
function base() {
  const o = new URLSearchParams(location.search).get('server');
  if (o) return o.replace(/^ws/, 'http').replace(/\/+$/, '');
  if (location.protocol === 'https:') return location.origin + '/api';
  return `http://${location.hostname || 'localhost'}:2567`;
}
/** Anfrage an /board. Auch Antworten mit Fehlerstatus haben JSON (Fehlertext und die Liste). */
async function call(body) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(base() + '/board', body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal, cache: 'no-store' }
      : { signal: ctl.signal, cache: 'no-store' });
    let data = null;
    try { data = await r.json(); } catch { /* kein JSON */ }
    if (!data) throw new Error('HTTP ' + r.status);
    data.status = r.status;
    return data;
  } finally {
    clearTimeout(t);
  }
}

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const button = (cls, text, data) => {
  const b = el('button', 'b-act ' + cls, text);
  b.type = 'button';
  Object.assign(b.dataset, data);
  return b;
};
const when = (iso) => {
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/** loginBox: Anmelde-Baustein aus main.js (zeigt erst einen eigenen Knopf, dann Googles). */
export function createPinnwand({ loginBox }) {
  const root = el('div', 'ovp');
  root.id = 'board';
  root.innerHTML = `
    <div class="g-box" role="dialog" aria-label="Pinnwand">
      <div class="g-head"><b>💬 PINNWAND</b><span class="g-flex"></span>
        <button type="button" class="b-reload" title="Neu laden">↻ Neu laden</button>
        <button type="button" class="g-close">◀ Zurück</button></div>
      <div class="g-body">
        <p class="g-goal">Hier steht, was die Flieger von Much schreiben. Lesen kann jeder. Schreiben kannst du, wenn du mit
          Google angemeldet bist. Am Beitrag steht nur dein Spielname.</p>
        <ul class="b-rules">
          <li>Sei nett. Keine Beleidigungen und nichts Gemeines.</li>
          <li>Keine Links, Telefonnummern, Mail-Adressen und keine Einladungen in andere Apps.</li>
          <li>Schreib nichts, was nicht jeder über dich wissen soll: kein echter Name, keine Schule, keine Adresse.</li>
          <li>Siehst du etwas Gemeines, drück <b>⚑ Melden</b> oder schreib an <span class="b-mail"></span>.</li>
          <li>Unter 16? Frag vorher deine Eltern.</li>
        </ul>
        <div class="b-form">
          <input class="b-name" maxlength="16" placeholder="Dein Spielname" autocomplete="nickname" spellcheck="false">
          <textarea class="b-text" maxlength="500" rows="3" placeholder="Was möchtest du schreiben?"></textarea>
          <div class="b-row"><span class="b-count">0 / 500</span><span class="g-flex"></span>
            <button type="button" class="btn primary b-send">Senden</button></div>
        </div>
        <div class="login-box b-login"></div>
        <div class="b-msg"></div>
        <div class="b-admin"></div>
        <h3>Beiträge</h3>
        <div class="b-list"></div>
        <button type="button" class="btn g-close g-close-bottom">◀ Zurück</button>
      </div>
    </div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const body = $('.g-body'), list = $('.b-list'), form = $('.b-form'), loginEl = $('.b-login');
  const nameIn = $('.b-name'), textIn = $('.b-text'), count = $('.b-count'), msg = $('.b-msg'), adminEl = $('.b-admin');
  $('.b-mail').textContent = MAIL;
  let open = false, busy = false, last = null;

  function say(text, bad = false) {
    msg.textContent = text || '';
    msg.classList.toggle('bad', !!bad);
  }

  function post(p, me) {
    const box = el('div', 'b-post' + (p.hidden ? ' hidden' : '') + (p.mine ? ' mine' : ''));
    const head = el('div', 'b-head');
    head.append(el('b', null, p.name), el('span', 'b-date', when(p.date)));
    if (p.hidden) head.append(el('span', 'b-badge', `ausgeblendet · ${p.reports || 0}× gemeldet`));
    else if (me?.admin && p.reports) head.append(el('span', 'b-badge', `${p.reports}× gemeldet`));
    box.append(head, el('div', 'b-text-out', p.text));
    const acts = el('div', 'b-acts');
    if (p.mine || me?.admin) acts.append(button('del', '🗑 Löschen', { act: 'delete', id: p.id }));
    if (!p.mine && auth.signedIn) acts.append(button('rep', '⚑ Melden', { act: 'report', id: p.id }));
    if (me?.admin && !p.mine) {
      acts.append(p.hidden ? button('', '👁 Einblenden', { act: 'show', id: p.id }) : button('', '🙈 Ausblenden', { act: 'hide', id: p.id }));
      acts.append(button('ban', '🚫 Sperren', { act: 'ban', id: p.id }));
    }
    if (acts.childElementCount) box.append(acts);
    return box;
  }

  function renderAdmin(data) {
    adminEl.replaceChildren();
    if (!data.me?.admin) return;
    const sec = el('section', 'b-adm');
    const reps = data.chatReports || [];
    sec.append(el('h3', null, `Verwalter · Gemeldet im Chat (${reps.length})`));
    if (!reps.length) sec.append(el('p', 'g-note', 'Keine offenen Meldungen.'));
    for (const r of reps) {
      const box = el('div', 'b-post');
      const head = el('div', 'b-head');
      head.append(el('b', null, r.name), el('span', 'b-date', when(r.date)), el('span', 'b-badge', `${r.reports}× gemeldet`));
      const acts = el('div', 'b-acts');
      acts.append(button('ban', '🚫 Sperren', { act: 'ban', report: r.id }), button('', '✓ Erledigt', { act: 'dismiss', report: r.id }));
      box.append(head, el('div', 'b-text-out', r.text), acts);
      sec.append(box);
    }
    const bans = data.bans || [];
    sec.append(el('h3', null, `Gesperrt (${bans.length})`));
    if (!bans.length) sec.append(el('p', 'g-note', 'Niemand gesperrt.'));
    for (const b of bans) {
      const box = el('div', 'b-post');
      const head = el('div', 'b-head');
      head.append(el('b', null, b.name), el('span', 'b-date', 'seit ' + when(b.date)));
      const acts = el('div', 'b-acts');
      acts.append(button('', 'Entsperren', { act: 'unban', uid: b.uid }));
      box.append(head, el('div', 'b-text-out', b.why || ''), acts);
      sec.append(box);
    }
    adminEl.append(sec);
  }

  function render(data) {
    last = data;
    const me = data.me || null;
    const signed = auth.signedIn;
    form.style.display = signed && !me?.banned ? 'flex' : 'none';
    loginEl.style.display = signed ? 'none' : 'flex';
    if (!signed) loginBox(loginEl, { note: 'Zum Schreiben, Melden und Löschen mit Google anmelden (freiwillig). Am Beitrag steht nur dein Spielname.', onDone: load });
    renderAdmin(data);
    const posts = Array.isArray(data.posts) ? data.posts : [];
    list.replaceChildren(...(posts.length ? posts.map((p) => post(p, me)) : [el('p', 'g-note', 'Noch keine Beiträge. Schreib den ersten!')]));
    if (me?.banned) say('Du bist gesperrt und kannst nicht mehr schreiben.', true);
  }

  async function load() {
    if (busy) return;
    busy = true;
    if (!last) list.replaceChildren(el('p', 'g-note', 'Pinnwand wird geladen …'));
    try {
      let data = auth.signedIn ? await call({ action: 'list', idToken: auth.token }) : await call(null);
      if (data.status === 401) { auth.signOut(); data = await call(null); }
      render(data);
    } catch {
      list.replaceChildren(el('p', 'g-note', 'Die Pinnwand ist gerade nicht erreichbar. Versuch es später noch einmal.'));
      form.style.display = 'none'; loginEl.style.display = 'none';
    } finally {
      busy = false;
    }
  }

  async function act(action, extra = {}) {
    if (busy) return;
    if (!auth.signedIn) { say('Bitte zuerst mit Google anmelden.', true); render(last || {}); return; }
    busy = true;
    try {
      const data = await call({ action, idToken: auth.token, ...extra });
      if (data.status === 401) {
        auth.signOut();
        say('Die Anmeldung ist abgelaufen. Bitte noch einmal mit Google anmelden.', true);
        setTimeout(load, 0);                               // erst nach finally (busy = false) neu laden
        return;
      }
      render(data);
      if (data.error) say(data.error, true);
      else if (data.info) say(data.info);
      else say('');
      return data;
    } catch {
      say('Das hat nicht geklappt, der Server ist gerade nicht erreichbar.', true);
    } finally {
      busy = false;
    }
  }

  async function send() {
    const name = nameIn.value.trim(), text = textIn.value.trim();
    if (!name) { say('Bitte gib einen Spielnamen ein.', true); nameIn.focus(); return; }
    if (!text) { say('Schreib erst etwas.', true); textIn.focus(); return; }
    localStorage.setItem('rod.name', name);
    $('.b-send').disabled = true;
    const data = await act('post', { name, text });
    $('.b-send').disabled = false;
    if (data && !data.error) { textIn.value = ''; count.textContent = '0 / 500'; say('✓ Dein Beitrag steht auf der Pinnwand.'); }
  }

  const api = {
    get isOpen() { return open; },
    open() {
      open = true; root.style.display = 'flex'; body.scrollTop = 0; say('');
      nameIn.value = nameIn.value || localStorage.getItem('rod.name') || '';
      load();
    },
    close() { open = false; root.style.display = 'none'; },
  };

  textIn.addEventListener('input', () => { count.textContent = `${textIn.value.length} / 500`; });
  root.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target.closest('.b-send')) { send(); return; }
    if (e.target.closest('.b-reload')) { say(''); load(); return; }
    const b = e.target.closest('.b-act');
    if (b) {
      const a = b.dataset.act;
      if (a === 'delete' && !confirm('Diesen Beitrag wirklich löschen?')) return;
      if (a === 'ban' && !confirm('Diesen Spieler sperren? Er kann dann nicht mehr schreiben, alle seine Beiträge werden ausgeblendet.')) return;
      const extra = {};
      if (b.dataset.id) extra.id = Number(b.dataset.id);
      if (b.dataset.report) extra.report = Number(b.dataset.report);
      if (b.dataset.uid) extra.uid = b.dataset.uid;
      act(a, extra);
      return;
    }
    if (e.target.closest('.g-close') || e.target === root) api.close();
  });
  addEventListener('keydown', (e) => { if (open && e.code === 'Escape') { e.stopPropagation(); api.close(); } }, true);
  return api;
}
