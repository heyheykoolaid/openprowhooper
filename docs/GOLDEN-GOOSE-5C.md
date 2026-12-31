# Golden Goose 5C • offline shadow evaluation

Use a recognition audit from the current replay policy and an unchanged copy of its first data root. See [Recognition](RECOGNITION.md). Run on trusted local inputs with Node 22 or newer. No packages, game build or network needed.

```sh
node test/shadow.cjs
node tools/recognition/shadow.js ../opw-reference/audit.json ../openprowhooper-data ../shadow.json
```

Use a new destination. Keep generated reports private. The report contains pseudonymous recording keys, label names, times and file indices. No code in this change runs during play.

## Paired comparisons

Each arm starts from the same community replays and uses the existing match and sequence rules. The control must reproduce the frozen decisions. A rejection is specific to a name and time window. A new unreviewed suggestion has unknown correctness. Never count it automatically as a false positive or true positive.

- control re-scores recorded calls.
- cube uses the saved paired Rubik's Cube bypass experiment only on replays where the detector waited for another segment. Calls outside those replays are reused. Inspect countDelta and before/after times for timing-only effects.
- all adds tentative library matches when the same trick was not already called nearby.
- pass keeps only tentative names supported by the motion vote.
- fresh scans angular-rate peaks away from existing calls and tentative matches.
- one keeps at most one proposed question per flight, ranked by the weaker of two supporting similarities. This tests review burden. There is no automatic upload or queue insertion.

## Motion vote and limits

Use development pilots only for templates. Exclude the queried pilot and identical packed trace from voting. Use at most one vote per pilot. The closest two must agree and both must reach 0.85 cosine similarity after a log magnitude penalty. Templates use non-crashed positive labels up to five seconds long, excluding peaks inside combo tiles. They summarise signed and unsigned roll, pitch and yaw across ten bins centered on the strongest rotation. Unlabelled queries use the same transform. The two-second window uses future samples and is suitable for post-flight research only. A gap, missing context or weak rotation can cause abstention. No object geometry is encoded.

Pilot buckets describe performance on a historical dataset. Names are imperfect identifiers and the deployed model may already know these pilots. Test and validation pilots never supply motion templates, but these results cannot establish generalization. Keep future unseen flights separate. Training-only gains are insufficient for release.

## Combo inspection

Investigation preserves repetitions, extra names and order. Each missing component lists observed detector stages and whether an adjacent call lies just outside the scoring window. A lack of recorded signals is inconclusive. Only some detector paths are instrumented. Compound names are not automatically interchangeable with two independent trick names. Review video or telemetry before changing any taxonomy or scoring rule.
