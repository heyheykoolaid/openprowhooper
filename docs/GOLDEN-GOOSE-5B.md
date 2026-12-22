# Golden Goose 5B • Data integrity and a detector baseline

These two offline checks use the Phase 4 recognition audit. Run from the game repo with Node 22+ on frozen checkouts. Keep the JSON and generated dashboard private. Each contains potentially linkable flight or pilot keys. The scripts never upload anything.

## Reproduce

Use the game model from `9b69f3827e10866fd89874caf917f6621589ea5b` with the offline tools in this branch. The data revision for the initial baseline was `91aa4387d4779f5834a0bd983beb81ac1eafeacc`. Preserve inbox paths and original filenames. Use identical checkouts, line endings and source order for comparisons.

```sh
node test/recognition-audit.js
node test/phase5b.cjs
node tools/recognition/integrity.js ../openprowhooper-data > ../integrity.json
node tools/recognition/audit.js --out ../opw-reference ../openprowhooper-data test/fixtures calibration
node tools/recognition/phase5.js ../opw-reference/audit.json > ../reference-metrics.json
```

The audit destination must be new. Use fresh filenames for redirected output. The full replay is CPU intensive. The audit's index.html is an interactive per-trick report. Phase 5 adds a compact JSON breakdown. To compare a candidate, run the same commands with the candidate model and fresh paths, then run:

```sh
node tools/recognition/compare.js ../opw-reference/audit.json ../opw-candidate/audit.json
```

Use the exact same sources for both models. If a manifest, policy, exclusion or evidence fingerprint differs, resolve that first. See [the recognition audit guide](RECOGNITION.md).

## 5B.1 • Integrity

Count references at three levels. One flight can have multiple submissions. Each submission can contain many decision rows. Identical label arrays from different files are flagged for inspection and may represent different reviewers. The audit's existing consensus rules still apply.

- A recording is linked only by exact ID, with a flight preferred over a leaderboard copy. A missing replica is reported separately when all decided rows on that ID are quick-replica labels. Do not assign a replica's labels to its parent.
- Trace checks decode the preferred recording for each linked ID, then check row count, chronology and duration. A link alone does not indicate a replayable or eligible flight. 3D flights are tracked separately and excluded by the standard evidence loader.
- A decision outside the trace by over five seconds exceeds the evidence loader's padding. A second source or recorded piece that encloses the interval is a lead for manual review. Timing alone cannot establish identity. No timestamp shifts or automatic joins are applied.
- The integrity report includes undecided and invalid rows separately from decisions. Decisions are counted before consensus, weighting, custom trick handling and filtering. The gaps section contains private manifest indices for diagnosis.
- The loader historically substitutes 20° for falsy tilt. Check zeroTilt and missingTilt before interpreting tilt groups. The benchmark intentionally retains the shipping audit policy.

## 5B.2 • Baseline

Community metrics use the audit's community episodes. They exclude bot review, demos and calibration. A pilot count refers to distinct known flying identities with at least one positive decision. It is a lower bound, and handles can collide. A median over pilot recalls weights each identified pilot equally. Top pilot share divides the largest known pilot's positive count by all positives in the slice.

- Recall counts one same-name detection per accepted window, with 0.3 seconds early and one second late allowed. Weighted recall uses the existing consensus and per-pilot caps. For a negative label, retrigger counts a rejected trick name appearing again in that window. Unreviewed time does not establish false positives.
- Timing is absolute call-to-label-end distance on hits, including detector latency. The timed subset requires a matching pilot-timed row with the same name and bounds. It does not estimate onset error. Tile checks compare the complete ordered list in the window including extra calls. They do not cover every type of combo.
- Inspect bySource, byPilotBucket, byTilt, byMap, byVoices and tricks alongside sample counts. Empty denominators produce null. Sparse or concentrated slices are descriptive only. These reviewed moments are selected by users and the existing detector. They cannot estimate overall precision or population recall.
- Development, validation and test identity buckets are diagnostics. The existing model may already have learned from these flights. Before claiming generalization, reserve new whole pilots and related recordings, freeze the benchmark and keep held-out reviews out of model fitting.
