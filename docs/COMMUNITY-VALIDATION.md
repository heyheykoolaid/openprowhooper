# Testing the local community learner

Use a separate checkout of the community-learner-validation branch alongside the data folder. The existing weekly-run.cmd launcher runs the learner on your PC. Use a clean checkout because the weekly app pulls both repositories and restores tracked community and library files. The app copies results to the timestamped results folder beside the game. It does not publish a profile.

## Reviewing a run

- Check REPORT.md for the number of tuning flights, reserved flights and cache hits. Weighted hits and rejected calls are evidence weights. They can be fractional.
- The learner groups flights by the flying pilot identity used by the evidence loader. It reserves roughly one fifth of eligible pilot identities by a deterministic hash, leaving at least two for tuning by default. Bot and unknown identities do not qualify for reservation. The split can change as pilots join. Labels from the same reviewer can occur in both groups.
- The split tests this run's tuning decisions. Previous profiles and the shared trick library can already contain experience from the reserved pilots. These results cannot establish performance on completely unseen pilots.
- To test a lower floor, at least two flying pilots by default must have missed confirmed examples. The probe lowers eligible thresholds by ten percentage points and checks for recovered calls and new mistakes. Without enough pilots for a split, lowering is disabled. The existing tightening and general tuning paths still run.
- Proposed changes must pass the detector benchmark. The allowed drop is 0.05 percentage points. Combined floor changes also have to improve the tuning score within the existing loss budget. Full reserved replays reject proposals that lose weighted hits, add weighted rejected calls or lower the total score. A REVERTED entry means the baseline settings were retained. A benchmark error or incomplete required replay stops the run before profile output.

## Local replay cache

The weekly app caches training events and rotation summaries under .cache/openprowhooper/replays in your home folder. It stores up to 24 replay variants per flight. You can delete the folder between runs. The command-line learner defaults to no cache unless PW_REPLAY_CACHE names a folder.

Changes to detector code, maps, library content, flight inputs, profile settings or replay windows invalidate affected results. A library date change alone does not. New labels are scored every run. Reserved flights and final floor verification always replay fresh. The actual time saved depends on how much changed since the previous run.

Run the isolated checks with node test/community-validation.js, node test/community.js and node test/consensus.js.
