'use strict';
// Offline only. Compare votes on the same movement buffer, with the same community floors.
const fs = require('node:fs');
const path = require('node:path');

function learnedFlag(args, key = 'learned') {
  const flag = '--' + key;
  const flags = args.filter(a => a === flag || a.startsWith(flag + '='));
  if (!flags.length) return undefined;
  const mode = flags[0].slice(flag.length + 1);
  if (flags.length !== 1 || !['on', 'off'].includes(mode)) throw Error('Use ' + flag + '=on or ' + flag + '=off once');
  return mode;
}

function workerProfile(S, root, learned) {
  if (!['on', 'off'].includes(learned)) throw Error('Missing learned vote setting');
  const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'), S.canonReviver);
  const witness = read('community/witness.json');
  delete witness.check;
  if (!S.setCommunity(read('community/profile.json')) || !S.setWitness(witness)?.live)
    throw Error('Missing community profile or live witness');
  S.setCommunity(structuredClone(S.community));
  // The shipped background worker currently has no usable library examples.
  S.setLibrary(null);
  // Old builds only sampled motion after loading a challenge. Enable capture
  // without a matchable definition when comparing against those builds.
  if (S.setChallenges) {
    const list = S.setChallenges([{id: 'capture', name: 'Capture', try: true, sig: {d: 1, c: Array(72).fill(0)}}]);
    if (!list) throw Error('Cannot enable legacy motion sampling');
    list.length = 0;
  }
  if (learned === 'off') S.WITNESS.vote.clear();
  if ((S.WITNESS.vote.size > 0) !== (learned === 'on')) throw Error('Unexpected vote configuration');
  return { detector: 'worker', learned, libraryExamples: S.library?.ex.length ?? 0, model: S.WITNESS.updated };
}
module.exports = { learnedFlag, workerProfile };
