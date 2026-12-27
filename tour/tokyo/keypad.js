// The slot machine's keypad: `length` digits, then onCode(code), and clear again for the next try. Pure (words.js draws it).
export function makeKeypad(length, onCode) {
  let typed = '';
  return {
    get text() { return [...typed.padEnd(length, '–')].join(' '); },
    press(digit) {
      typed += digit;
      if (typed.length < length) return;
      const code = typed;
      typed = '';
      onCode(code);
    },
    back() { typed = typed.slice(0, -1); },
    clear() { typed = ''; },
  };
}

// the key pressed (KeyboardEvent.code) -> the digit it types, 'back', 'close', or null
export const padKey = (code) => code.match(/^(?:Digit|Numpad)(\d)$/)?.[1] ?? { Backspace: 'back', Escape: 'close' }[code] ?? null;
