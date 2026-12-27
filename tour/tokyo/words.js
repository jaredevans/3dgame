// What Tokyo says, on the page: a line at a time (#say), what you hold (#items), and the keypad (#keypad). (tour.html)
import { makeKeypad } from './keypad.js';

const LINGER = 2.5, PER_LETTER = 0.055;   // s a line stays: this, and so much for each letter

export function makeWords(doc, onCode) {
  const say = doc.getElementById('say'), items = doc.getElementById('items'), pad = doc.getElementById('keypad'), shown = pad.querySelector('output');
  let left = 0, open = false;
  const keypad = makeKeypad(3, onCode), show = () => { shown.textContent = keypad.text; };
  const words = {
    // spoken: by the android: a subtitle
    say(text, spoken = false) { say.textContent = text; say.classList.toggle('spoken', spoken); say.classList.add('on'); left = LINGER + text.length * PER_LETTER; },
    // what you hold, by name
    hold(names) { items.replaceChildren(...names.map((n) => Object.assign(doc.createElement('li'), { textContent: n }))); items.classList.toggle('on', names.length > 0); },
    get keypad() { return open; },
    openKeypad() { open = true; keypad.clear(); show(); pad.classList.add('on'); },
    closeKeypad() { open = false; pad.classList.remove('on'); },
    // a key of the keypad's: a digit, 'back' or 'close'
    press(key) {
      if (!open) return;
      if (key === 'close') words.closeKeypad(); else if (key === 'back') keypad.back(); else keypad.press(key);
      show();
    },
    update(dt) { if (left > 0 && (left -= dt) <= 0) say.classList.remove('on'); },
    hush() { left = 0; say.classList.remove('on'); },
    hide() { words.hush(); items.classList.remove('on'); words.closeKeypad(); },
  };
  pad.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { words.press(b.dataset.key); b.blur(); } });   // (or Space would press it again)
  return words;
}
