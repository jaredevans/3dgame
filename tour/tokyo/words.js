// What Tokyo says, on the page: a line at a time (#say), what you hold (#items), and what's up before you: the keypad (#keypad) or
// the staff list (#sheet). (tour.html)
import { makeKeypad } from './keypad.js';
import { STAFF } from './story.js';

const LINGER = 2.5, PER_LETTER = 0.055;   // s a line stays: this, and so much for each letter

export function makeWords(doc, onCode) {
  const say = doc.getElementById('say'), items = doc.getElementById('items'), pad = doc.getElementById('keypad'), shown = pad.querySelector('output'), sheet = doc.getElementById('sheet');
  let left = 0, up = null;
  const keypad = makeKeypad(3, onCode), show = () => { shown.textContent = keypad.text; };
  const cell = (tag, textContent) => Object.assign(doc.createElement(tag), { textContent });
  sheet.querySelector('tbody').replaceChildren(...STAFF.map((row) => { const tr = doc.createElement('tr'); tr.append(...row.map((t) => cell('td', t))); return tr; }));
  const words = {
    // spoken: by the android: a subtitle
    say(text, spoken = false) { say.textContent = text; say.classList.toggle('spoken', spoken); say.classList.add('on'); left = LINGER + text.length * PER_LETTER; },
    // what you hold, by name
    hold(names) { items.replaceChildren(...names.map((n) => Object.assign(doc.createElement('li'), { textContent: n }))); items.classList.toggle('on', names.length > 0); },
    // what's up before you: 'keypad', 'list' (as the thing it's opened from does: rooms.js), or null
    get up() { return up; },
    open(what) { words.close(); up = what; if (what === 'keypad') { keypad.clear(); show(); } (what === 'keypad' ? pad : sheet).classList.add('on'); },
    close() { up = null; pad.classList.remove('on'); sheet.classList.remove('on'); },
    // a key of the keypad's: a digit, 'back' or 'close'
    press(key) {
      if (!up) return;
      if (key === 'close') return void words.close();
      if (up !== 'keypad') return;
      if (key === 'back') keypad.back(); else keypad.press(key);
      show();
    },
    update(dt) { if (left > 0 && (left -= dt) <= 0) say.classList.remove('on'); },
    hush() { left = 0; say.classList.remove('on'); },
    hide() { words.hush(); items.classList.remove('on'); words.close(); },
  };
  pad.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { words.press(b.dataset.key); b.blur(); } });   // (or Space would press it again)
  return words;
}
