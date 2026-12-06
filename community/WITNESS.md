# The learned witness

2026-12-06 12:15 UTC · trained on 1331 confirmed examples of 60 tricks (4+ examples each) from the game's own call windows (pilots' confirmed calls, the bot, label spans where it made no call) and the demo GIFs, each with 6-12 noisy copies · tested on 156 calls pilots rejected.

| test | names the trick (top-1) | tells a confirmed call from a rejected one (AUC; 0.5 = a coin, 1 = perfect) |
|---|---|---|
| every pilot in training (5 folds) | 69 % of 1331 | 0.74 |
| a pilot it never saw | 52 % of 872 | 0.74 |

As a doubt: a call the witness gives under 10 % is 40 % of the rejected calls and 16 % of the confirmed ones.

It votes in the Watcher (`votes.learned`, weight 1; the library 2) on the tricks marked below (8+ confirmed examples, 70 % of them found), never vetoes and never names a trick.

| trick | confirmed examples | rejected calls | found (5 folds) | votes |
|---|---|---|---|---|
| Roll | 147 | 37 | 75 % | yes |
| Matty Flip | 82 | 9 | 67 % | not yet |
| Powerloop | 79 | 10 | 90 % | yes |
| Flip | 75 | 20 | 84 % | yes |
| Split S | 75 | 7 | 68 % | not yet |
| Matty Twister | 42 | 0 | 88 % | yes |
| Rubik's Cube | 42 | 4 | 86 % | yes |
| Trippy Spin | 41 | 0 | 78 % | yes |
| Inverted Yaw Spin | 37 | 6 | 92 % | yes |
| Yaw Spin | 37 | 6 | 89 % | yes |
| Power Roll | 36 | 0 | 100 % | yes |
| Barani | 32 | 0 | 84 % | yes |
| Mavvy Roll | 29 | 0 | 83 % | yes |
| Power Flip | 29 | 0 | 93 % | yes |
| Inverted Rewind | 26 | 8 | 69 % | not yet |
| Juicy Flick | 25 | 7 | 68 % | not yet |
| Immelmann | 24 | 13 | 67 % | not yet |
| Half Matty | 22 | 3 | 41 % | not yet |
| Vanny Roll | 21 | 2 | 86 % | yes |
| 540 Split S | 20 | 1 | 80 % | yes |
| Double Roll | 18 | 1 | 94 % | yes |
| Maverick Loop | 18 | 0 | 94 % | yes |
| Segmented Flips/Rolls | 18 | 2 | 83 % | yes |
| Cradle | 17 | 0 | 94 % | yes |
| Snapback | 17 | 0 | 100 % | yes |
| Splitback | 17 | 0 | 88 % | yes |
| Reversed Power Flip | 16 | 0 | 100 % | yes |
| Anti Matty | 15 | 2 | 100 % | yes |
| Blind Loop | 15 | 0 | 93 % | yes |
| Inverted 360 Powerloop | 15 | 0 | 93 % | yes |
| Whiplash | 15 | 0 | 80 % | yes |
| Cubik's Rube | 14 | 0 | 93 % | yes |
| Double Flip | 14 | 2 | 86 % | yes |
| Matty 360 | 14 | 0 | 93 % | yes |
| Side-Lock Rewind | 14 | 0 | 86 % | yes |
| Juicy Tornado | 13 | 0 | 100 % | yes |
| Mavvelmann | 13 | 0 | 38 % | not yet |
| 540 Half Matty | 11 | 0 | 45 % | not yet |
| Ceiling Tap | 11 | 0 | 82 % | yes |
| Building Dive | 10 | 0 | 10 % | not yet |
| Donkey Loop | 9 | 0 | 78 % | yes |
| Power Switch Tap | 8 | 0 | 62 % | not yet |
| Double Rolling Trippy Spin | 7 | 0 | 29 % | not yet |
| Inverted Yaw Tracking | 7 | 0 | 86 % | not yet |
| Side Loop | 7 | 0 | 0 % | not yet |
| Wall Tap | 7 | 1 | 29 % | not yet |
| Double Dutch | 6 | 3 | 17 % | not yet |
| Eject Roll | 6 | 7 | 67 % | not yet |
| Orbits | 6 | 0 | 33 % | not yet |
| Power Switch | 6 | 0 | 67 % | not yet |
| Rollback | 6 | 0 | 50 % | not yet |
| Burrito Roll | 5 | 1 | 0 % | not yet |
| Half Matty Pendulum | 5 | 0 | 20 % | not yet |
| Mavani | 5 | 1 | 40 % | not yet |
| True Barani | 5 | 0 | 60 % | not yet |
| Cube Eject | 4 | 2 | 75 % | not yet |
| Jump Rope | 4 | 1 | 50 % | not yet |
| Reverse Wall Ride | 4 | 0 | 0 % | not yet |
| Split Stall Matty Rewind | 4 | 0 | 75 % | not yet |
| Wall Ride | 4 | 0 | 0 % | not yet |
