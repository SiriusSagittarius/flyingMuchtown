// Anleitung: wie man den Besen steuert. Knopf „📖 Anleitung & Steuerung“ unter ⚙️ Optionen (Startmenü und Esc-Menü).
//
// Zwei Reiter: PC (Tastatur und Maus) und Handy (Gamepad auf dem Bildschirm, Neigen freiwillig), voreingestellt nach Gerät. Die Minigun steht
// nur drin, wenn sie eingeschaltet ist (MINIGUN_AN), die Kampf-Steuerung nur, wenn die Kampfmodi sichtbar sind.
// Schließen: Zurück-Knopf, Esc oder Klick neben das Fenster.

const k = (...names) => names.map((n) => `<kbd>${n}</kbd>`).join(' ');
const rows = (list) => list.map(([keys, text]) => `<div class="g-k">${keys}</div><div class="g-t">${text}</div>`).join('');
const sec = (title, list, note = '') =>
  `<section><h3>${title}</h3>${list.length ? `<div class="g-grid">${rows(list)}</div>` : ''}${note ? `<p class="g-note">${note}</p>` : ''}</section>`;

function pcHtml({ minigun, kampf, autos }) {
  return [
    sec('Fliegen', [
      [k('Maus'), 'lenken: Du fliegst dorthin, wohin du schaust'],
      [`${k('W')} oder ${k('rechte Maustaste')}`, 'Schub. Loslassen: Du gleitest aus und schwebst.'],
      [k('S'), 'bremsen'],
      [`${k('A')} ${k('D')}`, 'seitlich nach links / rechts'],
      [k('Leertaste'), 'steigen'],
      [`${k('C')} oder ${k('Strg')}`, 'sinken'],
      [k('Shift'), 'Boost: schneller, so lange du willst'],
      [k('Shift') + ' ' + k('Shift'), 'zweimal kurz und halten: Turbo mit Düse, bis die Leiste leer ist. Andere rammen, tief fliegen und Kunststücke laden sie auf'],
      [k('G'), 'Übungsgegner zum Rammen rufen oder wegschicken'],
      [k('0'), 'Kamera: 3. Person oder Ich-Ansicht (auf dem Besen, zu Fuß und im Auto)'],
    ], 'Gebäude und Bäume halten dich auf, über den Dächern ist frei.'),
    sec('Kunststücke', [
      [`${k('Q')} ${k('E')}`, 'Fassrolle links / rechts'],
      [`${k('R')} ${k('F')}`, 'Looping nach oben / nach unten'],
      [`${k('Z')} ${k('U')}`, 'Steilspirale links / rechts (auf englischer Tastatur Y statt Z)'],
      [k('Mausrad'), 'Korkenzieher: hoch = nach vorne, runter = nach hinten'],
      [k('T'), 'Trick'],
      [k('L'), 'Winken'],
      [k('H'), 'Handstand auf dem Besen'],
      [k('J'), 'Hinlegen und entspannen'],
      [k('K'), 'Tanzen'],
    ]),
    sec(minigun ? 'Energieball, Schild und Minigun' : 'Energieball und Schild', [
      [`${k('V')} oder ${k('Mausrad-Klick')}`, 'Energieball spucken'],
      [k('X'), 'Schutzschild: 6 Sekunden an, danach 8 Sekunden laden'],
      ...(minigun ? [[`${k('linke Maustaste')} halten`, 'Minigun: Die Läufe laufen kurz an, dann kommt Dauerfeuer']] : []),
    ], 'Treffer machen nichts kaputt: Ohne Schild wirst du kurz ausgebremst, mit Schild kostet ein Treffer Schildenergie.'),
    sec('Karte, Navi und Autopilot', [
      [`${k('N')} oder ${k('Tab')}`, 'Karte öffnen und wieder schließen'],
      ['Klick auf die Karte', 'Ziel setzen, eine Leuchtlinie führt dich hin. Rechtsklick löscht das Ziel.'],
      [`${k('1')} … ${k('9')} oder „🧭 Weg“`, 'Weg zu einem Mitflieger zeigen: Leuchtband in der Luft, Pfeil oben, Linie im Radar'],
      [`${k('P')} oder „🤖 Autopilot“`, 'Der Besen fliegt selbst zum Mitflieger und dann neben ihm her. Nochmal P: aus.'],
      ['selbst lenken', `${k('W')} ${k('A')} ${k('S')} ${k('D')}, ${k('Leertaste')}, ${k('C')} oder die Maus kräftig bewegen schaltet den Autopiloten aus`],
    ], 'Mitflieger gibt es, sobald andere zur selben Zeit in Much unterwegs sind. Ihr seht euch dann von selbst.'),
    sec('Chat und Pinnwand', [
      [k('Enter'), 'Chat im Team öffnen, Enter schickt ab. Esc oder ein Klick ins Bild schließt ihn.'],
      ['⚑ an einer Nachricht', 'Gemeine Nachricht melden'],
      ['„💬 Pinnwand“ unter ⚙️ Optionen', 'Beiträge lesen und schreiben, die stehen bleiben'],
    ], 'Lesen kann jeder. Schreiben geht nur mit Google-Anmeldung, dabei steht nur dein Spielname da.'),
    sec('Fahrzeuge, Geschäfte & Rennen', [
      [`${k('1')} … ${k('6')}`, '🧹 Besen, 🏍️ Motorrad, 🚗 Auto, 🚲 Fahrrad, 🛷 Schlitten, 🚀 Hoverbike (falls gekauft)'],
      [k('B'), 'Absteigen und zu Fuß gehen (oder wieder aufsteigen)'],
      [k('Maus'), 'Im Fahrzeug: lenken wie beim Besen, dahin, wohin du schaust (A/D gehen auch)'],
      [k('F'), 'Vor einer Ladentür in Much: Geschäft betreten (Klamotten, Döner, Apotheke, Billardhalle, Fahrschule)'],
      [k('Leertaste'), 'Im Auto / Motorrad: Handbremse · Im Billard: Stoßen'],
    ], 'Durchfliege Straßen-Tore und gewinne Rennen für Coins (🪙), kaufe Outfits, Essen, Medizin (❤️ & 🛡️) oder Fahrzeuge!'),
    autos ? sec('Autos: BMW M5 und Mercedes CLK', [
      [k('F'), 'einsteigen, wenn du zu Fuß neben einem Auto stehst. Die Autos parken am Straßenrand nahe dem Start.'],
      [k('E'), 'Tür, Motorhaube oder Kofferraum öffnen und schließen: hinschauen und E drücken'],
      [`${k('W')} ${k('S')}`, 'Gas / Bremse, im Stand mit S rückwärts'],
      [k('Maus'), 'lenken wie beim Besen: Das Auto fährt dahin, wohin du schaust'],
      [`${k('A')} ${k('D')}`, 'lenken mit den Tasten (geht auch)'],
      [k('Leertaste'), 'Handbremse (das Heck rutscht)'],
      [k('Shift'), 'Boost'],
      [k('C'), 'Kamera: hinter dem Auto oder Fahrersitz'],
      [k('V'), 'Blick wieder hinter das Auto (bzw. nach vorne im Fahrersitz)'],
      [`${k('L')} ${k('H')}`, 'Licht an/aus, Hupe'],
      [`${k('1')} … ${k('6')}`, 'im Auto: Türen, Motorhaube (5) und Kofferraum (6)'],
      [k('R'), 'Auto wieder aufrichten, wenn es feststeckt'],
      [`${k('F')} oder ${k('B')}`, 'aussteigen'],
    ]) : '',
    sec('Sonstiges', [
      [k('M'), 'Musik an / aus'],
      [k('Esc'), 'Pause. Dort kannst du den Flug beenden und dich in die Bestenliste eintragen.'],
    ]),
    kampf ? sec('Zu Fuß mit Waffe', [
      [`${k('W')} ${k('A')} ${k('S')} ${k('D')}`, 'laufen'],
      [k('Maus'), 'umsehen'],
      [k('linke Maustaste'), 'schießen'],
      [k('rechte Maustaste'), 'zielen'],
      [k('Q'), 'zwischen deinen zwei Waffen wechseln (im Deathmatch mit 1 und 2, dort ist Q der Schild)'],
      [k('Mausrad'), 'alle Waffen durchblättern'],
      [k('R'), 'nachladen'],
      [k('G'), 'Granate'],
      [k('E'), 'Nahkampf'],
      [k('Shift'), 'sprinten'],
      [k('Leertaste'), 'springen'],
      [`${k('C')} oder ${k('Strg')}`, 'ducken'],
      [`${k('X')} oder ${k('Y')}`, 'hinlegen'],
      [k('B'), 'Flugbesen rufen oder absteigen'],
    ]) : '',
  ].join('');
}

function touchHtml() {
  return [
    sec('Halten und lenken', [
      ['Handy quer halten', 'Links der Joystick, rechts sechs Tasten – wie an einem Gamepad.'],
      ['Joystick', 'drehen und neigen'],
      ['Wischen', 'auf einer freien Stelle: Sicht drehen (nach oben / unten schauen)'],
      ['📱 Neigen (freiwillig)', 'Ist aus. Tippst du den Knopf an, lenkst du zusätzlich durch Kippen des Handys: rechts / links kippen = Kurve, vorne / hinten = nach unten / oben schauen. Dann einmal ausrichten – Handy bequem und kurz ruhig halten, bis der Balken voll ist.'],
    ], 'Gelenkt wird mit dem Joystick, das Neigen ist nur ein Zusatz und bleibt aus, bis du es einschaltest. Mit Neigen: Legst du das Handy hin, pausiert es. Driftet der Besen, obwohl du ruhig hältst: ⟲ tippen und neu ausrichten. Den Sensor gibt das Handy nur auf der Internetseite des Spiels frei (https), iPhones fragen einmal nach Erlaubnis.'),
    sec('Joystick und Tasten', [
      ['Joystick links', 'Besen: links/rechts drehen, vor/zurück die Nase neigen. Zu Fuß: laufen (halb gedrückt = langsam). Im Fahrzeug: lenken und Gas.'],
      [k('✕ Gas'), 'gedrückt halten: Schub. Länger als eine Sekunde halten: Boost. (Zu Fuß: springen)'],
      [k('○ Bremse'), 'bremsen (zu Fuß: ducken)'],
      [k('⚡ Zauber'), 'kurz antippen: Zauberball. Gedrückt halten: Gatling. (Zu Fuß: die Aktion, die unten angeboten wird)'],
      [k('✨ Trick'), 'zusammen mit dem Joystick, siehe unten (zu Fuß: Besen holen)'],
      [k('👁️ Ansicht'), 'Ich-Ansicht oder 3rd Person (hinter der Figur)'],
      [k('🙈 HUD'), 'Anzeigen aus- und einblenden – freie Sicht auf die eigene Figur'],
      [k('🧹'), 'oben: vom Besen absteigen und wieder aufsteigen'],
      ['Wischen', 'auf einer freien Stelle: Sicht drehen'],
    ]),
    sec('Tricks: Joystick halten und ✨ drücken', [
      ['nur ✨, Joystick in der Mitte', 'Winken'],
      ['Joystick links / rechts', 'Rolle links / rechts'],
      ['Joystick nach vorne / hinten', 'Looping vorwärts / rückwärts'],
      ['schräg nach vorne links / rechts', 'Spirale links / rechts'],
      ['schräg nach hinten links', 'Tanzen'],
      ['schräg nach hinten rechts', 'Schlafen'],
    ], 'Erst den Joystick in die Richtung halten, dann ✨ antippen.'),
    sec('Navi und Autopilot', [
      [k('🧭 Navi'), 'Karte mit deinen Mitfliegern öffnen'],
      ['„🧭 Weg“', 'zeigt den Weg zum Mitflieger: Leuchtband in der Luft, Pfeil oben, Linie im Radar'],
      ['„🤖 Autopilot“', 'Der Besen fliegt selbst hin und dann neben ihm her'],
      [`${k('✕')} ${k('○')} ${k('▲')} ${k('▼')} ${k('◀')} ${k('▶')}`, 'Du lenkst wieder selbst, der Autopilot geht aus'],
    ], 'Mitflieger gibt es, sobald andere zur selben Zeit in Much unterwegs sind. Ihr seht euch dann von selbst.'),
    sec('Chat und Pinnwand', [
      [k('💬'), 'Chat im Team öffnen (Knopf links über dem Joystick)'],
      ['⚑ an einer Nachricht', 'Gemeine Nachricht melden'],
      ['„💬 Pinnwand“ unter ⚙️ Optionen', 'Beiträge lesen und schreiben, die stehen bleiben'],
    ], 'Lesen kann jeder. Schreiben geht nur mit Google-Anmeldung, dabei steht nur dein Spielname da.'),
  ].join('');
}

const GOAL = `<p class="g-goal">Flieg oder fahr durch Much und passiere die <b>15 Straßen-Tore &amp; Himmelsringe</b>, oder tritt auf <b>gesperrten Rennstrecken</b> (inkl. Much → Overath) an!
  Sammle <b>Coins (🪙)</b>, besuche die begehbaren Läden an der Hauptstraße (Klamotten, Döner, Apotheke, Billardhalle) und schalte <b>Motorrad &amp; Auto</b> frei.</p>
  <p class="g-goal">Das <b>Radar</b> oben rechts zeigt 250 m weit: blaue Punkte sind Mitflieger, goldene Rauten offene Tore, grüne Ringe Renn-Checkpoints.</p>`;

export function createGuide({ touch = false, minigun = true, kampf = false, autos = false } = {}) {
  const root = document.createElement('div');
  root.id = 'guide'; root.className = 'ovp';
  root.innerHTML = `
    <div class="g-box" role="dialog" aria-label="Anleitung">
      <div class="g-head">
        <b>📖 ANLEITUNG</b>
        <div class="g-tabs"><button type="button" data-tab="pc">💻 PC</button><button type="button" data-tab="touch">📱 Handy</button></div>
        <button type="button" class="g-close">◀ Zurück</button>
      </div>
      <div class="g-body">
        ${GOAL}
        <div class="g-page" data-page="pc">${pcHtml({ minigun, kampf, autos })}</div>
        <div class="g-page" data-page="touch">${touchHtml()}</div>
        <button type="button" class="btn g-close g-close-bottom">◀ Zurück</button>
      </div>
    </div>`;
  document.body.appendChild(root);
  const body = root.querySelector('.g-body');
  let open = false;

  const show = (tab) => {
    for (const b of root.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === tab);
    for (const p of root.querySelectorAll('[data-page]')) p.style.display = p.dataset.page === tab ? 'block' : 'none';
  };
  const api = {
    get isOpen() { return open; },
    open(tab = touch ? 'touch' : 'pc') {
      show(tab); open = true; root.style.display = 'flex'; body.scrollTop = 0;
    },
    close() { open = false; root.style.display = 'none'; },
  };
  root.addEventListener('click', (e) => {
    e.stopPropagation();
    const tab = e.target.closest('[data-tab]');
    if (tab) { show(tab.dataset.tab); body.scrollTop = 0; return; }
    if (e.target.closest('.g-close') || e.target === root) api.close();
  });
  addEventListener('keydown', (e) => { if (open && e.code === 'Escape') { e.stopPropagation(); api.close(); } }, true);
  return api;
}
