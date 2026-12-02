# The learned witness

2026-12-02 15:36 UTC · trained on 1229 confirmed examples of 59 tricks (4+ examples each) from the game's own call windows (pilots' confirmed calls, the bot, label spans where it made no call) and the demo GIFs, each with 6-12 noisy copies · tested on 144 calls pilots rejected.

| test | names the trick (top-1) | tells a confirmed call from a rejected one (AUC; 0.5 = a coin, 1 = perfect) |
|---|---|---|
| every pilot in training (5 folds) | 70 % of 1229 | 0.77 |
| a pilot it never saw | 52 % of 771 | 0.75 |

As a doubt: a call the witness gives under 10 % is 52 % of the rejected calls and 16 % of the confirmed ones.

It votes in the Watcher (`votes.learned`, weight 1; the library 2) on the tricks marked below (8+ confirmed examples, 70 % of them found), never vetoes and never names a trick.

| trick | confirmed examples | rejected calls | found (5 folds) | votes |
|---|---|---|---|---|
| Roll | 133 | 32 | 76 % | yes |
| Matty Flip | 74 | 8 | 72 % | yes |
| Flip | 70 | 13 | 86 % | yes |
| Split S | 67 | 7 | 73 % | yes |
| Powerloop | 66 | 10 | 86 % | yes |
| Rubik's Cube | 41 | 4 | 88 % | yes |
| Yaw Spin | 37 | 6 | 92 % | yes |
| Inverted Yaw Spin | 36 | 5 | 89 % | yes |
| Power Roll | 35 | 0 | 100 % | yes |
| Trippy Spin | 33 | 0 | 73 % | yes |
| Barani | 31 | 0 | 84 % | yes |
| Mavvy Roll | 29 | 2 | 83 % | yes |
| Power Flip | 26 | 0 | 88 % | yes |
| Inverted Rewind | 25 | 7 | 72 % | yes |
| Matty Twister | 25 | 0 | 88 % | yes |
| Juicy Flick | 24 | 6 | 71 % | yes |
| Immelmann | 23 | 12 | 65 % | not yet |
| Vanny Roll | 21 | 1 | 86 % | yes |
| 540 Split S | 20 | 0 | 80 % | yes |
| Half Matty | 20 | 2 | 40 % | not yet |
| Maverick Loop | 18 | 1 | 89 % | yes |
| Segmented Flips/Rolls | 18 | 4 | 94 % | yes |
| Cradle | 17 | 0 | 94 % | yes |
| Double Roll | 17 | 1 | 100 % | yes |
| Snapback | 17 | 0 | 94 % | yes |
| Splitback | 17 | 0 | 88 % | yes |
| Reversed Power Flip | 16 | 0 | 100 % | yes |
| Anti Matty | 15 | 2 | 100 % | yes |
| Blind Loop | 15 | 0 | 93 % | yes |
| Inverted 360 Powerloop | 15 | 0 | 93 % | yes |
| Whiplash | 15 | 0 | 80 % | yes |
| Cubik's Rube | 14 | 0 | 93 % | yes |
| Double Flip | 14 | 1 | 86 % | yes |
| Matty 360 | 14 | 0 | 86 % | yes |
| Side-Lock Rewind | 14 | 0 | 86 % | yes |
| Juicy Tornado | 13 | 0 | 100 % | yes |
| Mavvelmann | 13 | 0 | 54 % | not yet |
| 540 Half Matty | 11 | 0 | 18 % | not yet |
| Building Dive | 10 | 0 | 20 % | not yet |
| Donkey Loop | 9 | 0 | 78 % | yes |
| Ceiling Tap | 8 | 0 | 75 % | yes |
| Double Rolling Trippy Spin | 7 | 0 | 29 % | not yet |
| Inverted Yaw Tracking | 7 | 0 | 86 % | not yet |
| Wall Tap | 7 | 1 | 14 % | not yet |
| Double Dutch | 6 | 7 | 0 % | not yet |
| Power Switch | 6 | 0 | 100 % | not yet |
| Rollback | 6 | 0 | 67 % | not yet |
| Eject Roll | 5 | 7 | 40 % | not yet |
| Half Matty Pendulum | 5 | 0 | 20 % | not yet |
| Mavani | 5 | 1 | 60 % | not yet |
| Orbits | 5 | 0 | 40 % | not yet |
| Side Loop | 5 | 0 | 40 % | not yet |
| True Barani | 5 | 0 | 40 % | not yet |
| Burrito Roll | 4 | 1 | 0 % | not yet |
| Cube Eject | 4 | 2 | 75 % | not yet |
| Jump Rope | 4 | 0 | 50 % | not yet |
| Reverse Wall Ride | 4 | 0 | 0 % | not yet |
| Split Stall Matty Rewind | 4 | 1 | 75 % | not yet |
| Wall Ride | 4 | 0 | 0 % | not yet |
