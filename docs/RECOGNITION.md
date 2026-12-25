# Recognition audit

Recognition and scoring reviews also include the [paired freestyle benchmark](FREESTYLE.md).
Record both commits, the corpus digest, before/after metrics and any changed pilot calls.

Use this offline tool to compare two detectors on the same evidence. It never
updates the detector, a profile, a leaderboard or a submission. It requires Node
22 or newer and no extra packages. No network access is needed. Use trusted
local checkouts and keep the source files unchanged during a run.

## Run

From the game repository, with an adjacent checkout of openprowhooper-data:

```sh
npm run recognition:test
npm run recognition:audit -- --out ../opw-baseline ../openprowhooper-data test/fixtures calibration
```

For a small repeatable smoke test use just test/fixtures and calibration/demos
as inputs. Supply additional folders of labelled Blackbox, video or judged bot
files if available. Pass the whole data checkout to include leaderboard traces.
Keep the inbox path and original filenames so reviewer trust and correction time
are interpreted as in tools/evidence.js. Freeze both checkout revisions and
record the commands used. Input order matters. Do not point the audit at an
unrelated directory or put a generated report in a source checkout.

The output must be a new directory with an existing parent, outside all
input trees. Each run writes a self-contained index.html and audit.json.
The HTML is for local review. The JSON includes relative filenames, file hashes,
decision spans, unfiltered replay call records and pseudonymous pilot keys.
Treat both as private research artifacts. No pilot names or trace rows are
needed on the dashboard. Do not commit generated output.

After changing only the candidate detector or model, repeat with a fresh output:

```sh
npm run recognition:audit -- --out ../opw-candidate ../openprowhooper-data test/fixtures calibration
npm run recognition:compare -- ../opw-baseline/audit.json ../opw-candidate/audit.json
```

Use the same audit tools in both checkouts. A mismatch in the manifest, evaluation
code, derived evidence or exclusions blocks comparison. The model section lists
source and model hashes separately so detector changes are allowed. Inspect
per-trick losses and individual episode IDs even if the weighted result increases.
A gain or an avoided rejection adds its existing evidence weight. A loss or a new
rejection subtracts it. There is no automatic release threshold. Possible repeats
are separate and never penalized automatically.

## How to read a result

1. Select a source on the dashboard. Check input issues and sample counts before
   interpreting percentages. Search for a trick and expand its name.
2. Look up the episode key in audit.json. Each sources entry is a zero-based
   manifest index. The source number is the zero-based input argument. A raw
   decision includes the label's original file and array index. Use those to
   inspect a correction without changing it.
3. The calls array holds the replay event sequence before matching, including
   near and crash events when returned by the trace replayer. The events array
   contains eligible trick calls with rawIndex pointing back to calls. A positive
   result's call index points into events. The entry lists nearby names for
   misses. Those are possible confusions, not confirmed misclassifications.
4. Look at warnings for close same-name decisions or overlapping corrections.
   The original 1.5-second consensus grouping can combine separate repetitions.
   Preserve that weighting for comparability and manually check these cases.
   Ordered multi-trick tiles also get an independent sequence comparison
   (same, order, differs) using tools/combos.js. Tile checks are diagnostic and
   do not add another hit. Untimed or ambiguous corrections cannot establish
   exact manoeuvre boundaries.

## Method and limits

- The community path joins flights and labels by flight ID, preferring telemetry
  over leaderboard copies. It uses tools/evidence.js for consent-related training
  exclusions, reviewer trust, latest votes, weighted consensus, per-author caps,
  map edits, pilot pace and replay eligibility. Only labelled or flagged flights
  are replayed. Missing traces, invalid JSON, unknown maps and excluded runs are
  reported. Unrelated JSON is inventoried but does not produce a score. Check
  issues even when the command exits successfully. A run with no decisions fails.
- Replay uses complete stored flight segments in source order, in one pass per
  selected segment, with the shipped profile, library and live witness, at 1 ms
  steps plus 1.8 seconds of tail. This can take considerable CPU time. It does
  not measure browser latency or restore a pilot's private learning history.
  Flight segments may be compressed, truncated or split across files.
- Legacy calibration, demo cases, video, Blackbox and bot verdicts use the
  existing unify.js conversions and source weights. Calibration traces use
  the playground as in the legacy tool. Video and rate streams lack the full
  simulator world. Judged bot clips provide trick identity, not reliable timing.
  Unreviewed demo files outside cases.json are inventory only.
- Positive labels and same-name calls form a one-to-one maximum-cardinality
  matching per episode. Prefer calls inside the interval, then proximity to its
  end, with reassignment to avoid stealing a narrower window's only match.
  The tolerance is 0.3 seconds early and 1 second late. Matching is not a
  globally optimal timing fit. A second unmatched call of the same name within
  the window and less than 300 ms from a match is flagged for inspection.
- Rejections are counted per explicit negative decision still triggered by
  an unmatched same-name call. Flags, guesses, inferred negatives, unresolved
  votes and unreviewed time are not evidence of a confirmed failure.
  Recall is hits divided by positive decisions. Weighted recall uses their
  weights. Missing denominators stay blank. Sparse labels cannot support
  population precision or false positives per minute. Execution grades are
  retained where available but are not yet evaluated.
- To support future validation, the existing pilot identity is hashed into
  stable development, validation and test buckets (approximately 70/20/10).
  Unknown pilots and bots are unassigned. This is a grouping aid only.
  Names can collide and the shipped model may already include these pilots.
  For a genuine held-out experiment, rebuild all learned artifacts using only
  development pilots and exclude replicas and shared source flights across splits.
