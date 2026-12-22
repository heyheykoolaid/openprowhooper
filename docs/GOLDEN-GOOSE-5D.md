# Golden Goose 5D • Can we split a combo at a slowdown?

Offline diagnostic stacked on #86. No runtime imports from the game into this experiment's output, no scoring changes. From the repository root run

    node test/segments.cjs
    node tools/recognition/segments.js PATH_TO_5B_AUDIT_JSON COMMUNITY_ROOT NEW_OUTPUT.json

Use the frozen 5B audit and matching evidence tree. The output includes motion excerpts, timestamps and episode keys. Keep it private. The destination must be new.

## Method

- Extract signed roll, pitch and yaw bursts across each full flight. Start at 150 degrees/s, continue above 85, bridge up to 60 ms and retain 45 degrees of integrated motion. Break at resets, disarms, position jumps and sample gaps. Group different axes peaking within 120 ms of the first peak.
- Select groups by peak inside each known label window. Full bursts can extend beyond the label. This is a window-conditioned diagnostic. It does not discover combos across an unlabeled flight.
- Pick at most one valley between peaks separated by at least 140 ms. Require at least 160 ms of context and a 100 degree burst per side, speed at most 145 degrees/s and at most 32% of the weaker adjacent peak.
- Compare each side to ordered motion signatures from development singles using normalized edit distance. Exclude the same pilot and identical packed trace. The two closest distinct pilots within 0.38 must agree. Abstain on conflicting ties. Coverage counts independent pilots with the name before distance filtering.
- Replay the original world around the window. Flag candidate underpasses in opposite directions at the same obstacle within 0.6–3.2 seconds, with an upright backward second pass in the window or following second. Multiple objects can describe the same return. This cue alone cannot identify Rollback.

## Frozen 5B results

Fingerprint a1417c7fdc2c67aa9606c7a86aaa3c80603a9e7d4756d51eeee71e0cea7b8b21. Across 367 community episodes there were 48,629 axis bursts and 720 development templates. Five pilots supplied 17 two-name labels. Only one carried a timing flag. There are no verified internal boundaries here.

| Split | Combo cuts / valid | Single cuts / valid |
| --- | ---: | ---: |
| Development | 6 / 15 | 266 / 736 |
| Validation | 0 / 2 | 37 / 212 |
| Test | 0 / 0 | 19 / 82 |

Single controls are noncrashed, nonoverlapping positive labels of 0.4–5.1 s without tile overlap. 53 of 1,083 failed continuity checks. These are approximate controls, with no pilot or duration matching. The 322 cuts among 1,030 valid controls (31.3%) versus 6 of 17 combos (35.3%) give little reason to use a slowdown alone. A cut in a single may mark real internal movement.

Both names had at least two other development pilots in 11 windows. Only four of these also had a cut. No combo received two names, while 15 single controls did. Frozen detector exact sequences were 1/17. No test combos exist, so this cannot estimate generalization.

Both Eject Roll → Rollback examples showed square, flat openings and Cube Eject calls without a qualifying underpass return. Both Juicy Flick → Rollback windows had return evidence and Juicy Rollback calls. Review the distinction between a named compound and two credited tricks before tuning. Next collect independent examples with optional transition marks or a blended flag. Keep scoring unchanged.