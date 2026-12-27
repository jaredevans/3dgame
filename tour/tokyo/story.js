// The story of the other Tokyo, as rules: what you've found out and what you hold, what each thing you use says and gives,
// and what's still to do. Pure: the rooms, the lockers and the screens all ask it. A clue can be met in any order; nothing
// can be lost; from anywhere in it, it can be finished.
export const CODE = '307';   // the slot machine's keypad: the time on every clock (clocks.js)
export const FACTS = ['garage', 'name', 'list', 'ticket', 'card', 'power', 'awake', 'done'];   // (awake: the android; done: you've been home by the roof)
const NAME = 'MORI SAYO', FLAT = '1107', LOCKER = 7;
// who works at the laboratory, and the apartment each has at the residence: on its wall (room.js), and held up to be read (words.js)
export const STAFF = [['HAYASHI JUN', '0412'], [NAME, FLAT], ['ONO TETSU', '0903'], ['KATO EMI', '1520']];
// (the android's: it speaks as they do in Shakespeare's plays: ending.js)
export const NEEDS_CARD = 'The garage wanteth an access card. Seek it in the coin lockers, hard by the station.';
export const ITEMS = { ticket: 'Locker ticket', card: 'Access card', power: 'Power unit' };

// what was kept (a JSON text, or null) -> facts for makeStory: anything damaged, or not ours, is left out
export function readSaved(json) {
  let d = null;
  try { d = JSON.parse(json); } catch { /* damaged: start afresh */ }
  return Object.fromEntries(FACTS.filter((f) => d && typeof d === 'object' && Object.hasOwn(d, f) && d[f] === true).map((f) => [f, true]));
}

// saved: facts already so; onChange(): called when one more becomes so
export function makeStory(saved = null, onChange = () => {}) {
  const facts = new Set(FACTS.filter((f) => saved?.[f] === true));
  if (facts.has('awake')) facts.add('power');   // (it's in its chest)
  let wrong = 0;
  const has = (f) => (f === 'flat' ? facts.has('name') && facts.has('list') : facts.has(f));
  const learn = (f) => { if (facts.has(f)) return false; facts.add(f); onChange(); return true; };
  const say = (text, ok = true) => ({ ok, text });
  const take = (f, text) => (learn(f) ? { ok: true, text, got: f } : null);

  const DO = {
    garage: () => { learn('garage'); return say('CARD REQUIRED. PILOT REQUIRED.'); },
    seen: () => { learn('garage'); return say(''); },   // you've been in the garage
    badge: () => { learn('name'); return say(`An empty badge holder. The name on it: ${NAME}.${has('list') ? ` That's apartment ${FLAT}, at the residence.` : ''}`); },
    // (read before the badge, it's only names; it need not be read again once you have one: the flat's known by both)
    list: () => { learn('list'); return say(has('name') ? `${NAME}: the residence, apartment ${FLAT}.` : 'Four names, four apartments. Whose do you need?'); },
    // act: what begins with it (ending.js)
    android: () => {
      if (!has('power')) return say("It isn't breathing. It isn't meant to. The slot in its chest is empty.");
      if (learn('awake')) return { ...say('The power unit fits the slot in its chest.'), act: 'wake' };
      return { ...say(has('card') ? 'Thou hast the card! Come, follow me.' : NEEDS_CARD), spoken: true, act: has('card') ? 'lead' : undefined };
    },
    // through the door on the roof: all forgotten but that you've been
    home: () => { facts.clear(); facts.add('done'); wrong = 0; onChange(); return say(''); },
    dinner: () => say('Still steaming.'),
    heli: () => say(has('card') ? 'The card fits. Its light goes green, then red: PILOT REQUIRED.' : "Locked. There's a slot for a card by the handle."),
    chair: () => say('Somebody has set it to face the corner.'),
    roulette: () => say('The ball is still going round.'),
    locked: () => say('Locked.', false),
    picture: () => say("It's you. In Downtown City, at the door."),
    flatDoor: () => (has('flat') || has('ticket') || has('card') ? say(`${FLAT}. The door isn't locked.`) : say(has('name') ? `Locked. ${NAME} lives here, but which apartment? There was a staff list in the laboratory.`
      : has('list') ? "Locked. Whose apartment do you need? Somebody left a badge in the laboratory."
        : 'Locked. Hundreds of bells, and you need a name. They would know at the laboratory.', false)),
    ticket: () => (has('card') ? say('Nothing else here.') : take('ticket', `A coin locker ticket: number ${LOCKER}.`) ?? say('Nothing else here.')),
    locker: () => {
      if (has('card')) return say(`Locker ${LOCKER}. Empty now.`);
      if (!has('ticket')) return say(`Locker ${LOCKER} has a light on it. Locked.`, false);
      return take('card', `Locker ${LOCKER} opens. Inside: an access card.`);
    },
    keypad: (code) => {
      if (has('power')) return say('The panel hangs open. Empty now.');
      if (code === CODE) return take('power', 'The panel swings open. A power unit, warm.');
      wrong++;
      return say(wrong >= 3 ? 'Nothing. What time is it here?' : 'Nothing.', false);
    },
  };
  return {
    has,
    // use a thing -> { ok, text, got: the item it gave you, if it did }
    do: (action, ...more) => DO[action](...more),
    // what you hold (the locker keeps its ticket)
    get items() { return Object.keys(ITEMS).filter((k) => has(k) && !(k === 'ticket' && has('card')) && !(k === 'power' && has('awake'))); },
    // where there's still something to do, in the order it's best met
    goals() {
      const open = [];
      if (!has('garage') && !['ticket', 'card', 'power'].some(has)) open.push('garage');   // (only something to see: not once you're holding something)
      if (!has('card')) open.push(has('ticket') ? 'lockers' : has('flat') ? 'flat' : 'lab');
      if (!has('power')) open.push('casino');
      if (!open.length) open.push('lab');
      return open;
    },
    save: () => Object.fromEntries(FACTS.filter((f) => facts.has(f)).map((f) => [f, true])),
  };
}
