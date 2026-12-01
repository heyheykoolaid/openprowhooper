// Progress for the weekly-run window (tools/weekly.js, 2026-12-01): when PW_PROGRESS names a file, a long tool writes where it is
// to it, at most twice a second (or at once with force): { step, done, total, note, at }. Without PW_PROGRESS it does nothing.
const fs = require('fs');
let last = 0;
module.exports = function progress(o, force) {
  const f = process.env.PW_PROGRESS;
  if (!f) return;
  const now = Date.now();
  if (!force && now - last < 500) return;
  last = now;
  try {
    fs.writeFileSync(f, JSON.stringify({ ...o, at: now }));
  } catch {
    /* the window is not watching: nothing to do */
  }
};
