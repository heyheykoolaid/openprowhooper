#!/usr/bin/env node
// BPM and genre for byTe_me Radio (bob, 2026-12-13). archive.org's listings and the songs' own tags carry neither, so:
// - BPM was measured in a browser (archive.org is reachable there, not from the cloud box): a ~40 s slice from the middle
//   of each MP3 (a Range request), decoded at 22 kHz, an onset curve from low-band and high-band energy rises, and a
//   comb autocorrelation over 60-200 BPM with a soft preference near 125 (tools/musicscan-browser.js). Half / double
//   tempo mistakes are possible; `conf` is how far the peak stood out.
// - Genre is read from words in the title (GENRES, first match wins); most titles name none: "Other".
// Usage: node tools/musicinfo.js <scan.json> [--write]   scan.json: { "<item>/<file name>": { bpm, conf, alt } }
// Writes assets/radio-tracks.json: { v, made, g: [genre…], t: { key: [bpm, genre index] } }, key = the file's long number
// (Artist__<number>__Title.mp3), else its name. build.py ships it as window.PW_MUSIC; src/shell.js reads it (mInfo).
const fs = require('fs'), path = require('path');
const GENRES = [
  ['Drum & Bass', /\b(dnb|d ?n ?b|drum ?(and|n|&) ?bass|jungle|liquid|neuro ?funk)/i],
  ['Dubstep', /(dubstep|riddim|wub|brostep)/i],
  ['Djent & Metal', /(djent|metal|guttural|deathcore|thrash)/i],
  ['Phonk', /phonk/i],
  ['Acid', /\bacid/i],
  ['Breakbeat', /\b(break(s|beat|n|in|ing)?|bboy|b-boy)\b/i],
  ['House & Techno', /(house|techno|trance|garage|\bedm\b|rave)/i],
  ['Hip Hop', /(hip ?hop|\btrap\b|boom ?bap|\brap\b)/i],
  ['Rock & Punk', /(\brock|punk|grunge)/i],
  ['Synthwave', /(synth|retro ?wave|outrun|vapor)/i],
  ['Chill', /(chill|lo-?fi|ambient|healing|calm|sleep|dream)/i],
  ['Groove & Funk', /(groov|funk|disco|soul)/i],
  ['Glitch', /glitch/i],
  ['Bass', /\bbass/i]
];
const genreOf = name => {
  const t = name.replace(/\.mp3$/i, '').split('__').pop().replace(/_/g, ' ');
  const g = GENRES.find(([, re]) => re.test(t));
  return g ? g[0] : 'Other';
};
const keyOf = name => (/__(\d{10,})__/.exec(name) || [])[1] || name;
if (require.main === module) {
  const [file, ...rest] = process.argv.slice(2);
  if (!file) return console.log('node tools/musicinfo.js <scan.json> [--write]');
  const scan = JSON.parse(fs.readFileSync(file, 'utf8'));
  const g = GENRES.map(x => x[0]).sort().concat('Other'), t = {}, count = {}, clash = [];
  let noBpm = 0;
  for (const [k, r] of Object.entries(scan)) {
    const name = k.split('/').pop(), key = keyOf(name), gen = genreOf(name);
    if (t[key]) clash.push(name);
    const bpm = r && r.bpm >= 60 && r.bpm <= 200 ? Math.round(r.bpm) : 0;
    if (!bpm) noBpm++;
    t[key] = [bpm, g.indexOf(gen)];
    count[gen] = (count[gen] || 0) + 1;
  }
  const bands = [0, 0, 0, 0];
  for (const [b] of Object.values(t)) if (b) bands[b < 100 ? 0 : b < 130 ? 1 : b < 160 ? 2 : 3]++;
  console.log(Object.keys(t).length, 'tracks;', noBpm, 'without a BPM; repeated keys', clash.length);
  console.log('genres', count);
  console.log('BPM <100 / 100-129 / 130-159 / 160+:', bands.join(' / '));
  if (rest.includes('--write')) {
    const out = path.join(__dirname, '..', 'assets', 'radio-tracks.json');
    fs.writeFileSync(out, JSON.stringify({ v: 1, made: new Date().toISOString().slice(0, 10), g, t }) + '\n');
    console.log('wrote', out, fs.statSync(out).size, 'bytes');
  }
}
module.exports = { GENRES, genreOf, keyOf };
