# Golden Goose 5E • Shared motion in two-trick labels

Offline experiment on the 5B snapshot used by #87. No live code, scoring or training changes. From the repo root run

    node test/blends.cjs
    node tools/recognition/blend-input.js AUDIT_JSON COMMUNITY_ROOT NEW_PRIVATE_CACHE
    node tools/recognition/blends.js NEW_PRIVATE_CACHE NEW_RESULT_JSON

The first step after tests can take several minutes. It runs 5D with a window callback and replays each usable control in its original world. Both files must be new. Keep them private. The cache contains pilot keys, episode references, motion samples and obstacle information. Rebuild after changing evidence or replay code.

## Comparisons

Use the same valid windows and single controls as 5D. Use valid development singles including examples with no 5D bursts. Never vote with the same pilot or packed trace. Every query is conditioned on the annotated start and end. The proposed names use no query labels.

1. Adjacent windows meet at 30, 40, 50, 60 or 70 percent of the span. Each needs 120 ms of exclusive time.
2. Also allow 20 percent shared time centered at those points. Both sides see the shared motion. This can double-count a single rotation.
3. Also add a context penalty of up to 0.2 by Jaccard distance over observed crossing kinds, square flat gaps, inverted or backward crossings, contact and returns. A return can start before the interval but must end inside. Cues come from the frozen replay, so they can inherit its mistakes.
4. Withhold the spatial prediction when the whole span has a single consensus vote.

Compare four equal time bins of signed and absolute rotation per axis, integrating gyro samples within each candidate. Use Euclidean distance normalized by combined energy, allowing simultaneous roll/yaw reflection. Require at least 72 degrees of accumulated absolute rotation per query and agreement of the nearest two independent pilots at distance at most 0.65, including ties. Pick the lowest mean distance across eligible pairs. These are exploratory choices. No calibrated confidence or verified internal boundaries exist.

## Frozen results

Fingerprint a1417c7fdc2c67aa9606c7a86aaa3c80603a9e7d4756d51eeee71e0cea7b8b21. 750 templates. 15 development combos, two validation and zero test. All methods had zero exact pairs in 17, compared with one frozen detector match.

| Method | Pairs on combos | Pairs on single labels | Development / validation / test singles |
| --- | ---: | ---: | ---: |
| Adjacent | 7 | 154 | 107 / 29 / 18 |
| Allow overlap | 7 | 225 | 156 / 46 / 23 |
| Add context | 7 | 209 | 139 / 44 / 26 |
| Check single | 4 | 133 | 99 / 18 / 16 |
| Single control counts | | 1030 | 736 / 212 / 82 |

Context matched one name in its correct position on five of seven proposed pairs. For Split S → Flip it proposed Split S → Powerloop. This is a candidate for manual review. Single controls can be incomplete. Treat extra pairs as warning signals. Context increased calls on test singles compared with overlap alone. No generalization claim is supported.

Keep the experiment offline. Prioritize independent pilot reviews of full clips with an optional blended choice or transition time relative to label start. Keep skipped reviews unknown. Freeze a separate evaluation set before tuning.