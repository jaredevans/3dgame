// Something kept in this browser under a name. storage(): where (localStorage: asking for it can itself throw, in a private
// window or with cookies refused: then nothing's kept, and it goes on without)
export const STORY = 'tokyo-story';   // the name Tokyo's story is kept under
export const makeKeep = (storage, name) => ({
  read() { try { return storage().getItem(name); } catch { return null; } },
  write(value) { try { storage().setItem(name, JSON.stringify(value)); } catch { /* not kept */ } },
});

// whether you've been home from Tokyo by its roof, as kept there (story.js: done)
export function finished(storage) { try { return JSON.parse(makeKeep(storage, STORY).read())?.done === true; } catch { return false; } }
