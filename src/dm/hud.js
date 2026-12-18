// Anzeige im Deathmatch: Leben, Zeit und Ziel, eigener Platz, Abschussliste, Punktetafel (Tab), Treffermarke,
// roter Rand beim Getroffenwerden mit Richtung, Abschuss-Bildschirm mit Countdown, Rangliste am Rundenende.
// Die Elemente stehen in deathmatch/index.html, hier wird nur befüllt.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WAFFE = { mg: '🔫', ball: '💥' };
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function createHud() {
  const el = {
    hp: $('dmHp'), hpZahl: $('dmHpZahl'), zeit: $('dmZeit'), phase: $('dmPhase'), platz: $('dmPlatz'),
    feed: $('dmFeed'), tafel: $('dmTafel'), tafelListe: $('dmTafelListe'), marke: $('dmMarke'), rand: $('dmRand'),
    pfeil: $('dmPfeil'), tot: $('dmTot'), totText: $('dmTotText'), totZeit: $('dmTotZeit'), ende: $('dmEnde'),
    endeListe: $('dmEndeListe'), endeZeit: $('dmEndeZeit'), endeTitel: $('dmEndeTitel'), ball: $('dmBall'),
    toast: $('dmToast'), schutz: $('dmSchutz'), ansage: $('dmAnsage'), fadenkreuz: $('dmKreuz'),
  };
  let markeT = 0, randT = 0, toastT = 0, ansageT = 0, totBis = 0, endeBis = 0;

  function liste(players, meId) {
    const l = [];
    players.forEach((p, id) => l.push({ id, name: p.name, punkte: p.punkte, tode: p.tode, lebt: p.lebt, ich: id === meId }));
    l.sort((a, b) => b.punkte - a.punkte || a.tode - b.tode || a.name.localeCompare(b.name));
    return l;
  }
  const zeile = (e, i) => `<tr class="${e.ich ? 'ich' : ''}"><td>${i + 1}.</td><td>${esc(e.name)}</td><td>${e.punkte}</td><td>${e.tode}</td></tr>`;

  return {
    /** Jedes Bild: Zustand vom Server (state), eigene Kennung, eigener Spieler, Abklingzeit des Balls (0…1). */
    update(dt, state, meId, me, ballBereit) {
      if (me) {
        const hp = Math.max(0, me.hp);
        el.hp.style.width = hp + '%';
        el.hp.className = hp > 60 ? '' : hp > 30 ? 'mittel' : 'wenig';
        el.hpZahl.textContent = String(Math.round(hp));
        el.schutz.classList.toggle('an', !!me.schutz && me.lebt);
      }
      const ph = state.phase;
      el.zeit.textContent = ph === 'warten' ? '–:––' : mmss(state.rest);
      el.phase.textContent = ph === 'warten' ? 'Freies Üben – warte auf Mitspieler'
        : ph === 'start' ? `Runde startet in ${state.rest}`
          : ph === 'laeuft' ? `Runde ${state.runde} · ${state.ziel} Punkte gewinnen`
            : 'Rundenende';
      const l = liste(state.players, meId), i = l.findIndex((e) => e.ich);
      if (i >= 0) el.platz.textContent = `Platz ${i + 1} von ${l.length} · ${l[i].punkte} ${l[i].punkte === 1 ? 'Punkt' : 'Punkte'}`;
      if (!el.tafel.hidden) el.tafelListe.innerHTML = l.map(zeile).join('');
      el.ball.classList.toggle('bereit', ballBereit >= 1);
      el.ball.style.setProperty('--k', String(Math.min(1, ballBereit)));

      if (markeT > 0 && (markeT -= dt) <= 0) el.marke.className = '';
      if (randT > 0) { randT -= dt; el.rand.style.opacity = String(Math.max(0, Math.min(1, randT / 0.5))); }
      if (toastT > 0 && (toastT -= dt) <= 0) el.toast.classList.remove('an');
      if (ansageT > 0 && (ansageT -= dt) <= 0) el.ansage.classList.remove('an');
      const t = performance.now();
      if (totBis) el.totZeit.textContent = String(Math.max(0, Math.ceil((totBis - t) / 1000)));
      if (endeBis) el.endeZeit.textContent = String(Math.max(0, Math.ceil((endeBis - t) / 1000)));
    },
    /** Tab gedrückt: Punktetafel zeigen. */
    tafel(an) { el.tafel.hidden = !an; },
    get tafelAn() { return !el.tafel.hidden; },
    /** Eigener Treffer (kill: Abschuss). */
    marke(kill) {
      el.marke.className = '';
      void el.marke.offsetWidth;                         // Animation neu starten
      el.marke.className = kill ? 'kill' : 'an';
      markeT = kill ? 0.45 : 0.18;
    },
    /** Selbst getroffen: roter Rand, Pfeil zeigt zum Schützen (winkel in rad, 0 = vorne, positiv = rechts). */
    autsch(staerke, winkel) {
      randT = Math.min(1.2, randT + 0.3 + staerke / 60);
      if (winkel !== null && winkel !== undefined) {
        el.pfeil.style.transform = `translate(-50%, -50%) rotate(${winkel}rad) translateY(-110px)`;
        el.pfeil.classList.remove('an'); void el.pfeil.offsetWidth; el.pfeil.classList.add('an');
      }
    },
    /** Abschuss in die Liste oben rechts. */
    feed(taeter, opfer, waffe, ichT, ichO) {
      const d = document.createElement('div');
      d.className = 'z' + (ichT ? ' ich' : '') + (ichO ? ' opfer' : '');
      d.innerHTML = taeter ? `<b>${esc(taeter)}</b> ${WAFFE[waffe] || '✖'} ${esc(opfer)}` : `${esc(opfer)} ☠ hat sich selbst erwischt`;
      el.feed.prepend(d);
      while (el.feed.children.length > 5) el.feed.lastChild.remove();
      setTimeout(() => d.classList.add('weg'), 5000);
      setTimeout(() => d.remove(), 5600);
    },
    /** Selbst abgeschossen: Bildschirm mit Countdown. */
    tot(text, sek) {
      el.totText.innerHTML = text;
      totBis = performance.now() + sek * 1000;
      el.tot.hidden = false;
    },
    lebt() { el.tot.hidden = true; totBis = 0; },
    /** Rundenende: Rangliste. */
    ende(liste, meId, sek) {
      const sieger = liste[0];
      el.endeTitel.textContent = sieger ? (sieger.id === meId ? '🏆 Du hast gewonnen!' : `🏆 ${sieger.name} gewinnt!`) : 'Rundenende';
      el.endeListe.innerHTML = liste.map((e, i) => zeile({ ...e, ich: e.id === meId }, i)).join('');
      endeBis = performance.now() + sek * 1000;
      el.ende.hidden = false;
    },
    endeAus() { el.ende.hidden = true; endeBis = 0; },
    /** Kurze Meldung unten. */
    toast(text, sek = 3) { el.toast.textContent = text; el.toast.classList.add('an'); toastT = sek; },
    /** Große Ansage in der Mitte (Serie, Rundenstart). */
    ansage(text, sek = 1.6) {
      el.ansage.textContent = text;
      el.ansage.classList.remove('an'); void el.ansage.offsetWidth; el.ansage.classList.add('an');
      ansageT = sek;
    },
    feuer(an) { el.fadenkreuz.classList.toggle('feuer', !!an); },
  };
}
