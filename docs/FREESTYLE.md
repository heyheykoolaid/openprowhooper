# Freestyle recognition review

Run this alongside the controlled detector benchmark for scoring or recognition changes. It measures decisions on difficult, previously judged windows. It cannot estimate the percentage of normal flights scored correctly. These clips influenced development. Keep a separate, unexamined sample for validation.

## Isolate the learned vote

These offline checks model the background worker with zero library examples and the shipped
community profile. Keep the motion buffer active on both sides. The off setting clears only the
learned model's eligible trick names, in the test process. There is no gameplay setting.

```sh
node test/benchmark.js --learned=on
node test/benchmark.js --learned=off
node tools/recognition/freestyle.js --base=. --base-learned=off --learned=on
node tools/recognition/freestyle.js --base=../base-worktree --learned=on
```

The third command isolates the vote on one revision. The fourth checks the game change against
an earlier build with motion sampling active. The earlier worker depended on loading a challenge.
The runner emulates that condition without issuing challenge awards. Omitting the flags keeps the
original benchmark defaults. Do not compare those defaults directly against a worker run.

## Before opening a recognition PR

1. Use two clean, trusted game worktrees. Record the exact base and candidate commits. Use the same runner for both. On this team’s review machine the private fixture directory is configured through local Git config. Elsewhere, use an authorized copy via OPW_FREESTYLE_DATA or --data. No upload is needed.
2. Run the commands below on Node 22 or newer. Use a new output path each time. The optional --jobs setting is per version. The optional --events output is local diagnostic data. Avoid saving either output in the repository.
3. Report the before and after totals, corpus digest, boundary cases, changed clip IDs and any remaining regressions. Inspect all changed rows for traded errors, including changes that leave the total unchanged. A missing corpus is an unrun check. Do not report it as a pass.
4. Have a pilot judge uncertain sequences without showing detector guesses. Preserve old rulings when adding corrections. Update the cases and rerun both engines before comparing a new corpus. For timing changes, check full recording context as well.

```sh
node test/freestyle.js
npm run bench
npm run bench:freestyle -- --base=../base-worktree --candidate=. --json=../review-results.json
```

Use a checkout containing this runner even when evaluating older game versions. The runner loads each version’s own simulator, community models and maps in separate processes. Keep the fixture set, both worktrees and configuration unchanged during the run.

## Scoring

- The reviewed names are in tools/recognition/freestyle-cases.json. Each expected occurrence can match once by exact name. Missing names count as misses, unmatched detector calls as extras. A wrong name can create one of each. Precision is hits divided by calls. Recall is hits divided by expected occurrences. Extras are review mismatches, not automatically confirmed false awards.
- An exact combination has two or more expected calls, all announced in order with no extra calls. A clean rejection is an empty expected sequence with no calls. Crashes and near misses are not trick awards. Current grading, obstacle identity, banking and combo multipliers are outside the score.
- Attribute a call by the midpoint of its recorded movement, with an inclusive start and exclusive end. If movement timing is absent, use event duration ending at announcement, or the announcement alone. List overlapping calls centered outside as boundary context. Check these manually. A late call can still belong to the earlier move.
- Use the highlighted interval unless the ruling explicitly includes a lead-in or exit. C08 includes both. C03, C17, D21, D23 and D25 include the exit. C04 judges only the highlighted Roll. C12 uses the Rollback family as the game has no separate 540 Rollback award. D07’s yaw is setup. L09 judges the incomplete attempt, excluding the later Split S. D17 is excluded entirely. C13, C14 and timing-only clips without verdicts are excluded.
- For matched calls with detector movement-end timestamps, measure nonnegative milliseconds from that end to announcement. Report the sample count and nearest-rank median and p95. This is detector delay, not display latency or independently annotated end time. Changes to end estimates can affect it.

## Local fixture contract

One gzip JSON file per ID, named ID.json.gz. Each contains id, map, a and b (judged seconds), from and to (replay seconds), rows (native replay trace samples), camTilt, own (pilot settings) and optional layout, official and mode3d. Retain up to 12 seconds before and six after each highlight, plus bracketing samples and the simulator’s 1.6-second tail when available. Retain the original time axis. Never commit raw flights, identifiers, profiles or fixture paths. The corpus digest covers decompressed inputs and expectations. Only compare like digests and runner versions.

A clean test suite can verify accounting without private data. It cannot replace running the pilot comparison on the review machine.
