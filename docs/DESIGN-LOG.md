# Design log (rolling)

A running record of what the owner and Claude decide and why, newest first. One entry per discussion: what was asked, what was
decided, what was left open. docs/TODO.md is the ordered list of what to do; CLAUDE.md says how things are built; this file keeps
the reasoning so it is not lost between sessions. **Add an entry whenever a design question is discussed, even when nothing is built.**

## 2026-12-28: a Half Matty that never comes back is nothing (the job board's failed returns; bob's 20 blind clips; ChatGPT's review)
**Found**: some Half Mattys were given for moves that never came back. The first version took too much: bob judged 20 clips blind and called five of
the ones it removed real. Going over the thing on its back is only the way in, and in at one side of a stack and out at another counts.
**Built** (not live: bob to decide): the picture's Half Matty is nothing when the quad was upright again and then flew back over the thing by less than 1 m
(`HM_SKIM`) with nothing passed under, or when it dived in from above, on its back, through a flat opening before any other and passed under nothing after it
(`halfMattyMissed`; ChatGPT found that the first version went by which way the opening was drawn and refused one entered upright). The table's needs its pass
under after the roll began and no upright flying between roll and flip (`halfMattyOK`); refused, it uses up its turns, so no other trick is read from them.
**ChatGPT's recheck, 2026-12-29**: a pass under from before the quad was on its back no longer saves a missed one, and a flat opening gone through upright no
longer hides a later dive on its back. Its count of 11 removed calls against 10 here is one Moose flight: the tree it used stood elsewhere then.
**Still a hard line**: 0.99 m over the thing is a miss, 1.01 m is not; and the rule goes by the order and pose of the passes, not by which object they were.
**Contradiction**: benchmark clip D11 (House's Track Loop) says failed, bob's blind answer to the same moment says Half Matty: the newer answer is followed.
**Left open**: one clip's second Half Matty reads Matty Twister; a Roll inside a failed trick is still called.

## 2026-12-28: a new flight remembers nothing of the last one (ChatGPT's find; bob: "i'll get claude working on the reset issue in parallel")
**Found**: the detector's reset left the last flight's rotation samples, list of calls and a few timers in place, while its clock went back
to 0. They were then read as the new flight's own: old samples voted on new calls, and a trick already called at that second was "taken".
**Measured**: 47 real flights of 25 pilots, each flown right after that pilot's previous one: about 1 trick in 20 (40 of 765) was lost or
renamed against a fresh start, in 23 of the 47 flights. After the fix none is lost; one extra Roll comes from the learned pace, kept on purpose.
**Kept**: the pilot's profile, the learned pace, and everything a portal jump kept before. Points, rules and names are unchanged.

## 2026-12-28: the community learner rechecks its confidence floors (bob: "can you run an audit on the community learner?", then "Yes.")
**Found** (390 labelled flights): the learner's only lasting effect is the minimum confidence ("floor") on 14 tricks. They stop 47 rejected calls and
cost 10 right ones, but floors chosen without a pilot and tried on that pilot stopped 27 right and 18 wrong. They only ever rose, were set without
the witness that votes in the game, and counted one person per rejection. The seven loosening knobs took most of a 3 h run and never changed.
**Built** (tools and tests only): every floor is chosen afresh each run from calls made with none, and kept only while it holds without any one
person; knobs only with `--loosen`; the report shows what each floor stops now and would stop. **Not changed**: community/profile.json, so the
game plays as before until bob has seen the trade. **First full run** (429 flights, 68 min on 4 cores): not one
of the 14 holds without any one person, so the strict rule would drop them all: 21 right calls back, 51 rejected ones back. Whole flights hold many
calls nobody judged (554 under a floor), which weigh against a floor. **bob to decide**: keep today's 14 until more people have answered, or drop them. **Left open**: calls a floor stops are not saved with a flight, so nobody can say one was
right; saving them and asking about a few in the Review Hub changes the game.

## 2026-12-27: only people who agree count as support for a learned change (bob: "Proceed on the supporters")
The weekly learner keeps a change only when 2 pilots back what it newly finds, but it counted everyone who had judged those moments, the person
who said no included. **Built**: a pooled moment lists supporters, dissenters and everyone apart; only supporters count, and two contrary answers
to one moment never add up to two. **How it matters**: 2 of the moments labelled so far hold contrary answers that both count as evidence. Weights,
evidence and what ships do not change. **Left open**: whether a change should also have to help 2 different flyers (now only reported), and the
confidence floors, which count one person per rejected call.

## 2026-12-27: a loop high over an object keeps the object's name (bob: "Yup!")
More than 2.5 m over an object a loop first reads as "open air" and waits; back under it the reading with the object was made and thrown away as a
repeat. **Built**: the waiting call takes the object's name, nothing else. **Measured** on the judged flights where it matters: 47 calls from 12
pilots get their object, no trick added, lost, moved or regraded. On 221 posted 2:00 runs replayed both ways (nearly all on today's maps): 61
calls in 49 runs are named; two runs complete K.W.A.D. that did not (+2,250 each) and none loses a letter; 38 trick scores stay the same, 10
drop (at most 993 points) and one rises. The drops are the fifth and later tricks in a row on one object, which the rules pay less for: "open air" in
between had hidden that. **Tried, left out**: swapping in the whole reading with the object (loses a right trick, moves times and grades).
**Left open**: three of the nine loops traced never get a reading with an object at all.

## 2026-12-26: Rollbacks tail first, and chained out of other tricks (bob: "a rollback is done flying past an object, doing the spin and then coming back … a 540 half matty in initiated before", "maybe because it doesn't expect that you can chain them together?", "Yes, either way")
**Decided**: a Rollback may go past its object nose or tail first (this replaces the forward-only ruling of 2026-12-23); what makes it one is
that the spin comes after the pass. Four things had hidden chained ones: the 540 Half Matty rule named every swing back followed by that spin,
the trick before was mixed into the spin, a bridge mast going by switched the reader off, and a trick said late blocked the next. **Measured**
on 370 labelled flights: 33 new Rollback calls and 1 new Juicy Rollback, 26 of them in place of a 540 Half Matty, on four pilots' flights;
no other trick's calls changed. Rollback labels found 1 -> 4 of 14. 540 Half Matty 6 -> 2 of 10: the four older labels are spins begun after
the pass, Rollbacks by the new ruling. Freestyle clips 33 -> 35 of 74 right, extras 42 -> 41. **Left open**: past the object nose first, turned round by yaw,
then the 540 roll (still a 540 Half Matty); loose ones that never pass back under.
**bob's ten clips, same day**: eight right, one wrong, and one still missed that he confirmed is a Rollback. The wrong one flew past the swing set,
turned round and began its spin on the way back: before the object, so a 540 Half Matty by his own rule. A spin begun at more than 1.5 m/s back toward
the object no longer counts (the right ones: at most 0.8; the wrong one and the five like it: 2 to 6). The missed one dipped 9.6 m under the Crane
Jib, whose passes count only to 8 m. **Tried, left out**: 10 m, like the counter-jib beside it. It finds that Rollback and one more, and also changes
about ten other calls round the jib (mostly new Matty Flips) that nobody has judged; bob sees those first.

## 2026-12-26: the street far below the crane's load is not a pass under it (bob: "yes.")
Clappy's Crane Load counts as something to fly under only within 6 m below it, but the detector lost that limit the first time it turned the
load's line across a pilot's approach. **Tried first**: simply keeping the limit. It also lost real tricks: pilots' big loops round the load bottom out 1-4 m up (a Maverick Loop bob had confirmed, RodFPV's
Powerloop, three Matty Flips). **Decided**: a pass farther below counts only as one side of a loop, with a pass over the load within 3 s
(`LOW_LOOP`, `lowPass` in `trackCrossings`). Re-flown on the 76 shared Clappy flights that had such a pass: 128 of 135 are gone, every
labelled call is the same, no call is lost or added, and six come up to a second and a half earlier or later. The Edge's Coaster Track had the
same fault and gets the same rule (not measured on flights). **Left alone**: the Crane Jib and the Murderdome's ring truss always kept a strict limit.

## 2026-12-26: flights say which map they were flown on (job board: "Record map versions and geometry with flights")
Rebuilt maps (Murderdome, Haunt) made old flights read differently, and ChatGPT had to work out by date which map each one was flown on. **Built**:
every new flight and posted run carries the game build and two fingerprints of the map: one of what can be hit, one of the objects with their exact
ids and tags (one old flight matched two maps' shapes and only one map's names). Worked out once per map, as a run starts. Whose edits are on the map is
said, never the map's or its maker's name. **Decided**: older flights stay "unknown", never guessed. **Left open**: rebuilding old maps to
re-fly old flights is ChatGPT's job (restore historical replay geometry).

## 2026-12-26: the Track Loop counts (bob: "Track loop! It should count!")
House of Giants' toy track loop scored as a gap to fly through but was nothing to go over or under, so a Barani round it could not be called.
**Decided**: its top is an over / under, and "under" means through the ring itself (a round hole, not a box). Pilots' big arcs go up to 8 m
over it, past the usual 7 m, so for a ring a higher pass counts when the quad is on its back and just went through it. Small loops
flown inside the ring, never over it, no longer read as open-air tricks (letting them through brought back three calls in clips bob had judged no
trick). On the 66 judged clips: 33 -> 46 of 74 tricks right, extra calls 42 -> 37. **Left open**: whether such small inside loops should count; a slow
Matty Twister over it reads True Barani, and two confirmed Baranis are still missed; ChatGPT has a separate Matty Twister rule for the first.

## 2026-12-25: more AIO boards (bob: "we're missing some popular aios from the game, like the matrix 2, can we add that in?")
Added the BETAFPV Matrix 2 (1S 5IN1 II) and, as the other popular ones, the Matrix HD, the HummingBird V4, the Happymodel X12 and the Flywoo
GOKU F405 HD, each drawn from photos of both sides. **Decided**: a board changes look and weight only; the sim has no ESC current limit,
so 5 A and 12 A boards fly alike. The two 1-2S boards fit 1S and 2S frames. No default build changed. **Left open**: warning when a board
without a video transmitter is paired with an analog camera.

## 2026-12-25: canopies follow the camera angle (bob: "the shape of the micro canopies looks a bit off", "can we also have the meteor canopy", "can the cameras be angled to their selected angle, and the canopies appropriately adjust? … including screw positions on the air canopy")
Both Micro canopies redrawn from BETAFPV's dimensioned drawing and photos: a tall helmet on three feet with a pointed tip in front, the 2022 with
its ribbed visor and flat ears. Added the original Meteor canopy (smooth, one lens hole, four feet, 1.31 g). The camera now stands at the pilot's
own angle on every canopy; the Air canopies' tail strap is screwed through the hole that angle uses. **Decided**: drawn only, the picture a pilot
flies with is unchanged. **From the maker**: Air II's holes are 15 / 25 / 35 / 45 degrees, the Air canopy's range 25 to 50. **Guessed**: its two middle holes (33, 42),
spread evenly; the 2022's visor lifting at steep angles; the Beast Brain leaning (a print made for the angle).

## 2026-12-25: AIO boards, cameras and canopies (bob: "our aios and cameras could use some work, plus, we only have one camera … what about canopies?")
The three boards were all the same four-pointed star. Built: each in its real outline (BETAFPV's Air triangle on three posts, the F4 1S 5A
plus shape, the 2S 12A diamond) with its own plugs, chips and pads; the C03 redrawn and six more cameras (C02, Air Camera, Caddx Ant Lite,
HDZero Nano V3, Walksnail 1S Lite, DJI O4 Lite); three more canopies (Air II, Micro Canopy 2022, Micro Canopy Lite) beside the Air canopy, Beast
Brain and 8BiT strap. The same models fly: in flight the Air canopy had been two plain hoops. **Decided**: a camera changes only its look and its
published weight. The picture, field of view and Camera look stay the pilot's own settings, so nobody's view jumps when they try a camera.
Every existing build weighs exactly what it did. HD kits add 5 to 8.5 g, which a 65 mm feels (Air65 on an O4: hover 39 to 46 %).
**Open**: whether picking an HD camera should offer to switch Camera look to HD.

## 2026-12-25: Garage parts that look like the real ones (bob: "see where we can improve our in game models", "What about motor bell appearance", "Yup!")
Every part was compared with its maker's page and photos (numbers and links: /mnt/project-files/parts-review/). Decided and built: motor
bells with the real tops (arms, holes, spiders, a second colour on the cut faces) and the real can colours, the same in the Garage and in
flight (in flight every bell had been a plain cylinder with a solid cap); Meteor frames as slim open rings with curved braces; props
clear or smoky with a black hub; BETAFPV wraps on the 1S 260, 450 and 550 packs; new card pictures. **Data changed**: Meteor75 Pro
is 80.8 mm and takes 45 mm props (was 75 and 40), Meteor65 Pro 66 mm and 35 mm (was 65 and 31); "0702 II 36000KV" now reads "0702 Champion
36000KV" (same part). **Left alone, not asked for**: power. 75 mm 1S builds are weak because the 1002's resistance is 0.40 ohm against a
published 0.089; any change there shifts how pilots' whoops fly, so it needs checking against the Blackbox logs first.

## 2026-12-24: Baranis flown on roll and yaw together (bob: "wanna tackle the mixed axis baranis?")
A Barani's half yaw on its back follows the camera, so with the camera tilted up it is flown on roll and yaw together: at 50 deg a
missed one read 121 of roll and 138 of yaw on the gyro and was called Split Stall Matty Rewind, while the picture turned 181 deg about
its own up axis and hardly rolled. The game now also reads a Barani that way at the pass back under. What sets it apart from the
look-alikes is the nose: up as it goes onto its back and still up as it comes off. Only 2 of the 11 missed Baranis were of this kind
or loosened by it; the others: three flown with no object near (the book wants one), two that go in over a dropped nose (a Mavani's
way), one that spins a whole turn (an Inverted Yaw Spin), one with a Half Matty's shape, one ending after its label. Re-flown on 390 flights: 2 more found,
nothing lost, no new wrong call; two more unlabelled Baranis, both toasty.fpv's, both the whole move in the trace. **Decided the same
day** (bob: "barani needs an over under object … it is not a trick in our game"): a Barani in empty air does not count, unlike open-air
Powerloops, Matty Flips and Split Ss. So the three labels with no object near are not misses. Noted here in case that ever changes.

## 2026-12-24: Fairer SLOPPY grades (bob: "Yes to sloppy grades")
Tricks read from the picture got a fixed 70 % SLOPPY, tricks found by their whole shape got a fixed cost of 30 points that was
only ever meant to rank one reading against another, and a roll on a tilted camera lost points twice for the yaw its tilt asks for. Decided: the 70 % line stays, those grades are now
measured (hesitating, turning back, too far, cut short, off-axis), names and scoring rules do not change. Not aimed at any share of CLEAN. On 363 labelled flights (8,366 calls with no bump) SLOPPY goes from
39 % to 20 % (low camera 31 to 16, mid 42 to 22, high 38 to 19), trick points up 6 %. The before and after goes to bob before it is
live. Left alone: the tricks with a fixed CLEAN grade (Rollback, the ones read at the pass back under), which are too kind for the same reason.
Pilots' own grades cannot settle it yet: about 75 of them, mostly from bob: of 31 graded SLOPPY by hand the old grade agreed on 11, the new on 2, and 7 are Split Ss from one flight of birdy's that measure no differently
from the clean ones; nothing was fitted to them. 12 blind clips were made to check the new grades by eye (/mnt/project-files/detection/sloppy-grades/).

**bob's answers, same day**: 7 of the 10 real tricks agreed with the new grades (2 of 10 with the live ones); clips 2 and 12 were the wrong
trick. The three misses were fixed: a Juicy Flick found by the tables is graded by its shape too, a slow pull that never stops is not
hesitating (30 deg/s, was 60), and undoing half a flick costs more (0.6, was 0.5). Re-flown on 363 flights: SLOPPY 39 -> 18 % (first try 20),
low 31 -> 14, mid 42 -> 19, high 38 -> 17; 1,833 calls up, 36 down; points +6.9 %; no BUMP lost. The three were fitted to the clips, so they are not
a fresh test. Still weak: of 30 calls pilots graded SLOPPY by hand, 2 are SLOPPY here (11 live). Left: why those two clips got the wrong name.

## 2026-12-24: No Half Matty Pendulum in empty air (found by GPT)
Three Half Mattys in a row with nothing near were called a Half Matty Pendulum (1050 points): the chain compares the object each one was
made on, and "open air" matched "open air". A Pendulum swings back and forth under one object, so a Half Matty in empty air now never
starts, carries on or finishes one; the third is a third Half Matty. test/pendulum.js, and test/camview.js flies three in empty air at
20, 30, 40 and 47 deg of camera tilt (and the same three under a bar, still a Pendulum). **Two things of one name are two things** (GPT's
follow-up): two trees or two gates share a name, so swings on A, B, A counted as one object. Now the same name counts only when the two
stand within `PENDULUM_APART` 2.5 m of each other. Matching the object's number alone was left out: the Footbridge's and the Catwalk's two
rails share a name 2.3 and 1.2 m apart and either may be the last one passed; four real Pendulum calls would go. Bar stools 2 m apart still
count as one. Re-flown on 410 flights: 18 Pendulum calls -> 16 (the two that go were in open air), nothing lost, no new wrong call.

## 2026-12-24 · One Matty award per descent

On Clappy a single descent scored on both rails of the bridge, 219 ms apart. The pilot had labelled both calls Split Yaw.
The detector now checks whether a Matty Flip or Split Yaw already used the same over-to-under interval. A fresh overpass can
start another lap immediately. When the original roll is missing from the remaining rotation segments, the fallback checks
how the quad entered inversion and whether it yawed while inverted before pitching out backward.

Bob's blind review caught another double award. In M03 the open-air reader credited the first Matty and left the bridge
crossings available. A later call reused those crossings with pitch from the next trick. At award time, check for a matching
backward return and retire the overpass. Keep the pitch into the next lap. For a short pitch out of a Twister, check for
unused pitch directly into a full twist, with a full flip across both parts. A yaw-heavy turn needs camera rotation evidence.
M03 earns a Matty Flip and a Matty Twister. The pilot cleared the rail before hitting the pole. The later crash breaks the
combo and keeps both awards under the existing scoring rules.

In the six affected full replays, three more pilot labels matched and three rejected Matty windows went quiet for that name.
All previously matched labels still matched. A separate True Barani and Matty Twister ambiguity remains on the same flight.
See test/mattylaps.js. IGOW challenge rules have no role in the award.

## 2026-12-24: New highscores in Discord (bob: "a channel where new highscores are posted with the pilots name, and the map")
The relay does it, so the webhook address stays a Cloudflare secret and no bot is needed. "New highscore" was read as a pilot's new best on a map, with map records headlined: over
the first five weeks that is about five messages on a day with posts, against six for every post and under two for map records alone. `DISCORD_SCORES=records` narrows it.

## 2026-12-24: What is not a Roll (bob judged 40 blind clips of the new Roll calls)
19 were Rolls, 10 a piece of a bigger trick, 10 something else (mostly plain movement), 1 not finished. bob's "they didn't invert" can be measured, and so can a roll that ends on its
back and runs into a forward flip. Both were built and tried. "Never inverted" was dropped: rolls round a tilted camera's view never get the body onto its back, and three confirmed Rolls went. "Ends upside
down" now needs the forward flip to follow (GPT's point: one reading at one moment is too fragile). The before and after goes to bob before it is live. Open: plain movement called a Roll, naming the bigger
trick, and rolls round the camera's view that get no call at 20-35 deg.

## 2026-12-24: Half Mavvys called Matty Flip (bob judged 12 blind clips)
bob named ten of the twelve Half Mavvy, eight of which the game called Matty Flip or Half Matty; the other two were an Immelmatt and "not a trick" (which the game called Half
Mavvy). What tells them apart: a Half Mavvy is upright and flying backward over the object as the half roll starts. Built to that; the before and after goes to bob before it is live.

## 2026-12-24 · Pause dashboard (review build)
The pilot wanted one place to resume, check a line, see objectives and adjust the whoop. Pause hides the flying HUD
and mirrors the existing player in a single strip. Challenges and Progression use the existing K.W.A.D. and My tricks data.
RaceGOW shows lap history and split information. Timed runs retain their restart action. Free Fly can set a temporary
goal of three clean repetitions on the current map. A new flight clears the goal.

Last Line reads recorded poses into the existing camera and visual model while the real quad remains paused.
The full SKITTLES editor is still available separately. Quick Tune saves named setups in the same device library
as Garage. Selecting a name only previews the choice. Load asks before replacing adjustments and respawning.
Flight mode stays put. The selected tab keeps its lime frame as focus moves into the panel.

Music Library and Playlists open the existing player from Pause. The flight HUD has compact controls again.
A pilot who shrinks the HUD player gets that layout back after leaving the library. Track changes no longer
show the large banner. Tricktionary keeps a filtered list alongside a single trick guide, including personal
and weekly filters. Leaderboard updates leave Clappy’s animation running. Scoring and recognition are unchanged.

## 2026-12-24: Garage parts fit on one click, SKRCH takes 45 mm props (PR 69; bob: "push pr 69 live")
Selecting a part card now fits it at once; hovering still compares stats and Undo takes it back. The separate Fit button is gone (it stays as
"Stock colours" on Colours). The SKRCH frame keeps its stock 40 mm props and also takes 45 mm ones. Written before One Garage save, so the two
were joined here: Save setup keeps whatever is fitted, 45 mm props included. Fixed on the way: after a save in the bench its
parts panel was wiped (two elements called `summary`) and the Garage stopped answering until a reload.

## 2026-12-24 · One Garage save (proposed)
Slackcito had to hunt for a second save for rates. Both views now save the fitted parts, colours, rates, camera, tune and feel
as one named setup in this browser. Flight mode stays with the pilot. Older builds and rates remain available to load.
Duplicate names and a full list stop the save so pilots keep every entry. Setup codes still use the existing validation.

## 2026-12-24: The testing tools read a 0 degree camera as 20 (found by GPT; bob: "work on trick detection stuff")
Fixed in tools/evidence.js, tools/library.js, `libMo`, the Map Editor's "Fly it" and `test/stress.js --tilt=0` (no `--tilt` is still a level body under a
20 degree camera). Of 1,726 flights 65 have a 0 degree camera, all flown in 3D mode, and the tools leave 3D flights out: no detection number so far was
affected. Next: whether the upright-over, half roll, pitch back under moves the game calls Matty Flip are Half Mavvys. bob judges 12 blind clips first.

## 2026-12-24: Scores easier to find and post, and a stick check (from Slackcito's stream; bob: "work on your next set of tasks")
On stream a top pilot could not find the boards mid-flight, posting hid behind Run details, and mixed-up radio channels kept the quad from arming, which looked like a broken game. Decided: Leaderboards
in the pause menu, Post score beside Run it back, and an offer to check the sticks when a high throttle keeps a radio from arming (once per visit, never by itself on the keyboard). Setup changes the
channels only after all four sticks have been pushed, and can be undone. Open: try it with a real radio.

Follow-up for review, 2026-12-24. Offer the check once per browser radio ID. Keep the separate high-throttle help available
after Skip. The four sticks and arm switch form one draft. Pilots release the switch and confirm before saving, and Undo
restores the old axes and arm mapping together. Two radios reporting the same browser ID share a first-use prompt.
Simulated input only so far. Check the switch, cancellation, reconnect and Undo on a physical transmitter before release.

## 2026-12-24: chained Matty laps (bob: "Lap 1 … Lap 6: Matty Flip … Every lap is its own trick")
LIVE 2026-12-24 (PR 95, bob: "Put it live" after seeing the before and after). A top pilot flew six laps of Clappy's Race Gate in one unbroken forward flip; bob named them on a
review page. The game called an Immelmann, a Half Matty, two Half Mavvys and one Matty Flip there; now six Matty Flips and nothing else. 807 shared
flights were scanned for places where the rule could speak (44 flights have one) and those were re-flown before and after: 8 flights change. High
camera: Slackcito's as above, plus a late Matty Flip after the laps gone; MoPenguinz -1. Mid: jesse_fpv +2, one each of jesse_fpv's and mistawintaz's
called ~2 s sooner on the power lines instead of open air, MoPenguinz -2. MoPenguinz's three were second calls of one Matty Flip (the Footbridge's
other rail). Low: mr.controllers -1 Inverted Rewind, made partly of a Matty Flip's rotation. None of the 10 pilot labels at those places
changes. None of the other pilots' new calls has a label. Rules: CLAUDE.md.

## 2026-12-23: Jump-rope tricks checked against their clips (bob: "figuring out better logic for the jump rope family of tricks")
LIVE 2026-12-24 (PR 93, bob: "Put it live" after seeing the before and after). The five clips (Jump Rope, Double Dutch, Side Loop, Cinnamon Roll, Burrito Roll) were read frame by
frame. A Double Dutch rolls against the travel over the object and a Side Loop with it; the game had the Double Dutch the wrong way round since 2026-12-08, and
the community floors learned from those wrong calls then vetoed the right ones (both floors taken out). The Burrito clip goes under, rolls against the way it was about
to cross over, and comes back under the same side without ever crossing over; the old rule asked for the other roll. Rules: CLAUDE.md. Re-flown, all labels, before -> after:
low camera 139 -> 137 of 198 found, mid 392 -> 392 of 602, high 343 -> 356 of 569; rejected calls still made 187 -> 180 of 623. Per trick: Side Loop 8 -> 13 of 16, Double
Dutch 3 -> 4 of 10, Cinnamon Roll 0 -> 3 of 5, Jump Rope 1 -> 3 of 6, Burrito Roll 2 -> 1 of 4. 16 won, 5 lost: three Double Dutches rolled with the travel and two Burritos that
go over the object or use two objects. Nearly all the family's gains are RodFPV's. Over whole flights 138 Double Dutch calls go (16 new) and 154 Rolls appear, about half of them where a vetoed Double Dutch used to swallow the roll.
bob then judged twelve blind clips: Side Loop for 6, 9, 10 and 11, a Burrito Roll for 12, and none of the five "lost" labels were what they said (a flip into
a Split S, rolls the wrong way for the name, Side Loops, plain yawing). What that changed: a Jump Rope must still be climbing just before the pass and be upright on the way up (three
false ones gone); a Side Loop is also read from the attitude (two missed ones found); a Mavvy Roll must travel backward as its roll begins (45 calls gone, no confirmed one).
A Burrito Roll counts without a Jump Rope first: bob first said "go with the description", then, shown that clip 12 has none and that no flight has one with it, "Count it
without one". Final, before -> after: low 139 -> 137, mid 392 -> 392, high 343 -> 356 found; rejected calls still made 187 -> 176. The five lost are the five bob judged.
Open: 73 new Side Loop calls (14 old ones gone), nearly all unlabelled: watch them. Clip 4 (rolled with the travel) now reads Side Loop; bob only said it is no Double Dutch.

**Second set of clips, same day** (bob: "Check some Side Loops first"). Ten of the 73 new Side Loop calls, picked at random over nine pilots, plus two
decoys. bob: six are Side Loops (two of them with a bump), four are not (two Split Ss, a failed Loop to Matty, one "something else"). What the
four share: the way down is a pull of the nose, not the rest of the roll, or they fly nose first both over and back under. Now refused (`sideDown`).
Of 159 Side Loop calls 18 go, among them all four wrong ones; the six right ones and every confirmed one stay. The Split S that had been
taken for a Side Loop on the swing set is called Split S again. Re-flown again: found and rejected numbers per camera as above, 64 new Side Loop calls (23 old ones gone).

**Third set, same day** (bob: "Check more clips first"). Twelve of the new calls over five tricks. bob: six right (a Double Dutch, a Cinnamon Roll and
four Side Loops), six wrong: two Burrito Rolls (trippies; a Split S into a trippy), two Jump Ropes (a Matty Flip out short of a Cinnamon Roll; a Power Swap), one
Double Dutch (a 540 Immelmann) and one Side Loop ("not a trick in our game"). What stops each: CLAUDE.md. The family's calls over 573 flights: 219 -> 194; every clip bob called right in
the three rounds is still called. Whole flights re-flown against the live rules, the same
label counts as before this set: low camera 139 -> 137 of 198 found, mid 392 -> 392 of 602, high 343 -> 356 of 569; rejected calls still made
187 -> 176 of 623. 5 labels lost, all five looked at by bob in the first set and not what they were labelled; 2 new calls against a label.

**Fourth set, same day** (bob: "One more clip check"). Twelve random calls nobody had looked at. bob: four right (two Side Loops, a Burrito Roll, a Cinnamon Roll), eight wrong: all three Jump
Ropes ("just free flying", a crash), all three Double Dutches (a failed Half Mavvy, a crash, a Rollback into the bridge) and two Side Loops (wild movement, a failed trick). What stops
each: CLAUDE.md. The family's calls over 573 flights: 194 -> 167 (Jump Rope 24 -> 7, Double Dutch 16 -> 11, Side Loop 139 -> 134); every clip bob called right in the
four rounds is still called. Whole flights against the live rules: low camera 139 -> 137 of 198 found, mid 392 -> 392 of 602, high 343 -> 355 of 569; rejected calls
still made 187 -> 176 of 623. One more label lost (happyants' Jump Rope over Moose's Climbing Bars: the turn alone, too high over them). Left open: of the 7 Jump Ropes left,
five come from a turn alone and nobody has judged them.

**Fifth set, same evening** (its page says "fourth round"). Twelve calls nobody had judged. bob: two right (both RodFPV's Double Dutches), ten wrong: all five Jump Ropes called from a turn
alone, four Double Dutches (three with no pass under the object first, one a half roll helped over by a flip) and a Burrito Roll that was a Trippy Spin. What stops each: CLAUDE.md. The family's
calls over 573 flights: 167 -> 157 (Jump Rope 7 -> 2, Double Dutch 11 -> 7, Burrito Roll 5 -> 4; Side Loop 134 and Cinnamon Roll 10 as before); no label changed; all 18 clips bob called
right in the four random rounds are still called and none of the 30 wrong ones. Against the live rules: low camera 139 -> 137 of 198 found, mid 392 -> 392 of 602, high 343 -> 355 of 569;
rejected calls still made 187 -> 176 of 623. The cost: every Double Dutch, Jump Rope and Burrito Roll still called in the shared flights is RodFPV's, so other
pilots' first real ones are what to look for. These last fixes have not had a blind round of their own.

## 2026-12-23: Drawing less for the same picture (from GPT's performance note; bob: "can you do 1 and 2?", "if it passes all tests, should be good")
GPT's note asked for a faster game with no loss of quality. Measured first: on every map but Infinite Frequency the sun's shadow map was
redrawn from the whole map each frame, more triangles than the picture itself; Infinite Frequency is the one map heavy in triangles. So:
the scenery's shadows are drawn once and kept, the whoop's drawn over them each frame (src/shadowcache.js), and Infinite Frequency's scenery
is cut into blocks that are skipped when off camera or not seen through a portal. Same picture: 14 whoop positions on each of 7 maps with no
pixel different; Infinite Frequency at most 3 pixels in 10 views, 0-46 % fewer triangles. Time a frame in a software renderer: Moose -16 %,
Edge -13 %, Haunt -12 %, House -8 %, Clappy -8 %, TC Warehouse -4 %, the Murderdome no change (its searchlights move, so half the map is copied).
The first build matched the pictures but saved nothing in real flight: the screen effects' own scene, and three.js marking see-through
two-sided materials as changed at every draw, made it start over each frame. Lesson: check the kept state in live flight, not only in
stills. Open: no measurement on a real slow GPU or phone. Physics, input, detection and scoring are untouched.

## 2026-12-23: Immelmatts that roll the wrong way over (from GPT's check of PR 90)
GPT went through the new calls nobody had labelled. Two of its leads were real. A third of the new Immelmatts (24 of 73, 17 of them
MoPenguinz's) were upright over the top and rolled onto their back, the reverse of the site's order (inverted first, then a 180 roll to
upright). And two 540 Half Mattys pitched back after the roll, not forward. Now both are asked for. The 69 flights with these calls
re-flown: those 26 calls go (most read Matty Flip again, as before PR 90), and no labelled moment changes. Open: 18 of the 24 went over
flying backward, the shape of a Half Mavvy; the game still calls most of them Matty Flip.

## 2026-12-23: A second look at the Tricktionary (bob: "read the trick descriptions, download the gifs and examine them frame by frame")
Every page on prowhooper.com was read again and its 83 clips (77 tricks) gone through frame by frame. Nothing on the site has changed since
the 2026-12-05 audit, so the gain is in tricks whose rules asked for clean, separate rotations while pilots blend them: Immelmatt, Immelloop,
Power Switch Tap, Stall 360 Rewind, 540 Half Matty, Power Flip, Reversed Power Flip and Mavvelmann are now read from the attitude between the
two passes under one object (`siteTick`, CLAUDE.md; test/sitemoves.js). Re-flown on 572 whole flights, before -> after: low camera 138 -> 139
of 198 found, mid 384 -> 392 of 602, high 328 -> 343 of 569; rejected calls still made 206 -> 187 of 623, no new one. Three labels are no
longer found: a Powerloop and an Immelmann now said a second or two later than the label's end, and an Immelmann another label calls an
Immelloop. The price: an Immelmann made on the way to a possible Immelmatt waits for the pass back under (87 of 230 are said later, by 1 s in
the middle, 2.3 s at most). About 190 new calls of the eight, some 160 of them where nobody
has labelled that trick (67 Immelmatts, 39 540 Half Mattys, 24 Mavvelmanns). 26 of the 27 gains are RodFPV's and toasty.fpv's, and the rules
were tuned on these same labels: newer ones are the test. Open: moves with no object under them, most Mavvelmanns, Side Loop vs Double Dutch, Wall Tap, and
Eject Rolls the game calls Cube Eject. Clips and frames are not in the repo (they are Tyrantt's and other pilots').

## 2026-12-23: Rollback and Juicy Rollback, tightened (bob: "Yes, put it live")
First trick of the core trick recovery work: GPT wrote the rule, Claude froze the baseline, tested two rounds and picked blind clips, bob
judged them. Decided by bob: a swing that goes under the object already backward is a different move (no name yet); a continuous Juicy Flick
into a Rollback is one Juicy Rollback; old labels stay as they are. The rule now needs a forward pass under and a way back upright made
by roll and yaw rather than pitch. On 573 flights the rejected calls still made went 28 -> 1 of 38 with 16 of 29 confirmed ones found
before and after. In the blind clips 8 of 9 unchecked calls were right (one with the wrong name of the two). Open: one lost Juicy of
RodFPV's, one tap still called, evidence almost all from one pilot, the check on labels made after 2026-12-22, a name for the backward swing.
Next in line: Roll.

## 2026-12-20 — Timed freestyle session finale and restart
The approved direction is a short score tally, a map-best comparison and a taped map photo with the best combo.
Run it back is the main action. Keep Quick check available when useful, the full breakdown, explicit board posting
and SKITTLES review. Reuse map art to avoid capturing frames during flight. An actual combo replay can be considered later.
Tap R to respawn, hold for 750 ms to restart, or choose Restart session below Resume. Keep the same map and setup.
Abandoned attempts stay out of completed runs. Existing sharing preferences apply and restart waits for local packing
while the upload may finish later. No changes to points, recognition, physics or radio bindings.

## 2026-12-15: Barani by its yaw, tight half loops count (bob: "both sound good")
tcmore's Baranis through the Barani Door on the real-size TC Warehouse were missed: his half loop read 100-130 deg (the rule wanted
130+) and his yaw started with the camera 50-70 deg up, which the game renamed Power Swap (our 2026-11-23 reading of "the horizon in
the top half"). bob: the site tells them apart by the roll (Power Swap) against the inverted yaw (Barani). So a yaw is always a Barani
and the half loop in may be `P+~180` (85-275). Every labelled flight re-flown (357): found low 162/162, mid 397/397, high 373 -> 374
(RodFPV x2, one of his Matty Flip tile parts now read inside the Barani); rejected calls unchanged; +8 Barani, -3 Matty Flip, -1 Power
Swap over those flights. tcmore's Dec 14 runs: about 11 more Baranis.

## 2026-12-15: Laps bank their points as they are flown (bob: "yes", to the open question below)
Each whole lap of a live Trippy Spin / Orbits / Double Rolling Trippy Spin now adds to the score and the combo the moment it is done: what
the call would pay for those laps (graded CLEAN, with the streak and repeats as they stand), with a "LAP n +pts" pop. The call when the
orbit ends takes the held points back and pays as it always did, so the final score is unchanged; only when it shows changes. Laps of a
spin whose call never comes are taken back after 2.5 s. Nothing banks after the 2:00 buzzer. The flight viewer and board replays score
the calls as before. Open: bob to fly it.

## 2026-12-15: Orbits taught in four stages, laps count live
bob: "orbits should train you to go one direction, than the other, then two laps in both directions, but a lap should count. currently it
doesn't count until the *combo* ends." The lesson's LANDED came from the game's Orbits call, which only comes when the orbit ends (~3-4 s
after the lap on the bot's flights). Now the drill reads the detector's live lap count, so a stage lands the instant its laps are done.
Stages: 1 lap either way, 1 lap the other way, 2 laps the first way, 2 laps the other way (4 stars to pass). Decided here: misses keep the
stages in Train too (not only Flight School). Not changed: scoring of laps in ordinary flying (live laps already show in the combo; they
bank when the spin ends). Open then: should a lap bank its points the moment it is done in ordinary play too? (bob: yes, entry above.)

## 2026-12-15: Training mode redesign (Flight School, Train a Trick, the instructor panel)
bob sent a full UI/UX brief for training: a friendlier Flight School landing screen, an instructor panel that says what to do now,
clearer feedback after each try, visible assist states, a better lesson-passed card, an optional control check, and the same polish
for Train a Trick. Presentation only: no physics, input mapping, detection, scoring, progression rule, data or access change.
Mockups were shown first (training-redesign/ in the project files). Decided while building:
- **Landings carry over between visits** (`fsProg().land`, at most 2 kept, cleared on a pass): the brief asks for "landings" per
  card, and a pilot who lands twice and leaves should see that when they return. The pass still needs 3 landings in all (unchanged).
- **The verdict card** waits longer before the restart (1.8 / 2 / 2.3 s for landed / close / miss, was 1.3 / 1.1) with a bar
  running down and R to go now; auto-restart can be turned off (`store 'coachAuto'`). Misses say only what the step judge measured.
- **Assist is a three-way switch** (Fly it / Ghost / Slow-mo) on the same help levels the drill already had; a pill at the top
  names the active one. The panel folds to a pill (I key or –), kept in `store 'coachMini'`.
- **The control check** opens once before the first lesson (`store 'fsCtlSeen'`; Skip starts the lesson), reads the device and
  sticks without touching mappings or arming, and can be opened again from the landing screen.
- Flight School stays owner-only; Train stays behind `TRICK_TRAINERS`; Trick Calibration untouched.
Open: bob to fly it; whether the stars carrying over feels right; wording of the cheers.

## 2026-12-15: House of Giants: the gate stack moved, a real RaceGOW 6 track (bob: "the tgs is in a bad spot. can you put it where the red action figure man is and remove him? and, the racegow track is uhh, bad, use a racegow 6 track of your choice")
The `IGOW Gate Stack` now stands at (1.6, -4.2) in the toy room, between the toy track and the garage, where the red action figure stood;
that figure is gone. The hand-made living-room track is replaced by **RaceGOW 6 Track 4 by Hotspur and Cumber**, pipe for pipe from
tracks/racegow/layouts.json (one of the two the owner had hand-checked; it fits the floor between the TV and the dining table, 1.2 x 1.8 m
real, three sections tall), turned as `RG.fromLayout` turns layouts, every painted square of its openings a gap. Checks: gapcheck 83/83,
clipcheck 0, floatcheck 0, the bot's Powerloop / Matty Flip / Split S 3/3 on the stack, start gate and tower. Still drawn pieces, not timed.
Same morning (bob: "can you move the racegow track forward a bit? so it's not as close against the wall?"): moved 0.6 m south (`ZC` 1.6), its
back (the tower) now 1.07 m off the TV wall, the start gate 0.78 m short of the floor lamp; the checks as before.

## 2026-12-15: House of Giants IGOW gates (bob: "a triple gate stack in the playroom, and a racegow track in the livingroom? to scale with the level")
Read as drawn PVC map pieces at the house's scale (real 24 in sections of 3/4 in pipe x G 7.2: openings ~4.4 m for the whoop), not a timed
RaceGOW track. Toy room: `IGOW Gate Stack` (2.75, -2.6), three cubes with red joints, a gap on every side of each level and flat gaps down
through it. Living room, between the TV and the dining table: a PVC `RaceGOW Track` (start gate, a three-high tower, a side tunnel, a dive
bay), `RaceGOW Start Gate` and `RaceGOW Tower` over/unders, 13 named gaps. Checks: gapcheck 85/85, clipcheck 0, floatcheck 0, the bot's
Powerloop / Matty Flip / Split S 3/3 on the stack, start gate and tower. Open: a timed RaceGOW track on the house (`venue.kind 'map'`),
or smaller whoop-sized gates, if bob wants them.

## 2026-12-14: The Impossible Playground rebuilt compact
bob flew phase 4 and said "it's way too big for any meaningful freestyle". Measured: 340 m across, roofs to 72 m, 1.4 trick objects
(over/unders and gaps) per 1000 m2 against Haunt 16, Clappy 18, TC Warehouse 36. He chose "rebuild compact, about a third" over half size,
the atrium alone, or shelving it. Built: x -50..50, z -53..46, podium 4 m, atrium 26 m across and 24 m tall, rooms 10-12 m high, all seven
parts in (the Machine, Overgrowth, Giants' House kitchen corner and Toy District as one room each), ~16 per 1000 m2. The lesson: a brief's
"giant" means giant to a whoop; check footprint, ceiling height and trick density against maps that fly well before building.

## 2026-12-14: The Impossible Playground: proposal, then phase 4 (the atrium, the Foundry, the Underworks)

bob's long brief: one interconnected freestyle world, seven districts (Foundry, Giants' House, Machine, Overgrowth, Toy District,
Underworks, the Grand Atrium as the hub), owner-only ("make this only for me"); audit, design and a technical plan first. The proposal
(https://claude.ai/artifact/XiDDxs39iSwcrtNxvVnuFi): an abandoned test facility 330 x 330 m, raised 14 m on a podium so the Underworks sit
on the real ground, the atrium in the middle with districts round it, domestic things at 7.2x and industrial ones at real size. bob chose
"Go: full size, new look": a new theme 'facility' in worldview.js and one tick line in play.js (the shared-file changes he approved; no
physics, detection, scoring or editor change). Built: the podium and four sealed district blocks (SECTOR SEALED), the Grand Atrium (a round
drum, 78 m across and 72 m tall: round rather than the proposal's octagon, so the galleries read as rings; the Gyre of three nested rings
under an oculus, galleries at 22 / 34 / 46 m, two bridges, the Well down to an undercroft on the ground), the north passage into the
Foundry (crane, ladle, the Crucible, three moving conveyors, catwalks, a scaffold, a pipe rack, the giant chair-leg casting), and the
Underworks spine (the Slag Chute and Maintenance Shaft down to a tunnel back under the atrium, the slag room, the pump hall with a seized
impeller). Fixed on the way: with the map 190 m from the middle the sky sphere's far side fell past the camera's far plane: on this theme
the sky goes with the camera. Checks: gapcheck 17/17, floatcheck 0, clipcheck 0, the bot 3/3 on 18 objects, npm test green. Not flown by
hand. Open: phase 5 (the other five districts), K.W.A.D. spots, whether it ever leaves owner-only.

## 2026-12-14: House of Giants 10 % smaller

bob: "can we scale down the house of giants by like, 10%?" The house is built in real metres times `G`; `G` went from 8 to 7.2, so
every room, piece, gap, over/under, lamp range, the spawn, bounds and sun shafts shrink together. The room dust motes were spread up to
18.5 m (over the new 18 m ceiling): now up to 17 m. The map thumbnail's camera moved in to match. Checks: gapcheck 57/57 (the mouse hole
is now 0.65 m, still ~8 whoops wide), clipcheck 0, floatcheck 0, test/maps.js 247/247 with the bot's loops on the house's objects.
Not flown by hand. Board scores posted on the house before this were flown on the bigger house.

## 2026-12-13: Mainframe: giant parts back in cyberspace, holograms, light shafts, data bits
bob, after flying the cyberspace layout: "combine the best of both worlds … giant computer components... in cyberspace", "'sun rays' but
cyberpunk", "glowing floating 'bits of data'", then "use the effect with the processor core more, and even make holographic versions of those
throughout the space". Read "the effect with the processor core" as the Data Core's turning rings of light and pulsing slits. Built: a floating
memory bank, a CMOS cell, a graphics card over a power supply, a capacitor forest under a ribbon cable (all trickable); drawn-only holograms of
the core (some giant, out in the void), rings of light, wireframe chips, slanted light shafts with data running down them, and drifting 0s and
1s. Fixed on the way: the Packet Highways' over/under lines ran across the arches, so a loop round one counted nothing. Not flown by hand.

## 2026-12-13: Mainframe laid out again as cyberspace

After it went live bob said the layout took the plan too literally ("rather than trying to make something that looks like a big
computer"), then "let er rip, get freak with it, imagine it like... cyberspace". Decided: keep the theme, materials, neon, fans and
operating states; throw away the motherboard floor plan. The new layout is built from routes first: a spiral of gates round the core, four
highways out to four districts (Firewall wall of breaches for dives and gaps, Data City canyons and skybridges, the Plaza over an
Undercity of pillars, the Fractal Garden of nested cube frames and torus gates). Still owner-only. Open: whether it goes into the
rotation, K.W.A.D. spots, fans pushing air (the field hook exists), a second pass after bob flies it.

## 2026-12-13: My tricks on the OSD (toasty via bob)

toasty asked for "an option to pin up to 3 of your my tricks to the osd kinda like the kwad is displayed … right under it … like a
quest tracker". **Decided / done**: Options → HUD & gameplay → "Show My tricks while flying", off by default; the same three as the
pause menu (pins first, then the list closest to its next badge), under the K.W.A.D. list in its style: badge, name, a thin bar,
"n / next to <tier>", "+n" clean this flight. Hidden while racing, in the Training Room, Flight School and the flight viewer.
**Open**: whether it should be on by default; whether a click on it should pause and open the pause menu's list (as K.W.A.D. does).

## 2026-12-13: Mainframe: The Machine (a new map, owner-only)

bob's brief: an original freestyle map inside a giant working computer, eight regions (motherboard hub, CPU, RAM, cooling, server
canyons, power, fibre, data core), one connected world with height, secrets and landmarks, an "operating state" that shifts lights,
pulses and fans, no changes to shared physics, detection, scoring or other maps. Plan and mockup first
(https://claude.ai/artifact/2oa58D5tYsxnNso8FgMK3V); bob: "it looks a bit dark … more neon cyber futuristic glow … think cyberpunk!"
**Decided / done**: owner-only like House of Giants (hidden + owner); a 220 x 180 m chassis, 64 m to the lid, the board raised 3 m
on standoffs (a crawlspace under it, via holes down into it); fans and the core's rings are drawn turning only (fans behind solid
guards, the rings turn about their own axis so their colliders never move); no air push from fans (visual only, not objected to);
the look is neon: glowing PCB traces and chassis seams, a violet floor grid, holographic region signs, neon edges on racks, socket,
fins, radiator, duct, a light field round the core. Operating states IDLE / LOAD / BURST / COOL DOWN on a 50 s cycle (drawn only).
**Open**: whether it goes into the rotation or K.W.A.D.; a detail pass (a hidden room in a server module, more component detail);
fan push as a real field (`world.fields`) if bob wants it.

## 2026-12-13: The licence: AGPL-3.0

bob chose the GNU AGPL, version 3 or any later version (`AGPL-3.0-or-later`, copyright heyheykoolaid) for the game's own code, knowing it allows
commercial use as long as the copyright notices stay and anyone running or sharing a changed version publishes its source.
`LICENSE`, a License section in the README listing what it does not cover (three.js MIT, Tyrantt's trick text and values, the
Ghostrider track, the streamed radio music, the whoop model files, logos and graffiti, pilots' data) and `license` in
package.json. **Also**: 640kfpv is credited for the RaceGOW layout JSON files (README, main menu), and those files are left out of the
licence. **Open**: confirming no one else wrote code in the repository (git history shows only heyheykoolaid and Claude).

## 2026-12-09

### An OSD menu in Options (bob, from RodFPV's Discord asks)
RodFPV asked: turn the crosshair off, place the throttle or change the font size, show the flight controller's pitch angle, change
the camera's FOV. **Built**: Options → OSD: crosshair, throttle (bottom right / centre under the crosshair / off), pitch and roll
angle (Betaflight's sense: nose up +, right wing down +; off by default), speed, altitude, timer, flight mode, battery, font size
70-160 %. Options → Camera now has field of view and camera tilt (they were only in the Garage). **Open**: whether to let pilots drag
OSD elements anywhere, as Betaflight does.


**Later the same day: a live preview to drag** (bob: "see a preview of the osd when you enable the options … move the elements around on the preview (which would then change it in game as well)"). The OSD tab opens with the OSD drawn on a stand-in screen the shape of the window; each element can be dragged, and the game shows it in the same place (stored as a share of the screen, so it holds at any window size). Reset layout puts them back. Decided: the status line (DISARMED, CRASHED) and the prop wash meter stay where they are.

## 2026-11-29

### Koolaid School Haunt: three corrections after flying the third build (owner, 2026-11-29)
"this is so close! good job. but the ramp actually comes out towards the school. the climbing structure should be moved towards the
school as well, to space it from the over under object. otherwise, spot on." Then: "the blue slide, needs to face the school as well.
so it should be on the other side facing the school." **Done**: the ramp runs from the bed's south curb north up to the landing (it
came in from the east); the grey climbing wall stands 3.2 m further south, 1.75 m clear of the overhead beam's platform; the blue
slide leaves the south face of its deck (it ran west), and the green loop climber moved to the west face where the slide was.
**Read as**: "the climbing structure" = the grey climbing wall, "the over under object" = the overhead beam between the two low
platforms. **Lesson**: from a video alone a slide or ramp seen side-on can be read 90 degrees out (which way the camera faced at that
moment is itself a guess); the owner's eye settles it in one line. **Open**: how far south the wall should stand (3.2 m is a guess).

### Koolaid School Haunt: the S rail (owner, 2026-11-29)
With a sharper satellite view and four more flight videos: "it's still a bit off and missing the west section with the 'S' over
under." Built: the S-shaped overhead rail with rings, from the step deck west of the tower out over the low platform to a lone
platform in the north-west (seen from above in his "official playground ripper" video at 0:02 and 0:08). **Not built yet, and said
so to the owner**: the same sources show the bed is an L, the bar line is nearer the bridge, and the west cluster is more compact
than the map has it. Claude stopped rebuilding from footage here and asked for a mark-up of a top-down plan instead (the process below).

### A better process for recreating a real place (owner asked, 2026-11-29)
"if you were to develop a better process for accurately recreating this playground and its structure, how would you do it?" Seven
rounds on Koolaid School Haunt went: three readings of a walk-round video (each fixing the last one's mistakes and adding new ones),
then the owner's corrections, a Street View photo, the satellite view, and finally his own top-down FPV frames, which settled in
minutes what the video never could. **What went wrong**: Claude modelled from eye-level video first, where direction, distance and
what-connects-to-what are all guesses, and rebuilt whole structures on each new guess; scale arrived last. **Proposed process**:
1. **Plan before model.** Start from views straight down: the satellite view for the site (bed outline, buildings, trees, a scale bar)
   and one or two top-down FPV frames per structure for its parts. Trace them into a flat plan: every deck, slide, beam and bar set as
   a labelled shape with compass directions. No 3D yet.
2. **The owner signs off the plan.** A numbered top-down drawing he can mark up ("7 is a rung bridge, 9 faces south") costs one
   message and would have saved five rebuilds.
3. **Scale from two known lengths.** One paced or measured distance on site (or a standard part: a swing bay, a slide chute width)
   plus the satellite scale bar; everything else is proportional. Note where sources disagree instead of picking one silently.
4. **Heights and looks from eye-level footage last.** Walk-round video is for how tall, what colour, which panels: never for where.
5. **Build to the plan as data.** The map code reads a small table (part, x, z, height, facing), so a correction is one number, not a
   rewrite, and the plan drawing and the map can be compared automatically.
6. **Check with matched views.** Render the map from each reference photo's viewpoint and put them side by side (done here from
   round three on); the owner flies it only after those agree.
In the game this could be the Map Editor's reference image: lay the top-down frame on the ground and place parts over it.
**Open**: whether to redo Koolaid School Haunt this way (a plan drawing for his sign-off), and whether to build the table-driven
structure helper for future real places.

### Koolaid School Haunt: the west end extends further (owner, 2026-11-29)
A second top-down frame: "we're still missing part of the west structure, you can see it extends further here. there's another over
under rail." Added: a rung bridge west from the centre deck to a further deck before the blue slide deck, an overhead ladder north to
the low platform, the rock wall on the centre deck's north face. The teal side went back west to make room. **Conflict noted**: the
satellite reading had the blue slide about 4 m from the red one; this build has 9 m. Topology follows his frames; spacing is open.

### Koolaid School Haunt: the owner's top-down frame of the primary structure (owner, 2026-11-29)
"i saw from your overhead that things were off quite a bit, i think this frame will help you match everything to real life better":
his FPV frame from straight above, rotated beside the map's overhead. It showed what no ground view had: west of the red-slide tower
the structure does NOT run on as a walkway. There is open ground, crossed by an overhead beam, and the blue-slide end is its own
cluster running north-south (a low platform, a low walkway, a deck, the blue slide deck, a pink arch ladder out into the open ground).
The ring stands north of the bridge, and the bar wall's T, the arched ring trek and the west cluster fence that open ground. Rebuilt
to match; the 4.5 m bar sets of an hour earlier (Claude's guess at "the open space") were wrong and are gone: the sets are about 3 m.
**Lesson**: one frame from above is worth more than every ground view; ask for it first on the next real place.
**Open**: exact lengths (the frame is a fisheye), the heights in the west cluster, whether the beam across the open ground carries rings.

### Koolaid School Haunt: the climbing wall's shape, and the pink bars as a T (owner, 2026-11-29)
With a shot of the earlier build: "you had the shape of this more accurate when it was like this." The grey climbing wall is back to
that shape, at its new place. With top-down frames from his flight: the pink bars "line up with the rest of the structure, not in a
zigzag pattern, and connect with it via the platforms … the blue parts aren't so protroudy on top … three sets of those red bars with
the 9 gaps, and it's almost like a t-pattern"; then "we are missing this whole open space". **Done**: three straight bar sets of 9
gaps in a T (two in line from the ring west to a platform, one from the junction south to the tower), 4.5 m each so they fence in an
open space north of the bridge; posts stop at the top rail. **Read as**: which platform the west set ends at (the low satellite deck)
and that the south set meets the tower's corner post: his frames show the ring end and the junction, not the far ends. **Lesson**:
when the owner says an earlier version was closer, restore it rather than re-derive from a new photo. **Open**: the far ends of the
bar sets; a pink arch climber lying in the open space (seen in his frame, not built).

### Koolaid School Haunt: the Street View photo, the satellite view and the owner's flight (owner, 2026-11-29)
The owner sent a Street View photo from the school's car park, a Google Maps link, and a 3.5-minute FPV flight of the park ("this
should also help"). They gave what the walk-round video could not: **scale**. From the satellite view's 10 m bar the three slides stand
about 4.3 and 4 m apart, the swing set is right beside the blue slide, and the teal tower is about 24 m west of the blue slide (the
model had 30). **Done**: the walkway west of the red tower is one low bay instead of three; the bridge is 2.8 m; the teal structure,
swings, shed, big hemlock and the bed's west end moved 8 m east. From the photo: the climbing wall is one band, its low tongue running
west from the arch (it ran south). From the flight: the blue slide and both red ones all face the school, as he said; the school's
back wall is nearer the bed than modelled (not changed). **Open**: the school's true distance and shape, the portables' deck and
fence east of the path, the big fir's exact place, all visible in the flight and still rough in the map.

### Koolaid School Haunt, third reading: the climbing structures (owner, 2026-11-29)
"Can you do one more pass for accuracy?", then "focus on the climbing structure." Taken as: the play structures themselves, not the
surroundings. Read at half-second steps, four frames to a sheet, three times the size of the second pass. What was still wrong:
- **Primary structure**: the tower is two bays deep (the red slide's bay stands south of the line; the bridge's south rail starts at
  the tower's north-east post in every view from the south-east), its black rock wall is on the EAST face, and its north face has a
  red portal over a black slotted climber. The bridge is about 3.4 m long (was 5.3) and clearly lower than the tower (1.3 m against
  2.0 m; it was 1.46 against 1.9). The walkway west of the tower is LOW (0.9 m; it was 1.3), with a step deck at each end, and the blue
  slide deck is as high as the tower. On the north side the straight beam runs between the two satellite platforms (both on tall
  posts) and the ring trek runs from the tower to the nearer platform (before: both met at a free post). The ring stands straight
  north of the east deck. The loop wall is a zigzag of three legs, not an L. Slides are shorter.
- **Teal structure**: landing, slide deck and roofed tower stand in a line running NORTH (before: the tower stood east of the slide
  deck); the west slide is a double one; the net hangs off the tower's west side; the climbing wall's arch stands east-west and the
  slab comes out of its west leg to the south (before: the arch stood north-south).
- **The bed**: the swing set stands between the structures on their own line with the trees right behind it, so the north curb steps
  south there (the corner at 1:18 in the video), and the two structures are about 10 m nearer each other than they were.
- **How scale was got this time**: bays of 1.2 m, the phone's field of view (how big a 2 m deck looks from the other structure), and
  which thing hides which. **Decided by Claude**: a step between the bridge and the tower (the video does not show how a child gets
  up the 0.7 m); no "under the deck" gaps where a climber or a panel closes the way through.
- **Open**: the owner's read after flying it. If it is still off, a satellite view or three paced distances (bridge length, tower
  to blue slide, structure to structure) would settle more than another pass over the same video.

### Koolaid School Haunt, second reading of the video (owner, 2026-11-29)
The owner flew it: the double slide "should be coming out of the yellow thing, like the other red slide", and asked for the video to be
reviewed again. Read at 1.5 s steps with time stamps; the first pass (2.5 s steps, small tiles) had real mistakes: **both red slides
leave the south side**; there is **one** swing set (three bays), not two (two tiles of one swing); **one** roofed tower on the teal
structure, not two (the same roof in two tiles); its double slide runs north and the single one west; the ramp runs along its south
side to a landing; the climbing wall is one piece (arch + slab); the overhead beam joins two low platforms; on the primary structure
the north side has a loop wall, a ring trek, a straight beam and a dark arch climber, and the ring stands north-east; the chain-link
fence runs along the trees, the path down the east side. Invented benches removed. Rails are drawn as bars now. **Lesson**: read a
video at a second or so a frame with the time on each tile, and never count things across tile seams. **Open**: distances and heights
are still by eye; the owner's next round of corrections.

## 2026-11-28

### A tower crane on Clappy Park (owner, 2026-11-28: "could you build a big realistic crane in clappy park?")
Built as a hammerhead tower crane on a new building site behind the North Shops, its 45 m jib reaching over the shops to the north
street with a steel beam on the hook. Decided by Claude (nothing was specified): where (north, the one side with open ground and no
trick park or campus), the size (34 m to the jib, 44.5 m to the top: taller than everything else, still climbable), a static crane
(the world has no moving parts), unders of the jib / counter-jib / load counting only just below them (otherwise every pass along the
street 35 m under the jib would log an under), a small steel frame on the site as something low to loop. **Open**: the owner's read
after flying it (height, where the jib points, what hangs on the hook); gaps through the mast or the tower top; K.W.A.D. objects.

### Clappy Park after RodFPV's notes; which tricks need examples (owner, 2026-11-28)
Rod (Discord, via the owner): "stuff under the walkway / pillars that need to be removed", "the spiral / trippy thing is kinda tight,
maybe stretch it longer?", "the thing on top of the roof I don't like it". Owner: "can we stretch out the structure on the roof more
as well?" Done: the alley under the Skywalk is empty (dumpster, the old Alley Walkway, AC units and drain pipes gone); the Trippy
Training Towers are 27 m (were 16.6) with the same 2.4 turns, so each turn of the spiral is 11 m tall instead of 6.7; the Rooftop
Pagoda is 20 x 16 m with 5 m bays and a 6 m lower storey (was 16 x 14 m, 4 m bays, 4.2 m). Gaps, floating groups and flicker counts
are the same as before. **Open**: whether Rod also meant the bridge towers' masts standing in the road (left alone); whether the pagoda
stays at all (Rod did not like it; the owner chose to stretch it). **Examples** (owner: "what other tricks need good examples?"):
counted from the decided labels in the data repo. No label at all: the new drafts (Cube Eject, Loop to Matty, Inverted Uh-uh, Corner
Climb, Juicy Rollback outside Rod's custom labels, the disarm tricks, Wall Stick, Half Matty Pendulum) and 27 book tricks (the stall
rewinds, Eject Roll / Stellar Eject Roll, Knife Edge / Reverse / Ninja Star, Pole Dance, Power Split / Swap, Half Mavvy, Mavik's Loop,
Anti Matty, Split Yaw, Rollani / Flipani / Immelloop, True Barani, Face Punch, Perch, Reverse Wall Ride, the tap rewinds). One pilot
only: Matty Twister, 540 Half Matty, Orbits, Trippy Switch, Rollback, Whiplash, Splitback, Snapback, Cinnamon Roll.

### Koolaid School Haunt: a map from a phone video (owner, 2026-11-28)
The owner sent a 2-minute walk round his school playground and asked for a map "modelled exactly after" it, "just for me right now".
Built as `haunt`, owner-only (in the carousel with the owner key). Read from frames: what is there and in what order; **not** read:
true distances (no scale in the video), so sizes are ordinary playground ones and spacing is by eye. Decided: the 'pnw' theme (same
valley light and mountains as Moose); rail panels as solid slabs; slides only along the axes; no K.W.A.D. set, no board. **Open**:
the owner's corrections after flying it (what is in the wrong place or the wrong size: a satellite view or a few measured distances
would fix the spacing), whether it goes public, and what "Haunt" should mean for the look (it is plain daylight now).

### Train's drill loop, built (owner, 2026-11-28: "Yup.")
Built as proposed below. Decided on the way: LANDED is the game's own call; "every part there, no call" is CLOSE (rung 1, neither adds
to nor ends the streak, but counts toward help); a ghost after 2 misses in a row, slow motion with the stick arrows after 4; a landing
takes one level of help away and one in slow motion does not count toward the three; rungs are now close / landed / learned (the old
"connect it" is gone); Next goes to the next unlearned trick on the ladder in the same room. The old step-by-step code (pauses,
checkpoints, the five tries) is still in coach.js, unreachable: **open**: delete it once the owner has flown the drill and is happy.
Also open: the ghost only exists on the bar, the Big Square and in open air (wall, pole, gap, tower stations get the step list);
the Trippy Spin's ladder has no Next button; whether CLOSE should end a streak; whether 2 / 4 misses are the right numbers.

### Train's flow (owner asked, 2026-11-28: "training mode does not have a good flow to it, what can be improved?"; nothing built)
Claude's read of why it drags: (1) a long wait before the first stick touch (a reload into the room, then up to seven shown flights);
(2) the step-by-step tries stop the game at every part and want the sticks held 1.5 s, so the trick is never felt as one motion;
(3) every pilot gets the same five tries whatever happens (land it first go and you still walk the parts twice); (4) the live tries
ask "was it really one?" although nothing from the room is kept any more; (5) each trick is its own trip: Done reloads back to the
Tricktionary, there is no "next trick"; (6) the panel carries a lot of text and five switches. **Proposed**: one drill loop: rolling
start, fly it, a one-line verdict, back at the start a second later; help only grows after misses (a miss or two: a slow ghost to follow;
more: slow motion through the hard part with the arrows, no stops; the full step list only on request); three landed in a row = learned
and "Next trick" loads the next one in the same room. The intro shrinks to one full-speed pass, skippable, the rest on a Show me button.
Open: the owner's pick, and what he feels is worst.

### The source reformatted (owner, 2026-11-28: "If reformatting helps you and the health of this game, then do it")
Done as its own commit: every game source file is now one statement a line (Prettier). No behaviour change: the syntax trees are identical,
all tests pass, the built game was loaded and a flight played back in a browser. The page is 3 % bigger compressed. The two data files and
the test / tool scripts were left as they were. From now on the formatter is run after each edit.

### Wall pull and ceiling pull built; the reformat question (owner, 2026-11-28: "1 and 2, yes")
- **Built from the papers' own fits**: beside a wall a whoop is drawn toward it (and tips toward it); right under a ceiling it lifts a
  little more. On by default in the game, a slider each, off in the tests.
- **What the numbers say**: the wall pull is gentle (about 3 % of the whoop's weight with the ducts on the wall, nothing beyond a few
  centimetres). The ceiling effect is tiny for a whoop (under 1 % of throttle), because the props sit too far under the top of the frame;
  the papers' big ceiling numbers are for bare props a few millimetres from the ceiling. If real whoops stick to ceilings more than this,
  the ducts are doing it and no paper found gives that number: the owner's feel is the guide (slider to 200 %).
- **Not built**: a duct term for forward flight (no numbers), a stronger ground cushion (the Ground cushion slider already does it).
- **Reformat**: no branch is open now, so nothing would need redoing; the weekly community run opens one each week, and if the reformat
  landed while one was open Claude would redo that branch's changes. Waiting for the owner's yes.

### Upkeep and map polish (owner, 2026-11-28: "6 and 7"; then "update the screenshots for the maps")
- **Flicker**: instead of editing five maps piece by piece, the game now finds coplanar faces and thin overlays when it builds a map and
  draws the smaller one a hair in front. Only what is drawn changes. The checker reads 0 flicker on every map; five small "cut" cases are left.
- **Tests** run side by side (one suite per core). **Old screens**: Judge the community and the Flight desk are off the menus; the Hub
  covers them. **Relay**: a GitHub Action uploads the relay's code when it changes, once two Cloudflare secrets are added to the repo.
- **Map screenshots** re-shot; Clappy's and Slackvegan's views moved.
- **Left for the owner to decide**: an automatic reformat of the source (every statement on its own lines). It would make the code far
  easier to change, but it rewrites every line of every file once, so open branches (the weekly community PR) would have to be redone.

### Outside research for physics and feel (owner asked, 2026-11-28; nothing built)
Found and proposed, best first: ducted-rotor studies (the duct carries a large share of the thrust and strengthens wall effect: our whoops
have no duct term and no wall suction); measured ground / ceiling / wall effect on micro quadrotors (a ceiling term for the sim's indoor
maps); NeuroBEM (UZH: blade-element model and an open motion-capture flight dataset, a check for our inflow model at speed); system
identification from a minute of flight with motor delay (NYU, sysid.tools: what our Feel Lab does by hand); and a TU Delft thesis that
identifies what ducts do from flight data. Open: the owner's pick.

### Where the game as a whole could improve (owner asked, 2026-11-28; nothing built)
Claude's read, best first: (1) **a new pilot's first ten minutes**: Train is still hidden to three pilots, the menus have grown many
screens, and nothing tells a beginner what to try first; (2) **explaining calls**: when a trick does not count the game mostly says
nothing ("Why not?" and the Trick X-ray, to-do 14-15), and several rules rest on one pilot's labels; (3) **finishing drafts**: about a
dozen tricks carry placeholder points, and a list of owner decisions is waiting (prop load, INVERTED, disarm tricks); (4) **board
trust**: scores are client-reported and never re-flown; (5) **multiplayer**: the project brief says sp/mp and there is none (ghost
races against board runs would be the cheap first step); (6) **upkeep**: one-line-statement source, a very long CLAUDE.md, a test run
over two minutes, old review screens the Hub duplicates, the relay redeployed by hand; (7) **map polish** on the maps clipcheck still
flags. Open: the owner's pick.

## 2026-11-27

### FLIGHT VIEWER (owner, 2026-11-27)
Owner: an owner-only section in the Review Hub, "FLIGHT VIEWER": a list of all the flights, watched back "with the hud and scoring
as if it was the live flight", then "i want to be able to have playback controls on it though". Decided: it plays in the ordinary
flying view, not the review player; the score comes from the calls the game made at the time (what the pilot saw), not a re-fly
with today's detector; seeking rebuilds the score up to the playhead. Controls: play / pause, ±5 s, frame steps, a timeline with
the calls marked, ×0.25-×4, camera, sticks, previous / next flight. Left out for now: gap points and INVERTED seconds (the flight
files do not record them). Open: re-fly with today's detector as a switch, if he wants to compare then and now.

### Clappy grows east: East Campus and a 60 m walkway (owner, 2026-11-27: "Grow map east!", "Make sure everything works for our tricks too")
Asked how to lengthen the footbridge, Claude offered four ways; the owner picked growing the map east. **Built**: the walk now runs from
the plaza over the street (the footbridge, unchanged), down the alley between two shop blocks on a skywalk, over a new street (East
Lane) on a second cable-stayed bridge, and through a campus hall by a breezeway (an arcade under it) onto a terrace and stairs into a
quad: about 60 m. A lecture hall and a library beside the hall, the quad with trees, a bell tower, a colonnade, an arch and a flagpole.
Every new piece that can be flown round or through is tagged (over/unders, poles, gaps with place names, buildings for wall tricks);
the bot's Powerloop, Matty Flip and Split S are called on each. **Known limits**: in the 3 m alley and the breezeway a loop across the
deck has no room (only out of an end, as in real life). **Open**: add campus objects to the daily K.W.A.D. (it reshuffles the sets);
old flights that flew east of the shops (x 46-65, open air before) now meet buildings there when re-flown.
**Lined up (owner, same day: "The walkway is not lined up")**: the skywalk followed the alley, 1.5 m off the footbridge's line. The
alley between East Shops 2 and 3 moved 1.5 m south instead of the footbridge (moving the bridge would have broken the labelled
Rollbacks and the K.W.A.D. spot on it); the skywalk, the Campus Bridge and the breezeway now run on the footbridge's line. Old flights
through that alley re-fly against walls 1.5 m away from where they were.
**Floating lights (owner, same day)**: the skywalk's two light strips hung in mid-air over the alley; they now sit under the deck in housings, like the footbridge's.
**A spiral sculpture and a truss (owner, same day, with a video from another sim: "the big spiral structure would look cool as a big
public sculpture, and the cool truss/over under structure would look better than the covered pathway")**: built our own versions, not
copies. The colonnade is gone; in its place a white truss arcade: 13 portal frames 3 m apart with a braced girder on top, open at the
sides so you can weave between the posts, every frame an over/under and a gap, the whole run an over/under across it. The spiral is a
16.6 m sculpture in the north of the quad: a mast with 96 slats 5 m long winding 2.4 turns round it; the mast is the pole for trippies
and orbits (both called in a test), the slats are solid but not over/unders. Open: whether the spiral's turns should count as gaps.
**Trippy Training Towers, and the green slide (owner, same day)**: the spiral is named the Trippy Training Tower; a second one, mirrored
(turning the other way), stands at the south end of the quad. The Twister Tower's top slide (green), which ran off the plaza into the
street, is removed; a rail closes that side of the top deck.
**IGOW flag, and K.W.A.D. boxes fade (owner, same day)**: the East Campus flag carries the IGOW logo. The glowing box round a K.W.A.D.
object now fades out between 22 and 40 m from the quad, on every map; the floating letter always shows, so the object can still be found.
Open: the distances are a first guess.
**Maverick Loop by its top (owner, same day: "maverick loop detection is iffy")**: two problems, both in the rule. A real Maverick
dives steeply down the far side, which broke "stayed upright"; and the over pass was never checked, so the game called Mavericks on moves
that went over forward or nearly upside-down. Now: over the object upright and flying backward, never on its back. Labelled flights:
real ones 1 -> 2 of 2, rejected calls 8 -> 0. Open: the owner's two wire Mavericks from today (their flight had not uploaded yet).
**A pagoda on Lecture Hall (owner, same day: a video of a dark open-frame pavilion with green-lit edges; of three places offered, "I like
2" = on Lecture Hall's roof; then "i don't like it neon … a wooden beam structure, kinda pagoda style")**: a neon version was built and
dropped before it shipped. What stands is a two-storey timber pagoda: red posts, wooden eave beams with brackets, a flared lower roof all
round, an upper storey set in, a hipped roof with upswept corners and a finial. Flown in through the lower bays, up the open well and out
the upper bays; every bay and the well are gaps, the posts poles, both eaves and the roof over/unders. Then (owner: "the roofs look weird, can we just make it out of the red"): the
tile roof panels are gone; both roofs are open frames of the same red beams (rings, rafters, hips, ridge), so the whole pagoda is see-through.
Then: the eave brackets, corner spikes and finial came off, and a rail round the lower storey gives every bay the frame's double-stacked windows (each window its own gap).

### Clappy's footbridge after JD's "The Bridge" (owner, 2026-11-27)
RodFPV pointed at fpvwithjd's reel "THE BRIDGE PART 10" (a campus footbridge); the owner asked to make Clappy's walking bridge look like it.
Decided: keep the deck, rails and pillars exactly (the K.W.A.D. Footbridge, Rod's Rollback labels, the shared flights all depend on them) and
dress it: dark steel portal frames at both ends, a two-mast tower beside the street with two crossbeams and pointed finials, stays down to
the deck edges, pale deck panels with dark joints, fascia and railing posts. Every new piece is a trick object: portal and tower beams
over/unders, masts poles, portals and the tower openings gaps ("Through the Bridge Portal / Tower"). Open: the reel's glass section with
yellow trim and the brick abutments were left out; say if they should go in.

### Inverted Yaw Tracking: the owner's tutorial link (2026-11-27; nothing built)
Owner sent headmazta's "How To: Inverted Yaw Track" (YouTube, 4:56): "see how it's focused on tracking an object as you pass by it while
inverted?" **The video could not be watched from here** (YouTube is blocked for downloads and the cloud browser showed "Video
unavailable"); only the page text was read: the description ("an inverted yaw spin with an object at the side … which direction your yaw
input should be depending on which side of the obstacle you're going") and two comments (slow and focused on the object; a small pitch
before the roll so the quad ends level). Against our rule (half roll in, inverted yaw of ~180 / 270 / 360, pitch or roll out, some pole or
tagged obstacle within 8 m and 40 deg of the camera centre for 70 % of the yaw): **proposed** (a) judge the PASS: the quad travels past one
object and its bearing sweeps, the yaw following that sweep in direction and amount (so any amount from ~90 deg, not only 180+), which
also tells it from an Inverted Yaw Spin beside a pole; (b) yaw direction must fit the side the object is on; (c) track any solid thing
(buildings, cars, the fountain), not only poles and tagged bars; (d) allow the small pitch with the roll in; (e) grade clean by how
centred the object stays. Only two labelled moments exist (one pilot). Open: the owner's go, and ideally a few labelled flights of his own.
**Built (owner, same day: "Build it.")**: all five. Inverted Yaw Tracking is now a tracked pass: on its back, flying past one solid thing
(poles, and now cars, benches, the fountain and the like), the yaw following it so it stays centred; any yaw amount, slow tracks included;
graded by how centred the object stays. A spin on the spot, the same pass with no yaw, yawing the wrong way, a Barani's yaw over its
object and a barrel roll round a pole are not one. The two labelled moments turned out to be corrections (the old rule's calls were really
Inverted Yaw Spins): the game now calls both Inverted Yaw Spin. Numbers (1.2 m of travel, 45 deg of sweep, 35 deg off centre, 60 % of the
time) are first guesses with no confirmed real flight behind them. Open: the owner flies some and labels them.

### What else WebFPV can teach, for RaceGOW mode (owner asked, 2026-11-27; nothing built)
Read its racing code (race.js, ghost.js, raceline.js, guide.js), its RaceGOW spec file (racegow.js, which quotes RaceGOW's own published
rules), its track builder (warnings.js, passes.js, path.js) and its freestyle scoring (closecall.js, trickdetect.js). GPL-3.0: ideas only;
RaceGOW's rules are RaceGOW's public documents, read from there. Already ours: gates in order, wrong-way, laps, sectors, deltas, 30 Hz
ghosts, repeated / both-way passes, a lap estimate, the 25 real layouts; timing runs on the 1 kHz physics step, so a crossing needs no
interpolation. **Ours does not have, best first**: (1) RaceGOW's actual metric, the **fastest three consecutive laps** from the one start
gate (we keep the best single lap); (2) a **racing line to follow**: an optimised line through each opening (knots slide inside the hole,
lean off square, cost = lap time at a cornering load, a wall for touching pipe or crossing an opening out of turn), drawn as breadcrumbs;
our flow line is a straight polyline and the older layouts' own flight lines (`guide`) sit unused in the repo; (3) **RaceGOW's build
rules as "Make raceable" checks**: gates enclosed (a pipe on the floor), all gates one size, adjacent centres 27-33 in apart, ground gate
centres at 20 in or lower, a second stacked gate 42 in up, a third 69 in, 14 in from a gate centre to a pole, 36 in between poles, and
rule 7 (no flying a gate backward to shortcut); (4) **close calls** for the trick side: skims along walls and roofs, threading between two
things, under a deck, low passes, scored by clearance like a manual (a freestyle idea, not racing). **A question for the owner**: RaceGOW's
rules cut the pipe at 26.5-27.25 in (a 28 in opening); 24 in is their minimum gate size, with the whole track scaled to it. Our layouts are
built at 24 in sections (owner, 2026-11-25): so every track is at the smallest allowed scale, about 12 % smaller than the organiser's own.
**Decided (owner, same day)**: none of it; "we're doing our own thing well enough with tricks". Tracks stay at 24 in.

### Clappy Park: room round the corner trees, and no more clipping (owner, 2026-11-27)
"on the corners of clappy park, there's a light post and a cherry tree, can we space these out more? they make it hard to trippy. there's
also a lot of objects and textures clipping now creating odd visual errors." **Done**: the four lamps moved off the deck's corners onto the
inner sidewalk's corners, 4.5 m from the sakura (1.7 m before). A new check (tools/clipcheck.js) found 80 places where two faces shared a
plane in different colours, 39 thin layers with nothing to keep them on top, and 26 pieces cut by a solid; a sphere check found the six
sidewalk sakura's crowns through awnings, walls, shop windows and utility poles. All fixed for Clappy: the sidewalk sakura are a little
smaller and stand between the awnings; paint, paving, petals, shop windows and signs are drawn as decals (a depth offset that holds at any
distance: the FPV camera's 4 mm near plane made a few mm of separation flicker from ~20 m); windows that ran into balconies, the other
corner block or the HeyHey / Clappy graffiti are not drawn; the overlapping corner blocks no longer share faces. Only what is drawn changed,
except the moved lamps and sakura (colliders, poles and over/unders, so trippies there now have room). **Open**: the same check lists
flicker on Slackvegan (36), the ship (25) and others: a pass per map when wanted.

### Prop thrust in moving air, and how hard the props are to turn (owner: "Okay, now 2 and 3", 2026-11-27)
From WebFPV's plant (ideas only). **(2) Inflow, on in the game**: thrust is worked out from the rotor's own inflow (blade element and
momentum theory together) instead of a straight line in advance ratio plus an 8 % translational-lift bump. Hover is exactly as before; a
full-throttle climb is ~6 % faster, forward flight at 8 m/s gets ~10 % more lift. The logs cannot check the lift (no position), and the
roll / pitch / yaw step responses against them do not move. "Straight line (old)" stays in Advanced physics → Feel. **(3) Figure of merit,
a finding and a question**: the game's props sit at a figure of merit of 0.38 (a real whoop prop: 0.3-0.4), so as a number it looked
right. But flown with the logs' own sticks, the sim's motors spin 33 % faster than the owner's Air65s at the same throttle (50 %: 53k
against 37k rpm), the gap growing with throttle: the props are far too easy to turn. Prop grip 1.7 with a figure of merit of 0.15 (that
is the props plus the motors' own losses, about 6.8 times the prop load on an Air65) matches the rpm at every throttle within 7 %, hovers
at 29k rpm and 32 % (real 29-31k, 30-34 %), and draws 3.9 A (real 3-4 A: the battery drain factor of 2.4 would no longer be needed). The
catch: thrust to weight falls from about 5 to about 3. The one held punch in the logs reads ~2.8 on a sagging pack, but the whoop spec
the owner collected says 4.5-7. **Open, the owner's call**: make the logged load the default, or keep the punchier props? It is the
"Logged Air65 load" button in Advanced physics → Feel to fly first. The 2S presets would fall to ~2.2 with it (their motors are guesses).

### Inertia measured from the Blackbox logs (owner: "let's do 1", 2026-11-27)
**Result: the sim's roll / pitch inertia is right for the owner's quad; nothing changed in the game.** Two ways tried. (1) WebFPV's
open-loop fit (angular acceleration against the left-right / front-back difference in rpm squared, scaled by the hover): it recovers the
sim's own inertia from the sim's flights (r² 0.8-0.99), but on the real whoop logs it explains under a third of the acceleration (r²
0.03-0.27) and gives numbers 5-35x too big: noise, not inertia (ducts, the D-term fighting gyro noise, eRPM rounding; a five inch's clean
snaps are a much easier case). Dropped. (2) The closed loop: each flight flown again with the log's own sticks, rates, PIDs and
feedforward, inertia scaled 0.7-1.4 (2.5 for bum-darts), and the step response and lag compared: the owner's Air65 (choppoop 2026-11-19,
the closest match by far) fits best at x1; the other 30000KV whoop is flat from x1 to x1.4; bum-darts leans to ~x2 but the sim matches
that quad four times worse overall, which points at its EVO motor / prop numbers, not its inertia. Left in: a `tune.inertiaFeel` knob
(unused by default) and `node tools/inertiafit.js`. Next of WebFPV's list if wanted: (2) the inflow solve with (3) yaw from thrust.
A test-card log with roll and pitch snaps would sharpen this read.

### What WebFPV's physics could teach ours (owner asked, 2026-11-27; nothing built)
Read Mathew-Harvey/WebFPVSimulator's plant (src/native/plant.c). It is GPL-3.0: ideas only, no code copied. Already in ours: the DC motor
model, thrust loss with climb, a little translational lift, vortex ring state faded by edgewise speed, a wake trail the quad can fly
back into, Cheeseman-Bennett ground effect, quadratic body drag plus rotor H-drag, the gyroscopic term, pack sag, a wobble term.
**What they have that we do not, best first**: (1) **inertia fitted from Blackbox logs** (inertia over mass and arm read off full-rate
snaps; theirs came out well under their hand table) and motor lag read as rpm following its command: we have three whoop logs and
fit only delay and shake; (2) **thrust from a momentum-theory inflow solve** (one constant from the prop's pitch speed) instead of our
straight line in advance ratio: climb costs about half as much near hover, and heave damping grows with forward speed;
(3) **yaw torque tied to thrust by a figure of merit** (kq from kt; 0.30-0.40 for a 31 mm whoop prop): yaw authority stops being a free
number (ours was hand-scaled x1.8); (4) **rear rotors in the front rotors' wake** at speed, 10-25 % less thrust behind, so the
controller holds the nose with more rear motor; (5) **two-band prop-wash buffet** (30 Hz and 3 Hz, normalised so the setting is a
thrust fraction); (6) a fixed small **per-motor inflow asymmetry**; (7) **dynamic inflow** lag (a few ms, small); (8) a **slow second pack
resistance** (punch fades over a second and recovers; moot with battery life off by default); (9) "gates" scripts holding every
number inside a band with its source. Proposed order: (1), then (2)+(3) together, then (4)-(5), each checked in Feel Lab against the
logs. Open: the owner's pick.

### Clappy's street trees thinned (owner, 2026-11-27)
"a bit too crowded around the lightpoles and gives you no space to trippy with the green trees". **Done**: of the 15 new street trees,
the 8 at the plaza's corners (beside the sakura and the park lamps) and the one by the Twister slide's end are gone; six stay, mid-side,
each with room to circle. **Not changed**: the four park lamps still stand under the corner sakura's crowns (1.7 m from the trunks; the
original layout). Open: move them out to the plaza's edge if that corner still feels tight.

### Real Betaflight on one secret test whoop? (owner asked, 2026-11-27; nothing built)
Owner, after reading pilots' feel settings ("Not our game" on a full switch): could the firmware be tried on one hidden whoop? Answer:
yes: Betaflight's SITL build compiled to WebAssembly, stepped by our 1 kHz loop (our physics feed it gyro / accel and the sticks, it
hands back motor outputs) in place of `FlightController`, for one preset only, shown to the owner like Train; its flights tagged so the
tools know which controller flew them; then the same Blackbox-log comparison as Feel Lab against our controller. **The catch to decide
first**: Betaflight is GPL-3.0 and the repo has no licence, so serving the compiled firmware in the public build (even hidden) would
make the game a GPL work. Way round it: the owner builds or downloads the .wasm himself and loads it from his own disk (never in the
repo or the build). Open: which way, and whether to try it at all.

### WebFPV runs real Betaflight in WebAssembly: does ours? (owner asked, 2026-11-27; nothing built)
No: ours is a Betaflight-style flight controller written in JS (`FlightController` in sim.js): Actual and Betaflight rates, PID with
feedforward, airmode, I-term relax, gyro / D-term lowpass filters (types and dynamic cutoffs as Betaflight's), TPA, anti-gravity, thrust
linear, throttle boost, simplified-tuning sliders, angle and 3D modes, RC smoothing, and `diff all` / Blackbox-header import. Missing from
the real thing: the dynamic notch and RPM filters (the sim has no motor noise for them to remove), and every firmware detail not copied.
What we have that a firmware port does not give by itself: the physics fitted to real whoops' Blackbox logs (Feel Lab, step response).
Open: whether to try Betaflight SITL compiled to WebAssembly in place of `FlightController` (a big job: the 1 kHz loop, the detector
worker and the tests all call the JS one; it would need the same hooks and the Node tests would have to load the WASM).

### Today's K.W.A.D. Powerloop on Clappy's Footbridge never lit (owner asked, 2026-11-27)
"is today's powerloop kwad objective on clappy map working for you?" The bot's Powerloop on the Footbridge was called right (6 / 6),
but re-flying the shared Clappy flights showed pilots' Powerloops round the bridge are called on the **Footbridge Rail** 97 times and on
the Footbridge 15 (the rail's line sits over the deck, so it wins), and the letter wanted the name exactly. Not caused by the facelift
(the same before it). **Fixed**: a call on a part of the named object counts for the letter (`kwadOn`: "Footbridge Rail" and "Footbridge
Stairs" are the Footbridge). Today's set: K Yaw Spin, W Juicy Flick, A Powerloop on the Footbridge, D Maverick Loop on the Overhead Wires.

### Clappy Park: all seven refinements built, every new thing counts (owner, 2026-11-27)
"Get it all done, but make sure all of the helpers are added for the changes. we still want all the tricks/gaps to count." **Built**:
the shade lifted (sky fill 0.9 -> 1.2, warmer ground bounce, a clear blue haze instead of the tan one); kerbs, the inner sidewalk, a
broken centre line and zebra crossings at the four stairs, manholes; pavers with a border over the plaza, rubber pads and sand under
the play pieces, a fountain with four flower planters round it; three pinks in the sakura, fallen petals under each and petals drifting
down; lit shop windows with a glass door, eight shop signs (not over the murals), white valances on the awnings; clouds and a city of
low blocks and towers round the block (outside the map's edge walls); street trees, benches with backs and bins, two more bike racks, a
bus stop, five parked cars. **Helpers**: street trees, the fountain column and the bus-stop sign are poles; tree crowns, the fountain bowl,
bike rails and the shelter roof are over/unders; the shelter is a gap; benches and cars get low gaps from the Surveyor (legs at the ends
on purpose). The bot's Powerloop / Matty / Split S are called on all of them, a straight flight through the shelter, under a car and
under a bench is logged as a gap. **Nothing old changed**: every over/under line, gap and pole on the map is identical (compared object
by object with the previous build), the new gaps are all clear (tools/gapcheck.js), nothing new floats, K.W.A.D. objects unchanged.
Paint on the plaza deck has to be a thin drawn box: ground paint (zones) never showed on the deck.

### Clappy Park: 5 % brighter, and refinements proposed (owner, 2026-11-27)
"clappy park is a little dark, can we brighten it by about 5%? what visual refinements could we make to the map?" **Done**: the sky
fill and sun 5 % brighter on Clappy only. **Proposed, not built** (from four check views): lift the shadows themselves (the shade is
near-black because the sky fill is low), road paint and crosswalks, a paved plaza with planters, petals and variety in the sakura,
storefronts and more facade detail, clouds and a distant skyline. Open: which of these to do.

### The owner's answers on the waiting list, and Power Roll vs Rubik's Cube (2026-11-27)
"Ready to build, 1, 2 and 6. waiting: 1: 2s is good. pay more the longer it lasts, yes. yes to glow option. box truck, yup!"
- **Decided / built**: a knock between tricks now waits 2 s before it ends the streak; INVERTED pays more the longer it lasts (200, then
  50 more each second, capped at 1000 a second: Claude's numbers, say if wrong); an Options switch for the K.W.A.D. glow; gap call-outs
  read as places on every map.
- **Read as**: "box truck, yup" = the box truck and trailer stay over/unders (nothing changed); "yes" on INVERTED = pay more, not the
  streak on it (left off). Say if either was meant the other way. Back-to-back tricks still build the streak (not answered).
- **Power Roll vs Rubik's Cube** (owner: "the difference … is an over under object, and a power roll is more of a loop motion, with a roll
  at the top. can we help our helpers better distinguish?"). Built both ways: the detector reads a Power Roll from one pitch loop with
  the roll at the top round an object (his 4 labelled ones were called Immelmann + Split S or Rubik's Cube; now all 4 are Power Rolls),
  and the people judging calls get a short "how to tell them apart" note for that pair and five other look-alike pairs.
- **Settled**: the one Immelmann he confirmed with the same shape was a slip (owner: "due to how the labeling works, segments of
  tricks can kinda join together. Disregard that example."). Power Roll stays as built. The hint wording for the other pairs is Claude's from the book: edit freely.
- **Looked at, not changed**: Flip vs Powerloop on bars: the remaining Powerloop labels read as Flip are a bump, a crash and a loop through
  a race gate that never crossed its top bar; the Flips read as Powerloop are open-air 315-340 deg backward flips while moving, which the
  open-loop rule takes for small loops. Telling those apart needs a study of loop size and climb on confirmed open loops: next round.

### K.W.A.D. marker and list (owner, 2026-11-27)
"remove the column from the sky on kwad, and make the marker about 10% more transparent"; the list under the K W A D letters should
show in game "like it did before" (not clickable). **Done**: no beam; outline, fill and letter 10 % fainter; the list stays up for the
whole flight instead of fading after 9 s (and 4.5 s after each letter), still hidden while racing.

### Review queue rows: who labelled it, not how many labelled the trick elsewhere
The owner: the row should not say "6 other pilots have labelled this trick", "as that's kinda irrelevant to the person clicking on it,
what it should show, is if someone else labelled it, and what they labelled it as." **Done**: that sentence is gone (the count still
moves such rows up the queue, unseen); each label at the moment reads "RodFPV labelled it Trippy Spin" or "RodFPV said it was not a
trick"; with none, "nobody has labelled this moment yet".

## 2026-11-26

- **K.W.A.D. objects glow** (mistawintaz: "had too much trouble finding the cable tray"; owner: "Yup!"). Only the A / D objects of the
  day, only while their letter is open: an outline box, a light beam and the letter over it, gone once taken. Decided: shown through walls
  faintly (finding it is the point). Open: an Options switch to turn it off, if pilots find it too much.

### Battery life off means no battery; brownouts on a full pack; the water tower; clickable K.W.A.D. tricks
- **Battery** (mistawintaz: "on the mob 7 75mm, I was getting brown outs from just pushing the throttle to 100"; owner: "ensure battery
  sim is removed, as well as the UI elements when disabled"). Found: the brownout check ran even with battery life off, and the sag was
  unstable at full throttle (it was fed the current x the 2.4 drain factor, raw every step). **Decided / built**: off = a full pack that
  never sags, drains or browns out, and no battery on the OSD (RaceGOW shows only BUMP; B does nothing). On = the sag follows the motor
  model's own current, smoothed over 5 ms; no brownout on a full pack at full throttle on any preset tried.
- **Consequence**: with battery life off, full throttle no longer sags, so punch-outs are a little stronger than before for everyone.
- **Water tower** (owner: "invisible collision"): the tank's collider stuck out 1.6 m above the roof and under the floor; now it matches
  what is drawn.
- **K.W.A.D. tricks** (Toasty: click a trick in "Today's KWAD" for a definition or the Tricktionary): built on the pause menu and the daily
  board; the in-flight list stays as it is (it fades on its own and the mouse is not used while flying).
- **Open**: mistawintaz also asked (screenshot, not yet decided by the owner) to make the day's K.W.A.D. objects glow: he could not find
  the "Cable Tray" in the warehouse.

## 2026-11-25

### INVERTED: a 3D-mode-only trick (owner, 2026-11-25)
"I want to add in a 3d mode only trick, it's for time spent inverted, every 1 second spent inverted while 3d is called INVERTED, and
ticks 200 per second inverted without bumps or crash. no repeat penalty."
- **Built**: in 3D mode, every full second upside-down in the air scores 200, counting up in one combo entry, its own line on the score
  sheet like gaps (so no streak, no repeat or back-to-back penalty, and the TPW trick score is unchanged).
- **Claude's calls, say if wrong**: "inverted" = within about 45 deg of flat on its back; ANY touch ends the stretch, not only a hard
  bump (so sitting upside-down on the ground earns nothing); the seconds already scored are kept when it ends; the streak multiplier
  does not apply; it is not sent as a call for review (the tools would have nothing to re-fly it against).
- **Open**: should a long stretch pay more per second (it is flat 200 now)? Should the streak apply to it?

### Scoring follows the official rules text (owner, 2026-11-25: "1. yes. 2, 2x. 3. it should not. 4. sounds good! put that under training!")
- **Decided**: bring the six differences in line with the text. The streak cap is x2. A repeat that pays 0 % does not build the streak.
  A "How scoring works" page goes under Training.
- **Built**: streak grows by base value / 10000 up to x2; a bump (during a trick, just after it, or between tricks), a failed trick
  and a crash end it; a bumped trick also banks the combo; Trick of the Week 200 / 200 / 150 / 100 / 0 %. The page is in the game's
  own words, credited to Tyrantt, linking to his rules page.
- **Claude's calls, say if wrong**: back-to-back tricks DO build the streak (the text says base value; only the 0 % repeat was ruled
  out); a bumped trick is still paid at the streak it had; a knock "between tricks" waits 1.5 s so that taps, wall rides, slides,
  perches and wall sticks (tricks that are a touch) do not end the streak; soft touches (under the bump threshold) never do.
- **Left as it was**: the same-obstacle reduction and the obstacle-switch bonus from the spreadsheet (not in the pasted text).
- **Consequence**: board scores posted before today were made under the old rules; today's board mixes both until UTC midnight.
- **Not flown by hand**: the between-tricks bump was checked in the score keeper's tests and by loading the game, not by flying into things.

### The official scoring rules against the game's ScoreKeeper (owner, 2026-11-25; nothing changed yet)
The owner pasted the official Pro Whooper rules text (streak bonus, K.W.A.D., repeat reduction, back-to-back, subpar execution, bumps,
failing) and said Tyrantt agreed to the game using them. Compared with `ScoreKeeper` (built from the calculator spreadsheet):
- **Same**: K.W.A.D. 250 a letter + 2000; repeats 100 / 75 / 50 / 0 %; back-to-back halving, compounding; sloppy -35 %; a bump's 50 %;
  a failed trick scores nothing and does not count as a repeat.
- **Different**: (1) Trick of the Week: rules 200 / 200 / 150 / 100 / 0 %, game 200 / 150 / 100 / 0 (one 200 short). (2) Streak cap:
  rules "maxes out at 200 %", game has none. (3) A bump: rules end the streak (and the combo), game halves the streak bonus (the
  spreadsheet's way) and the combo runs on. (4) A bump between tricks: rules end the streak, game does nothing. (5) A failed trick:
  rules break the streak, game leaves it. (6) Streak growth: rules add the trick's BASE value / 10000, game adds the value after
  execution, repeat and back-to-back reductions (and nothing for a back-to-back or 0 % repeat).
- **In the game, not in the pasted text**: the same-obstacle reduction and the obstacle-switch bonus (from the spreadsheet); and our
  own extra lines (gaps, INFINITY LOOPS / BIG BEN, community tricks), kept apart from the trick score.
- **Open (owner)**: bring the six in line with the text (it changes board scores from that day)? Is the cap +200 % (x3) or x2? Does a
  0 % repeat still build the streak? Also show the rules text in the game (a "How scoring works" page, credited)?

### Tyrantt's blessing, and links to prowhooper.com (owner, 2026-11-25)
Tyrantt (Discord, today): "totally cool with the idea, especially since it's free for everyone". For credit he suggested a link in the
menu to the Tricktionary, and offered to tag the tricks the game uses on his site, linking to a page of the tricks available in the game.
**Built**: a credit line with the link on the main menu; in the Tricktionary a link in the note, on each category heading, and
"↗ prowhooper.com" by every trick that is on the site (93 of 105; our own extras have none).
**Done the same day**: every trick links to its own page (all 93 addresses read from the site's All Tricks page; the names match
the game's one for one). **Open**: (2) Tyrantt's side: a page on our end that
lists every trick the game detects, for his tags to link to (the Tricktionary screen has no address of its own yet: a
`#tricks` / `#trick=<name>` link into the game would do it).

### Review queue: say who labelled what; a search box in the Tricktionary
The owner, looking at a queue row ("the game was very unsure (35 %); 2 other pilots have labelled Double Rolling Trippy Spin"): "can we
make it so that we can see what other people have labelled the trick as? the text is confusing, cos i know that person didn't label it".
The line meant "two other pilots have labelled that trick somewhere, on other flights" (the reason the row ranks higher), not at this
moment. **Decided / built**: every queue row now says what the game called, what was labelled AT that moment and by whom
("labelled here: RodFPV: Trippy Spin", or "nobody has labelled this moment yet"), and the ranking note reads "N other pilots have
labelled this trick on other flights" (`saidAt` / `hereTxt` in `deskQueue`, dropoff.js; `q.said`, `q.isVote`). Votes read "counts in
full once three people agree" (the rule since 2026-11-20; the row still said "a second pilot").
"can we make the tricktionary searchable? just a lil search box in the corner that narrows down as you type": **built** (`#tSearch`,
`trickFilter` in menus.js): matches name, category or difficulty, every word typed; empty categories hide; Esc clears.
**Open**: showing the other pilots' labels inside the review player itself (on the timeline) for moments the game DID call; today
only moments with no game call show them there ("PILOTS SAY").

### Double Rolling Trippy Spin: the owner's video against the rule (2026-11-25; nothing changed)
The owner sent a 14 s FPV clip of his own a Double Rolling Trippy Spin round a big conifer, camera at 30 deg: "see how it rolls while
within a trippy spin while still keeping the object at the top of the screen?" Measured from the video (tools/gif_rotation.py, 30 fps,
the 4:3 picture, 150 deg lens assumed): the camera looks up the trunk the whole time and the picture turns round the view of the tree
steadily one way, ~3180 deg in 13.8 s (~8.8 turns, ~230 deg/s, no pauses); all axes together ~265 deg/s, close to the Tricktionary demo
(~1540 deg in ~5.5 s). The ground shows only about three times (the start, ~3.5-4 s, ~9.6-10.2 s). Orbit laps cannot be counted from
the camera alone (the clip has no position).
- **The game's rule** (`orbitKind` in sim.js): a trippy round a pole whose body roll is 300 deg or more a lap AND that passes upright <->
  upside-down at least 0.75 times a lap ("barrel-rolls through upright every lap"). His flight rolls round the line to the tree, which
  barely brings the quad upright (3 times in 14 s), so the game would most likely call it a plain Trippy Spin.
- **The game's DRT calls in the shared data**: of 9 decided labels, 2 confirm a call; the owner rejected 5 calls on 2026-11-24/25 (they
  were a Split S, a Flip, a Matty Flip and two non-tricks): the "through upright" test catches other tricks that flip over near a pole.
- **Proposed (not built, the owner's call)**: read DRT as a trippy (pose, object at the top) whose picture spins round the line to the
  object faster than the orbit alone would turn it: extra turn about that line per lap, measured from attitude and position, with no
  need to pass upright. Open: how much extra counts ("double": one extra turn a lap?), and a sim flight or Blackbox log of it to set it.

### Double Rolling Trippy Spin: built (owner, 2026-11-25: "Do it up!")
- **Built**: DRT = a trippy whose body roll is at least 1.8x its sweep round the pole; no upright test. The lap is kept alive while
  rolling (longer before "stopped", up to 150 deg back). A trippy that turns into rolling is banked as a Trippy Spin and the rolling
  is called on its own, even when it barely goes round; its laps then count its rolling at two rolls a lap.
- **Result on his run**: the 10 s DRT and the trippy-then-DRT are called right, the Flip near the Cedar is no longer a DRT, the plain
  trippies stay Trippy Spins, the false Roll inside the DRT is gone. Over all 30 shared flights with trippy labels: DRT 1 -> 3 of 7,
  rejected DRT calls 2 -> 0, Trippy Spin 31 -> 32 of 34. Not caught: his two short ones that ended in a bump / crash.
- **Open**: 1.8x is set from one pilot; the laps of a rolling-in-place DRT (roll / 2) are a guess at "double". Watch other pilots' calls.

### Double Rolling Trippy Spin: the owner's labelled run (2026-11-25; nothing changed yet)
The owner flew a run on Moose (camera 30 deg) and labelled 4 Double Rolling Trippy Spins (two with bumps, one a crash) next to 3 plain
Trippy Spins, round the Hemlock and Cedar by the playground. Re-flown through the detector (the orbit state of the pole, every 0.5 s):
- **Body roll per degree of orbit separates them**: plain trippies 0.6-0.9 (about one roll a lap, which any trippy has); the labelled
  DRTs 2.6-3.4 (the rolling outruns the orbit about three times). One DRT stretch rolled ~195 deg while the orbit moved 26 deg.
- **The quad never goes upside-down in a DRT** (up.y stays above -0.11), so the rule's "passes upright <-> inverted every lap" never
  fires: the game called them Trippy Spin, Roll, Stall 360 Rewind, Half Matty. The one DRT the game called in this run was on a Flip.
- **The orbit tracker loses the lap while the quad rolls**: the swept angle resets (or jumps to the Cedar next door) every 2-3 s inside a
  DRT, so laps there come out short.
- Agrees with the video measured the same morning: the rolling is round the line to the tree, not a barrel roll through upright.
- **Proposed**: DRT = a trippy (pose, wonky nips) round a pole with body roll at least ~2x the orbit's sweep, no upright test; keep
  the orbit alive through the rolling (do not reset it while the pole stays the one in view). The owner's call.

### RaceGOW track cards: fewer buttons (owner, 2026-11-25)
"Can we remove Race/Edit/Copy Code/Export from the layout menu in racegow?", then, asked whether Race should go too: "Keep race, remove
edit." **Done**: the track cards show Race, Leaderboard, Share and Delete (Save a copy on other pilots' tracks). Edit, Copy code and
Export are gone from the cards; the editor itself and its own export are unchanged. **Open**: with Edit gone a built-in track can only
be changed from inside the editor (New track, or a track already open there): say if a track should open in the editor some other way.

### RaceGOW: the importer and routes as steps (owner, 2026-11-25: "24 inches. Correct, that's fine. Yup, full credit. Let's do 1 and 2.")
- **Decided**: every layout is in 24 in sections (the file's 30 in mark on four RaceGOW 6 tracks is wrong); the 21 laps the owner has not
  clicked through ship as the file has them; designers are credited by name on the track.
- **Built**: all 25 are built-in tracks (26 with Track 8), each in an empty room sized round it. A route is now a list of passes: the
  same opening can be in a lap any number of times, and either way; an opening can be several rectangles (an L round a frame). The
  editor's route list works per pass (other way, again, take out, up, down).
- **How it was checked**: each of the 25 is flown pass by pass by a test that works out where every pass is from the file by its own
  arithmetic; pipes are checked against the file end by end; the track list and the editor's route list were tried in a browser. Not
  raced by hand.
- **Open**: the picker's tools in the editor (3), the flight lines (4), design norms (5). The track cards still say "gates" for passes.
  Track 8's ids are random per pilot, so its board key differs between pilots (the 25 do not have this): fix when boards matter.

### RaceGOW: what the 25 real layouts and the Route Picker teach (owner asked, 2026-11-25; nothing built)
The owner sent a file of 25 real RaceGOW layouts (RaceGOW 1 #1-10, 2 #1-4 and #6, 3 #1-5, 6 #1-5: pipes on a section grid, the lap as
ordered passes, a flight line for the older ones) and the Route Picker page he used to correct laps by clicking openings.
- **Measured**: 502 passes over 426 different openings; 9-31 passes a lap (about 20); about 20 sections of pipe a track; footprints up
  to 4 x 3 sections, mostly 2-3 tall. A third of the passes are above the first row; 74 are bigger than one square; 10 are shaped
  (6 of them L-shapes round a frame); 51 openings are flown both ways in one lap; 76 passes re-use an opening.
- **What the game's mode cannot do today**: a route lists each element once, so an opening flown twice needs a duplicate checkpoint
  (the Track 8 sample does that by hand); checkpoints are one rectangle (the race code already takes several polygons, the editor
  cannot make them); a lap is built by placing checkpoint blocks, not by clicking the openings the pipes make; one sample track.
- **Proposed, in order**: (1) an importer from this format, all 25 as built-in tracks; (2) routes as steps (opening + way), repeats
  allowed; (3) the picker's Pipes / Lap / Squares modes inside the track editor; (4) the flight lines as the racing line (guide,
  ghost, a check on the lap-time estimate); (5) design norms from the 25 for "Make raceable" and a random-track maker.
- **Open (owner)**: which to build first; the file says 24 in sections overall but 30 in on four RaceGOW 6 tracks: which is right;
  only the four RaceGOW 6 laps in the picker are hand-checked, the other 21 need his eye; whether the designers' names may be shown.

## 2026-11-21

### Audit of everything outstanding
The owner asked for an audit so nothing discussed is lost. 27 open items were found across docs/TODO.md, CLAUDE.md, the project's
roadmap doc and the conversation; the one that had dropped out of sight was daily K.W.A.D. They are now one ordered list in
docs/TODO.md (Now / Next / Later / Watching / Waiting on the owner). Decision: keep this design log from now on.

### Train mode: the presentation pass
Source: a no-talking Barani tutorial the owner likes (the trick first at full speed; the radio filling the screen with the flight
small between the gimbals; one short caption per step, a little early; arrows only on the stick that moves; slow motion; then
examples; the last step is "connect it to any trick"), and how other sims teach (FS One / SeligSIM: the aircraft, a moving
transmitter display, narration, slow motion, pause; RealFlight: lessons with rewards). The owner: take the presentation and the
flow, never how a 5 inch flies.
Nine items were listed; the owner asked to start with the three small ones and then the two bigger ones. Built the same day:
- **Intro** before the first try of a trick: the trick twice at full speed with nothing on screen, then once at x0.4 with the sticks
  big and the cues, then "your turn". Only the trick itself is played (from 1.2 s before the first step to 1.4 s after the last).
  Skippable; "Intro" in the panel plays it again, Shift-click turns it off for new tricks. Once per trick while the page is open.
- **Cues**: one short imperative per step. Hand-written for 15 common tricks, made from the rule (and the bot's throttle) for the
  rest. Shown as a caption while that step is the one to fly, as the headline of the pause card, and in the player half a second
  before the step. Wording is a draft for the owner to edit.
- **Arrows**: in Show me an arrow is drawn only for a stick pushed a quarter or more, and the throttle gauge only while the throttle
  is moving.
- **Sticks big / FPV small**: a view of the player (B). The game's own picture is only resized by CSS, nothing is drawn over it.
- **Scrubbable player**: a bar with a mark per step (click or drag), back / on half a second, pause, x0.25 / x0.5 / x1; a click on a
  step jumps to it.
- Show me (and so the intro) now flies the **Big Square** for the loop tricks, where the pilot will fly them.
Left open: the Examples stage, "connect it" as the last try, stick modes 1 / 3 / 4, the ladder. Whether the intro should play before
every trick by default (it does) or only on request is the owner's call after flying it.

### The Review queue for every pilot
The owner: "can we consider moving the review queue for everyone to access? it makes sense." Built with a public, read-only relay
route. First build served only flights whose pilot had opted in (Claude's addition, because pilots had agreed to share "with the
project"); a second pilot then saw an empty queue. The owner: "drop it. the review queue only shows brief moments in flights
anyways." Decision: every shared flight of the last 7 days is reviewable; a pilot can opt out with a checkbox in Options; the
first-start prompt says so. Other pilots' verdicts count as ordinary votes, pooled three deep.

### Open-air Split-S
Five confirmed Split-S labels had no object under them. By the book a Split-S needs one. The owner: it counts. Built as an open-air
reading (half roll, nose-up pull, out forward the other way at least 1 m lower), like open loops and Mattys.

### The learned classifier
Retrained on the game's own call windows; a clean roll now scores 40-47 % (14 % before), the benchmark does not move with it voting.
The owner: hold off another week or so. It stays off; revisit after 2026-11-28 with a like-for-like comparison against the library.

### Bump grades and the crash grade
Pilots graded "bump" where the game said clean. Cause: knocks just after the move or just after the call. Decision: a hard knock on
the way out, up to 0.6 s after the call, makes it a bump. Earlier the same day the owner chose "crash" over "incomplete" as the
fourth grade ("pretty crashy bumps, where you shouldn't get any points"); "incomplete" waits.

### Training Room data, big objects
The owner: nothing from training flights is kept ("that mode still needs a lot of work"); loops and trippy spins are taught on large
objects (a 10 m square, a 12 m pole).

### Show me: calmer sticks, step buttons (2026-11-21)
Owner, after trying the presentation pass: "it looks good, but the sticks look a bit shaky on screen, can we filter that a bit? and
there be next and back buttons arrows for each step?"
- **Why they shook**: the bot's sticks are worked back from its flight sample by sample (its PID chasing a scripted path), so they
  carry jitter no thumb makes. **Decided**: smooth only what is drawn (radio, arrows, small stick view) with a bell-weighted average,
  0.07 s (`DEMO_SMOOTH`); the step text ("the bot used…") and everything the judge reads keep the raw sticks. A real snap still
  reads as a snap. Open: the amount is a guess from screenshots; the owner says more or less after watching it.
- **Step buttons**: ◂ Step / Step ▸ next to the half-second arrows (Shift+← / Shift+→ or , / .). They land where that step's cue
  comes up (half a second before it, or just after the step before has finished when two overlap); Back first returns to the start
  of the step playing, then to the one before. Steps the bot's flight did not show (no time) are skipped.

### Train: the start that would not go, cues in the slow pass, clean examples, wording (2026-11-21)
The owner's first go with the presentation pass:
- "once i hit this point, it would not proceed": the rolling start with the throttle chip ticked. Cause: his radio's arm switch was
  off; the room arms the quad at the start (his rule: "always start in the air armed") but the switch disarmed it again a frame
  later, and the release waited for an armed quad. **Decided**: in the Training Room an arm switch that is off is ignored; only
  flicking it off disarms. Not tested with a real radio here.
- "this text should also show on the first phase, where it demos the trick in slow motion": the cue only came up half a second
  before its step, so a quick trick's slow pass ran mostly bare. Now the slow pass always has a cue up, from its first moment.
- "can we have no trick examples in the tricktionary collide with an object or obstacle in the training room?": shown flights are
  drawn along a path and nothing stopped them passing through things. Now a flight is only shown if it stays 9 cm clear of every
  collider and the floor; otherwise the next candidate (another library example, another seed of the script) is used.
- "don't tell people to let the stick go": cues now say "stop it as the horizon comes level" / "stop it there". Open: the owner may
  want different words for the stop; the 15 hand-written cues are still drafts.

### More Warehouse: the detail pass and the moving conveyor (2026-11-21)
The owner: "lets do the more warehouse pass, don't forget all the checks for gaps and over/unders."
- **The belt has to carry the quad**, so it is physics, not a picture: a surface may have a velocity and contact is worked out against
  it. 1.2 m/s east. Left open: parcels riding the belt (they would need to move and collide; not built).
- **Detail is trim, trick objects are named**: scatter never becomes an over/under by accident (it is marked so the Surveyor skips
  it); what is meant to be flown round was added on purpose and tested with the bot: two hanging signs, a cable tray, the yard gate.
- **The checks found old faults**, fixed in the same pass: the Office Window was painted on a solid wall, four rack bays had crates in
  them, the lights hung from nothing. Gaps 4/22 clear before, 25/25 after; floating groups 19 before, 0 after.
- Left as it is: the box truck and the trailer count as over/unders, but the bot's own loop clips them (a real loop there is bigger);
  the four floor-standing containers have no "under". Say if the vehicles should count only as gaps.

### Disarm tricks (2026-11-21)
The owner: "let's also build out disarm tricks, i forgot another disarm trick, the disarm spin. same thing as a loop with the dead
motion, it's just a flatspin while upright. there's an upside down version, call it, 'dead pirate spin'".
- **Five tricks**: Disarm Flip, Disarm Roll, Disarm Spin (flat, upright), Dead Pirate Spin (flat, upside-down), Disarm Loop (a loop
  whose top is flown with the motors off). All need a re-arm in the air and 0.6 s flown clear; a landing with the motors off is nothing.
- **One call per move**: a rotation carried dead is the disarm trick's, never also a Flip / Roll / Yaw Spin / Powerloop.
- **The sim could not do them**: with the motors off a flip stopped in a quarter turn, because the rotational drag had been set for
  powered flight. Decided: a disarmed quad in the air feels a tenth of it (a slider in Advanced physics). A guess, not a measurement.
- **Open, the owner's to set**: the points (placeholders 200 / 200 / 200 / 350 / 400), how much rotation has to be dead (300 of 360
  for flip, roll and spin; 120 for the loop's top), whether doubles count for more, and the spin drag after trying real ones.
- Found on the way: a hover with the motors cut for a moment was being called a Perch. Fixed.

### Invert Rewind: the example and the definition (2026-11-21)
The owner: "the example for the inverted rewind has a roll in it at the end. it should not. inverted rewind is just a 180 pitch to
inverted, a wait (if that), then a pitch back to upright."
- **Decided**: Train's steps, cues and the shown flight are pitch: half a flip in, an optional short wait, the flip back. A real
  pilot's flight is only used as the example when it holds the trick and nothing else.
- **Open**: the TPW book says "a 180 roll or flip", and the game still calls an Invert Rewind for the roll version. Should the roll
  version stop counting? Not changed without the owner's say (scoring follows the book).

### Train hidden from most pilots (2026-11-21)
The owner: "hide the training mode for anyone but heyheykoolaid, rodfpv and autismo". Done by pilot name, like the Tricktionary's
watch button. It comes back for everyone when the owner says the mode is ready.

### Train: examples, connect it, stick modes, the ladder (2026-11-21)
The owner picked the rest of the presentation pass ("4. for sure. spent extra time getting it right").
- **Examples** come after the slow pass and before the pilot's turn: up to three other flights of the trick, each once at full speed,
  with nothing on screen but who flew it and where. Real pilots' confirmed flights first, a different pilot each where there are
  several, then the bot's on other objects. The intro already showed one flight; the examples are never that one again.
- **What may be shown as an example**: the game calls it in the room, no other trick is called in it, it touches nothing. Unlike THE
  example of the intro it may turn further on the trick's own axes (a real loop comes in pieces); never on another axis. A pilot's
  flight that touches something is tried once more on the next object before it is dropped. Why: with the intro's strict rule almost
  no real flight passed, and the stage would have been the bot three times.
- **Connect it** is a fifth try: the trick and any DIFFERENT trick called within 3 s of each other, either order. The game's own calls
  decide; there is no "was it really one?" here (nothing from the room is kept anyway). Q still says "I did it".
- **The ladder**: three rungs per trick, walked (a step-by-step try), landed (a live try), learned (connected). A rung is never lost.
  The Tricktionary shows the rung by each trick and a box on top: how many are learned and the next four to train, easiest first by
  the book's difficulty, ones already started first. Kept in the browser only: it is progress, not flight data, and nothing from the
  Training Room is shared.
- **Stick modes 1-4** change how sticks are DRAWN everywhere (Train's big radio, the small stick view while flying and in every
  player) and the words "left stick / right stick" in Show me. They do not remap the radio. Set in the sticks-big view or in Controls.
  The yaw cue now says "keep pitch and roll still" instead of naming a stick.
- **Open**: three examples or more; whether 3 s is the right gap for "connected"; the ladder's order; whether learned should need a
  clean grade on the live try.

### Daily K.W.A.D. (built 2026-11-21; agreed 2026-11-20)
The owner: "do 1!" (four daily tricks per map, the same for everyone, K and W easy and anywhere, A and D on a named object, 250 a
letter + 2000 for all four).
- **Decided**: the set comes from the UTC day and the map alone, so nothing has to be served: every pilot's game works out the same
  four, and the board can show any map's set. K is one of four basics, W a step up; A is Powerloop / Matty Flip / Split-S on a named
  object, D a harder obstacle trick on a different object.
- **Only what the game calls reliably**: open-air tricks the bot's flights are called on 100 %; objects are in only when the bot's
  flight of every pool trick is called on that object, three seeds of three (28 objects over 7 maps). Clappy Bars and the Murderdome's
  chain gates fell out (the call names another object there).
- **The book's fixed four** (Half Matty, Wall Tap, Trippy Switch, Barani) no longer give letters on maps with a daily set. They stay
  on the hidden maps and in the tests. The bonus amounts are the calculator's, unchanged.
- **Where it shows**: a list under the letters at the start of a flight and after each letter, the pause menu, each map's slide on
  the board. Not the main menu: it was there in the first build and the owner took it off the same evening ("i don't like kwad
  being on the main screen"). The board cannot mark who got all four (it only reads file names); the run's sheet shows the K.W.A.D. bonus.
- **Open**: whether Free Fly should count letters too (it does, like every score); whether the pools are the right tricks and the
  right difficulty; whether a posted run should carry its letters so the board can show a K.W.A.D. mark (needs a relay change).


### Rubik's Cube vs the stall / eject readings (weekly community run, 2026-11-22)
From the labels: 20 decided Rubik's Cube labels (MoPenguinz most, RodFPV, tcmore, WonkyFPV), only 2 found. Ten were corrections of a
360 Stall Rewind call (MoPenguinz, RodFPV), three of an Eject Roll (RodFPV, tcmore); 360 Stall Rewind has never been confirmed by
anyone. The demo GIF is flip 180, roll 360, flip 180.
- **Decided (by the run, for the owner to approve in the PR)**: a context trick read only from the motion around the rotation (a
  stall, a climb before it: no touch, no pass) never takes part of a longer trick's rotations (`SOFT_CTX`, `coversToks` in `better`):
  the half flip in is what looked like the stall or the climb. Taps keep their priority (a touch is real evidence), and so does
  Stellar Eject Roll (its whole pattern is the climb, the roll and the flip back).
- **Decided**: a second, looser Rubik's pattern `Pa180 R*~360 Pa~180`: pilots' rolls ran 420-440° and the flip out read 105-140°
  (slow ends fall under the token threshold), like the Inverted Yaw Spin's loose half flips.
- **Effect** (66 flights with these tricks re-flown): Rubik's Cube labels found 2 → 8 of 20, rejected 360 Stall Rewind calls still made
  11 → 7 of 12, no confirmed label lost; Rubik's calls 59 → 116, the new ones nearly all in MoPenguinz's Rubik's practice runs where
  the game said 360 Stall Rewind or nothing. Bench 96.7 % and stress unchanged.
- **Open**: the rest of the missed ones have the roll split between roll and yaw (camera tilt) or a yaw in the middle; an attitude
  witness (upright → inverted, a turn while inverted, upright again by pitch) would find them. Whether 360 Stall Rewind / Eject Roll
  should need more than they do (neither has a confirmed real example yet).
- **Knowledge bot**: with five pilots' Powerloops in the library, the round-robin gave motion to a 0.08-weight example (an unconfirmed
  keep) and Judge the Bot re-flew it as an Anti Matty. Motion now goes only to examples at least a quarter as well attested as the
  trick's best one.

### Trick challenges (owner, 2026-11-23)
The owner, on the to-do item "trick challenges and the trick board": build it now.
- **Decided**: a pilot names a new trick in SKITTLES mode, posts that stretch of their run as a challenge; other pilots watch it and
  try it; a try passes when the game's signature match (the trick library's `libDist`) puts their move close to the original. **Two
  pilots other than the creator** passing confirms it ("2 (right now)").
- **Decided**: once confirmed it is **live at default points** (200) straight away: the game recognises it in every flight where no
  book trick was called, and scores it on its own line (like gap points and K.W.A.D.), so the TPW trick score stays the calculator's.
  The owner can change its points later.
- **Decided**: bad names are stopped by a **word list** (catching l33t-speak, spacing and repeated letters) in the game and again on the
  relay, for the trick's name and the pilot's; the owner can **hide or rename** any challenge from the trick board with the owner key.
- **Decided**: before posting, the game checks whether it **looks like an existing trick** (what the rules called in that stretch, the
  library's nearest trick, and the other challenges) and says so; posting anyway is the pilot's choice, the board shows the look-alike.
- **Open**: whether confirmed challenges should also go into the trick library as examples (so the knowledge bot can fly them);
  whether 2 stays the number as more pilots join; whether tries should be checked again on the relay (today the game's own match is
  trusted, like board scores; every try carries its clip, so the tools can re-check).

### Trick challenges: the number, and the library (owner, 2026-11-23)
- **Decided**: confirmation stays at **2** pilots other than the maker.
- **Decided**: confirmed challenges **go into the trick library** ("if they're tricks, they're tricks"): tools/library.js reads the data
  repo's challenge files with the relay's own board rule and adds each confirmed, unhidden one as a custom trick: the maker's move and
  every passing try, one voice each, under the owner's name for it if renamed, pilots as anonymous numbers. So the Watcher's library
  vote and the maybe calls know them too. The live call ignores the trick's own library examples when checking that the move is not
  nearer a trick the game already knows, and no maybe is said for a move a community trick already called. The weekly run picks them up.

### Trippy Spin: what the Infinity Loops masterclass teaches (owner sent the video, 2026-11-23)
"How Do You Trippy Spin? The Masterclass" (Infinity Loops, ~27 min; watched from frames and a rough offline transcript, so wording is
approximate). Nothing built yet: proposals for the owner to pick from.
- **What it says**: a trippy spin is an inverted orbit: nose away from the object, camera looking UP at its top, the object held top-centre
  of the picture. Roll and yaw sticks are pushed OPPOSITE ways (an ordinary orbit: the same way). **Pitch sets height, throttle sets how
  fast and how tight the orbit is** (more throttle does not climb; too much throws the orbit into an oval). Entries, easiest first: the
  Cradle (already the start of the motion), a stall (nose up, roll in as it drops), then a Matty or a perch drop into it. Camera tilt
  does not matter (shown at 15° and 0°). Whoops are fine for it. Variations: the switchback (over-rotate, sling back: the best drill for
  both directions), the rolling trippy, the building-corner climb (quarter turns each way, pitch to climb), the open-air one (round the
  sun, inside a ring). "Locked in" = the object never leaves the top of the screen.
- **For recognition (proposed)**: (1) a stick witness for trippies in the Watcher: roll and yaw opposed for most of the lap (an orbit has
  them together), a soft vote; (2) a "locked in" measure (share of the lap with the object top-centre) to grade clean / sloppy instead of
  only gating; (3) check our 8 missed Trippy Spin labels against his entries (stall and Matty entries, slow low-throttle laps, low camera
  tilt leaning far back) and against the pose gate; (4) the variations we do not call: the corner climb (quarter-turn switchbacks, never
  a full lap) and whether a one-lap trippy / switchback should count (pilots already label "Trippy Spin x1").
- **For Train (proposed)**: teach it as his ladder: Cradle, then Cradle held into one lap, then two laps, then the switchback; cues from
  his words ("sticks apart", "pitch for height, not throttle", "keep it at the top of the screen"); a live top-centre target and a
  stick-pair hint in the pauses; a height drill (hold the lap, climb and sink with pitch only). The Big Pole station is there already.
- **Open**: which of these to build, and in what order.

### Trippy Spin: both built, and the stick position is "wonky nips" (owner, 2026-11-23: "let's do both 1 and 2")
- **Decided**: the community's name for roll and yaw pushed opposite ways is **wonky nips**; the game uses it in Train's cues and HUD.
  Build both the recognition changes and the Train ladder.
- **What the labels said first** (25 confirmed Trippy Spin labels re-flown): every one has roll and yaw opposed for at least 47 % of the
  spin and together for at most 26 %; orbits are the other way round. So the sticks tell the two apart by themselves. Many real trippies
  are flown flatter than the game's "rolled past knife-edge" pose (high camera tilt): the pose was the wrong gate for those. And most
  "missed" trippy labels were not missed: a long spin is called when it ENDS, after the label's window, so the tools counted it as a miss.
- **Built, recognition**: (1) wonky nips held while circling a pole counts as the trippy pose, even flown fairly flat (up to up.y 0.8);
  with no sticks in the data nothing changes. (2) A stick vote on every Trippy Spin / Orbit call (its confidence; a rolled trippy with
  the sticks together still counts, at under 50 %, so it comes up in review: a label is never thrown away by one witness). (3) "Locked
  in" (the pole top-centre for the lap) grades the trick: wandering off the top costs clean %, it never cancels the call. (4) A Cinnamon
  Roll is not called for a yaw made while tripping round a pole. (5) Lap tricks carry how long they lasted, and the tools compare a label
  with the whole spin, and count a spin still going when the label's window ends. Confirmed trippy labels found: 16 -> 22 of 25.
- **Built, Train**: Trippy Spin is taught as five stages at the Training Room's Big Pole (not the step-by-step tries: laps are not
  steps): the Cradle, one lap, two laps locked in, climb with pitch (throttle held), the switchback. A target box at the top centre of the
  picture (KEEP THE POLE HERE / LOCKED IN) and the yaw and roll sticks side by side (WONKY NIPS / SAME WAY = ORBIT). The game's own
  calls and live lap count decide each stage; an orbit says why it was not a trippy. Rungs: one lap = walked, two = landed, the
  switchback = learned. Cues are drafts from the video's words: the owner edits them.
- **Checked on the 192 shared flights with these tricks**: Trippy Spin calls 232 -> 231, Orbit 122 -> 117, Trippy Switch 23 -> 26, Burrito
  Roll 159 -> 153, Cinnamon Roll 24 -> 18. One confirmed label changes: a reviewer's yes on a Cinnamon Roll in the middle of an 18 s,
  9.5-lap trippy round a warehouse column (wonky nips the whole way; the same reviewer said no to the Cinnamon Roll called 6 s earlier in
  the same spin): the game now calls the one long Trippy Spin there. Tests, bench and stress (681/700) unchanged.
- **Not built**: Show me / the intro for Trippy Spin (the bot has no trippy script, and library trippies replay on their own pole);
  the stall, Matty and perch-drop entries as stages; the rolling trippy and the open-air one.
- **Open (owner)**: (a) does a one-lap or part-lap trippy count ("Trippy Spin x1" is already a review variant; one confirmed label is
  239 deg of lap)? (b) the building-corner climb (quarter turns each way, never a lap): a trick of its own? (c) one of the owner's own
  trippy labels is called Double Rolling Trippy Spin by the game, and one pilot's confirmed trippy has the sticks together: single
  labels, left alone.

### Owner's answers on the trippy questions, and the Training menu (2026-11-23)
- **"A one lap trippy counts."** It already does: one whole lap scores half the two-lap points. Nothing changed. A part lap (the one
  confirmed label of 239 deg) still does not count: the owner said one lap.
- **The building-corner climb "is its own trick."** Built as **Corner Climb** (draft, 300 points: name and points are placeholders for
  the owner): three swings round an upright corner of a wall or building in the trippy's look, each way in turn, never a whole lap,
  climbing a metre. Written from the video's description; there is no labelled flight of one yet, so the numbers (3 swings, 45 deg,
  1 m) are first guesses. Open: its real name and points; whether a climb is required or swinging at one height counts; a Train stage
  for it on the Dive Tower.
- **"Move the Tricktionary and trick challenges under a nested training menu option."** Done: main menu → Training ▸ holds both, like
  Settings ▸. Open: whether Pilot Warm-up belongs there too (it is under Tools & labs today).
- **"An eject roll has to be through a horizontal gap."** Built: Eject Roll (and Stellar Eject Roll, which starts with one) is only
  called when the climb goes through a gap whose opening lies flat (a skylight, a hole in a deck). **Assumed**: "horizontal gap" = an
  opening that lies flat, flown up through; if the owner meant a gap that is wider than it is tall, the check is one line to change.
  **Consequence, open**: only More Warehouse and Ship Drugs have such gaps today; the other maps and the Training Room need one (a hatch
  frame in each Trick Park) before the trick can be flown or trained there.
- **"Ensure the Mavvelmann meets this description"** (the book's text). The rule had the rotations and the under-then-over but not the
  rest; added: upright and forward-looking from the under pass to the flick, over the top travelling backward, the flick while above
  the object and quick (0.8 s at most), upside-down after it, the roll within 0.7 s, level at the end. The times are first guesses.

### Audit of every prowhooper.com trick page against the game (owner asked, 2026-11-23)
All 93 pages read (as close paraphrases, not verbatim) and compared with the rule tables. The report is a Claude Doc:
https://claude.ai/artifact/RtyBUdYHF5FcxfpPE5wacs. Nothing was changed from it. **Open, the owner's calls:**
- **Eject Roll**: the site's text has no gap (climb in front of an object; Outdoors 200, Cube 575, Dive Gate 500); today's rule
  requires a horizontal gap, so the game is stricter than the site.
- **Inverted Yaw Tracking**: the site ends with a 180 pitch down; the game's rule and text end with a 180 roll.
- **Barani -> Power Swap**: the site downgrades a Barani whose yaw starts before the horizon (indoors: the back wall) is in view.
- **Trippy Switch**: the site wants a full orbit each way; the game calls it at half a lap the second way.
- **Ninja Star** (site: gap 2-3 whoops; game: any gap), **Knife Edge** (site 2-4; game 2.75), **Segmented** (site: 0.5 s stall; game
  0.18 s from the demo), **Building Dive** (site: at a building; game: also open air), **Beginner Matty** (site: three passes; game
  also two), **Cinnamon Roll** (site: object in view all the way; game: no view check).
- **Missing tricks**: Inverted Uh-uh (125), Loop to Matty (cube only, 550), Gaps by size (150 / 125 / 100; the game's gap points are
  25-75), Indoor Rubik's Cube.
- **Points**: Barani 750 (game 700), Cubik's Rube 350 (325), Beginner Matty 125 (100); Trippy Spin and Trippy Switch are
  Intermediate on the site (Advanced in the game). The site also scores by object (Under/Over, gate, cube, dive gate, triple stack,
  indoors); the game uses the outdoor value everywhere.
- **Names**: 14 differ (Immelmann, Inverted Rewind, Splitback, Stall Flip Rewind and the other stall rewinds, Building Dive, Face
  Punch, Blind Loop, Orbits, Trippy Spin).

### Decisions from the audit, and Rollback (owner, 2026-11-23)
- **"Update eject rolls, so that they can be performed without a gate. A Cube Eject is an Eject Roll out of a square gap."** Done: Eject
  Roll and Stellar Eject Roll need no gap; Cube Eject is new (575 points, the site's Cube value; placeholder).
- **"Update the 10 differing rules"**, then row by row: "a trippy switch should require a full lap … add the downgrade … ninja star
  should also be tight gaps … widen to 4 … open air dive counts … the climb over back is not required … add an in view check". Done:
  Trippy Switch (a whole lap back), Barani (an early yaw is a Power Swap), Ninja Star (gaps up to 3 whoops), Knife Edge (up to 4),
  Cinnamon Roll (the object in view), Inverted Yaw Tracking (pitch-down exit), Stellar Eject Roll (no gap). **Kept as they were, by
  the owner's word**: an open-air dive counts as a Building Dive; a Beginner Matty needs no climb back over. **Segmented Flips/Rolls was left**: the site's
  text says a 0.5 s stall, its own demo shows 0.23-0.27 s, and the standing rule is that the demos define the tricks; raising it to 0.5 s
  would also stop calling the demo itself. Open: the owner says if he wants the text's 0.5 s anyway.
- **"Add the three tricks (come up with a scoring system for how big the gap is)."** Inverted Uh-uh (125), Loop to Matty (550, on the
  new Cube in every Trick Park), Gaps. Gap scoring: 150 through 6 in or less, 25 less for each 6 in more (so the site's 125 at 12 in and
  100 at 18 in), never under 25. The site's points: Barani 750, Cubik's Rube 350, Beginner Matty 125.
- **"Update the names to match."** The 14 names are the site's; old data is read through an alias. Docs older than today keep the old
  names. Open: the Tricktionary lists the site's three stick-on "x2" tricks without the "x2" (laps show as "×2" in the call-out).
- **"Rod labelled some tricks as rollbacks … make sure our understanding of rollback is based on these attempts."** Rollback and Juicy
  Rollback are written from his 9 labels (what was measured is in CLAUDE.md); all 9 are now called by the name he gave. 300 / 350
  points are placeholders. Open: points; whether another pilot flies them the same way.
- **Consequences to know**: a Snapback or Juicy Flick made right after passing under something waits a moment longer only when the
  quad is already coming back toward the object (it may be a Rollback). On a sample of 60 other shared flights the new rule called 6
  Rollbacks and 4 Juicy Rollbacks nobody has labelled: worth a look in review.

### Matty Twister tightened to the description (owner, 2026-11-24)
- **Reported**: "i was just awarded a matty twister, despite not trying and not being over an object."
- **Decided**: it must match the book: over the object, the 360 roll while over it, the Matty flip at once, out under the object.
- **Built**: the roll has to start within about a second of the over pass and above the object's top, the flip within half a second
  of the roll, the pass under within 2.5 s. Before, any roll and flip near an over-then-under of one object counted.
- **Open**: which object gave it to him (the flight is not in the shared data). If it was a power line or a roof edge high above, say so:
  those are over/unders the Surveyor makes, and other tricks could be given on them the same way.

### Burrito Roll against the site's description (2026-11-23, open)
The owner asked whether the game's Burrito Roll matches prowhooper.com ("begin with one Jump Rope, then, as you initiate … another
Jump Rope, but before you cross over the object, do a roll in the opposite direction and rewind back down the same side and finish
by going under"). It matches the roll-and-rewind half; it does not require the opening Jump Rope, and "opposite" is only checked
against another roll. He said yes to requiring the Jump Rope first.
- **Not changed yet.** Re-flown, only 1 of the 3 confirmed Burrito Roll labels has a jump rope over the same object before the
  roll. The other two (the owner's on the playground's Sign Gantry, and one on Clappy's Footbridge) go under, roll, and come back
  under with no pass over that object at all. Requiring the Jump Rope would lose two confirmed labels to drop four rejected ones.
  Claude had said both of the owner's would be kept; that was read off pass strings without checking which object, and was wrong.
- **Open, the owner's call**: (a) the book's rule, and the two confirmed labels become "not a Burrito Roll"; (b) keep today's rule;
  (c) keep both, with the no-jump-rope version under another name or as a variant.
- **Decided (owner, same day: "#1")**: go by the book. A Burrito Roll needs the Jump Rope first (over the object sideways and upright,
  back under, within 4 s before the roll) and the roll must go against the way the jump rope went round the object. Of the three
  confirmed labels, the Swing Set one is still called; the Sign Gantry and Footbridge ones (under, roll, under) are no longer Burrito
  Rolls and are called nothing. A Double Dutch now needs a pass over the object too (without it the Footbridge one fell through to
  Double Dutch). **Decided (owner, same day)**: the under-roll-under move gets no name: "it's just a roll through a gap". It scores
  as whatever it is: a Roll if the roll is a full one, plus gap points if it went through a gap.

### Quick check: the "No, it was…" list looked as if it lost the choice (owner, 2026-11-23)
The owner: "whenever i press to select another trick in the trick review, it won't let me select it or keep the option." The answer
was being kept (the line above the buttons said so) but the list snapped back to "No, it was…". Now the list keeps showing what was
picked. Open: if it still fails for him after this, it is something else (it could not be reproduced as a lost answer here).

### 2026-11-29: Haunt, the S rail does not join the main structure
Owner: the S-shaped bars had been "moved … into the rest of the structure where it's simply just not like that"; look closely at
his full beans thursday video. Read from it (0:08, 0:42-0:48): the straight red overhead beam and the S rail are two things. The
red beam runs from the low north platform to a lone platform; the S rail with rings stands over the open ground between the west
cluster and a free post, the pink bar fence behind it. Built that way (round nine in CLAUDE.md); the bar fence got its uneven
loop tops. Still open: exact positions (no scale in the video), the bed's L shape, the swing set ~2 m further west.

### 2026-11-29: Haunt rebuilt from one traced plan
Owner: "consider all of the footage, review all images and create a general layout of the park while tracing it's structures. i
want to to be exactly as it is in real life." Done as the plan-first process proposed earlier the same day: the satellite view turned
so the forest is up, a scale set from the two red slides, every structure traced and numbered (docs/haunt-plan.json), each one checked
against the top-down frames of his flights, the drawing sent to him, and the map rebuilt to it. **What the plan showed**: the bed
is an L, not a rectangle with a notch (the east block is twice as deep as the west one); the swings and the teal structure stand
about 5 m further south than the primary structure's line; the swing set is two long bays of four swings, not three bays; the
blue-slide end of the primary structure runs north-south, not east-west; the S rail ends at the low deck and the red beam beyond it
is a separate thing (the fault in round eight was running the S rail on over the deck). **Decided by Claude**: 29 px to the metre;
where the satellite's map label hides the structure, the FPV frames decide. **Open**: the owner's marks on the numbered plan; one
paced distance for the scale; the teal tower's exact place north-south.

### 2026-11-29: Haunt, the big tree, and a look of its own (owner; the look is proposed, nothing built)
Owner on the rebuilt map: "beautiful work"; the one fix: the plan's big tree (31) was the tree's shadow; the tree stands in the
yard south-west of the bed. Moved. Then: "how can we stylize the map? … one of my signature spots, heyheykoolaid. my style … is kind
of a drippy and cheeky vibe. i still want the map to be realistic … it's too similar to moose park … a lo-fi, graffiti, skate kinda
vibe. is imperative we do not change the structure of the park as it is right now." **Constraint, decided by the owner**: the
playground and its layout are frozen; styling is light, colour, paint and drawn-only dressing. **Proposed by Claude** (his pick
wanted): (1) its own theme instead of Moose's: a lo-fi dusk, purple-pink sky, low warm sun, soft haze, mountains as flat pastel
silhouettes, lit school and portable windows; (2) graffiti: his HeyHey and Clappy pieces big on the school's back wall, the portable
and the shed, tags and stickers on the play panels, the grey climbing wall painted; (3) drips: paint running off the tower roof, the
slide hoods and the school's eaves, puddles of it on the asphalt (drawn only); (4) lo-fi dressing, drawn only: string lights between
posts and trees, a neon HEYHEY sign, chalk and paint on the asphalt; (5) a skate corner on the asphalt yard, outside the bed (a rail,
a kicker, a ledge): the only item that adds solid things, so it needs his yes; (6) lo-fi music as this map's default. **Open**: time
of day (golden hour, dusk or night), how loud the graffiti is, the skate corner yes or no, which of his pieces go where.

## 2026-11-29 — Haunt's own look, built
Owner: "1 to 3 together. not super loud. no skate corner. i like the lofi dressing, the drips sound cool so long as they don't physically
change the map. the string lights should not have collision."
- Built: a lo-fi dusk (`look: 'lofi'`, Haunt only; Moose keeps its winter afternoon), his HeyHey and Clappy pieces (school back wall, shed,
  portable: four pieces in all), paint drips and puddles, string lights, a small neon HEYHEY, lit school windows.
- All of it is one drawn-only object with no colliders; the structure counts and every check are unchanged.
- Decided by me, open to change: dusk as the time of day (he did not answer); which pieces go where; the three drip colours (purple, pink,
  green, from his logo and Clappy).
- Left out: skate corner (his no), music (not picked), chalk marks on the asphalt (the puddles seemed enough for "not super loud").
- Open: whether the map goes public; one paced distance for the scale.
- Same day, owner on the two things Claude flagged (the sign's black board, the blotchy school wall): "be my guest". Done: bare neon
  letters, lap siding on the school, portable and shed. Look only.
- Same day, after seeing it: "i don't like the drip, remove it." Removed all of it (drips, beads, the paint band on the eave, the
  puddles). **Lesson**: "drippy" is his art's style (the pieces themselves drip); it did not mean literal paint on the playground.
- Same day: "replace slackvegan city with the haunt in the rotation." Haunt is public, in Slackvegan's slot; Slackvegan is hidden the way
  the Vaporwave School is (nothing deleted). Decided by Claude: Haunt gets a daily K.W.A.D. set on six of its objects; its blurb.
  **Open**: a news line for pilots; whether Slackvegan comes back later; today's board keeps any Slackvegan runs already posted but shows no slide for them.

### 2026-11-29: Rod's labels at the owner's weight for the testing week
Owner: "for this week of testing. give rods labels the same weight as me. he verified a bunch of new tricks, correct?" **Yes**: since
2026-11-28 Rod confirmed 22 different tricks on his own runs, 14 of them never labelled by anyone before (Half Matty Pendulum, Split
Stall Matty Rewind, Reversed Power Flip, Inverted Uh-uh, Split Yaw, Half Mavvy, Ceiling Tap, Cube Eject, Corner Climb, Eject Roll, Power
Split, Mavik's Loop, Perch, Rollani), and corrected 17 calls (540 Half Matty read as Roll, Cube Eject read as Inverted Rewind, ...).
**What changed**: only his reviews of other pilots' flights (10 so far) were lighter than the owner's; they now count as reviewer labels
(1.5) for label files of 2026-11-23..12-06, matched by his pilot id as well as his name. His own-run labels already weighed what the
owner's do. **Not changed, and said to the owner**: one person is still a third of a full confirmation, and the community learner still
needs two pilots; that holds for the owner too. **Open**: whether Rod (or the owner) should count as a full confirmation alone for tricks
nobody else flies; whether the window should be extended; working Rod's 17 corrections into the rules.

### 2026-11-29: Haunt, the Pink Ring (owner, marked on the plan)
"the only inaccuracy, is the circular object at the very back right … it should take up a bit more space and have a bigger opening …
the t section of loop gates does not connect with the middle of the circle, but rather it's 'top'. review the footage." Reviewed: his
top-down frame at 25 s of Video_Project_153 shows exactly that: the fence's east leg runs on a slant from the T's junction to the ring's
north edge, and the opening is about two thirds of the ring. **Done**: ring 3 m across with a 2.1 m opening, centred where he drew the
circle, fence leg to its top point. He also said the red piping and H gates behind it were already right: not touched. **Decided by
Claude**: the ring's supports (two posts outside it with arms, one under the top point) and moving its pink leg to the east side (it stood
where the fence now meets the ring).

### 2026-11-29: Are Rod's new-trick labels in the review queue? (owner asked; nothing built)
No. The queue builds rows only from the game's own calls (F flags, maybes, calls under 70 % confidence), Q presses and other pilots'
votes, and drops any moment a pilot's own label already covers. Rod's labels are on his own runs, so every moment he labelled counts as
answered and never shows; tricks he added where the game called nothing never had a row at all. They can be seen today only in the
owner's Review Hub → Per trick. **Proposed**: a "needs a second pilot" row: a moment labelled by exactly one person, for a trick with
fewer than two pilots' examples, ranked near the top (like votes, 95), so other pilots confirm the new tricks. Open: the owner's go.
- **Built** (owner, same day: "yeah, add a needs a second pilot row"): as proposed, at 92 (just under votes, over Q presses). Decided by
  Claude: "a second pilot" means anyone else, the viewer included, so the row goes once any second person has labelled that trick anywhere
  (it is about the trick, not the moment: the learners need two pilots behind a trick); old trick names count as the new ones. This week
  that is 88 moments over 31 tricks.
- **What else could go in the queue** (owner asked, same day; proposed, nothing built): (1) moments where pilots disagree (an even split
  counts for nothing until someone breaks it; today only in the owner's Disagreements section); (2) moments two people agree on, one short
  of full weight; (3) any call of a draft trick (Corner Climb, Wall Stick, the disarm tricks, Rollback, Cube Eject, Loop to Matty ...);
  (4) calls of tricks whose rule changed this week (Power Roll, Maverick Loop, Inverted Yaw Tracking, Rubik's Cube); (5) big rotations the
  game called nothing for (the "unclaimed" list tools/signatures.js prints). Open: the owner's pick.
- **Built** (owner, same day: "1, 2 and 3"): disagreements (94), one short of full weight (85), and calls of tricks still being tested
  (80 if nobody has labelled that trick, else 70). Decided by Claude: a draft trick stops being asked about once three people have
  labelled it (the confirmation count); Trippy Spin, Orbits, Double Dutch and the other lap / jump-rope tricks count as drafts in the
  game's own list, so they show until three pilots have labelled them. Measured: very few flights have two labellers yet (11 of 281), so
  disagreement and one-short rows are rare today; draft calls are plentiful (1241 this week). Open: whether lap and jump-rope tricks should
  come off the draft list (several pilots have confirmed them).
- **Promoted out of draft** (owner, same day: "yes please"). Decided by Claude: the bar is **3 or more different people confirming real
  reps** (a yes, a correction naming it or an added label; bot flights, replicas and custom names left out) **and more confirmations than
  rejections**. Counted over every label file in the data repo: only **Trippy Spin** (4 pilots, 28 yes / 4 no) and **Ceiling Tap**
  (3 pilots, 10 / 0) pass. Nearly there: Mavvelmann (2 pilots, but 13 yes / 42 no), Donkey Loop (2, 6 / 0), Mavani (2, 5 / 1), Double
  Dutch (2, 5 / 15), Power Switch (2, 4 / 0), Jump Rope (2, 3 / 5), Cradle (2, 3 / 1). Orbits, Side Loop, Cinnamon Roll, Corner Climb,
  Rollback and the disarm tricks have one pilot or none. Promotion changes no call: draft only marks the Tricktionary, the "new rule"
  tag, the calibration order and the queue's draft rows (and keeps an obstacle trick out of the near-miss hint; Ceiling Tap is a tap,
  which that hint already skips). The game's draft list now also honours a context trick's own mark (it took every context trick).
  Open: re-count weekly; the next to cross are likely Donkey Loop, Power Switch, Mavani and Cradle once a third pilot labels them.

### 2026-11-29: Where the owner and Rod disagreed, and "Agree with Rod's labels"
Asked whether he had disagreed with Rod. Of 25 moments both labelled, 3 really differ (a first count said 5; two were neighbouring moves
in a combo, not the same one): his own run 2026-11-18 at 559 s (he said Trippy Spin, Rod Double Rolling Trippy Spin), a bot Juicy Flick
2026-11-20 (he said yes, Rod not a trick), Rod's run today at 780-785 s (he said Stall Half Matty Rewind, Rod Split Stall Matty Rewind).
Owner: "Agree with Rod's labels." **Done** by hand-added label files in the data repo (`telemetry/owner/labels/2026-11-29/`, his name
and id, outside the relay's inbox), each turning his earlier answer into Rod's. **Decided by Claude**: a hand-added file now carries its
own time (`at`), so it counts as his latest word in the pooling (before, files outside the inbox sorted as oldest). **Not changed**: the
game's review queue reads only the relay's inbox, so it may still show today's moment as a disagreement until he answers it there.

### 2026-11-29: Which tricks need labels (owner asked), and two fixes to the draft promotion
Recounted every label file, this time counting corrections that name a trick as confirmations (the first count only took a "yes", so
it undercounted: Rubik's Cube has 5 pilots, not 1). **Fixed**: the earlier promotion had dropped Trippy Spin and Ceiling Tap from the
game's list of detectable tricks (the same edit touched both lists); restored, with a test. **Promoted** under the same bar (3+ people,
more confirmations than rejections): Double Rolling Trippy Spin (3 pilots, 8 / 6). **Where labels are needed** (people confirming real
flights): 23 tricks with none (the disarm tricks, Juicy Rollback, Stall 360 Rewind with 15 rejections and no yes, Knife Edge, Reverse
Knife Edge, Ninja Star, Face Punch, Wall Stick, Pole Dance, True Barani, Flipani, Anti Matty, Immelloop, Stall 540 Half Matty Rewind,
Maverick Tap Rewind, Power Switch Tap, Reverse Wall Ride, Beginner Switch, INVERTED); 31 with one person (mostly Rod's); 29 with two, one
more pilot away. Open: the owner's pick of which to fly and label first.

## 2026-11-30

### The community learner was taking a day (owner asked what the polling was; then "Yes. All three.")
The weekly run's session polled the same log line ("round 1: trying slower rolls count") every ten minutes for hours. Measured: with
587 shared flights the old learner needed ~2 hours for its first pass and over 1.5 hours for each change it tries, so a day or more.
**Built**: (1) only labelled or flagged flights (237) plus a fixed sample of 60 unlabelled ones; (2) worker threads, one per core;
(3) a progress line every 25 flights. **Decided by Claude**: not dropping unlabelled flights entirely, because their calls are the
"faint keeps" that stop a change from quietly removing calls nobody reviewed (the owner's rule that silence is never a "no", nor
worthless); 60, chosen by a hash of the flight id, so every week compares on the same flights. **Checked**: same report as the old
code on the same 12 flights; 15.5 -> 10 minutes on 2 cores. Expected on the full data: about half the flights and ~1.5-1.9x from
threads, so roughly 3-4 times faster overall. **Open**: re-flying only the moments a change can touch (a change to rolls only near
roll calls and labels), which could make each tried change 5-10 times faster again.

### The unlabelled sample rolls (owner, 2026-11-30: "would it make sense for the fixed 60 to be a rolling sample? rather than old flights?", then "I agree. Build it.")
A fixed hash pick would drift toward months-old flights (old physics, old layouts, maps nobody can fly), and the sample's job is to
guard how pilots fly now. A plain "latest 60" would lean on whoever flew most (RodFPV 74 and MoPenguinz 56 of 362 unlabelled flights).
**Built**: the last 14 days before the newest flight in the data, maps not hidden only, at most 5 flights a pilot, picked in hash order.
On today's data: 60 of 362 from 17 pilots, none on the hidden school or Slackvegan. **Decided by Claude**: the window counts back from
the newest flight, not the clock, so the same data always gives the same sample; 14 days and 5 a pilot are first guesses
(`--plain-days`, `--plain-per`). The report's headline numbers will drift a little week to week; each tried change is still compared
with its own baseline on the same flights.

### Haunt: where the bar fence meets the Pink Ring (owner, 2026-11-30, with a screenshot)
"the loops extend too towards the pink circle? … the pink bars by the edge of the circle (placed in the center of the ring on the
ground) … should be on the edge, with two blue poles on either side. the footage will confirm this." It did: his top-down frame at 25 s
of Video_Project_153 shows the 9-loop set ending at a blue post short of the ring, meeting it at its north-west edge, with the short pink
piece between. **Done**: the set ends a metre before the ring; the pink piece moved from under the ring's centre to that last metre,
between two blue posts, the second on the ring's edge. **Correction of my own**: on 2026-11-29 I read "its top" as the ring's north point
and ran the set all the way to it, across the ring's footprint. Gaps, floating pieces and flicker checks unchanged; the bot's loops on
the ring 3/3.

### Haunt grows: Hauntland and a skate park (owner, 2026-11-30: "the koolaid haunt is a bit small … an old abandoned theme park with a big creepy wooden rollercoaster, and elsewhere, a cool skate park section … don't interfere with the playground … all the helpers necessary for performing tricks, and proper gap names")
**Where**: Hauntland east of the portable (x 40-91, z -6 to 57), the skate park south of the school (x -40 to 22, z 44-86); the
playground, school, portable, forest and every tree are unchanged (the first 252 objects are identical, checked by hash). The map's
ground plane is now as large as Clappy's (it ended in view from the coaster). **Built**: *The Splinter*, a wooden out-and-back coaster
about 320 m long: station, a lift to 24 m with a car stalled on it, a 57 degree first drop, camel hills, three turns, a tunnel, a brake
run; splayed X-braced timber bents. Beside it a Ferris wheel (one gondola fallen off), a carousel (one horse down), a drop tower with
its seats stuck at 13 m, the HAUNTLAND gate and a ticket booth. The skate park: a round pool-style bowl with a steel beam across it, a
vert ramp with open decks, a mini ramp, a full pipe, a street section under a steel shade frame (stairs with a handrail, a plaza rail,
a flat bar, a funbox), a painted wall with a window, a shack, lights, benches. **Helpers**: the track in 2-3 bay sections (each an
over/under; high ones count unders within 9 m), the station and tunnel roofs, the gate, the carousel canopy, the Ferris wheel, the vert
decks, shade beams, bowl beam, handrail, rails: the bot's Powerloop, Matty Flip and Split S 3/3 on every one. Poles: drop tower,
carousel pole, station posts, shade posts, skate lights. 142 new gaps, all clear (gapcheck 169/169), each with a place name: Through the
Coaster Supports (sideways between bents), Through the Coaster Station, Coaster Tunnel, Through the Hauntland Gate, Through the Ferris
Wheel (between spokes), Under the Ferris Wheel, Through the Carousel, Under the Vert Deck, Through the Full Pipe, Skate Wall Window,
Through the Shade Frame (from above). **Decided by Claude**: names, sizes and places (no reference given); the coaster's bents are
braced in their own plane, so it is flown through sideways, not along under the track; nothing moves (the coaster has no train running,
the wheel does not turn). Not in K.W.A.D. yet (owner's call: it reshuffles the day's sets).

## 2026-12-01

### The weekly run on the owner's PC, and a progress window for it (owner asked; nothing built)
The cloud run took ~9 hours on 2 cores and twice hit the 6.3 GB memory cap; the owner's PC (Ryzen 5 5600X, 12 threads, 32 GB, the repos
in C:\opw) can take the heavy part. From this chat Claude can see C:\opw but has no command line there, so for now the owner runs the two
node steps in PowerShell himself and Claude reads the results from the folder (PowerShell needed `Set-ExecutionPolicy -Scope CurrentUser
RemoteSigned` for npm). Whether a scheduled task that requires the computer gets a command line is not known yet. Then the owner: "could we
ever make a nice little application for me that shows me the progress with bars and whatnot? you don't have to do it now". **Proposed**:
one file to double-click (pulls both repos, runs the library and the community learner in order); the tools write a small status file as
they go (step, flights done of how many, time so far, time left); a little page in the browser with a bar per step and a clear "done, tell
Claude" at the end. library.js's check needs a progress count first (today it prints one line and goes quiet). **Open**: build it when
the owner says.
- Same day: why the library's check runs on one core (a plain loop: only community.js was split onto worker threads, 2026-11-30).
  Owner: "add that to the to do list with the handy dandy application." **Decided**: built together with the progress window.

### A plaque for RodFPV on Clappy's footbridge (owner, 2026-12-01)
Asked who Claude's favourite pilot was, Claude named RodFPV (230 decided labels in a week, 14 tricks labelled for the first time, Rollback
and Juicy Rollback written from his labels, three map fixes). Owner: "ROD is the goat", then "You gotta give our homeboy Rod a plaque on
the bridge." **Built**: a bronze plaque, THE ROLLBACK BRIDGE, in honour of RodFPV, who flew the first Rollbacks here, November 2026, on
the footbridge's north rail at the west end, facing the deck. Drawn only: nothing collides, no trick or gap changes. **Decided by
Claude**: the wording, the bridge's name, the spot (the end the plaza's stairs reach). Open: Rod's own say on the wording.

### The progress window, built (owner, same day: "Can you start building out the application to make this process easier for me?")
The library check on the PC took 1 h 50 min and gave the same library as the cloud run that morning (only 3 new flights), so the owner
skipped the community learner for today. **Built**: weekly-run.cmd to double-click, which opens a page in the browser on his PC: Start,
four steps with bars and times (update both folders, rebuild the library, the community learner, save the results), Stop, and a
"tell Claude the weekly run is done" at the end; the results go to C:\opw\results\<date>, and the game folder is put back so the next
update is never blocked. The library's check now runs on all threads and on labelled flights plus a recent sample of unlabelled ones,
like the community learner. **Decided by Claude**: a page in the browser served by Node rather than a separate app (nothing new to
install: Node is there already); 4 threads left free and low priority by default, so he can fly while it runs; nothing is sent or
committed by the PC, Claude reads the results folder. **Open**: the first real run on Windows; whether the weekly scheduled task should
then just read the PC's results instead of running in the cloud.


### Pilot progression and cred (owner, 2026-12-01; discussion, nothing built)
Owner's pitch: every trick a pilot lands and labels goes into a **personal trick library**; labelling it cleanly again, or having
other pilots verify it, **levels the trick up**; unlockables are profile flair, titles, name colours, trick badges and a **featured clip**
per trick; **Trick Pioneer** for the first to cleanly land and document a new variation; a weekly **community spotlight** on the best
labelled clips; a **ghost library** other pilots can download and fly against; and **cred**, a soft currency earned by recording, testing
and correctly labelling tricks (or having labels upvoted). Claude's view, offered for the owner to decide:
- **Cred is never a label weight.** If cred made a pilot's labels count more, the reward would feed the data it rewards. Labels keep
  their weights (docs/DATA.md); cred is cosmetic only.
- **"Correct" is the pooled answer of other people, never the game's call.** Paying for agreeing with the detector would teach pilots to
  rubber-stamp it, and the disagreements are what fix it. Cred is settled when a moment's consensus forms (3 people, `CONFIRM`), in the
  weekly run, like badges.json; being in the minority earns nothing but costs nothing (silence is never a no; a no is not a fine).
- **Pay most for what the data lacks**: a second or third opinion on a moment (the queue's rows), a missed trick (Q) others confirm, the
  first labels of a draft trick. A self-label alone puts the trick in your library at its lowest level; levels come from others.
- **Anchoring**: queue rows now say who labelled what before you answer. Fine for helping; with cred riding on agreement it invites
  copying. Hide the earlier answers until you have answered, on rows that pay cred.
- **Pieces that exist already**: the trick ladder (Train rungs, this browser only), review badges (Skittles by moments reviewed, counted
  on the relay), Trick challenges (creator + 2 confirms = live: already a pioneer moment), library examples flown by the bot with the
  pilot's name ("A real flight: X's confirmed Y"), RaceGOW ghosts, the Flight Viewer (a clip can be replayed in the engine, no video).
- **Identity is a typed name plus a browser's pilot id**: anyone can type any name. Keep the stakes cosmetic; counted on the relay by
  name and id together, as the badges are.
**Open (owner)**: whether cred is spent (unlocks bought) or only earned (levels unlock things); whether it replaces or sits beside the
Skittle badges; which piece first.
- **Owner's answers, same day (principles agreed; still nothing to build)**: cred is cosmetic; "correct" means the weighted, averaged
  answer of people over time, never the game's call and never one player's veto; pay most for what the data lacks; hide earlier answers
  on rows that pay cred; build on what exists (badges, challenges, library examples, ghosts, the Flight Viewer); identity stays soft,
  which is fine because data is weighted and cred is cosmetic. **Still open**: spend or earn, alongside or instead of the Skittles,
  which piece first.
- **Owner's answers to the three open questions, same day**: levels unlock things (a **trophy case**, no shop, nothing spent); **one
  reputation**: cred is it, and cred earns the Skittles (each new Skittle tier unlocked by cred, so the review-count badges fold into
  cred); **first piece**: the personal trick library with levels from other pilots' confirmations. Nothing built yet. Open for the build:
  how many confirmations per level, what each level unlocks, how today's review counts carry over into cred.
- **Levels agreed** (owner: "i agree"): 1 = you labelled it, 2 = one other pilot confirmed, 3 = three people (full weight). Asked what
  Claude thinks for unlocks and the carryover; **proposed**: per trick, a card in the trophy case: L1 an outline with the date first
  landed, L2 in colour and usable as that trick's featured clip (a Flight Viewer replay), L3 foil, eligible as a named "real flight" in
  Show me; collection milestones by L3 count give titles and name colours, a whole prowhooper.com category at L3 gives its title
  (e.g. Matty Master); Pioneer = the first 3 people whose confirmed reps make a trick L3. Cred: today's review count carries over 1:1
  (no one loses a Skittle; Skittles are never lost); still 1 cred per decided moment sent, plus at the weekly settlement +1 when the
  consensus matches you, +2 when others confirm a trick you labelled, +1 for a second-opinion / draft row, +2 for a confirmed Q flag;
  nothing taken away. Open: the owner's yes and the numbers.
- **Where to start** (owner asked): Claude's order: (1) a dry run in the weekly run on real labels (levels, Pioneer, cred bonuses into one
  shipped file, results shown to the owner before anything is visible); (2) the trophy case, read-only; (3) cred as the Skittle currency
  on the relay (base 1 per decided answer + weekly bonuses; redeploy); (4) hide earlier answers on paying queue rows, together with (3);
  (5) featured clips, name colours, names on Show me; (6) the weekly spotlight and the trick ghost library. Pilots grouped by name.
  **Pinned by the owner** ("let's just put a pin in this for now"): nothing to build until he picks it up.

### What other sims do better (owner asked, 2026-12-01; discussion, nothing built)
Answered from general knowledge (no lookups; current versions not checked) of Liftoff (and its Micro Drones), Velocidrone, Tryp FPV,
Uncrashed, DRL Sim. Claude's list, best value first: (1) the FPV camera's look (analog / HD video character, lens, breakup near walls,
rolling shutter): cheap and most of what "feels real" in a whoop; (2) a guided first ten minutes (missions / lessons; ours: Train hidden,
many menus); (3) replay cameras and clip sharing (free and smoothed cameras, a share-ready export: clips are how sims spread);
(4) community content tools for everyone (track / map workshops; ours: both editors owner-only, community maps off); (5) multiplayer
(start with racing board ghosts, then free fly together); (6) sound (motor whine, prop wash, hits); (7) photoreal places (photogrammetry:
heavy for a browser). Where ours leads: trick recognition and scoring, physics fitted to real whoop Blackbox logs, a free browser game,
the community labelling loop. Open: the owner's pick.
- **Owner, same day: "let's tackle 1, 3 and 6"** (first said 1, 2 and 6, then: "the first 10 minutes is gonna be a toughy"; the first
  flight checklist begun for 2 was thrown away). **Built**: (1) the FPV camera look: Analog (default), HD digital or Clean in Options:
  a wide lens, an analog camera's softer colour, grain and line jitter or HD's cleaner picture, rolling shutter on fast turns, and video
  breakup far away or behind buildings (snow for analog, frozen blocks then black for HD; can be turned off); only the picture changes.
  (3) six replay cameras in the replay player and the Flight Viewer (FPV, smooth FPV, chase, cine, tripod, orbit) and export in 16:9,
  9:16 or square with a Share button where the browser can. (6) sound: each motor's blade whine, prop wash rumble, wind, knocks on hits,
  whooshes through gaps and past poles. **Decided by Claude**: Analog as the default look (the owner's whoops are analog); the range and
  blockage numbers; Low graphics turns the look off. **Open**: how it sounds to the owner (not audible here), the breakup distances,
  whether Clean or HD should be the default for new pilots, the first ten minutes (2) for another day.

### The Map Editor: more robust, and a helper overlay with handles (owner asked, 2026-12-01; discussion, nothing built)
Owner: "how can we make our editor more robust and in line with other sims editors, if not, even improve upon them? could our editor
also have 'helper' overlay button, which shows you the geometry of all the helpers placed within the world, and those helpers have
handles on them that allow you to adjust them?" **Proposed** (Claude): (A) the helper overlay: every trick helper drawn in the editor and
in test flights: over/under lines with their under and over bands, round over/unders, gaps as frames with an arrow for the way through,
poles, wall faces, low gaps, the Surveyor's automatic ones (dashed) apart from hand-placed ones, K.W.A.D. objects; click one to see what it
is and what made it; handles to drag the line's ends, the two heights, a gap's corners and facing, a pole's radius; changes saved in the
layout as helper overrides and added helpers (a new part of `pro-whooper-mapedit`), so pieces and helpers stay separate and old layouts
still load. (B) checks that prove it: the gap checker live on the selected gap, and a "fly it" button where the bot flies a Powerloop /
Matty / Split S on the selected helper and says whether it is called (no other sim can tell a builder that a trick will count); in test
flights the "what counted" list highlights the helper just passed. (C) the editor itself, from what Velocidrone and Liftoff builders
expect: surface snapping and an align / distribute / measure tool, array duplicate along a line or arc, recent and favourite assets, an
undo history list, a "Make trickable" checklist like RaceGOW's "Make raceable" (floating pieces, overlaps, blocked gaps, over/unders with
no air, flicker), and opening it to every pilot once it is solid. Open: the owner's pick and order.
- **Owner, same day: "turn off the analog effects by default. default should be clean."** Done: Clean is the default; Analog and HD
  are choices in Options; Normal graphics no longer switches the look on.
- **Owner, same day: "I like all of your ideas on the editor. Let's party."** **Built**: all of A, B and C. The helper overlay with
  handles (over/unders, crowns, gaps, poles, the Surveyor's dashed), edits saved in the layout as helper changes, added helpers and
  automatic ones turned off (old layouts load unchanged; the relay keeps them when a map is shared or published); ✈ Fly it (the bot's
  Powerloop, Matty Flip and Split S on the picked helper, judged by the game); the gap opening check; ✓ Check the map; the overlay in
  test flights lighting up what was passed; surface snapping, a measure tape, line up / same height / space evenly, array copies, favourite
  and recent assets, a named History. **The Map Editor is open to every pilot** (it was owner-only); official maps stay locked.
  **Decided by Claude**: editing an automatic helper turns it into the pilot's own (a copy) and switches the automatic one off; a pole is
  its trunk, so it has no handles (move or scale the piece); the checks look only at what the pilot changed or added, so the old maps'
  known quirks are not listed. **Open**: the owner's go with it by hand; whether opening it to everyone is too soon ("once it is solid").
  **Redeploy the relay** so shared and published maps keep their helpers.

### Official maps stay the owner's; where custom maps live and are found (owner asked, 2026-12-01; discussion, nothing built)
"can we make it so that no one can change the official maps aside from making their own versions within the map editor? how can we sort
out where custom maps are stored/found?" **Answer to the first**: it already holds, in three locks: the editor is locked on an official or
community map (the view moves, nothing else; "Make my own map" makes a copy), the Official map mode only opens with the owner key
(`meMode` checks `ghMenus`), and publishing goes through the relay, which checks the owner key itself (`POST /official`), or GitHub with a
token that can write to the repo. Opening the editor to everyone did not change any of that. The one soft spot: a pilot who edits their
own browser's storage can change what THEIR copy of an official map looks like, and board scores are client-reported anyway (as before).
**The second**: today a pilot's own maps live only in that browser (`store 'myMaps'`; they travel with the domain move, but not to another
device, and clearing the browser loses them), and are found only from the editor's note: the Maps carousel stopped listing community and
own maps on 2026-11-19. Shared maps sit on the relay (maps/community/<base>/) but nobody can browse them. **Proposed**: the Maps screen
with three tabs: Official (the carousel as now), **My maps** (a card each: thumbnail, the map it is built on, last edited, Fly / Edit /
Rename / Share / Copy code / Download / Delete), **Community** (every shared map across all bases: name, pilot, base, date, a thumbnail,
filter by base map and search; Fly, Make my own copy); the owner can hide a shared map from the list with the owner key (like trick
challenges' `/chmod`); a small top-down thumbnail made when a map is saved or shared; "Download all my maps" / import as a backup.
**Owner**: "let er rip, papi, get er all done plus the extras. some editors allow you to import map geometry, can we do that too?"
**Built the same day**: all of the above (Maps tabs, My maps cards, Community browser with filter / search / copy, owner Hide via
`/mapmod`, pictures on close and share, backup and import) plus **Import model…** in the editor: .glb / .gltf (embedded) / .obj / .stl,
20,000 triangles, sized in metres, Z or Y up, a colour, and collision Detailed (surface on a grid merged into ≤ 500 boxes) / One box /
None; stored in the layout, so it saves, shares, copies and re-flies like everything else, and the Surveyor finds over/unders and gaps on
it. **Decided by Claude**: one colour per model (no textures: files stay small enough to share through the relay; ~700 KB of models a map);
no Draco or separate-file glTF (a .glb is one file); the hide is soft (the file stays, "show" brings it back); thumbnails are made in the
pilot's browser, not by the relay. **Open**: textures; importing whole scenes as several pieces (now one model = one piece); whether the
owner's Hide should also cover trick challenges' style rename / price. Redeploy the relay.

### The Map Editor button moves into Maps (owner, 2026-12-01)
"can you move the map editor button into the map section? can you make sure this is visible to everyone now? (ofc the obvious ability to
edit official maps)" **Done**: ✎ Map Editor sits beside Back on the Maps screen, on every tab, for every pilot; it is off the main menu.
It opens the map you are on: on an official map the editor shows it locked with "Make my own map"; only the owner (name + owner key)
gets the Official map mode and Publish. Checked as a non-owner in a browser.

### Haunt: two storeys, stacked pipes, lamps, and a winter night (owner, 2026-12-01)
With a screenshot of the skate park's shade frame: "can you double stack this structure, and the big pipe, too? the half pipe also looks
like it's glitching in the ground. the map needs more street lamps." Then: "a hazy low overhang of clouds, with some brief windows
through to the peaks above … a locked in winter night vibe". **Done**: the shade frame has a second storey of beams 4.9 m up (over/unders;
unders of the top frame count from the lower frame up), a second full pipe sits on the first, the vert and mini ramps stand on a thin
floor so their bottom boards no longer flicker in the ground, and 22 street lamps stand round the map. The lo-fi dusk became a winter
night: deep blue sky, moonlight, a cloud deck 58 m up with windows to the moon and the snowy peaks, haze and light snowfall. **Decided by
Claude**: which "half pipe" (both ramps had the fault, both fixed); lamp spots (clear ground only); the lamps glow but give no real light
(real lights cost frame rate); the snow; the moon over Mt Begbie; the string lights, neon and lit windows kept. **Open**: brighter or
darker; snow on the ground; whether the lamps should really light the ground on fast machines.

## 2026-12-01 — Haunt's string lights, and K.W.A.D. clouds
- Owner: the winter night is "a bit gloomy … more light coming from the string lights". Each string now casts warm light (7 point lights:
  one per string, two on the long one), and the sky fill went up a little. Decided.
- Owner: "what if K.W.A.D. objectives were more like a glowing transparent 'cloud' that highlighted the area? the current ones are kind of
  distracting and draw kinda far through objects." Built: the outline boxes are gone; a soft green haze of drifting puffs round the object,
  hidden behind walls like scenery, fading out from 16 to 30 m; the floating letter stays, no longer seen through walls. Open: whether the
  letter should still show through walls from afar (it used to, which helped find the object), and how strong the haze should be.

### Haunt's slides count, and which big tricks need examples (owner, 2026-12-01)
- "it looks like the slides don't count as over under objects and gaps, can you correct that?" Right: the Surveyor skips sloped things.
  Built: over/unders along each of the five slides where they stand 0.75 m or more off the ground, and a gap under each one where
  there is room to fly. **Decided by Claude**: a double slide counts as one object; the low run-out is not an over/under (no room under it).
- "what're the big tricks we need more examples on?" Counted from every label file: of the tricks worth 300+ points, none has 3
  people confirming it. Nobody has confirmed Power Switch Tap, Ninja Star, Pole Dance, Stall 540 Half Matty Rewind, True Barani or Juicy
  Rollback; Flipani, Maverick Tap Rewind, Immelmatt, Forani, Matty Roll, Cubik's Rube, Juicy Tornado and the disarm tricks have one person;
  Rollani, Inverted 360 Powerloop, Donkey Loop, Cube Eject, Loop to Matty, Mavani, Half Mavvy and others are one person short.

### The Options screen (owner asked, 2026-12-01: "needs some serious love … the text is really hard to read, and the options aren't grouped well"; nothing built)
Read: one long scroll; every checkbox label is a whole sentence in Bungee (a chunky all-caps display font) with its explanation in
small grey mono beside it; "Graphics" holds 13 unrelated things (graphics, performance, the detector worker, K.W.A.D. glow, "maybe"
guesses, the what-counted list); a stray note ("Turn it off if the game runs slowly on that map") sits under the wrong option; the
community learner's numbers are a wall of text for pilots; Controls / Garage settings live on other screens. **Proposed**: tabs down
the side (Pilot & sharing, Sound, Graphics, Camera, Gameplay / HUD, Performance, Advanced, Owner); one row per setting: a short
plain label in the body font, the control on the right, one line of help under it in a readable size; Bungee only for headings;
presets (Low / Normal / High) at the top of Graphics with the detail below a "More" fold; search box; "Back to defaults" per tab; the
learner's report folded away; the GPU warning as a banner at the top when hardware acceleration is off. Open: the owner's go.
- **Built** (owner, same day: "do it."): the tabs, rows, switches, search, banner and per-tab defaults as proposed. **Decided by Claude**:
  "Neon glow on the Vaporwave School" is just "Neon glow" (it lights every map's neon); Pilot & sharing also links to Garage and
  Controls; nothing in what any setting does changed.
- Same day (owner, with a screenshot of the tab: "remove this menu from the options"): the "What the game learned" tab is gone. The
  learning still runs; pilots no longer see the report or the "Forget what was learned" button. Open: whether Forget should live elsewhere.

### Jazzing up the leaderboards (owner asked, 2026-12-01; nothing built)
Today: one daily board per map (UTC day), each pilot's best 2:00 Session, a score sheet and a watchable replay; scores are client-reported;
older days stay in the private repo, unserved. **Proposed**: (1) a podium look for the top three, Skittle badges, a "you" row; (2) more
boards from data the relay already keeps: yesterday's winners, a weekly board, all-time per map, personal bests; (3) trick records: biggest
combo, longest INVERTED, most K.W.A.D. letters, best single trick, "first to land X today"; (4) badges on runs: K.W.A.D. complete,
INFINITY LOOPS / BIG BEN, no-bump run (needs the posted sheet on the board: a relay change); (5) trust: re-fly each posted replay on the
relay or in the weekly run and mark runs whose score the game reproduces (a tick), so cheats sink without banning anyone; (6) social:
race a board run's ghost, rivals (the pilot just above you), a "beat this" share link, a daily champion call-out on the main menu
news; (7) seasons: monthly resets with a trophy for the top three per map. Open: the owner's pick.

### The boards, built (owner, 2026-12-01: "I like everything but the racing, I don't mind having to update the relay")
Built all of the list except racing the leader's ghost. Decisions made on the way: the relay keeps the history as monthly card files in the
data repo (no KV needed; the files are also what the weekly check and the backfill read); one row per pilot NAME, as the board always was by
name (some pilots post from two devices); the week starts Monday 00:00 UTC and a season is the calendar month (UTC); trophies go to each
finished season's top three per map; "verified" is re-fly-based and only ever adds a tick (no run is hidden for failing); records for combo and
INVERTED start with runs posted from this build (older runs did not send them). Open: whether old runs that fail only because the detector has
changed since should get a "from before the check" mark instead of nothing.

### Board runs replay as flown (owner, 2026-12-01)
"When reviewing the runs, it should just replay as the run was flown with the games main UI." Done: the board's ▶ and Watch open the
flight viewer (live HUD and scoring), with a "✎ Review the calls" button for votes. Also checked MoPenguinz's 14,575 (Clappy, 11-28): its
Trippy Spin is a real one (29 laps round the Campus Flagpole in 55 s, wonky nips 95 % of the time), paid 7,375 base (29.5 laps x 500 / 2)
-> 8,924. The owner's label on it arrived as "Trippy Spin, yes", so nothing changes; asked what he meant to relabel it as. Open: whether a
trippy's points should keep growing with laps without a cap (today base x laps / 2).

### Spam rules for long spins and INVERTED (owner, 2026-12-02)
Owner pasted the TPW repeat and back-to-back rules and asked whether they can stop Trippy Spin and INVERTED exploitation. The board: Metal
Craft Fpv 86,319 (85,600 INVERTED, 100 s), MoPenguinz 14,575 (8,924 from one 29.5-lap trippy). Built: every two laps of a lap trick after
the first two are a repeat (100 / 75 / 50 / 0, using up the run's repeats); an INVERTED stretch is one trick (first 10 s pay, repeat ladder
per stretch, back to back -50 % and streak ends); back to back ends the streak for every trick, as the rules text says (settles the open
question). Open: whether 10 s is the right cap; whether to mark or hide old board runs posted under the old scoring; Trick of the Week's
leeway applies to the lap ladder too (TOTW ladder 200 / 200 / 150 / 100 / 0).

## 2026-12-02 — Map Editor base picker, drag to place, K.W.A.D. clicks in flight, two board runs removed
- Owner: "when you choose to edit a map, you should be forced to select a base for it." The Maps screen's Map Editor button now opens a picker of the official maps (plus the pilot's own maps to keep editing); a different base reloads into it and then opens the editor with a new map. Decided: the pause menu's "Back to Map Editor" after a test flight skips the picker.
- Owner: assets can be dragged from the library onto the view, or clicked and then placed with a click on the view (Shift keeps placing).
- Owner: "Remove Mo's big trippy run and Metal's big score from the leaderboards. They were done with the old rules." Both files moved to leaderboard-removed/ in the data repo (kept, not deleted) and dropped from the board index.
- Owner: clicking a trick on the K.W.A.D. list while flying pauses the game and opens that trick's explanation, Tricktionary and prowhooper.com links in the pause menu.

### Organising the home screen (owner asked, 2026-12-02; nothing built)
From his screenshot: button labels cut off in the two-column grid (Leaderboards, RaceGOW racing, Tools & labs); every button the same
weight; the left box holds ten things in mixed small type; the map you will fly is a grey line far from the Maps button; the two boxes
differ in height. **Proposed**: right column of full-width buttons in tiers (2:00 Session big, Free fly; a map card with the thumbnail and
"Change map" in place of the Maps button; Leaderboards, Review Hub, Training; a quiet bottom row of Settings and the owner-only RaceGOW and
Tools); left column only the logo, a pilot card (name, Skittle, best, quick checks as a bar) and News with yesterday's champions; credits,
the prowhooper.com line and the version in a footer; the radio note folded into the input line, shown only when it matters; equal heights.
**Built the same day** (owner: "make it happen!"). Decided by Claude: the footer sits at the bottom of the left box (a strip across the
bottom ran under the music player); on narrow screens the info box stays above the buttons. Open: the owner's look at it.

### Small menu touches (owner, 2026-12-02)
K.W.A.D. definitions: one open at a time (opening a trick closes the other), the prowhooper.com link first. The main menu's tagline is
"By Whoopers, For Whoopers." (under the logo; the footer's "tiny whoop freestyle" went). News updated to Wednesday's text.

### What Over9kfpv's whooplog teaches (owner asked, 2026-12-02; a bug fixed, the rest proposed)
Read the public repo (CC BY 4.0, Hans F: two 1S whoops, Air65 and an Air75 called Crafty, BETAFPV G473 V2, Betaflight 2026.6 alpha; written
findings, no raw logs). Checked against ours:
- **Impacts skew log measurements.** They mask a second either side of every sample over 4 g. Tried on our logs: on the 2026-11-18
  (G473, the other pilot's) flights tracking error fell from 18-89 % to 6-9 % and overshoot from up to 74 % to 25-35 %; on the owner's
  Air65 (2026-11-19) little changed, so "the real quad is springier" still stands. Proposed: Feel Lab and tools/feelfit.js mask impacts.
- **Our logs are ~1 kHz**, so anything above 500 Hz folds back, and an Air65's rotation at ~30k rpm is right there: the buzz band and the
  bum-darts 320-350 Hz peaks may be aliases. Proposed: the test card asks for `blackbox_sample_rate` 1/1 or 1/2.
- **Not our problem**: their decoder reads Betaflight 2026.6 volts 13 % low; ours reads `vbatLatest` / 100 correctly. No 1320 A current
  glitches in our logs (max 21 A), but a guard would be cheap.
- **Numbers**: their Air65 hovers at ~43 % stick and ~27k rpm (the sim ~34k with the current props), the Air75 at ~20k rpm on 4-5 A. One more
  sign the props are too easy to turn: the open "Logged Air65 load" decision.
- **Sound**: a healthy whoop is mostly blade pass plus a 6x-rotation electrical whine; an out-of-balance prop is a 1x tone. Our sound has
  the blade pass only.
- **Fixed**: Feel Lab's measure crashed on flights over ~2 minutes (a spread of every sample into Math.max); a 129 s log hit it.
Open: the owner's pick of the proposals.
- **Built** (owner, same day: "sounds good"): impacts masked in Feel Lab and tools/feelfit.js (a second either side of anything over
  4 g, the sim masked the same), the full-rate logging step on the test card, the motors' electrical whine (7 pole pairs, quiet).
  Decided by Claude: 4 g and 1 s as whooplog uses; the whine's loudness is a guess for the owner's ears.

### Detection: what the condition chart showed (owner, 2026-12-02: "do 1-3")
Laying every detector condition out in one chart showed three weak spots; the owner asked for the first three of five proposals:
1. **"Upside down over the top" was read from one sample.** A pass recorded the quad's up.y at the instant it crossed the line, so a Side
   Loop still rolling over could read sideways (and come out a Jump Rope). Now each over / under pass also keeps the most upside-down
   moment from 0.2 s before to 0.2 s after it (`upMin`, `UP_WIN`), and the over-the-top checks of the jump-rope family (Side Loop, Jump
   Rope, Burrito's jump rope, Cinnamon Roll, the maverick's sideways-upside-down exclusion) read that (`topUp`). Upright checks at a pass
   (a Matty's finish under the bar, a Maverick's top) keep the instant: a window there would only make them stricter.
2. **Seven "inverted" cut-offs had grown across the rules** (-0.15, -0.2, -0.3, -0.35, -0.4, -0.5, -0.6, -0.8; upright 0.4 to 0.6).
   Now four named bands every trick rule shares: `UP_UPRIGHT` 0.5, `UP_NEVER` -0.15 (Cradle, Whiplash, Cinnamon, a Jump Rope's top),
   `UP_INV` -0.3, `UP_BACK` -0.7 (INVERTED points, Inverted Yaw Tracking, Uh-uh). The orbit / trippy pose and the physics keep their own
   numbers (they measure something else: rolled toward knife-edge, not upside down). Decided by Claude: a Jump Rope's top is "never
   inverted" (above -0.15) rather than "fairly upright" (above 0.2); the camera-tilt shift of the bands was left for later (no data says
   which way it should go).
3. **Sloped things needed code of their own** (Haunt's slides). The Surveyor's job 5 (`surveySlopes`) gives sloped bars, beams, rails,
   planks and slides (8-50 deg, 1.5 m or longer, thin) over/unders along themselves in ~1.3 m pieces where there is 0.6 m of air under
   them; not trees (branches), foliage, trim, walls, buildings, fences, or objects that already have a hand-made helper by name. First
   count: Moose's slides 6, Clappy's Twister Slide and footbridge stairs 11, the ship's Grand Staircase 10; none elsewhere.
**Result**, every labelled flight re-flown before and after (159 flights, 373 confirmed labels, 259 rejected calls): confirmed tricks
found 282 -> 282 (none lost, none gained), rejected calls still made 155 -> 147 (a Double Dutch, Flips, Half Mattys, a Roll, Mavvy Rolls).
Benchmark 96.7 % and the bot's stress unchanged. One band was too loose for one trick: at -0.7 a barrel roll round a pole was called
Inverted Yaw Tracking, so that trick keeps its own -0.8 (`IYT_BACK`). Unlabelled calls moved a little (Rolls +10, Split S +6 of ~250
each). Not done: shifting the bands with camera tilt (no data yet says which way); proposals 4 (a weekly list of objects whose labelled
tricks had no pass logged) and 5 (whether "one move, one trick" eats real passes) are still open.

### Map Editor back to the owner, sharing that says what happened, the ship renamed (owner, 2026-12-02)
- "Hide the map editor, as well, for everyone but me": the editor, the Maps screen's button and My maps' New map / Edit are the owner's
  (pilot name + owner key) again. Other pilots keep flying, sharing and downloading the maps they already made.
- The editor's panel loses **Delete map** and **Back to the official map** (Delete stays on My maps).
- **Share with the community had no confirmation and nothing showed under Community.** Found: no shared map had ever reached the
  relay (maps/community/ does not exist in the data repo), the live relay lists maps fine (GET /maps answers an empty list), and the relay
  code accepts every map shape the game builds. What the game showed was a one-second flash at best: most likely "nothing to share yet"
  on a copy that had not been changed. Now every outcome is a message that stays until OK, the relay's refusal is shown with its status,
  and after an upload the game reads the list back and says the map is listed. Open: the owner shares one changed map to confirm it end
  to end on the live relay.
- **Ship Drugs is now Vessel Night Cruise** (title only; the map id, object names and every layout key stay).

### Matty Twister: a check for passing over the object, from the owner's labels (owner, 2026-12-02)
"do you see the matty twister labels i just gave you? we want to make sure there's a check/helpers for the whoop passing over the object."
His run on Clappy's Crane Jib had six Matty Twisters labelled (four corrections, three added); the game called none. **What the data
showed**: (1) the pass over the jib was not logged in two of them because he was 10 m above its over line and an over pass only counted
up to 7 m above any object; (2) the 360 roll at the top reads mostly as YAW while upside down (his camera tilt splits it: 265 + 239);
(3) the flip reads in pieces (105 + 55); (4) a Roll was called the moment the turn ended, before the pass under that makes it a Twister.
**Built**: over passes count up to 30 % of an object's height above tall things (still 7 m on ordinary ones); a Twister witness read from
attitude (over upside down, a full turn about the nose while over it, a forward flip straight after, out under the same object flying
backward); readings of its pieces wait for the pass under and are dropped when it comes. **Result on his run**: 5 of 6 called, the
rejected Roll and Matty Flip gone. **Over every labelled flight**: confirmed tricks found 282 -> 282, rejected calls still made 147 -> 143;
RodFPV's one labelled Matty Twister on another run is now found too. A first version waited too widely for the pass under and cost 5
confirmed tricks (late calls, a Double Dutch read as a Side Loop); the wait now skips sideways passes and stops when no flip follows.
**Not fixed**: one Twister came out under the jib 1.6 m past the tip of its line (no pass under was logged); four moves pilots called a
Forani, two Rollbacks and a Split Yaw are now called Matty Twister (they were called Matty Flip / Roll before, also wrong): what tells
those apart was not found in the numbers. **Decided by Claude**: 30 % of the height;
a turn of 250-540 deg (roll and yaw together); 140 deg of forward flip in all. Open: whether a pass just beyond an object's end should
count as under it; the earlier move's real name.

**One move, one trick: checked, kept** (owner: "just run a check"). When an obstacle trick is called, passes of OTHER objects made
during it are used up, so one flip past an awning, a window and a tree is one call. Re-flew all 160 labelled flights with that rule off
and compared: without it 4 confirmed tricks are lost (two Power Flips, a Double Dutch, a Yaw Spin), 2 rejected Double Dutch calls go
away, and 77 more calls appear (64 Matty Flips, 11 Side Loops: one move called again on a second object). No confirmed trick came back
with the rule off, so it eats no real passes. Left as it is.

### The learned witness retrained (owner, 2026-12-02: "Yup", to fresh numbers)
Off since 2026-11-21 (the owner: hold a week). Retrained on today's labels: 1229 confirmed examples of 59 tricks (877 / 47 before), tested on
144 rejected calls (53 before). **Held-out scores**: names the trick 70 % (every pilot in training) / 52 % (a pilot it never saw); tells a
confirmed call from a rejected one AUC 0.77 / 0.75 (0.75 / 0.70 before); a call it gives under 10 % is 52 % of the rejected and 16 % of the
confirmed. **Against what the game has now**: the Watcher's confidence (library vote included), re-flown on 160 labelled flights, 243
confirmed and 111 rejected calls: AUC 0.68; under 70 % = 17 % of confirmed, 39 % of rejected. So the witness separates them better than the
Watcher alone does. Not measured: the two together (the training examples carry no flight time to join on); the benchmark is 96.7 % with
it voting or not. Per trick it votes on 37 (Immelmann and Mavvelmann dropped below 70 %; Splitback, Blind Loop, Donkey Loop, Ceiling Tap
joined). What it would change: only confidence (it never vetoes or names), so which calls come up in review and Quick check; scores are
untouched. **Open**: the owner's yes to turn it on.
- **Turned on** (owner, same day: "turn it on, let's try it out for a bit"). Decided by Claude: a retrain keeps it on (the trainer keeps
  the `live` mark); it is retrained by hand when working the weekly results rather than in weekly-run.cmd (it needs Python and
  scikit-learn on the owner's PC). The page grows by ~600 KB. Open: whether it stays on after the trial.

### Matty Twisters on the Crane Counter-jib: the camera's line of sight (owner asked, 2026-12-02; nothing built yet)
"are those not getting called due to my camera angle? … it's more about where the drone is looking and how it's moving vs its
perceived angle." Two new runs, both Clappy, camera 30 deg. **The Crane Jib run** (7 Twisters labelled): the build it was flown on
predates this morning's Twister witness; re-flown on today's code 6 of 7 are called. **The Counter-jib run** (4 labelled, 0 called, still
0 today). Measured from the attitude itself (the quaternion, not the gyro's tokens), the turn at the top of each is 276-353 deg about the
**camera's line of sight**, 173-306 about the body's roll axis, ~0-140 about the direction of travel. The detector cuts the rotation into
per-axis pieces, and with a 30 deg camera, the quad half pitched over and the flip already running, those pieces read as a big yaw and a
small roll (e.g. yaw 308 / roll 0, yaw 306 / roll 69): so yes, the owner's read is right for the twist itself. Two of the four also fail
for other reasons: one crosses over the counter-jib sideways (the witness skips sideways over passes as a jump rope's top), one's flip
was already under way when the twist started. **Proposed**: judge the Twister's turn about the camera's line of sight from the attitude
log (a full turn, about 300-420 deg), and look again at the sideways and flip-order checks against these labels; re-fly every labelled
flight before and after. Wider idea: other tricks defined by "a roll" (Rubik's Cube, Power Roll, Juicy Flick) may read better the same way.
- **Built** (owner, same day: "Yup."): the Twister's turn is read about the camera's line of sight when the gyro's pieces do not show the
  roll; sideways over passes count only that way; a flip already under way may carry through the turn. Counter-jib 0 -> 3 of 4, nothing
  lost on any labelled flight, the rejected Matty Flip on the jib run now a Twister. **Decided by Claude**: 75 % of the roll + yaw must be
  about the line of sight (a flat yaw spin is 50 % at a 30 deg camera). **Watch**: 14 new Twister calls on older flights, 11 from sideways
  over passes, nobody has labelled them yet. Not done: the same reading for other "roll at the top" tricks.

### Matty Twister: three more on the Crane Jib, and the Forani (owner, 2026-12-02)
"only one got called correct, why? one was called a forani, and what happened was way off from the description". **Why**: two of the
three were Twisters by every measure but tripped on details: one's flip was still turning as he passed under the jib (the game only
counted finished pieces of it), the other came out under the jib still a little tipped (up 0.41 where the check wanted 0.5). The
**Forani** call: the Forani rule (half flip forward, a 180 inverted yaw, the second half of a Matty) found the yaw piece of his twist
(175 deg of yaw, read beside 263 deg of roll through the 30 deg camera) and never looked at the roll. **Built**: the unfinished flip
counts, the way out may be a little tipped, a Forani's inverted yaw may not carry 200 deg or more of roll, and the Twister reading may
replace a Forani, Mavani or Mavik's Loop. All three of his are now Twisters, the Counter-jib run 4 of 4; nothing lost on any labelled
flight. **Decided by Claude**: 0.3 for "upright enough" coming out, 200 deg of roll for "a twist, not a yaw". **Open**: the same
camera-angle reading may be what is wrong with other yaw-while-inverted tricks (Barani, Mavani, Rollani, Inverted 360 Powerloop).

### Does the camera angle trick the other upside-down spin tricks? (owner asked, 2026-12-02; research, nothing changed)
Checked every labelled Barani, Mavani, Rollani, Flipani, Inverted 360 Powerloop, Donkey Loop, Inverted Yaw Spin, Forani and True Barani on
today's code, and measured each one's turn while upside down from the attitude itself (about the quad's yaw axis, its roll axis, and the
camera's line of sight). **Finding**: no. Pilots really yaw in these: confirmed Baranis read 159-187 deg of yaw with 0-7 deg of roll, Mavanis
152-235 / 0-3, Donkey Loops 297-482 yaw with mostly little roll, whatever the camera angle (20-42 deg). The camera only bends tricks whose
spin is a ROLL (a twist round what the pilot sees), which a tilted camera turns partly into yaw: the Matty Twister (fixed today). **Scores on
today's code**: Barani 5 of 6 confirmed found (the miss is a bot flight), Mavani 3/4, Donkey Loop 3/3, Rollani 2/2, Inverted Yaw Spin 12/13,
Inverted Yaw Tracking 3/3; no rejected Barani, Mavani or Rollani call is still made. **Still wrong**: one Inverted 360 Powerloop (RodFPV,
Clappy, 394 deg of inverted yaw) called a plain Powerloop; one Mavani called Orbits + Matty Flip; three calls of Inverted Yaw Spin pilots
said were a Donkey Loop, a Rollback and a True Barani (the game has no True Barani reading of its own). Few examples: Barani 6 from 4 pilots,
Rollani 2, Inverted 360 Powerloop 1, Flipani and True Barani none. **Open**: the owner's pick of which of these to fix.

### True Barani from the owner's and Toasty's labels (owner, 2026-12-02)
"Here's the rules for the true barani, it should line up with what toasty and i labelled." Measured: Toasty's three on Haunt's coaster
(the owner agreed on two) are a half roll with the nose going forward over the track, an inverted yaw that runs on as it comes upright,
out under the track the other way; the book's pitch-flick-then-pitch-back pattern never matched. **Built** as an attitude witness (the
flick mostly roll with some forward pitch; then the yaw; then the pass under). **Decided by Claude**: the "mostly roll" test (roll at least
1.8x the pitch): without it the same shape fired 98 times on old flights, mostly Mavanis and Donkey Loops (their flick is all pitch); the
end may be flying forward or backward (Toasty's end backward, the book's "second half of a powerloop" forward). **Result**: all three of
Toasty's coaster True Baranis called; nothing confirmed lost except one moment the owner and Toasty disagree on (mx59f086dtgv at 35.9: the
owner said Inverted Yaw Spin, Toasty True Barani; now True Barani). 17 new unlabelled calls, mostly round Clappy's footbridge. **Open**:
that one moment; whether the unlabelled footbridge ones are True Baranis.

### Confirming tricks: the slip, and making it harder to make (owner, 2026-12-02; nothing built yet)
"The inverted yawspin was a slipup of trick confirmation. We should see how we can make that process a bit smoother and less
confusing." What the files show: three queue moments of Toasty's flight answered 8-14 s apart from the Review queue; the first two
corrected to True Barani, the third a plain yes on the game's Inverted Yaw Spin. Ways a yes can go out by accident today: Y in the
hub's player confirms at once, and with no call playing it confirms the first unanswered call; closing a review with calls moved but
not answered offers "OK counts them ✓"; the 10 s Undo only shows in the hub's top bar, not in the player where the answer was given.
**Proposed** (the owner's pick): (1) a confirmation strip in the player after every answer ("You said: Inverted Yaw Spin ✓ · sending in
10 s · Undo · Change"); (2) Y / N only for the call that is playing, never the first unanswered one; (3) on closing with unanswered
changes, "send nothing" as the default instead of counting them ✓; (4) for other pilots' runs, a short summary before anything is sent
(each moment and your answer, Send / Edit); (5) "My answers" in the Review Hub: every verdict you sent, changeable later (a change sends a
new label, and the pooling already keeps each person's last answer); (6) the "No, it was…" pick and the ✓ as two clearly different
buttons, the picked trick named on the button. **Open**: which to build; whether to correct the slipped answer in the data now.
- **Built** (owner, same day: "All of the aboveeeeee"): all six, and the slipped answer corrected in the data. Found on the way: the
  "it was…" dropdown listed "✓ <the call> (correct)" first, right under the placeholder: the likeliest way the slip happened. Decided by
  Claude: the strip shows for 8 s at the top of the view; "✓ The rest were right" is gone from other pilots' runs; "My answers" lists
  answers from this browser only (500), own-run answers only when sharing was on; a change to an own run needs sharing on.

## 2026-12-03 — How to make RaceGOW better (proposals, nothing built)
- **Asked** (owner): "how could we make the racegow section better and function better?" RaceGOW is open to the owner and
  MoPenguinz (since 2026-12-02).
- **Found**: no shared track and no race time has ever reached the data repo (no tracks/ or racetimes/ folders), though the game
  posts them and the relay code has the routes. Either the deployed relay predates them, or the posts fail quietly. Sharing,
  community tracks, race boards and downloaded ghosts are therefore untested in real use.
- **Proposed**, in order:
  1. Make sharing work and say so: check the live relay's /tracks and /raceboard, redeploy if old, and show the relay's answer
     when a share or a lap post fails (as map sharing does since 2026-12-02).
  2. A track browser: the 25 real layouts grouped by event (RaceGOW 1, 2, 3, 6) with a picture each, filters, difficulty and lap
     estimate, separate from "My tracks"; community tracks with pictures and who made them.
  3. A results screen after each run: lap and sector splits against your best, the theoretical lap, a "race my ghost again" button
     and a beat-this link like the trick boards.
  4. The racing line: draw the layouts' own flight lines (`guide`, in the repo, unused) as a line on the floor or a guide ghost.
  5. Fixed ids for Track 8, so every pilot's copy has the same board.
  6. Route tools in the editor: click an opening to add it to the lap, the same tools the Route Picker had.
  7. Then open RaceGOW to every pilot.
- **Open**: which of these to build, and in what order. Not proposed again: RaceGOW event rules (the owner passed on them 2026-11-27).

## 2026-12-03 — RaceGOW moves to a mall
- **Asked** (owner): "the main racegow room is quite small. i hate it. it's claustrophobic. can we make the default racegow level the
  interior of a 3 story 90's shopping mall, and racegow tracks take place in a big atrium in the center?"
- **Built**: The Galleria, a three-storey 90s mall (terrazzo, peach plaster, teal rails, neon, invented shop names, a skylit atrium 24 x 18 m
  and 15 m tall, two wings with escalators, a food court, a glass elevator, palms). It is the default venue; the 25 real layouts and Track 8
  stand in the middle of the atrium. The other rooms stay in the picker for new tracks.
- **Decided by Claude**: tracks stay their real size (RaceGOW tracks are 2-3 m across, so the atrium feels big around them); the whole mall
  is flyable and solid; shop names are made up (no real brands); the atrium's middle 9 x 9 m is kept clear; old personal bests on the
  built-in tracks no longer show (the venue is part of a track's key; no lap times had been shared).
- **Open**: the owner's look and feel after flying it; whether the old rooms should go; more in the atrium (a fountain, kiosks) if he
  wants it busier; a mall-wide time trial using the wings and escalators.

## 2026-12-03 — Why RaceGOW's rules were left out, and building tracks on a grid (owner asked; nothing built)
- **Rules**: left out of the morning's list only because on 2026-11-27 the owner said "none of it; we're doing our own thing well enough
  with tricks" about WebFPV's RaceGOW list (fastest three consecutive laps, the build rules as checks, rule 7). Nothing is wrong with them;
  they are RaceGOW's public rules. Open: whether to bring them back (they would fit the grid editor below as its checks).
- **Grid idea** (owner): the world as a grid; place pipes on it; the pipes make invisible faces that can be gates, and open squares can be
  "painted" as gates too; pick gates in order for the lap and flip which way each is flown. **How it fits**: the data already works this
  way. The 25 real layouts are pipes on a 24 in grid plus openings on grid squares (shaped ones as several squares), and the importer turns
  them into PVC pipe elements, invisible checkpoints (`cells` for shaped ones) and a route of steps (repeats, `!` = the other way). What
  is missing is the editor: today pipes and checkpoints are separate blocks placed freely, and the lap is built from a list.
  **Proposed**: a grid mode in the RaceGOW editor: draw pipes node to node; every square on the grid (upright both ways, and flat for
  dives) is a face; squares closed by pipes show as openings, any square can be painted, touching painted squares merge into one gate; a
  lap tool where clicking a face adds the next step (again = through it again), an arrow on each showing the way through, a click flips
  it; furniture and IGOW gates stay free-placed. Open: the grid size (24 in always, or per track), whether painted gates show while
  racing, horizontal faces for dives in the first version.

## 2026-12-03 — The dead mall, the grid editor, the Atrium Circuit (owner: "do it all baybee")
- **Answers**: the grid is 24 in; painted gates show faintly while racing; flat faces (dives) are in. Then "dial back the 90's theme on the
  mall, it's so hard to see the racegow gates against the signs and everything. can we make it an abandoned mall?", with a level brief (a dead
  mall's atrium, an 8-part lap, gimmicks and race modes).
- **Built**: the mall abandoned (grime, dark open storefronts, faded unlit signs, a collapsed skylight with shafts of light, a few working
  tubes, exit signs, a dead fountain, a bridge across the atrium, escalator skeletons, an old mobile, drips / groans / echo while racing);
  the grid tools (Pipe, Paint, Lap) in the race editor; every invisible gate shown faintly while racing; the brief's lap as The Atrium
  Circuit.
- **Decided by Claude**: tracks still sit in the middle of the atrium (the fountain went to x -8 and the bridge to floor 3 so they stay clear);
  the escalator to floor 3 now lands on floor (it came up into the void before); painting only offers squares next to the structure (any
  square in empty air would be picked first otherwise); in Lap mode the way through is the way you look at the gate.
- **Not built** from the brief: its race modes, swaying banners, falling debris, dust that cuts visibility (the world is static; the shafts
  are drawn only).
- **Open**: the owner's look at the mall (too dark?); the race modes; whether unclicked gates should drop out of a lap built with the Lap tool.

## 2026-12-03 — Does the Donkey Loop rule match the book? (owner asked; nothing changed)
- **Book**: a Maverick loop; during it a 180 pitch down to invert, a 360 yaw spin, then complete the loop.
- **Rule** (`OBSTACLE_TRICKS`, draft): `P-~180 Ya360i P*~180` with under, over, under of one object. The shape matches: pitch down to
  inverted, a 360 yaw while upside down, a half flip to finish, round one object. On 2026-12-02's check all 3 confirmed Donkey Loops were
  called (their yaw read 297-482 deg).
- **Looser than the book**: it does not check the Maverick part (the climb and the start of the loop flown upright, looking forward), when
  the pitch down happens relative to the pass over, or which way it finishes. Offered: tighten like Mavvelmann (upright and travelling
  backward up to the flick, the flick near the over pass, out under the object). Open: the owner's call; 2 pilots, 6 confirmations so far.
- **Decided (owner, same day)**: labels first. Gather clean Donkey Loops from more pilots and labelled near misses (the yaw off a
  Powerloop start = Inverted 360 Powerloop, a 180 yaw = Mavani, a late flick, no pass back under), then re-fly the labels and tighten
  only where real flights split. Rule unchanged until then.

## 2026-12-03 — RaceGOW 2: a racing system design (owner asked for a full design; nothing built)
Doc: https://claude.ai/artifact/97gNoV7SkPfd6Lnsn5CCmR. Builds on racegow.js / raceedit.js. Key points:
- Guidance is a layer over the race: gates alone judge a lap. A stored racing line (`pro-whooper-track/3`: `line`, `guide`,
  `sectors`, `lap.strict`; trackHash unchanged by the line) with a logical gate-to-gate path always there, a deterministic generated
  line (relaxation inside openings and clear of geometry, speed profile from curvature), author edits / paint, later a line from
  pilots' fastest laps.
- Cues kept off the middle of the view: thin ribbon 1.5-8 m ahead, floor shadow coloured by speed, next-gate outlines, approach
  brackets, a rim cue for off-screen gates (replaces the 3D arrow); Beginner / Normal / Minimal / Off; fades by proximity, being on
  the line, speed, turns only, and adaptive per sector between laps.
- A new gate judge testing every nearby gate (grid broad phase, arming, debounce), missed gates = an invalid lap, gate snapshots
  for rewind and sector practice, a line ghost flown by the bot, three-tier validation with a reachability voxel grid and "Fix all
  safe", replay line layer, heat map and consistency.
- Build order: judge, validation, logical path cues, generated line, practice tools, line ghost, editor tools, adaptive,
  analysis, import the events' flight lines. Open: invalid vs untimed laps with a miss; quad centre vs whole quad through a gate;
  ribbon colour; line ghost as par; the relay redeploy.
- **Decided (owner, same day)**: a lap with a missed gate is invalid (timed, no record); a gate counts by the quad's centre (the
  racing norm; may adjust later); ribbon white with a speed tint; no line-ghost par on the board; relay redeploy once it is all built.

## 2026-12-03 — RaceGOW 2 built (owner: "complete 1 through 10")
All ten steps of the design are in (CLAUDE.md "RaceGOW 2" has the detail). What changed from the doc while building:
- **A pass through a later gate is not a miss on its own.** In PVC structures the openings sit side by side, so flying to the wanted
  gate often goes through a later one. The judge remembers it and calls the gates missed only when the pilot carries on to the step
  after it (or the lap's end) without coming back. A real skip is still caught one gate later.
- **Arming is 15 cm, not 30 cm**: the tight PVC layouts re-use openings a section apart.
- **The format string stays /2** (older copies of the game still open the tracks); the new fields are optional; /3 is read.
- **The events' flight lines**: 5 of the 20 fly every pass cleanly through the openings and are used as is; the others are animation
  lines that clip the frames, so those tracks ship a generated line instead (26 of 27 samples fly clean; RaceGOW 6 Track 4 does not).
- **The bot (line autopilot) flies open rooms well but not yet the 24 in PVC laps**; what it cannot hold is a note for the author, not
  a warning, and the line ghost falls back to the line itself at its speed.
- **Keys**: Backspace rewind, P sector practice, L line drill, J guidance, Tab more (T and V were taken: T flips over, V the sticks).
  Lap review opens from the results screen and the pause menu.
- **"Gates facing away from the route" is a note**: hairpins through a gate are real layouts.
Open for the owner after flying it: how strong the ribbon and floor shadow look, the adaptive pace (3 clean laps = 15 % less), whether
practice should start from the line ghost when there is no best lap, the bot through PVC.
- **Overlays on screen (owner, same day, with a screenshot: "really hard to see anything … a terrible mess")**: an Overlays panel while
  racing (O): guidance mode, each drawing on or off, gates Next / Next two / All / None, the ghosts, line brightness. Defaults made calm:
  the line ahead dimmer, brackets at the next gate, only the next two gates; the floor band, breadcrumbs and every-gate-faint are off
  unless turned on. The floor band no longer climbs onto pipes and panels.
- **The owner's overlay setup is the default (same day, "make this the default settings")**: guidance Off, only the next gate shown,
  no racing line, floor band, brackets, breadcrumbs or ghosts, adaptive on. Every pilot is moved to it once; the panel's Defaults
  button goes back to it. Everything else stays one click away in the Overlays panel (O).

## 2026-12-03: what Velocidrone's RaceGOW 6 Track 5 teaches us (owner's video, Video_Project_162, not in the repo)
The owner flew RaceGOW 6 Track 5 in Velocidrone: about a minute of Perpetual Race (open class), then a three-lap single-class
Fastest Time race (laps 24.4 / 18.9 / 20.9, holeshot 1.45 s, total 65.4 s; the track's board is led by 12.4 s, mostly on the Tiny Hawk).
Read from frames:
- **Gates**: the PVC itself glows (bright lime tubes), so the structure reads against any background. Openings are not drawn; the
  next one has a small marker in its middle (four little prop rings, a quad's outline). When the next gate is off screen, a cyan
  chevron sits at the screen edge. That is all the guidance there is, close to the owner's new RaceGOW 2 defaults.
- **Timing**: race time runs from GO, but lap 1 starts at the first gate (the holeshot is timed on its own). The HUD's lap time shows
  the LAST lap and does not run. For 2 s after each lap: "POSITION 108, DELTA TIME +21.725", meaning the lap's place on the
  track's world board and the gap to first. A small timing tower shows pilot, lap and gate number.
- **The loop**: Change Track lists every track with stars (and how many people voted), scenery, your 1-lap and 3-lap bests, and
  verified / community / new / favourite marks, plus FLY. A format list sits beside it (Perpetual, Laps, Minutes, Three Lap Race,
  Event, Qualify; Open or Single class). Each race starts with the quad on the start pad, START, then a big 3-2-1 with the mode named.
  ABORT stays on screen the whole time. At the end: a race sheet (holeshot, each lap, best, total, Rate track), then the track's
  board (quad model column, Find me, pages, a time filter). Back puts you on the pad again, so another try is one click.
- **Fair boards**: single class means everyone flies the same quad, and the board says which quad.
- **Scale check**: our RaceGOW 6 Track 5 has 14 passes a lap, as their gate counter does. `RG.estimate` says 14.8 s (good-pilot
  pace); our racing line's speeds add up to 9.0 s, well under the world's best 12.4 s. The line's speed model (`LINE.aLat` 25, cap
  6 m/s) is too optimistic for 24 in PVC, and the line ghost is the delta reference until a pilot has a best lap.
Ideas put to the owner (nothing built yet): glowing PVC as a venue / track option; a centred next-gate marker instead of a faint panel;
holeshot plus lap 1 timed from the first gate; a "last lap / your rank / gap to first" flash after each lap; per-track 1-lap and 3-lap
bests on the cards; a Perpetual (practice) vs Three-lap race choice with a 3-2-1; a Back-to-the-pad retry loop and Rate track; a quad
class on race times; slowing the line's speeds so a perfect lap lands near the real world's best.
- **Built the same day (owner: "1, 2, 3, 4", and "how can we overhaul the whole racegow submenu to something that makes sense?")**:
  glowing PVC, a next-gate marker with an edge arrow, holeshot and a flash after each lap (place on the board, gap to first), a
  start pad with a 3-2-1 for races and time attacks, a results sheet with Rate this track (needs the relay redeployed), Practice /
  3-lap race / Time attack, and a new RaceGOW screen: tracks as a list grouped by event with your bests and the rating, the picked
  track in a side panel (plan from above, record, top laps, format, one Race button), build and import under the list, and no
  racing settings on it (they live in the Overlays panel). The line-speed calibration (item 6) is still open.
- **Wide turns (open question, same day; owner: "you COULD take that turn wide super wide … what system could we come up with")**: in
  the mall's atrium nothing stops a pilot swinging far outside a 24 in track, where a real event's room would. Proposed: a **race box**
  per track (made from the structure plus a margin, editable), drawn as faint netting, with a choice of what it does: a soft **net**
  that bounces you back, an **out-of-bounds** rule (pass through, the lap is marked and does not count), or **off** (wide is allowed;
  boards may want a separate "open" class). Waiting on the owner's pick.
- **Wide turns, decided (same day; owner: "it's more that just, going wide costs distance and time")**: no race box, nets or
  out-of-bounds rule. Like Velocidrone (an open hillside, nothing round the structure), the distance a wide turn adds is what keeps
  pilots tight. Our part is only to keep that true in the sim: a whoop must not carry so much speed through a turn that a wide sweep
  beats the tight line (the racing line's 9 s on RaceGOW 6 Track 5 against the real 12.4 s record says cornering may be too easy; check
  before tuning).
- **The racing line is a guide, not a par (same day; owner: "you are taking the line too literally. An optimal line is often defined
  by a pilot's skill")**: the generated line is one sensible way round, not THE line, and its speeds are not a target. So its 9 s on
  Track 5 is not evidence that cornering is too easy, and the sim is not tuned to it (the note above is withdrawn). Open: the delta
  still measures against the line ghost until a pilot has a best lap of their own (`race.R.ref` in rgguide.js), even with the ghost hidden.
- **Free flight round the track (proposed, same day; owner: "a system that will allow for better free flight around the track, so long
  as the appropriate gates are hit")**: today's judge punishes wandering: passing through ANY later opening the right way is remembered,
  and a second later one in order, or the start / finish line, marks every gate between as missed and the lap invalid (`pend` / `skip`
  in `Race.prototype.step`). A wide loop through the structure can therefore kill a good lap. Proposed: only the next gate counts and
  every other opening is ignored, either way (no "wrong way", no "ahead"); the start / finish closes a lap only when every gate was hit;
  a gate is called missed only when it is unmistakable (the pilot flies the next three gates after it, in order, the right way): then the
  lap carries on, timed but invalid, as decided before. The marker and edge arrow always point at the gate still owed. Waiting on the owner.

## 2026-12-03: the official RaceGOW 6 Track 5 video (owner's upload; not in the repo)
The event's own announcement: MrE & Blastaa's design, sponsored by Average Jane & Joe, built in a small garage and flown once in FPV.
- **The track is a kit**: the video gives a parts list per piece: Left Side 9 sections, 2 elbows, 3 tees, 1 four-way, 2 five-ways;
  Right Side 6 sections, 3 tees, 2 four-ways; Start / Finish 3 sections, 1 elbow, 3 four-ways; a 1-section Spacer that sets where
  the pieces stand. Our layout of Track 5 has exactly 19 one-section pipes in those groups (9 at u 1, 6 at u 3, 3 in the start, the
  spacer on the floor): the import is right.
- **It is built at home**: pilots build the same track from the list and fly it; "Join the fun on Velocidrone, every Thursday 5 pm PST";
  an official IGOW judge; the next tracks (Track 4 and 6) come out on a date (December 4th).
- **Look**: white PVC with a red-blue-red tape band round the middle of every section; real slip fittings (elbows, tees, four- and
  five-ways) at every joint; the track stands on interlocking foam mats, 2 ft squares, so the floor is the section grid. A cat sat
  in the track ("Cat obstacles are optional").
- **Flying**: a tight, slow, deliberate lap in a small room; the walls are a metre or two away.
Ideas put to the owner (nothing built): taped pipes and real fittings by joint type; a foam-mat floor under each track on its grid;
a parts list on every track (the editor counts sections and fittings, "Build it at home"); a Featured / This week's track with its
own board and the Thursday event time; an optional cat.
- **Free flight, built (same day; owner: "Do these")**: only the next gate counts; other openings, either way, are ignored; the start /
  finish closes a lap only when every gate was hit; a gate is missed only after three later gates flown in a row, in order, the right
  way (then the lap carries on, timed but invalid); the marker and edge arrow point at the gate owed. `JUDGE.CHAIN` 3, `CHAIN_GAP` 8 s.

## 2026-12-05: RaceGOW review: knowing which gate is next (owner: "its flow isn't very intuitive"; proposed, nothing built)
Looked at a race of RaceGOW 6 Track 5 as the pilot sees it (headless shots). What is wrong:
- **Everything glows the same lime**, so the next opening does not stand out from the structure; the marker is a small flat icon in a
  wall of bright pipes, and at the start it sits under the DISARMED text.
- **A point does not say which way through**: an opening is flown one way, and the same few openings are flown several times a lap
  (15 passes on Track 5); the marker has no direction, and from behind it looks the same.
- **Nothing says what comes after**, so every gate is a surprise and the turn out of it starts late.
- **No sense of progress**: no gate count, no sound or flash on a gate taken; a pass that did not count is silent.
- **No way to learn the lap first**: the race starts cold; the line / ghost help is off by default and all-or-nothing.
- **Clutter**: the hot-laps line is written twice, the music player and Feedback tab sit over the view.
Proposed, in order: (1) the next opening's own pipes light up in a colour of their own (cyan) while the rest of the structure dims,
the one after in a fainter second colour; (2) chevrons flowing through the opening the way it is flown, a red "other side" mark from
behind; (3) a tick sound and a flash on every gate taken (pitch rising through the lap), "GATE 4 / 15" on the HUD; (4) a short thread
from the next gate to the one after (not a racing line); (5) "Show me the lap": before a first race on a track a ghost flies the
route once with each gate lighting in turn, and a Learn lap with every gate numbered; (6) help that grows only when lost (no gate for
~5 s: the arrow grows, a thread from the quad to the gate); (7) tidy the HUD (one status line, no music player or Feedback tab while
racing, the arm text clear of the marker). Waiting on the owner's pick.
- **Built (same day; owner: "1, 2, 3, 4, 5, 6")**: the lit gate with the structure dimmed, the flow through it and the red cross on
  the wrong side, a tick and a count on every gate, the thread to the gate after, Show me the lap (once before a first race on a track,
  and on U) with numbered gates that stay for the first lap, and the growing arrow and thread when lost. The HUD tidy (7) was not picked.
  **Decided by Claude**: the show uses the chase camera at 0.6 of the line's speed and stops just short of the start line (no lap is
  recorded); "lost" is 5 s armed with no gate; the after-gate colour is pale violet; the structure dims to half. **Open**: the owner's
  eyes and ears on it (colours, how loud the tick is, whether the show should play in FPV, whether auto-play before a first race is wanted).
- **Owner after flying it (same day)**: "the bot flight is awful, it's way too fast lol. let's ditch that. the effects do work good, but they're way too strong and intrusive. the bread crumb trail looks good but might be a bit much with the lit gate thing. let's also ditch the numbers too. can we make the light blue gate effect a bit more sci-fi ghosty?" **Changed**: Show me the lap and the gate numbers removed; the next gate is now a thin light-blue shell with a faint halo and a see-through scan-line film, breathing slowly; the flow copies, the gate-after outline and the trail are much fainter, and the trail has its own Overlays switch (Trail) so it can be flown with or without the ghost gate; the structure dims to 0.78 instead of half. Open: whether the trail should be off by default; the HUD tidy.

## 2026-12-05: jump-rope tricks against prowhooper.com (owner: "still a bit off … tell me where we're off"; review only, nothing changed)
Read the five pages (Jump Rope, Cinnamon Roll, Burrito Roll, Side Loop, Double Dutch) and the jump-rope branch of `matchObstacle`.
Label counts over all history (not re-flown, so they include calls made under older rules): Jump Rope 3 yes / 5 no (3 were Double
Dutch), Cinnamon Roll 1 / 8, Burrito Roll 4 / 10, Double Dutch 5 / 16, Side Loop 1 / 0 plus 5 the game called Double Dutch, Roll or Burrito.
- **Side Loop vs Double Dutch are told apart by roll speed; the site tells them apart by direction and attitude.** Side Loop = roll
  TOWARD the object all the way round, inverted over the top. Double Dutch = an upright jump rope with a 360 roll the OPPOSITE way at
  the peak. Our `fast` test (270 deg at 330 deg/s, or 220 deg in under 45 % of the loop) turns a quick side loop into a Double Dutch,
  and never looks at which way the roll goes (`latS` is on the pass and used only by the Burrito).
- **Double Dutch** also takes a 220 deg roll (site: 360), does not check the quad was upright before and after the roll, and the page
  now starts under the object.
- **Cinnamon Roll** never checks the passes: any ~360 yaw token with two sideways passes of one object. The site: under, over for the
  first half of an orbit, back under as it ends, half way round at the top, camera on the object. A slow yaw can also fall under the
  token threshold, so real ones may be missed while quick yaw spins near an object are taken. Our Tricktionary text is the older wording.
- **Jump Rope**: the site is over the object sideways and down the far side; ours needs an over AND an under within 3 s in opposite
  directions (and takes under-then-over). No yaw is checked (sideways travel stands in for it).
- **Burrito Roll**: in line since 2026-11-23; the roll may be as little as 150 deg where the site says "a roll".
- Points and difficulty match the site's outdoor values; our category is "Jump Roping", the site's "Jump Ropes".
Proposed: (1) Side Loop / Double Dutch by roll direction and attitude; (2) Cinnamon Roll by attitude (yaw from the attitude log, U-O-U,
half way at the top); (3) the owner's call on whether a Jump Rope needs the pass back under; (4) re-fly every jump-rope label before and after.
- **Built (same day; owner: "1, 2 and 3 … no. the sites text is the law")**: Jump Rope is the site's hop (a yaw, sideways up and over,
  down the far side; no pass back under); Double Dutch is a roll placed AT the peak of a jump that starts or ends under the object,
  judged by where the roll sits in the loop, not its speed; Cinnamon Roll is read from the path and attitude (under, over half way
  round, back under, upright, looking at the object), so a slow yaw counts; the game's text for Cinnamon Roll and Double Dutch
  follows the site's pages. **Correction of my own**: I told the owner the site separates Side Loop and Double Dutch by roll
  direction; worked through, both roll the same way relative to travel (his two confirmed Double Dutches roll that way too): what
  separates them is where the roll is (all the way round from under the object, or a full turn at the peak of an upright jump).
  **Decided by Claude**: every number (in CLAUDE.md); a Jump Rope needs a yaw and a climb before the pass and a descent after, so
  crabbing level over things is not one; a Double Dutch needs a pass under within 2.5 s. **Re-flown** on the 31 labelled flights:
  rejected Cinnamon calls 3 -> 0, rejected Double Dutch calls 6 -> 2 (3 of 3 confirmed kept), Double Dutch calls 26 -> 14.
  **Open**: 6 new Jump Rope calls nobody has labelled; the owner's two "Side Loop" corrections on Haunt logged no pass at all (the
  thing he looped has no helper or he was too high: which object?); `Powerloop` label on a jump with a roll over the Ring Truss now reads Double Dutch.

## 2026-12-05: every other trick against prowhooper.com (owner, going out to fly: "review … its description vs our game rules and report"; nothing changed)
All 93 pages read today; the report is docs/TRICKTIONARY-AUDIT-2026-12-05.md (mirrored to the Project). Points and difficulty match
everywhere they are stated. 62 tricks match the text; 9 differ by an earlier decision of the owner's (Segmented's 0.18 s stall,
Beginner Matty without the climb back over, open-air Building Dive / Powerloop / Matty / Split S, Cradle never inverted, DRT by roll
per lap, Wall Ride's distance, one-lap spins, True Barani's roll flick); 17 are looser than the text with nobody having decided it
(Loop to Matty's passes through the cube, the Maverick part of Half Mavvy / Mavik's Loop / Mavani / Donkey Loop, the backward exit
of Stall Flip / Stall 360 Rewind, Inverted Uh-uh's swings, the lower gap limit of Knife Edge / Ninja Star, and others). Site pages
that changed: Orbits (no "two orbits" as read today), Pole Dance (a first line that looks pasted from another trick). Not in the
game: Indoor Rubik's Cube. **Open, the owner's calls**: which of his earlier decisions stand now that "the site's text is the law";
which of the looser rules to tighten first (proposed: Loop to Matty, the Maverick part, the stall rewinds' exit).

## 2026-12-05: the audit's answers built (owner: "1 segmented, change. 2. Matty change. 3. No open air change. Leave rest. Do 1 through 3")
**How it was read** (the owner was out flying; say so in the report): of section A's rows, 1 Segmented -> the text's 0.5 s stall; 2 Beginner
Matty -> the climb back up and over is required; 3 Building Dive -> no open-air dive; the rest of section A stays. "Do 1 through 3" = the three
proposed fixes: Loop to Matty's cube passes, the Maverick part of Half Mavvy / Mavik's Loop / Mavani / Donkey Loop, the stall rewinds' backward
exit. If "No open air change" meant "leave open air alone", the dive is one line to put back.
**Built** (sim.js; details in CLAUDE.md "Six more rules moved to the site's text"): `SEG_GAP` 0.5 with shorter pauses joined into one sloppy
flip / roll; Beginner Matty as over, under backward, over; Building Dive only beside a building; Loop to Matty needs a side opening in and a
backward pass out of a side; `mavFirstOK` for the four maverick-family tricks; stall rewinds wait up to 1.5 s for backward flight and
otherwise become the plain Flip / Roll.
**What it cost and gained on the labelled flights** (54 flights; confirmed found / rejected calls still made): Segmented 4/4 -> 1/4, 5/7 -> 2/7;
Building Dive 9/12 -> 4/12, 5/8 -> 1/8 (four of the lost confirmed ones are the owner's own open-air dives); Stall Flip Rewind 6/6 -> 1/6
rejected with its one confirmed kept; Stall 360 Rewind 10/16 -> 5/16; Beginner Matty's one rejected call gone, its 4 confirmed still not found
(they were not found before either); Mavani 3/5 -> 2/5; the others unchanged.
**Left open**: the site's own Segmented demo clip (pause ~0.25 s) no longer counts as Segmented; it is out of the benchmark's demo cases
(bench 96.7 -> 96.5 % from two fewer perfect episodes) but still in the trick library as a reference example. The four confirmed Beginner
Matty labels and the two Loop to Matty labels are worth a look with the owner (which object, what was flown).

## 2026-12-06: the weekly run from the owner's PC, and the witness retrained (owner: "Retrain the witness, push to live.")
- The PC run first stopped at "pull stopped with code 128": the data folder had been stuck in a rebase since 2026-12-01 (a local "Board
  verification" commit against the cloud's verified.json). The owner aborted it and reset to the remote; the run then took 3 h 35 min.
  **Open**: the runner should name a stuck rebase / unpushed commits in plain words before pulling (offered, not built).
- Results merged (PR 3): library 1443 examples of 103 tricks; three new confidence floors (Inverted Yaw Spin 60 %, Half Matty 60 %, Anti
  Matty 40 %); nothing loosened; bench 96.5 %. **Read as**: "push to live" covered the PR he had been shown (the witness trains on that library).
- Witness retrained and live: 1331 examples of 60 tricks, AUC 0.74 on a pilot it never saw (0.75 on 2026-12-02), votes on 32 tricks
  (37 before: Matty Flip and Split S dropped just under the bar). A reader fault found by the test and fixed: the game read the model up to
  9 % higher than the trainer.
- A tester's old MacBook Pro (i7, Radeon Pro 560X) runs laggy: advice given (Chrome, hardware acceleration, force the Radeon, charger,
  Low graphics, F3 overlay screenshot). **Open**: his overlay numbers.
- **Sunday's news line** (owner: "pick 5 tricks we need examples of"): Jump Rope, Cinnamon Roll, Beginner Matty, Loop to Matty, Stall 360
  Rewind. Decided by Claude: the five whose rules were rewritten on 2026-12-05 and have 0-3 confirmed examples (Stall 360 Rewind: 16
  rejections, never confirmed), so new labels test the new rules. The owner's first real-life Matty Twister (video, not in the repo).
- **Agreeing with a pilot's own trick name** (owner, 2026-12-06, a queue row: "toasty.fpv labelled it Dolphin Dive 360 … i have no way
  of agreeing"): custom names lived only in the browser of whoever typed them. Now the names pilots gave the moment are in that
  review's list. Open: a one-click "Agree with toasty.fpv" button; whether Dolphin Dive 360 should become a trick challenge.

## 2026-12-07: the weekly run is local only; a review queue with no map loads (owner's question, nothing built)
- **Weekly run** (owner: "no more future runs. will just be run locally"): the cloud scheduled task is switched off (not deleted); the
  run happens on the owner's PC with weekly-run.cmd until further notice. CLAUDE.md says so. **Open**: tools/boardverify.js is in
  neither run now; adding it to weekly-run.cmd was offered.
- **Review queue in one screen** (owner: "it had to load each map. what if … a preview window where you could just view each trick on
  the same screen to go through them all and review them right there. is that possible?"). **Answer given: yes.** What makes the queue
  reload today is only the picture: the page has one drawn scene, built for one map at start-up (`buildScene`, `buildObjects`), and the
  review player draws into it. Everything else already works for any map without loading it: `S.MAPS[id].build()` makes another map's
  world in the page (`jgWorld` does this to re-fly board runs), the trace carries position and attitude, and small second renderers
  already exist (the Garage preview, asset thumbnails, RaceGOW's track pictures).
  **Proposed shape**: the queue as a list on the left and a preview window on the right. Picking a row builds that map's pieces into a
  separate preview scene (plain light, no sky, weather or glow), plays the few seconds round the moment on a loop from the pilot's FPV
  camera (chase / orbit as options) with the sticks and the call's name, and the answer buttons sit under it (✓ Yes, ✗ No it was…,
  Skip; Y / N / K), then the next row. Rows sorted so the same map's moments come together; the last two or three maps' preview scenes
  kept in memory.
  **Costs named**: the first moment on a big map (Clappy, Haunt) takes a second or two to build, with a progress note, not a page
  reload; the preview looks plainer than the game; adding a trick the game missed, moving or stretching a call and combos stay in the
  full player ("Open in the full player" keeps today's path).
  **The other route, not recommended first**: swapping the whole game to another map in place with no reload (as the Map Editor's
  `meRebuild` does for one map). It would fix every "reloads into it" in the game, but it touches the themes, backdrops, lights and
  every per-map tick: a much bigger and riskier change.
  **Open, the owner's**: build it; whether it replaces the queue's rows opening in the full player or sits beside them; whether the
  same preview should serve My answers, Disagreements and Per trick.
- **The queue's screen, replanned for the preview** (owner, same day: "How should we replan the UI of the review queue if that's the
  case?"; proposed, nothing built). One moment at a time, like flashcards, the list secondary. **Middle**: the preview (the moment on
  a loop, FPV by default; replay, half speed, camera, sticks; a thin bar showing where the call sits in the loop). **Under it**: one
  question in plain words that depends on the row's kind, and big answer buttons: a game call = "The game called this a <trick>. Was
  it?" (✓ Yes, <trick> / ✗ No, it was… / Not a trick / Skip); a Q press or a pilot's own label with no call = "<pilot> says this was a
  <trick>" (Agree / It was… / Not a trick / Skip); a disagreement lists each answer as its own button. Optional second line after a
  yes: clean / sloppy / bump / crash. **Right**: why this moment is in the queue, who said what, the look-alike note for the trick and
  its Tricktionary text. **Left**: the list as a narrow column grouped by map (trick, pilot, a reason chip), collapsible; filters as
  chips. **After an answer**: it moves on by itself; a strip says "You said: … · Undo" for 10 s, then it is sent (as the hub does now);
  My answers stays the place to change one later; no end-of-session summary in this flow. **Top**: "7 of 40 · you judged 5 today" and
  the Skittle progress. **Keys**: Y / N / K, R replay, S slow, C camera, Z undo, ← → previous / next. **Narrow screens**: preview,
  question and buttons stacked, the list behind a button. **Kept in the full player**: adding a trick at a time of your choosing,
  moving or stretching a call, combos ("Open in the full player").
  **Decided by Claude in the proposal**: flashcard flow as the default with the list secondary; earlier pilots' answers stay visible
  (the cred idea that would hide them is pinned). **Open, the owner's**: answer-then-auto-advance or stay until Next; whether grading
  is asked at all here; whether the loop starts paused on phones; the two questions above (replace or beside; other sections).
- **Built** (owner, same day: "1 stay until you press next, yes, grade, 3, replace for now, keep the old in check in case we don't like the
  new one"): the Review queue is the one-screen preview queue by default; the answer stays on screen until Next; a grade row follows a
  named trick; the old queue is one click away ("Use the old queue") and every moment has "Open in the full player". **Decided by Claude**:
  Next is what commits an answer (then the usual 10 s Undo), so an answer can be changed freely before it; Undo also clears the answer in
  hand, so moving on cannot send it again unasked; "nothing there" on a Q press sends nothing; a clip runs from 1.6 s before the call to
  1.3 s after; the preview keeps the last three maps in memory; flights flown on a pilot's own layout play on the official map (as
  before); the filter bar stays as it was (chips not built). **Not built**: the same preview for My answers, Disagreements and Per trick
  (not answered); hiding earlier pilots' answers. **Open**: the owner's go with it by hand; clip lengths; whether the plain picture is
  enough to judge wall and gap tricks.
- **Combos and label length in the preview** (owner, same day: "it'd be good if it also had a 'and then it was' like the full player, you
  should also be able to adjust the length of the label in the preview by dragging the edges of the blue bar. push to live when done").
  **Built**: a "A combo?" row with "＋ and then it was…" once a trick is named (up to five more, in order); a handle on each end of the
  bar's blue part, the picture following the end you drag, "↩ length" to put it back. They are sent the way the full player sends a tile
  and a stretched block. **Decided by Claude**: the grade applies to the first trick only (as in the full player); a dragged length with
  no answer sends nothing; an end dragged to the edge of the clip grows the clip by a second. Still only in the full player: adding a
  separate trick at another time in the flight, and grouping calls that the game made separately.
- **Do the "and then it was…" labels help combo detection?** (owner's question, same day; nothing built). **Today**: each extra trick is
  an ordinary confirmed label over the whole stretch. The community learner counts it as "this trick should be called somewhere in this
  stretch" (tools/community.js matches by name and span), so it does help the game find the second and third tricks of a combo. Nothing
  reads the order or that they belong together (`tile` / `order` / `of` / `group` are only printed by tools/signatures.js), and
  tools/library.js measures every tile label over the whole stretch, so a tile's tricks make blurry library examples (already
  down-weighted there as "a crowded tile"). **Could**: (1) cut the stretch between the tricks from the game's own rotations and calls,
  so each trick gets a clean example; (2) score order: the game's calls in the stretch against the labelled sequence, which would show
  merges and splits (Flip + Matty for one Matty, a Twister cut into pieces); (3) a report of which tricks pilots chain. **Open**: the
  owner to say which, if any.
- **Built** (owner, same day: "1 through three baybeee"): all three, as a report plus one change to how library examples are measured.
  A combo block is cut between its tricks (the game's own call of a trick is its slice; the rest is cut at the pauses in the rotation;
  with no pause it is left whole, as before); the trick library measures each trick over its own slice; a new report (tools/combos.js,
  community/COMBOS.md in the weekly run) lists each block against the game's calls (missed, merged, split, another name, another order)
  and which confirmed tricks follow which with the breath between them. **Decided by Claude**: nothing here changes a weight or a rule
  (a block is one person's word); an even split is never used as a library example; the written report carries no flight ids or pilot
  names; "follows" means within 3 s, the combo timer's own number. **What the first read showed**: only 6 such blocks exist in all label
  history (3 people), so today this moves little; the preview queue's "and then it was…" is what will fill it. In none of the 6 did the
  game call the whole sequence; "Half Matty then 540 Half Matty" was missed three times (one person). **Open**: using the order to
  score rule changes in the community learner once there are blocks from 2+ pilots per pair; the same cut for the witness's training
  data; whether ordinary neighbouring labels (not in one block) should also be checked for order.
- **Same rates on every axis** (owner, same day: "metalcraft wants an all rates are the same button"). **Built** as a Garage checkbox
  under the rates table: ticking it copies roll to pitch and yaw, and while on, a change to any axis goes to all three. **Decided by
  Claude**: a switch that stays on rather than a one-shot button (so the next edit does not undo it); roll is the source when it is
  switched on; picking a saved profile with different axes switches it off.
- **Rethinking the Garage** (owner asked the same day; proposed, nothing built). What is wrong today: two long columns that scroll, with the
  whoop's parts, colours and stats on one side and rates, PIDs, throttle, camera, five unrelated switches, the diff import and a reset on
  the other; rates (the thing most pilots change) sit under a profile box, PIDs (which almost nobody should touch) get the same weight;
  camera tilt and FOV are in "Tune"; the real physics is behind a popup; a build and a rate profile are saved separately and
  nothing saves "my whole setup"; stats are numbers with no sense of good or bad; nothing can be tried without leaving the screen.
  **Proposed**: (1) tabs: **Whoop** (parts, colours, stats), **Rates**, **Camera**, **Tune** (PIDs, filters, throttle: the expert tab),
  **Feel** (the Advanced physics popup brought in as a tab); (2) the 3D preview stays in view on every tab, bigger, turnable;
  (3) **Rates** rebuilt: one big curve with a live dot from your own stick, drag points on the curve as well as the numbers, deg/s at full
  stick and time for a full flip / roll shown, the same-on-every-axis switch, presets (Game default, Freestyle, Race, Cinematic), Betaflight
  import, and a "copy as CLI" line to paste rates back into the real quad; (4) **Whoop**: part cards with a picture and weight instead of
  dropdowns, each stat as a bar against the real-whoop range (thrust to weight, hover throttle, weight) so a bad build is obvious, and a
  compare line when a part changes (+0.4 g, hover 33 % to 31 %); (5) **one saved setup** = build + colours + rates + camera + feel, with
  share as a code like map codes; (6) a **Test hover** in the preview: arm in a small empty room without leaving the Garage, so a rate or
  feel change is felt at once; (7) plain names and one-line help per setting as Options got, and a search box. **Open**: the owner's pick
  and order; whether PIDs / filters should be hidden behind an "expert" switch for most pilots.
- **3D tricks from inverted** (owner asked what the ideas had been; nothing was on record but INVERTED and to-do item 7, and Claude said
  so; four options offered: mirrored tricks, their value, 3D-only tricks, a 3D board). Owner: "Let's try 1, but only when 3d mode is on."
  **Built**: in 3D mode, once the whoop has been held on its back for a second, the game reads everything turned over, so the same
  rules call the belly-up twin of each trick; back after a second held upright. **Decided by Claude**: the twin is the same path flown
  belly-up (an outside loop round the bar), not the path mirrored top to bottom; the same name and points as the upright trick, shown
  as "3D <TRICK>", sharing its repeat ladder and counting for K.W.A.D.; a one-second hold each way; INVERTED seconds still pay beside it.
  **Checked** by turning eight of the bot's flights over, not by flying real 3D physics. **Open, the owner's**: a bonus for the 3D
  version (option 2); 3D-only tricks (3); a 3D board (4); whether the hold should be shorter; Metal Craft's read after flying it.
- **A separate 3D board** (owner, same day: "we want a seperate 3d board for sure"). **Built**: a session flown with 3D mode on at
  any moment posts to the 3D board; the board screen has Standard / 3D mode buttons, and every tab (today, week, season, all time,
  records, me, trophies) is per class. **Decided by Claude**: done with no relay change (a 3D run is filed under "<map>3d", which the
  relay already takes), so it works today without a redeploy; any 3D flying in the run makes it a 3D run (switching back to acro
  mid-run does not put it on the standard board); the menu's daily champions stay the standard board's. **Open**: 3D runs posted
  before today sit on the standard board (Metal Craft's among them): move them by hand if wanted; whether 3D champions should show
  on the menu too.
- **The Garage rebuilt** (owner, same day: "let's work on the garage changes from earlier that you suggested. 1, 2, 3, 4, 5, 7"; the
  Test hover, 6, was left out). **Built**: the whoop always in view on the left with weight / thrust to weight / hover throttle as bars
  against a real whoop's range, and tabs on the right: Whoop (part cards with a drawing, the weight each would add, a "what that changed"
  line with Undo), Rates (a big curve with three points to drag per axis, your own sticks as live dots, deg/s and time for a full
  flip, presets, same-on-every-axis, copy as Betaflight CLI, diff import), Camera, Tune (flying switches, throttle, PIDs, filters, radio
  link) and Feel (the old Advanced physics popup, gone as a popup); every setting a row with a plain name and a line of help; a search
  box over all of it; **My setups**: whoop + colours + rates + camera + tune + feel under one name, shareable as a `PWSETUP1-` code.
  **Decided by Claude**: PIDs and filters stay visible on Tune (no "expert" switch); the bars show the whoop as it flies with the Feel
  sliders on (Weight 90 %, prop grip), so hover reads ~39 % for the stock Air65, not the parts-only 44 % the old Garage showed; the
  weight bands per frame size (65 mm 21-28 g, 75 mm 1S 26-38, 75 mm 2S 38-52, 85 mm 2S 55-75) and the Freestyle / Race / Cinematic
  rates (200 / 850 / 0.55, 130 / 600 / 0.3, 70 / 380 / 0.25, all axes) are Claude's first picks, not measured; a setup does not carry
  the flight mode (acro / angle / 3D), and a pasted code is cleaned to known parts and in-range numbers; My builds and saved rates stay
  beside setups; "Reset" now goes back to the game's defaults (it used to drop the fitted prop values) and keeps the flight mode.
  **Checked** in a headless browser (tabs, cards, compare and undo, dragging points, CLI, sliders, save / copy / paste a setup, a hostile
  code, search, a narrow window); **not used by hand, and the live stick dot not seen with a real radio**. **Open, the owner's**: the
  preset rates and weight bands; whether builds and saved rates should fold into setups; the Test hover.

- **The 3D board removed** (owner, same day: "let's remove the 3d board, there's only like one 3d pilot, it's okay to include metal's
  runs, 3d trick data doesn't go against our main data set tho"). **Done**: 3D-mode runs post to the ordinary board again; the Standard /
  3D mode buttons are gone; a 3D run carries a quiet mark so it still re-flies as a 3D flight. **Read as**: 3D flights and their labels
  are kept out of the main data set (the trick library, the community learner, the combos report, the witness). **Decided by Claude**:
  the whole flight is left out when 3D mode was on at any point, upright tricks included (a 3D whoop flies differently, and one
  pilot's 3D flying should not shape everyone's rules); the study tools can still read them. **Open**: say if you meant only the
  from-inverted calls should be left out, or the opposite (that 3D data is fine to count).
- **The whoop models against the real parts** (owner, same day, with two screenshots: "the champion is weird, it has strange spacers,
  the real one does not, the fractal has a battery jutting out. do a big scan for reference images … ensure all of our frames and parts
  are reviewed for accuracy"). **Said plainly to the owner**: no picture could be opened from here (image downloads fail in the cloud
  session), so the pass used the makers' published text and the Air65's own STL. **Done**: the Champion redrawn to its published size
  (13.2 mm tall, not 17; 33 mm ducts; 3 curved braces; thin mounts; three board posts, none at the front; no grommet cylinders, knees or
  long bare shafts); the Air75 the same way (15.6 mm, 6 braces); every pack centred under its frame instead of hanging out the back;
  the Fractal's pack in two TPU straps; motor bell colours and two pack sizes as sold. **Decided by Claude**: "spacers" was read as the
  knee-jointed braces, the grommet cylinders under the board and the long bare shafts; look only, no weights touched. **Found, not
  changed**: many part weights differ from the makers' (motors lighter, several frames and packs heavier); moving them changes how every
  build flies. **Open, the owner's**: photos of the Champion (top, side, underside) and of his Fractal's underside, to check shapes by
  eye; whether to move the part weights to the published ones and re-check the builds' totals.
- **Part weights moved to the makers' figures** (owner, same day: "adjust part weights to real life counterparts"). **Done**: frames,
  motors, props and packs carry their published weights. **Decided by Claude**: the motors had been carrying weight that is really the
  board's, camera's, canopy's and wiring's, so the electronics entries went up (Air 5.9 -> 7.8 g, standard 6.9 -> 8.8) to keep the whole
  Air65 builds at BETAFPV's published dry weights (within 0.4 g); parts with no published figure were left; the EVO motor is its
  published bare 1.15 g plus an estimated lead. **Effect**: the Air65s fly about 3 % heavier on a 300 mAh pack and turn a touch quicker
  (5 % less roll inertia); the 75 mm 1S and the 2S builds are noticeably heavier (the 85 mm by 5.9 g, thrust to weight 5.7 -> 5.2).
  **Not done**: refitting Weight 90 %, prop grip and battery drain against the Blackbox logs with the new weights. **Open**: the owner's
  feel after flying; a refit if hover or punch now reads off.

## 2026-12-07: the Champion from the owner's photos; a see-through frame
The owner sent seven photos of a real Air65 Champion (a bare red frame beside a built quad: above, below, front-on, side-on, three-quarter,
in hand): "do these help with the champion? it's a different canopy than the beastbrain, but you got that right". They showed four things
the text-only pass had wrong: the motor mount is a small triangle with three screws, not a disc; the board stands on four bosses, not
three; the pack sits in a ladder cage, not two hoops; and the rings have a flat rim that makes them 36.6 mm outside (which is where the
published 82.6 mm comes from). Also new: a triangular tab outside the front and rear boss, and a round bulge joining the front and rear
ring on each side. Rebuilt from the photos (sizes scaled from the 46 mm motor spacing). Then, mid-work: "the air frame should be similar.
can we have a check box to make the frame transparent? that looks so cool!" Read as: the Air75 (the other drawn Air frame; the Air65 is
his own STL) takes the same outline, bosses and cage, keeping its six braces; and a "see-through frame" checkbox in the Garage's Colours
row for any frame. **Open**: his clear printed canopy is not drawn (the Beast Brain stays the Air default); the hoops' exact angles are
by eye; Fractal 65 / 75 photos are still to come; if "the air frame" meant something else about the Air65, say.
- **Rogue Monkey graffiti removed** (owner, same day: "remove the rogue monkey graffiti from the game"). **Done**: the logo file, every
  wall it was on (Clappy's North Shops 3, the hidden school's hall, Haunt's skate wall, Slackvegan's shutters), the graffiti rotation and
  the credit on the main menu and in the README. **Decided by Claude**: ByTe_Me takes its fixed spots on Clappy and Haunt so the walls are
  not left with a hole; with one logo fewer in the rotation, which logo lands on which rotating wall shifts on every map (drawn only).

- **More Warehouse after a real shop: plan first** (owner, same day, with three FPV videos of one real millwork / exhibit shop: "use the
  same techniques we learned from koolaid haunt with tracing a level … recreate the more warehouse after this real life warehouse").
  **Done**: the footage read in 3 s steps (the clear HD flight) and contact sheets (the two analog ones); a first top-down plan as data,
  docs/warehouse-plan.json (26 numbered parts, game metres), and a drawing sent to the owner. **Nothing built yet**: Haunt's lesson was
  that the plan is signed off before any geometry. What the place is: a tall hall (roof deck ~7.5 m on dark red joists, strip lights,
  slim columns) with a machine shop along a wall with a green / white / red band (sliding saws, a CNC with spiral dust ducts dropping in
  Y shapes), big assembly benches, aisles of plywood crates, red and teal pallet racks, a dock with two overhead doors, a forklift and
  pallet stacks; a 4 m doorway into a second bay (sheet stacks, a spray booth, drying racks); a green door into offices with a 2.7 m
  ceiling (corridor, boardroom with a long table, lunch room, lobby). **Decided by Claude**: no real company names or logos on signs.
  **Uncertain** (no top-down view exists): which sides the second bay and offices are on, the hall's size (60 x 36 m guessed), the
  dock's place, the office rooms' order. **Open, the owner's**: marks on the plan; whether this replaces `warehouse` in place (old
  flights, labels and board runs re-fly on today's geometry; K.W.A.D. spots change) or is a new map with the old one hidden; whether
  the conveyor stays.
- **Built as a new owner-only map, TC Warehouse** (owner, same day, shown the plan: "New map, make this one hidden. Make it, TC
  Warehouse. only visible for me."). **Done**: `tcwarehouse`, built to draft 1 of the plan; More Warehouse untouched (so its old
  flights, labels and K.W.A.D. spots stand). Visible only with the owner key; on no board; no K.W.A.D. set. **Decided by Claude**: built
  without waiting for marks on the plan (he said build); the pallet rack stands free in the hall so its bays can be flown through (in the
  footage racks line walls); one dock door open so there is a way outside; the roof joists are solid but never count as over/unders; the
  offices' rooms are joined by doors into a loop; plain flat colours for a first build; the conveyor question does not arise (it stays
  in More Warehouse). **Open, the owner's**: fly it and mark what is in the wrong place or the wrong size (above all which side the
  second bay and offices are on, and the hall's size); how dense the clutter should be; textures and signs; whether it ever goes public.
- **TC Warehouse, "super ultra canadian" inside** (owner asked, same day; proposed, nothing built). Ideas put to him: from the real
  footage (the flag, the bear cut-out and the yellow SLOW diamond by the office door, bilingual FLAMMABLE / INFLAMMABLE cabinets and
  SORTIE exit signs); a hockey corner (net, sticks, pucks, taped goal crease on the floor, a table-hockey game in the lunch room); a
  canoe hung from the joists and a row of flags as over/unders; a made-up doughnut shop's boxes and a double-double on every bench;
  plaid, toques on hooks, a snow shovel and road salt by the dock, snow blowing in at the open dock door; maple-leaf stencils on crates,
  a moose crossing sign, a goose that hisses like the bodega cat. **Rule kept**: no real brands, teams or leagues (invented names only).
  **Open**: his pick, and how loud (a few touches or every surface).

### 2026-12-07 — TC Warehouse: the hosers' Christmas (built)
Owner: "Just let er rip bud, show er how hosers get er done, with a nice wintery christmas vibe. ders gotta be some hockey, by's."
Built the whole list from the "super ultra canadian" entry, loud, as one drawn-and-flown layer added last in `buildTCWarehouse`:
a shinny rink on the shop floor (nets are gaps, a scoreboard over centre ice), a canoe and a line of flags overhead (over/unders),
a 5 m tree (a pole) with presents, strings of bulbs everywhere, snow at the dock and a snowman outside, a plywood moose, a goose
that honks when touched, bilingual signs, doughnuts and table hockey.
**Decided by Claude**: the rink goes in the open floor at the hall's north-east; the
ice is paint, not a slippery surface (no physics change); the names are invented (TC Arena, Hosers vs Beauties, The Zambuddy,
Hoser's Donuts); the maple-leaf flag is drawn; the apron outside is snow; the map's light is unchanged (no winter night outside,
the hall has no windows to see it through).
**Open**: slippery ice (`groundSurf` / a `surf` patch) if the owner wants it; falling snow at the dock door; whether this is a
seasonal layer to switch off in January or the map's permanent look; the plan's marks are still owed.
**Owner, mid-build**: "we don't move any of the original objects for the canadian stuff, we just wanna drape it all in canadiana.
use textures too." The ladder and counter moved for the rink went back (they stand on the ice now; all 106 original objects are
identical, checked by hash). Rule from here: Canadiana is a layer over the traced shop, never a change to it. Textures added:
the rink as one painted picture, scuffed boards, snow, pine, buffalo plaid, a knitted band round the walls, crate stencils,
wrapping paper. The shop's own surfaces (walls, crates, floor) are still flat colours: texturing those is the second pass.

### 2026-12-07 — TC Warehouse: re-reviewed against the footage, more detail (owner)
"please re review all the attached footage to ensure accuracy of the warehouse level. we also need to increase it's visual fidelity."
All three videos read again (every 2.5 s, 480 frames). **What it confirmed**: corrugated deck on maroon open-web joists, plywood-sheathed
lower walls with the green / white / red bands and painted block above, cream steel columns, silver dust ducts in Y's, orange-beam racks
with teal uprights loaded with boxes and sonotubes, plywood crates with labels, red step ladders, a forklift, offices with acoustic ceilings,
a sample room and a boardroom. **What was missing and is now in** (added, nothing old moved): two more rack runs, a sonotube to fly through
(the HD flight goes through one at 1:25), a white panel with a round hole (2:35), booth walls, wrapped pallets, potted grasses, sprinkler
mains, extinguishers, sawdust, the bear cut-out (1:12), a herringbone lobby floor, swatch boards; and textures on every main surface,
with the joists now see-through. **Decided by Claude**: textured the existing materials rather than adding layers (looks change, nothing
moves); brand names on exhibit pieces and the lobby left off; the real shop's sheer clutter not copied (it would leave no room to fly).
**Open**: a top-down view or the owner's marks on the plan for which side the bay and offices are on and the hall's size; how dense it
should be; the truck mural (a generic one could go on a white wall).

### 2026-12-07 — Review queue info line, the Fractal 65 from photos (owner)
"can you move this info to the bottom of the review queue? it's hard to see the send and next button." The badge / judged-today / Undo line
now sits under the preview queue (other Review Hub sections keep it at the top). Four photos of the owner's Fractal 65: the plate is a box of
slim rails with a + across the middle and round pads under the motors, the AIO corner-forward on four dark grommets, each prop in a shallow
clear ring with a flat rim on three arched legs. Redrawn to match (look only).


### 2026-12-07 — TC Warehouse: slippery ice, a goal horn, and the O4 flight read again (owner)
"can we make the hockey surface a bit more slippery? can we also add in a neat touch where if you slide disarm into a net, off goes a big
horn/siren". The rink is ice now (friction 0.06 against 0.45: a slide carries about five times as far) through a hook only this map has,
and a slide into a net with the motors off sounds a three-second arena horn with GOAL! on screen (no points). Then: "recheck O4 BetaFPV
Air75 // FPV Freestyle video several times over for detail and accuracy, then update the current map accordingly, we still want to keep our
christmas theme though. create a map of the place as the drone is flying through, and if you're uncertain, use the two other videos to fill
the gaps. make sure you have a very high frequency of screenshots". Read end to end at 3 frames a second (about 1000 frames) and again at 5
over the office loop, the saw room, the CNC, the rack-top tube, the paint room and the bear corner. **What it showed**: the saw room is a
walled room (taped drywall to the roof) with a wide doorway, a roll-up door and a porthole door; the CNC is a flatbed router with a gantry,
its dust pipes an arch the pilot flies under; the pilot threads a sonotube on top of a rack, high up; the walls are taped drywall, not
block; the dock wall is striped too, with several sectional doors; inside the green door is a kitchenette, then a long corridor of cubicles
and glass offices to a lobby and a boardroom whose table stands on a wooden boat-shaped base with black arches (the pilot flies under it);
the paint room has a blue filter wall, pedestals and blue overspray. **Built** (accuracy pass 2): all of those, plus the pilot in plaid;
the Christmas layer kept. **The map**: docs/tc-warehouse-plan.png draws the built map from above with three stretches of the flight on it.
**Decided by Claude**: kept the overall layout (dock on the east wall, rink in the north-east) rather than move the rink and the dock to
match where the real saw room's doorway is; the other two videos were not needed to settle anything this time. **Open**: whether to
re-lay the hall so the saw room meets the dock wall and the boardroom opens off the lobby (it moves the rink); the narrow passage by the
bear cut-out; the real shop's density.

## 2026-12-07 (evening): BirdyFPV's Killa 65, and TC Warehouse goes live
**Asked**: "add this frame into the game, give credit to BirdyFPV, he says it weighs about 3.7g. can you make the new warehouse map the
life warehouse map instead of the old one?" **Decided by Claude**: read "life" as "live": TC Warehouse takes More Warehouse's place in
the rotation (public, on the board, a K.W.A.D. set of six objects the bot's flights are all called on), More Warehouse hidden the way
Slackvegan was, so old flights still re-fly. The Killa's STL lies upside down compared with the Air65's, so the converter got an `--asis`
switch; the motor, post and pack heights were measured from the model. Ducts take the Air65's numbers (no log yet). **Open**: whether the
map's name should change now it is public (kept "TC Warehouse"); a Blackbox log of a Killa build.

## 2026-12-08: Flight School, training refocused on the basic tricks (owner)
"We may be trying to reinvent the hoverboard, when all we really need to do is walk … refocus training into its own mode, to teach the
basic tricks, such as an orbit, or a yaw spin, or a powerloop, or even the fated barani." Then, to the proposal: "Sounds good. Can we
ensure it feels like a friendly and fun experience for beginners?" **The reasoning**: Train tried to cover every trick (steps generated
from every rule, pauses, checkpoints, examples, a 90-trick ladder) and is still hidden behind three pilot names. The detector is solid
on the basics: on real labels (the last community report) Matty Flip 88 %, Inverted Yaw Spin 85 %, Flip and Power Flip 83 %, Split S,
Roll and Trippy Spin 81 %, Powerloop 80 %, Yaw Spin 79 %; Orbits 56 % and Barani 57 % are weaker (few labels; the Barani misses are
one-offs read as their parts). In the Training Room the bot's flight of each of the nine is called every time. **Decided (proposal
accepted as is)**: a main-menu mode, open to everyone, nine lessons in a fixed order (Yaw Spin, Flip, Roll, Powerloop, Split S, Matty
Flip, Orbits, Inverted Yaw Spin, Barani as the final exam), each unlocked by the one before (or all at once: "Already a pilot?"), each
Train's drill loop (watch it once, fly, the game's own call decides, back at the start; ghost after 2 misses, slow motion after 4)
with hand-written words, 3 landed in a row to pass. **Friendly**: no points, cheerful verdicts that change ("NICE!", "SO CLOSE!",
"THAT WAS A ROLL! cool, but this lesson is the Flip"), crashes are "how everyone learns", stars for the streak, confetti and a card
on a pass, a graduation card after the Barani, the spins start from a hover and the open-air lessons at 3 m/s at most. **Built
alongside**: the bot's Orbits flight (it had none). **Kept**: Train as it was, still hidden. **Open**: re-fly the real Orbits and
Barani labels once the weekly run has them (the data repo was not reachable from the cloud session); whether the old Train should go;
the owner's edit of the lesson words (`FS_LESSONS` in src/flightschool.js); not flown by hand yet.

## 2026-12-08: Double Dutch rolls the opposite way (owner)
"the double dutch trick, right now it's triggering with a roll in the same direction over an over/under object, it should be an
opposite roll while moving in that same direction. Our rule even states this." The site's text (and the Tricktionary's): "a Jump
Rope with a 360 roll in the opposite direction at the peak". **Done**: `flickAt` (the Double Dutch's roll) now also needs the roll
to go AGAINST the way the quad travels sideways over the object, the same test Burrito Roll already used (a roll WITH the travel is
a Side Loop's way round). The side of travel is read from the quad's heading just before the roll began and its velocity at the
pass over (`ddSide`): the over pass's own `latS` falls mid-roll and came out the wrong way round in the synthetic flight. When the
side cannot be read (flying mostly forward, or not upright before the roll), the check is skipped. A same-way flick now reads as a
plain Roll. The synthetic Double Dutch flights in test/jumprope.js and test/phase2.js rolled with the travel and were flipped; a
same-way case was added. Bench 96.5 % before and after (no Double Dutch labels in it). **Not done**: re-flying the pilots' real
Double Dutch labels (the data repo is not in the cloud session); the 3 confirmed ones from 2026-12-05 should be checked, since
RodFPV's late-flick shape may be either way round.

## 2026-12-08 — TC Warehouse rebuilt from the owner's HD walk-through

The owner sent a 7.5 minute HD flight through the whole real shop: "review the footage, trace the layout and objects and redo the
map … keep all the canadian… ness of the map, and then some … feel like a 1:1 copy of the interior … the wooden doorway in the shop
area with the gap over top of it, is important, as well as the beams and the forklift." **Done**: the footage was read end to end and
traced into docs/warehouse-plan.json draft 3 (docs/tc-warehouse-plan.png), which the owner saw before the rebuild. The map was then
rebuilt to it from scratch: offices on the west end (lobby with a curved reception desk, showroom, a corridor of glass offices with
the lateral files, kitchenette, back office on a red floor), the hall (64 x 44 m, cream columns, five dark red girders that are
over/unders, black open-web joists, the dock with two roll-up doors and the forklift on the north wall), the saw room behind a taped
drywall wall at the east end, and rooms off the south wall (first aid, print room, dark room, grey hall, paint room). The Canadiana
stayed (rink, nets and horn, scoreboard, canoe, flag line, tree, goose, moose, snow at the dock) and grew: a curling sheet that is
slippery too, an inukshuk, a beaver, a poutine cart, jerseys, syrup buckets, paddles, bilingual signs.
**The doorway the owner meant** (his screenshot, the same morning): not the free-standing door frame in the shop (it stays), but the
rack corner by the green kitchen door: the rack along the west wall carries its top shelf on over a short passage to the green door,
so the doorway is the rack's own frame (teal upright, orange beam and steel deck, a plywood post against a block bump-out), with big
tubes lying open to the hall on the shelf. Read "the gap over top" as those tubes (gaps you fly through) plus the shelf as an
over/under; **open**: whether he meant something else over it. The owner confirmed the lobby is at the far end from the dock.
**Still guessed** (no top-down view): the hall's exact size, the south rooms' order, the office rooms' sizes, how dense the real stock is.

## 2026-12-08: Flight School moves under Training, owner only (owner)
"nest flight school in training. hide it for anyone but me." The main-menu button and its NEW tag are gone; the one way in is
Training ▸ → 🎓 Flight School, shown only when `ghMenus()` (the owner's name and key), like Tools & labs. Other pilots never see
it; the lessons themselves are unchanged. Open: when to open it to everyone.

## 2026-12-08: Flight School after bob's first go
bob flew it and asked for five things: Orbits first; the lessons named by the trick ("a powerloop is a powerloop, not loop the loop");
a miss or a different trick should keep the stars instead of resetting them; a map with more to see than the gray room ("can we just use
clappy park or something instead?"); and a gentler start ("the hover requirement was a bit aggressive, people will often have different
hover points"). Decided and built: Orbits is lesson 1; the made-up titles are gone; a lesson passes on 3 landings in all (misses keep
the stars; Train still wants 3 in a row); lessons fly on Clappy Park's Trick Park (the 3 m test bar stands in for the Big Square, the
thick test pole for the Big Pole); the start lets go on any stick or throttle move instead of waiting for the bot's hover throttle.
Read as "the hover requirement" = the start waiting for the throttle to sit near the bot's: open if he meant something else.

## 2026-12-08 (later): the rack corner doorway placed again (owner)
"the door looks right with the structure and the tubes, but the placement is off", with the three older flights attached again. Read
together with the HD flight: in O4-BetaFPV-Air75 at 3:35-3:42 the pilot leaves the kitchenette by its green-framed door (a black mat
outside, wooden cubby shelving, a red rack with black rolls over it), turns round and flies along the office block's shop wall: a teal
door with a small window, the eye-wash and AED signs, a white glass cabinet, a dark window, then the kitchen door. The rack doorway is
in front of the TEAL door, not the kitchen's, and the rack stands on the side away from the kitchen. The HD flight at 4:20-4:25 looks up
the grey-mat bay with that wall on the left: rack nearest, then the doorway, then plain wall with the fire sign, then the white booth in
the back corner. **Done**: the rack, passage, post, tubes and bump-out kept as they were, turned round the passage and moved to z -7.4
(rack south of it, bump-out north), a shut teal door of its own at the back; the kitchen door stays at z -12.5 with the AED, cabinet
and window between; the grey mat runs north-south down the bay; the paddles and the poutine cart moved out of the rack's way. K.W.A.D.
no longer asks for a Matty Flip, Split S, Matty 360 or Immelmann on the Rack Doorway Shelf (the bot's are now called on the rack's own
shelves beside it). **Still guessed**: how far the bay runs south, the bump-out's depth.

## 2026-12-08 (evening): TC Warehouse: the goal bonus, the lobby's cubes, the office rooms (bob)
bob, after flying PR 9: "you should get the 'he shoots, he scores' bonus from just disarm sliding into the net … can you fix this sign and
room? there's a bunch of stancheons … let's just put double stacked cube for igow tricks in this room. the plaid is also off and floating.
can you make the sign say, TC MORE INDUSTRIES. there's an odd gap in the glass along the ceilings at the edge/corner … there's a few office
rooms with nothing in them, what can we fill them with to make them super ultra canadian?" **Done**: a slide disarm into a net now scores
**He Shoots, He Scores**, 500 on the gap line (`ScoreKeeper.goal`, `GOAL_PTS`; halved when the same net scores again in one combo; it
joins the combo). The lobby: the tub chairs (the "stanchions") are gone; a stack of two 4 ft PVC cubes (white pipe, red joints) stands
south of the desk, every side of each a gap and the square between them a flat gap (the top lid is 0.26 m under the 2.7 m ceiling, so no
gap); the sign reads TC MORE INDUSTRIES (bob's own words for his shop) and sits on the wall (it hung past the corridor's corner) with the
flag beside it, not over it; the plaid stockings, one of them hanging in the air past the wall's end, are gone. The glass offices' strip
over the glass now runs the whole front (it stopped 4.6 m short of the south end and 0.6 m short of the north). The four glass offices
are rooms: **The Penalty Box** (stick rack, a net, a framed jersey, the bench, pucks, a silver cup), **The Cabin · Le Chalet** (wood
stove, plaid armchair and rug, log pile, antlers, crossed snowshoes), **Cabane à Sucre** (syrup jugs, a tapped maple log, an evaporator
pan, pancakes, a maple leaf rug) and **Curling Club** (a strip of sheet with stones, brooms, toque pegs, a coffee bar with the
double-doubles and a loonie jar), a name board over each door. **Open**: whether bob wants the lobby ceiling raised so the cubes can be
flown over.

## 2026-12-08 (night): TC Warehouse, draft 4: the whole shop re-placed from a 3D reconstruction (bob)
**Asked** (bob, relayed): "compiling all of the videos i've provided, can you recheck everything, and even consider new mapping techniques,
research the web for other methods that have been used, use all the math, do the magic"; the goal: "We want TC more to look at this map and
be like, 'wow! it's my flying spot!'". Then TC More sent photos of the shop.
**Method chosen**: structure from motion (COLMAP, through pycolmap) on frames of the HD walk-through, which gives the camera's path through
the shop and a sparse 3D point cloud in one frame, so rooms are placed against each other rather than guessed from the flying order (draft
3's weakness: no top-down view existed). Scale from the office ceiling's 2 ft (0.61 m) tiles, measured by an FFT: 6.5 m per model unit.
Walls, doors and rooms were read off the point cloud from above and the camera path, then checked against the three older flights and
TC More's photos. The plan drawing was posted to bob before the rebuild (plan-draft4-from-3d.png in the project files).
**What moved** (draft 3 -> draft 4): the hall is x -31..15, z -40..7 with the dock at its north-west (x -20); the saw room and paint room
are one block east of the taped wall (x 15..32, z -40..0, the paint room the south part); the print room, lobby and showroom are along the
south-east (x 15..32, z 0..20), the lobby at the far end from the dock as bob said; the offices run along the south (x -21..20, z 7..23):
cubicles, back office, the corridor with the lateral files and the glass offices (Penalty Box, Cabin, Cabane à Sucre, Curling Club) off it;
a **bay** at the south-west (x -31..-21, z 7..20.5) with the grey floor mat and a **cubby shelving aisle** on its west wall (both from TC
More's photos); **the rack corner doorway** now stands on the bay's east wall, the teal door at its back and the kitchenette's green door
5 m along (the place bob said was off); a **black booth** with an orange LED base on the hall's west side (from the photos); the pallet
rack along the west wall by the dock; the rink, crates, benches, Wooden Doorway, beams and columns re-spaced to the new hall (six roof
girders now, columns on the reconstructed grid). Everything kept its name, helpers and gaps; a few gaps with rooms that no longer exist
were removed (First Aid Door, Back Passage Door, Back Hall Door, Kitchen Doorway, Grey Hall Door) and new ones added (Black Booth Door,
Showroom Side Doors, Back Office Door, Dark Room Door, Print Room Door).
**How it was built**: a `place(T, ry, fn)` helper moves every object a block makes (colliders, looks, over/unders, gaps, lights, wall
normals) by a rigid move, so the rooms were carried over whole; the glass offices are squeezed in depth to fit the corridor.
docs/tc-warehouse-plan.png is now drawn from the BUILT map's colliders, not by hand.
**Checks**: gapcheck 106/106, floatcheck 0, clipcheck 0 / 0 / 0, test/maps.js, ice and every suite pass; K.W.A.D. spots re-checked (the
Rack Doorway Shelf now takes every pool trick). **Not flown by hand.**
**Open**: sizes of rooms the flight never fully saw (the showroom's south edge, the print room) are within a metre or two; bob or TC More
can mark up the plan; the lobby ceiling raise is still open.

## 2026-12-08 (afternoon): TC Warehouse: the rack corner is open behind, the curved desks are smooth (bob)
bob, with a screenshot of the rack corner passage: "the shelfing looks like it forms a door, and i referred it to a door, but it's not a
door, and has an open space on the other side of it … he has a whole line that goes over and through that spot. there's no door, no wall"
(Warehouse Whooping, 5:20-5:23 and 6:00-6:03: over the tubes on the rack's top shelf, down behind it between the rack's back and a white
block wall, and back out through the wooden opening into the hall). **Built**: the rack and the passage stand 1.4 m off the bay's east
wall; the teal door is gone; behind them a 1.4 m aisle open to the roof runs the rack's length and opens at its south end (gap `Behind the
Rack`, "Through the Aisle Behind the Rack"); the block bump-out comes forward to stay in line with the rack's front; a fire sign on the
aisle's wall. Then: "the game has issues with curved desks and has made tons of squares": the lobby's reception desk and the showroom's
curved counter are drawn as smooth arcs (vis shape `arcwall`: a ring sector extruded up, turned by `ry`; `arcDesk` in buildTCWarehouse);
hidden boxes still do the colliding. **Open**: the teal-framed doorway seen from inside the aisle at 5:22.4 (into a lit room) is not
built; ask bob whether it is a real opening.

## 2026-12-08 (afternoon, later): TC Warehouse: the rack corner stands across the bay's mouth (bob)
bob: "that spot is still quite off. review the footage from O4 BetaFPV Meteor75 Pro Update, see how it comes out into a large open area
from underneath that arch?" (the file in the project is the Air75 flight, fPXL). Read at 1:12-1:18 and 3:35-3:43: in front of the rack
is the main hall (the booths, the red pallet racks); the pilot goes over the tubes, drops behind the rack into a big open room with a
window, a green door and the AED on its wall, turns, and comes back out under the shelf (the arch) into the hall. At 3:40-3:43 he flies
along that wall and through a tube on the shelf into the hall. So the rack is a divider between the hall and the bay, not a rack along
a wall with an aisle behind it. Decided: the rack now stands across the bay's mouth, front to the hall (z 3), the passage at its east
end against a white bump-out at the end of the bay's east wall (the bear poster on it); the 1.4 m aisle and its gap are gone, a gap at
the rack's far end takes its place. Open: the rack's depth (1.4 m, a guess), the number of bays, how far the green door is from it.

## 2026-12-08 (evening): TC Warehouse rack corner tidy (bob)
bob, after the rack moved across the bay's mouth: "you did it … the only thing i see off for now is this floating sign … the right side juts
out a bit … make the opening wider / the wood panel block flush with the wall." The passage is 1.5 m wide (was 1.2), the bump-out 0.7 m, the
plywood post that jutted into the passage is now a facing flush on the bump-out, and the floating exit sign (left where the old bump-out was)
hangs over the kitchen's green door.

## 2026-12-08: bob's standee on the TC rink
bob sent an AI picture of himself as a hockey player and asked for it as a standee near centre ice, solid, with room to fly between the legs.
Built as a cardboard cut-out 2.3 m tall (the picture's own alpha cuts the outline; a plain cardboard back), solid where the picture is
(hidden boxes for the body, the glove and stick, each leg), open between the skates with a gap ("Through bob's Legs") that pays gap points.

## 2026-12-08: TC Warehouse K.W.A.D. spots (bob: "can you fix the kwad objectives for the map?")
Today's set sent pilots to a Split S on the Dust Trunk (it runs along the saw room's east wall) and a Power Flip on a Roof Beam (1.2 m
under the joists). The bot flies all of them, so tools/kwadspots.js never flagged them; the cut is by what a pilot can loop round. Kept:
Scoreboard, Flag Line, Dust Pipe Arch; added the Corner Rack Shelf (bob's rack corner; every pool trick 3/3). Out: Dust Trunk, Dust Duct,
Roof Beam, Rack Beam. The passage shelf was renamed `Corner Rack Shelf Doorway` so a loop through the arch lights the rack's letter.
The Hanging Canoe was tried: the bot's loops round it read as open air (open question: its line is short).

## 2026-12-08: TC Warehouse's pilot looks like Mr More
bob: "make him look a bit more like mr more … he's in the beginning of the o4 video". He is not in the first minute and a half of the O4
flight. He is at 2:09-2:12, where the whoop flies under and past him. The figure now matches that: tall and slim, a loose red and black
buffalo-check flannel, black work pants, tan boots, short blond hair and no toque, black goggles on a strap, the radio held in both
hands. The colliders, over/under and place are unchanged. Only his back and side were seen, so the face is a guess.

## 2026-12-08: tricks flown on a high camera (bob: "the game is having a hard time detecting his tricks due to the camera angle he uses")
bob labelled 25 moments of birdy's Haunt flight (camera 47 deg); the game had found 3 of 20 confirmed tricks. Two things broke, both from the
camera angle, not the pilot. (1) **Rolls leak into yaw**: he rolls partly round what the camera sees, so a 360 roll reads as roll 330-405
plus a yaw of 125-135 the other way at the same time, which matched nothing. From a 25 deg camera up, a yaw inside a roll, the other way,
centred in it and no bigger than the tilt explains (`min(0.75, 0.15 + 0.6 tan tilt)` of the roll), is folded into the roll
(`CAM_ROLL_TILT`). (2) **Open Split S came out drifting backward**: on that camera the cruise has the nose 50-60 deg down, so the body reads
up.y ~0.5 with a level picture, the drop was 0.6-0.9 m, and after the pull the quad drifts the old way for up to a second (often pitching
the nose down ~100 deg to fly away) before it travels forward. The open Split S now judges upright by the body or the picture (`viewUp`),
needs `SPLIT_DROP` 0.6 m (was 1.0), waits `SPLIT_WAIT` 1.8 s for the travel to turn (re-checked a few times a second: `splitWaiting`), and
lets a nose-down level-out of up to `SPLIT_LEVEL` 140 deg follow. birdy: 3 -> 15 of 20 (Split S 11 of 12, Roll 4 of 4). Every labelled
flight re-flown (321, every pilot): confirmed found 657 -> 670, rejected calls still made 219 -> 218; RodFPV (35 deg) gains two Rubik's
Cubes, a Power Roll, a Vanny Roll and loses two Vanny Rolls in a chain of them (the roll the fold now reads first moves), one Segmented and a
toasty Stall 540 Half Matty Rewind. Bench 96.6 % unchanged. Still missed on birdy's flight: a Split S that yawed back after the pull, one
with a hit (bump), a Trippy Spin that ended in a crash, a messy Juicy Flick (called Stellar Eject Roll), a Trippy Switch (called Trippy Spin).
Not done: the other rules that read the body's up.y as "upright" (most of them) do not use the picture yet.

## 2026-12-08: a Review Hub section for custom tricks (bob: "a mode just for me in the review section to review custom labelled tricks")
Read as: tricks someone named that the book does not have (the `custom` labels, e.g. toasty's "Dolphin Dive 360"). The hub's new
**Custom tricks** section (owner only, the same `ghMenus()` gate as Flight School) lists every moment in the loaded shared flights' labels
(the last few days the desk reads) and in his own kept runs where a label names such a trick, newest first, with who named it and whether
others said something else (disputed). A row opens like a Disagreements row: the names pilots gave are on the timeline and in the "it was…"
lists, so he can ✓ the name, pick the book trick it really was, or say not a trick; his answer is an ordinary reviewer label. Open: whether
he also wanted every hand-added label of book tricks (Per trick and Disagreements already cover those), and older flights than the desk loads.

## 2026-12-08: birdy's blended Rubik's Cubes (bob: "he does a lot of blending, and i think his high camera angle makes it difficult")
bob relabelled birdy's Haunt flight (47 deg camera): 9 Rubik's Cubes (4 of them corrections of Eject Roll / Roll / Flip / Juicy Flick
calls), 3 Rolls and a Double Roll; the game found 3 of 14. Measured: the half flip in is clean (170-210), but (1) the roll leaks into yaw
up to as much as itself (R 210 with Y 271 is a 340 deg turn round the camera's line), (2) the flip out starts while the roll is still
going (blended) and the detector cut the roll at the flip ("a roll inside a loop", meant for Power Rolls), keeping only 165 of it, (3) the
flip out reads 200-300 (the total pitch of his cubes is 380-510), (4) a Roll called on the half flip and the roll committed before the
flip out could extend it (the flip out had started before the roll ended, so it did not count as "the next segment"), (5) a blended cube
that drifts backward for a moment at its end met Stellar Eject Roll's "ends backward" and won, and (6) his back-and-forth rolls overshoot
level by ~60 deg and read 420-430, over the Roll's 410. Changes: the yaw fold now runs before the nesting cut, takes a yaw up to
`0.15 + 1.1 tan^2 tilt` of the roll (0.43 at 25 deg as before, 1.41 at 47), overlapping 70 % of the shorter one, and makes ONE roll of
`max(R, R cos tilt + Y sin tilt)` over both spans (the turn round the camera's line; both tokens used up together); a flip that starts
inside a roll and ends within 0.15 s of the roll's end is not cut out of it; a pending trick waits for a 90 deg+ rotation on another axis
that started in its last token's second half (`extendable`); Rubik's Cube has a third pattern `Pa180 R*~360 Pa~270`; Stellar Eject Roll
needs 0.7 s of flying backward after it (`backAway` with `backSpan`, else it is a Rubik's Cube: the site's "fly away backward"; its one
confirmed example flies away backward at 6 m/s); and an R / P token of 410-480 upright (within 70 deg) at both ends and upside down in the
middle is one full turn (sloppy, the over-read witness). birdy's flight: Rubik's Cube 1 -> 6 of 9 by the one-to-one count, Rolls 1 -> 3
of 3, the rejected Eject Roll, Roll, Flip and Juicy Flick calls gone. Every labelled flight re-flown (326): confirmed found 675 -> 694,
rejected calls still made 226 -> 224; gains across RodFPV (Rolls, three Mavvy Rolls, three 540 Half Mattys, a Power Roll, a Segmented),
bob, MoPenguinz; lost a Juicy Flick of birdy's and a Powerloop of toasty's; new wrong calls: a Roll of Rod's, a Matty Flip of toasty's.
Still missed on birdy's: a cube flown as roll and flip at the same instant (one 460 roll inside a 500 flip), one whose flip in and out are
one 580 pitch token with the roll in its middle, one that ended in a crash, one still read as Stellar Eject Roll, and the "Double Roll"
(two full rolls in opposite directions: not a Double Roll by the book).
## 2026-12-09: TC Warehouse rack corner, fourth place (TC More via bob)
TC More circled where "the arch" is on the draft-4 plan: the hall just north of the kitchen, where the grey-mat bay meets it. The HD
flight's camera track agrees (frames 166-178 fly west through the brown doorway at x ~-19.5, z ~7 into the grey mat; 1894-1902 fly east
through it with the rack's boards on the north side; 1330-1342 fly north up the mat with the rack on the right). The rack now runs
north-south on x -21 facing the bay, the passage at its south end against the hall's south wall; behind it the AED, window and a green
door (Air75 1:15-1:16). Open: whether the green door behind the rack is the kitchen's (the map keeps the kitchen door in the bay too).

### 2026-12-09: TC Warehouse, the kitchen's back door
bob answered the open question: the green door behind the rack corner is the kitchen's back door. It is now a flyable opening in the
hall's south wall into the kitchen, which runs the whole depth from the hall to the glass offices; the first aid room behind it
became the kitchen's lunch end. The bay-side green door stays as its second door.
## 2026-12-09: Split S read from what the camera sees (bob: "with higher camera angle, it's less about the position of the drone, and more about what's happening on the screen")
bob labelled birdy's newest Haunt flight (47 deg camera, 42 labels): the game found 18 of 33 confirmed tricks. Asked how to accommodate a
high camera, whether helpers would solve it, and for other ideas. **Answer given**: helpers (the Map Editor's over/under lines, gaps, poles)
only say where objects are; birdy's misses were rotations read wrong, not passes missed. The approach: judge a move by the camera's frame
(roll round the line of sight, the picture's up, where the camera looks) instead of the body's, scaled by the tilt so a low camera reads as
before. Other ideas offered: read the tilt from the flight rather than the setting; let the library match by what the camera saw.
**Measured first** (every labelled flight, 19 pilots, 1087 confirmed labels / 511 rejected calls): Split S was the most-missed trick at every
camera angle (8 low, 7 mid, 8 high). On birdy's flight the half roll leaks into yaw before and after it, the pull reads 130-250 (from a
nose-down cruise the half roll leaves the camera looking straight down at the ground, so the pull is short), and he yaws away straight after:
every token rule refused them. **Built**: `splitViewTick` / `splitViewSay` / `splitViewComing` in sim.js (`SV_*`): a Split S from the
picture: it rolls `SV_ROLL` 100 deg or more round the camera's line of sight (attLog col 6) from a level, upright picture into upside down (or
straight down at the ground), never having looked at the sky (`SV_SKY`) in the second before or on the way down, the view swings down through
the ground (`SV_DOWN`) with a pull (`SV_PULL` 60 deg of pitch), and comes upright looking the other way, flying where the camera looks, at least
`SPLIT_DROP` below the top; not more than a half roll in all (`SV_ROLL_MAX` 280: a whole roll or a 540 is not one), not spinning on its back
(`SV_SPIN`: an Inverted Yaw Spin), no hard hit. While a candidate is open, calls of its pieces (`SV_OVER`: Roll, Flip, Powerloop, Whiplash,
Cube Eject, Immelmann, …) wait; it is said `SV_LATE` 1.2 s after it is seen (3 s after an over pass, for a Matty or stall rewind to come round)
unless a bigger trick built on it (540 Split S, Power Roll, Rubik's Cube, Half Matty, stall rewinds) was called or is waiting, which stands.
**Result** (before -> after): birdy's flight 18 -> 21 of 33 (Split S 1 -> 4 of 6); every pilot: confirmed found 717 -> 730 of 1087, rejected
calls still made 223 -> 219 of 511; low camera (< 25) 149 -> 154, mid (25-34) 269 -> 273, high (35+) 299 -> 303; gains for autismo (3), bob
(2), alligator man33, toasty (4: a Split S and three Rubik's Cubes that were Eject Rolls), wonkyfpv; lost: one Flip of alligator man33's (now
Double Flip + Matty Flip) and one Powerloop of user640kfpv's 4 s after a Split S the pilot labelled where the game had called Powerloop. Bench
96.6 % unchanged, stress unchanged. test/camview.js (synthetic high-camera Split S at 47 / 35 / 20 deg; a roll, an Immelmann, an IYS are not).
**Still missed on birdy's flight**: trippies and Trippy Switch (6), a Split S over the Vert Deck whose heading turned only ~70 deg, an
Immelmann and a Snapback (both bumpy), a Roll. Open: the same picture-based reading for the other rules that read the body's up.y.


### 2026-12-09: Rubik's Cube read from the camera too
bob: "let's use the same logic to test against rubik's cubes … just focus on birdy really". Same idea as the Split S: an attitude
witness on the picture (`cubeViewTick`, `CV_*` in sim.js). The picture goes over by a pitch (80 deg or more, under 70 deg of roll round
the line of sight, down past the ground, not up through the sky: that is a Power Roll's / Immelmann's way), rolls 200-500 deg round the
line of sight while it is over, and comes upright by a pitch the same way; 3.5 s at most. Said 1.2 s later unless a bigger call covers
it; a hit on the way makes it a BUMP, a crash right after still lets it count. It closes as soon as the picture is upright with no roll
(a flip, an Inverted Rewind), a roll that stopped short (Juicy Flick), or the quad rests on its back (Eject Roll).
Re-flown on every labelled flight against the Split S branch: birdy's Rubik's Cubes 6 -> 10 of 10; toasty +1; all pilots confirmed
found 730 -> 735 of 1087, rejected calls still made 219 -> 218; nothing lost, no new wrong calls; camera bands low 154 -> 154,
mid 273 -> 274, high 303 -> 307. Bench 96.6 %. Known: one of birdy's cubes is still also called a Roll just before it.
A first version without the sky check turned 9 missed Power Rolls into Rubik's Cubes and cost 3 of RodFPV's Rolls: the sky check fixed both.

## 2026-12-09: TC Warehouse, the dip in the south wall
bob sent TC More's photo of the corner past the teal rack and the yellow flammables cabinets: "there's a 'dip' in the wall … which
actually creates a nice gap and you can see tcmore dive through it". The HD flight shows it at ~2:21 and ~6:28: a white block runs up to
the roof beside the rack, the grey Digital Department door in it, and east of it the wall steps back into a red-floored recess open to the
joists, a short blue rack over wooden cubbies at its back and a tall blue rack on its east side. The game had a 7 m opening there under an
office-height lintel. Built: the white block, the recess open to the roof, its racks and cabinet, and a named gap over the short rack
("Into the Dip"). The dive itself was not found in the footage checked; the gap is placed where the photo shows open air.



## 2026-12-09: the dip's angled side
bob outlined TC More's photo: the dip's east side slants forward to the hall, the short rack stands in front of its back wall so there is open air behind it (the dive), and the tall rack runs out into the hall in front of the slant. Built that way. Open: from the hall the game's arrangement is a mirror of the photo and the HD flight (~2:18-2:22: the flammables rack left of the block, the dip right, the long hall to the left). Asked bob whether to mirror this stretch of wall (or whether the whole map is flipped).

## 2026-12-09: the Barani Door
bob: the rack corner doorway with the tubes on top "should be known as the barani door, and should be where kwad objective D is, you have to
barani this 'doorway'". Decided: renamed (over/under `Barani Door`, gap "Through the Barani Door"); TC Warehouse's daily D is fixed as a Barani
on it every day (`KWAD_FIXED`), A still varies. Room to loop: a free-space scan round the doorway (hall east, bay west, ~2.5 m clear over the
stack under the roof); the bot's own Barani there is too small to prove it. Open: whether bob wants the D points or pool changed elsewhere.

## 2026-12-09: the white block moves north
The mirror check found the map is not mirrored, but the HD flight's camera at 2:21 (frames 712-724) passes the grey Digital Department door close on its left and runs east on a red floor through where the game's White Block stood against the south wall. bob chose "Move the block north": the block now stands 1.8 m off the wall (x 8.6..10.6, z 3.6..5.2) with the door on its west face, a red-floor corridor between it and the wall. Open: the flight's corridor carries on east past x 15, where the dip's tall rack stands.

### 2026-12-09: the Digital Department door is on the dip's back wall
TC More (via bob): the door was mistaken for one beside the racking; it is on the other wall. bob: much further back, on the far side of the dip, part of a wall. The free-standing white block and its corridor are gone; the door is in a white panel at the west end of the dip's back wall, the short rack and cubbies moved east of it. TC More: the dive gap needs to be taller, so it now runs from 2.6 m (just over the short rack) to 6.6 m. Open: whether the door belongs at the back wall's west or east end.
### 2026-12-09: Trippy Spin read from the camera (live)
bob: "push to live, then move on to trippies". birdy (47 deg camera) flies trippies looking almost straight up (the camera's line of sight
70-90 deg above level), circling a metre or two, the picture turning round its centre at ~330 deg/s with roll and yaw pushed opposite ways;
the orbit code never saw the pole in the top of the picture, so 6 of his 9 labelled trippies and all 4 Trippy Switches were missed. **Built**
(`trippyViewTick` / `trippyViewEnd` / `trippyViewSay`, `TV_*` in sim.js): looking up (`TV_UP` 0.7), 85 % or more of all the turning about the
line of sight, at 90 deg/s or more, gaps under 0.6 s, roll and yaw opposed for 40 % of it where sticks are recorded (roll alone is a Power
Roll's top: toasty's labelled one was first read as a trippy); a lap is 320 deg of the picture's turning (under a lap does not count, the
owner's rule); the other way within 1.6 s after one is a Trippy Switch. One trippy is read once: while the orbit code is judging a spin it
waits for it, and a pole trippy called within 2 s of it wins. Its pieces (Roll, Yaw Spin, Vanny Roll, …) wait while it turns.
**Result** (all pilots' labels re-flown): birdy Trippy Spin 3 -> 8 of 9, Trippy Switch 0 -> 1 of 4; confirmed found 735 -> 742 of 1087, rejected calls still made 218 -> 218; low 154 -> 154, mid
274 -> 275, high 307 -> 313; nothing lost, no new wrong call on a labelled moment. Over whole labelled flights it makes ~70 trippy calls the
game did not make before, none at a labelled moment: 53 where no trippy was called (bob's own looking-up trippies round lamp posts and
masts at 20-30 deg among them) and 16 next to a pole trippy more than 2 s away. Still missed: birdy's spins of 225-300 deg (under a lap).
Bench 96.6 %. Also found: a crash since the blended-cube change (a roll folded with its yaw has no base token; cutting a flip out of it
threw: MoPenguinz's and toasty's flights), fixed and pushed live the same day. bob, then: "Push it live. the rule should stay": live, and under a lap is still nothing.

## 2026-12-09: the dip's rack is tall, the door leads to an unflown room
TC More sent a 5 s FPV clip (hdz_0200, analog, Air65 Champ; not in the repo) of his dive into the dip: over the top, down the slot between the
rack and the back wall past the grey door, out under the rack's lowest shelf into the hall. The rack beside the door is a tall pallet rack with
red end frames and teal beams, not the short blue rack the HD flight had suggested. Rebuilt `Dip Rack` that way, cubbies under its west bay,
the dive gap over its top. TC More: the door is the graphics department, a clean room he does not fly, so it stays a shut door; bob: a large
room missing from the flights may be why the plan kept trying to connect the red corridor through. Still open: the door at the back wall's west
end is the best reading of the clip (it sits behind the rack's west bay).

## 2026-12-09: the graphics door moves to the hall's corner, the cabinet goes
bob: "there's no door in the dip, the door is on the corner of the wall opposite of the dip, and is the door to the graphics room. there's also a box in the way of the gap we will want to remove that." Read as: the door is on the hall's south wall at the corner just west of the dip, facing the hall (it matches the HD flight's frame at 5.7, -0.4 and TC More's photo: flammables rack, white wall, grey door, the dip to its right). The white panel and door moved there; the box was the Beige Cabinet in front of the dip, now removed. Open: whether "opposite" meant the wall facing the dip across the hall instead.

## 2026-12-09: the graphics door goes on the dip's slant, the blue rack becomes a big red one
bob, pointing at the render: the door is right of where the blue shelf was, at the edge of the wall, and a big red shelf stands against the wall there. Reading taken: the red rack against the saw room wall at x 15 (the hall's east end, south of the print room door) and the door on the dip's slanted wall at its hall end, closed below the office ceiling there. This matches his FPV frame (red rack left, angled white wall with the grey door right). Open: whether the slant's lower part is wall all the way along.

## 2026-12-09: the graphics door goes flat, a small hallway beside it
bob, with a sketch over my plan: the door is flat on the saw room wall's hall face at its south end, beside the red rack (now north of
it), and a small hallway runs east from the dip's corner behind the graphics room. The slant ends at the hallway's south side (z 8.6);
the hallway is a dead end at x 19.7. Where the hallway really ends is a guess.

## 2026-12-09: the dip's corner tidied
bob: the slant must reach the floor, the hallway be as tall as the ceiling with no gap, the door was glitching. The slant is a full-height wall; the hallway is open to the roof (walls to H, roof over it, no office ceiling or ceiling panels); the door's layers no longer share faces. Read "as tall as the ceiling" as the warehouse roof.

## 2026-12-09: ideas for consideration: a "My tricks" list, and the owner's roadmap (nothing built)
bob: "add these both to our design docs for consideration." Two things, recorded as he gave them, with notes on what the game already
has (checked against the code and CLAUDE.md the same day) so the list reads true. Nothing decided, nothing built.

### "My tricks": a practice list with medals per trick (a pilot's idea, passed on by bob)
A pilot keeps lists on their phone of tricks to work on, in the sim and in real life, and suggested: a **"My tricks" section** where you
add tricks from the Tricktionary that you want to work on, a list you keep coming back to; then **progress per trick on the list**:
after 5 clean ones a bronze medal (or similar), and the trick **levels up each X times** you land it cleanly.
**Already in the game, close to it**: the trick ladder (walked / landed / learned per trick, shown in the Tricktionary, this browser only;
Train, which only three pilots and bob see); Flight School's stars (bob only); the clean / sloppy / bump grade on every call; review badges
(Skittles by moments reviewed). **Not there**: picking tricks into your own list, counting clean landings in ordinary flying, medals.
**Fits with** the pinned pilot-progression plan (2026-12-01 above): a trick card per trick in a trophy case, levels from other pilots'
confirmations. Two kinds of level could sit side by side: medals for clean landings the game called (yours, private, practice) and the
confirmed levels (others agree). **Open**: where the list lives (Tricktionary star? Training ▸?), whether a game call graded CLEAN is
enough for a medal or a pilot's yes is needed, the medal steps (5 bronze, then?), whether it counts in Free Fly and Sessions alike, and
whether the list should also show on the HUD while flying (the K.W.A.D. list's place).

### The owner's roadmap: core loop, content, community and competition (bob, 2026-12-09)
His text, kept close, by his headings (his list has no section 2). Under each part, **in the game today** says what exists.

**1. Double down on the core loop.** "This is the heart of the product. Everything else should serve the experience of flying a clean,
scored freestyle run under Pro Whooper rules." The goal: "make the 90-second session feel like a complete, self-contained game loop that
rewards deliberate practice." (The game's session is 2:00.)
- *Trick detection reliability and transparency*: move from "the bot decided" to something pilots understand and trust: a simple
  confidence score or a timeline after each run marking where each trick started and ended; a one-click "I disagree" to re-label a trick
  or mark it failed, the corrections feeding the model with the pilot's permission; a short calibration mode (fly 5-6 common tricks a
  few times) so the game learns your style and camera angle.
  **In the game today**: SKITTLES mode (a timeline of the run with every call as a block, its span, the Watcher's confidence, ✓ / ✗ /
  "it was…", clean / sloppy / bump / crash, adding a missed trick, custom names), Quick check (three calls after a run), F / Q while
  flying, the Review Hub; corrections feed the pilot's own learner at once and the community learner weekly, only with sharing on;
  Pilot Warm-up measures rotation speeds and gaps (not camera angle; high camera angles are handled in the rules since 2026-12-08/09).
  **Gaps**: confidence is shown in review, not as a simple post-run summary; the warm-up does not fly real tricks.
- *Make the scoring feel alive during the flight*: soft audio / visual cues for streak building, multiplier increases and K.W.A.D.
  letters, "I'm cooking" without breaking flow; a clean glanceable HUD with the streak multiplier and letters; after the run a strong,
  animated score reveal.
  **In the game today**: trick call-outs, the combo box with its time-left bar, K.W.A.D. letters and list, chain call-outs (INFINITY
  LOOPS, BIG BEN), gap pop-ups; the results screen shows the sheet. **Gaps**: no sound cues for the streak or letters, no animated reveal.
- *Session and personal progress tools*: every scored run saved automatically with its trick list, multipliers and a short replay; a
  personal dashboard (best score, best streak, most improved trick, average of the last 10 / 30 runs); a ghost of your previous best run
  to race or use for line choice.
  **In the game today**: the Review Hub keeps your last 12 runs of 10 s or more (trace, calls, verdicts) in the browser; the boards' Me
  tab has a personal best per map with its rank; ghosts exist in RaceGOW only. **Gaps**: no history beyond 12 runs, no dashboard, no
  freestyle ghost.

**3. Content that serves the Pro Whooper format.** Content designed around what makes the scoring interesting, not generic "cool
freestyle spots". "The test for any new content should be: does this make practicing or competing under Pro Whooper rules more
interesting or effective?"
- *Maps built for scoring, not just flying*: several height levels for perching, clear under-object gaps, walls for wall rides, tight
  gaps that pay extra, objects that invite creative lines; a few competition-style maps close to real indoor whoop spots (gyms,
  warehouses, offices) and a few playful inspiration maps at true whoop scale; map tags or filters ("Good for beginners", "High K.W.A.D.
  potential", "Technical gaps", "Flow lines").
  **In the game today**: gaps pay by size (150 at 6 in and under, down to 25); TC Warehouse and Koolaid School Haunt are real places;
  every map has its over/unders and gaps surveyed and checked by the bot; no map tags.
- *Structured practice content*: rotating Tricks of the Week that mirror the real Pro Whooper cadence, with the required tricks and
  suggested lines that combine them; progressive line-building lessons in Flight School (linking tricks while protecting the streak and
  managing repeats); short constraint challenges ("3000+ with beginner tricks only", "all four K.W.A.D. letters in under 60 seconds").
  **In the game today**: Trick of the Week is in the scoring but fixed (Split S, Powerloop, Matty Flip); Daily K.W.A.D. gives four tricks
  a day per map; Flight School teaches single tricks (bob only); Train's "connect it" try links two. **Gaps**: no rotation of the Trick
  of the Week, no line lessons, no constraint challenges.
- *Community-created content with guardrails*: skilled pilots submit maps or challenge layouts, with a curation layer so the official
  experience stays high quality; a simple Trick Challenge system to propose a new trick or a new way to score one, for the community to try.
  **In the game today**: community maps (shared from My maps, the owner can hide them; the Map Editor is the owner's only since
  2026-12-02) and Trick challenges (posted from SKITTLES mode, live after 2 other pilots pass it, the owner hides / renames / prices);
  both need the relay redeployed. **Gaps**: no way to propose a new way to score an existing trick; no featured / curated tier.

**4. Community and competition features** ("the highest-leverage long-term area if handled carefully. The risk is turning a focused
practice tool into a noisy social platform.")
- *Lightweight, always-on competition*: weekly and bi-weekly events that run on their own (best run on the official maps in the window,
  live boards); separate boards by skill band or whoop class; seasonal rankings that reset, with titles or badges, not complex progression.
  **In the game today**: boards for Today / Yesterday / This week / Season (calendar month) / All time / Records / Me, trophies for each
  past season's top three per map, chips and a rival line. **Gaps**: no events with windows of their own, no skill bands or classes.
- *Social learning without the noise*: "Study this run" (watch a high-scoring run with the score breakdown overlaid and the sticks
  visible, if the pilot opted in); "line of the week" or "creative K.W.A.D." highlights featured by the community or moderators; a clean
  activity feed with only meaningful things (personal bests, weekly winners, featured runs).
  **In the game today**: board runs play in the flight viewer with the live HUD, score and call-outs, sticks on V (every posted run carries
  its replay; posting is the pilot's click); News and yesterday's champions on the main menu. **Gaps**: no per-pilot opt-in for sticks,
  no featured runs, no feed.
- *Verification and trust*: optional verified runs (stricter telemetry or community cross-checks) for higher-stakes boards; a light
  reputation for judging fairly, useful corrections and good challenges; casual practice scores kept apart from official event scores.
  **In the game today**: the verified tick (tools/boardverify.js re-flies each posted run); review badges; only 2:00 Sessions the pilot
  chooses to post reach a board. The cred plan (2026-12-01, pinned) is the reputation idea. **Gaps**: no event scores apart from casual ones.
- *Deeper ties to the real Pro Whooper world*: practice events or warm-ups timed around Tyrantt's competitions; export a run summary
  (tricks + score) that could back up a real submission even if never official; strong, respectful collaboration with the Pro Whooper /
  IGOW community rather than replacing any of it.
  **In the game today**: prowhooper.com links on every trick and the rules page (with Tyrantt's blessing); the posted score sheet; clip
  export. **Gaps**: no summary export, no event calendar.
- *Careful growth*: start small and high-signal (weekly boards, run sharing, study tools); add social or competitive layers only once
  detection and scoring feel solid; keep the default quiet and focused, community features easy to ignore when practising alone;
  measure success by how many people come back to practise, not user count or time spent.

**Open (owner)**: which of these to pick up first. A first read of the gaps that cost least: a post-run summary with confidence and a
louder score reveal, a rotating Trick of the Week, the "My tricks" list, and weekly events built on the boards that exist.
- **Same day, a mockup** (bob: "2 and 5 would go together best … what would the UI look like?"; the image is in the project's files,
  roadmap/my-tricks-mockup.png, not in the repo): one screen, **Training ▸ → ★ My tricks**, with the practice list on the left (a medal
  per trick, a bar to the next one, the share of calls graded clean, this week's count) and **My dashboard** on the right (best score,
  best streak, most improved trick, average of the last 10 and 30, K.W.A.D. completions, a chart of the last 30 sessions, recent sessions).
  A star on every Tricktionary row adds a trick; a new medal gets a call-out in flight. Proposed counting: calls the game graded CLEAN, any
  mode, official maps; Bronze 5, Silver 15, Gold 30, then a level every 25. The dashboard reads a small per-run record kept in the browser
  (no trace), not the Review Hub's 12 kept runs. Open: the medal steps, whether a pilot's yes is needed, Sessions only or Free Fly too.
- **bob's answers, same day** ("double the numbers. no, the game confirmation is fine for now. both count."): medals at **Bronze 10,
  Silver 30, Gold 60, then a level every 50**; the game's CLEAN call is enough (no pilot yes, for now); **Free Fly and 2:00 Sessions both
  count**. Not asked to build yet.
- **Badges, not medals** (bob, same day: "can we make them badges, instead of trophies? like in 2k … purely cosmetic"): one badge per
  trick, a hexagon in our own style (not 2K's art), tiers **Bronze 10, Silver 30, Gold 60, Hall of Fame 110, Legend 160**, then Legend II,
  III… every 50 (his "every 50" after gold). Cosmetic only: never a score, a label weight or a detector input. Borrowed from 2K's system:
  the tier ladder and a few badges you **pin** beside your name on the boards (three in the mockup). The mockup was redrawn
  (roadmap/my-tricks-mockup.png in the project's files). Open: how many to pin, whether the pinned ones show in board runs and the Review
  Hub too, and how this sits beside the review Skittles and the pinned cred / trophy-case plan (2026-12-01).
- **Pinning, decided** (bob, same day: "3 badges. they just show on board runs and on the leaderboards."): a pilot pins **3** badges; they
  show **only** on the leaderboards and on board runs (the flight viewer's BOARD RUN), not in the Review Hub. Showing them to other pilots
  means the posted run carries them (a field on the posted sheet; the relay keeps `totals` as sent). Still open: how this sits beside the
  review Skittles. Not asked to build yet.
- **Built, same day** (bob: "let er rip"): as mocked up and decided above (CLAUDE.md "My tricks and trick badges"). Counting starts from
  this build: earlier runs carry no per-trick record, so everyone starts at zero. Pins reach the board cards once the relay is redeployed;
  older runs and cards are unchanged. Shown to bob as a preview before going live.

## 2026-12-10: the community learner's misses, and True Barani by the book
bob: "detection misses. also, check the rule for true barani, make sure what the game is looking for matches the rules in the description."
**True Barani** checked against the Tricktionary text (over the object, a Juicy Flick, a 180 inverted yaw, the second half of a powerloop
under it): the witness read only the version bob and toasty labelled on 2026-12-02 (the flick mostly a roll, any yaw over 80, a pitch back
out refused, no check on flying forward out), so the book's version could never be called. bob chose **"add the book version, keep
yours"**. Built: the book way in (a pitch forward of `TB_BOOK_FLICK` 120+ onto its back, roll under `TB_BOOK_ROLL` 90), a `TB_BOOK_YAW`
120-260 yaw on its back, out by a pitch BACK of `TB_BOOK_OUT` 100+ with little roll, under the object flying forward; the rolled version's
yaw is capped at `TB_YAW_MAX` 270. Neither version is called after a maverick's way up (`tbMavEntry`: under something flying forward, then
over it or a neighbour travelling backward).
**Mavvy Roll vs Mavvelmann** (the to-do's "Mavvy Roll read as Mavvelmann", RodFPV): re-flown, the game no longer called those Mavvelmann;
the True Barani witness (2026-12-02) had taken them. Three were True Barani, one nothing. Fixed by the maverick guard above, and a Mavvy
Roll's 360 at the top is also read about the camera's line of sight (`mavvyView`, `MAVVY_VIEW` 290-430: Rod's 35 deg camera splits it as
roll 248 + yaw 175-269). Rod labels near-identical moves Mavvelmann elsewhere (one of them P-139, roll 301 + yaw 134 is "Mavvelmann"): the
two cannot be told apart from his labels alone.
**Rubik's Cube**: the "roll split between roll and yaw" was solved by the picture rule (2026-12-09). What is still missed is MoPenguinz's
back-flip cubes in open air, which go over up through the sky (the picture rule refuses that: a Power Roll's way). Tried allowing the sky
route when nothing is passed over: it found none of the labelled cubes and added 38 unchecked Rubik's calls (18 on one pilot's flight from
nothing), so it was dropped.
**Open Rolls, Trippy Spins, open-air Split S**: looked at every miss. Mostly label timing (a call just after the label's end), slow rolls
flown in pieces round a loop, crashes, and toasty's "yaw, then Split S" read as Stall Half Matty Rewind (the rule has no object or
rewind-past check). No clean rule change found; left for bob.
**Result** (every labelled flight re-flown whole, 311 flights, 1118 confirmed / 529 rejected): found 748 -> 751, rejected calls still made
190 -> 190; low camera 153 -> 153, mid 279 -> 279 (wrong 82 -> 81), high 316 -> 319 (wrong 85 -> 86). Gained: RodFPV's Mavvy Roll x3.
Lost: none. Wrong gone: toasty's rejected True Barani (now Flip). New wrong: one of Rod's, a True Barani he rejected now reads Split Stall
Matty Rewind (he rejected that too). Over whole flights: True Barani 43 -> 24 (13 of them Rod's maverick moves), Mavvy Roll 59 -> 70, Matty
Twister 138 -> 125; the book version made no call in the data (nobody has labelled one).

## 2026-12-10: a rotating Trick of the Week and weekly events
bob: "Rotating Trick of the Week, weekly events" (the roadmap's cheapest gaps, 2026-12-09). Built on the picks below, put to bob as
proposals; **open, bob's to change**: how the three are picked, the pools, the event formats, how long an event lasts.
- **Trick of the Week** changes every Monday 00:00 UTC (the boards' week), the same for everyone: one Beginner, one Novice, one
  Intermediate-or-harder trick (`TOTW_POOLS` in sim.js: confirmed tricks only, flyable on any official map; True Barani left out while
  its rule is reworked). Each pool walks its own fixed shuffled order, so no trick comes back the next week. **totw.txt** sets a week by
  hand (e.g. to match a real Pro Whooper week); this week keeps the old Split S / Powerloop / Matty Flip, so the rotation starts
  2026-12-14. The multipliers are unchanged (×2 ×2 ×1.5 ×1).
- **Weekly events**: Monday to Sunday UTC, five formats taking turns: Map of the Week (best score on one map, walking the maps), Trick
  of the Week Hunt (most of the week's three in one run), Clean Sweep (best no-bump run), Combo King (biggest combo), K.W.A.D. Hunt
  (most letters). Judged from the board cards of posted 2:00 Sessions, so no new relay code, but the standings need GET /boards, i.e.
  the relay redeployed (the deploy workflow has never deployed: the repo has no Cloudflare secrets). Top three keep a 🎖.

## 2026-12-10: the dip rack's bottom shelf raised
TC More (via bob): the gap under the bottom shelf of the rack in the dip needs to be at least twice as high. The Dip Rack's 1.15 m beam is taken out; its lowest shelf is now 2.35 m up (about twice). Cubbies and the Red Rack unchanged.

## 2026-12-10: the dip's east side solid again, the red rack to the corner
bob, on a screenshot of the dip: "remove the door behind the shelf in the dip … it's like we got rid of the angled side on the right. it should be all solid wall and angled, like the other side … make the red shelf a bit longer, so it's closer to the edge of the wall in the dip". Read as: the small hallway and the graphics door (bob's sketch of 2026-12-09) go; the slant runs full height to the corner of the hall's south wall and the saw room wall; the Red Rack runs on to that corner; the back office's door seen under the dip rack's shelf goes too. Open: whether "like the other side" also wanted the dip's west side (straight, with the passage under it) angled.

## 2026-12-11: the dip's west side angled to match
bob: "angled to match." The dip's west side, straight before with a passage under it to the cubicles, is now a solid full-height slant mirroring the east one: from the back corner at x 9.6 it splays out to the hall's south wall at about x 7.25, so the recess opens wider toward the hall. Angling it inward instead would have run into the Dip Rack and left a 1 m back wall over the dive, so it goes outward. Open: whether the real west side splays outward like this.

## 2026-12-11: K.W.A.D. only on objects a pilot can loop round
bob: "we need to use kwad on better objects, sometimes the game picks pieces that are impossible to do the trick on, or give little
clearance … it just doesn't make sense sometimes" (his screenshot: A was a Split S on Haunt's Tower Roof, with the tower, rails and
slides right under it). Why it happened: tools/kwadspots.js only checked that the bot's flights were called on the object, and the bot's
flights are kinematic: they fly straight through things. Decided: every K.W.A.D. obstacle trick is a loop round the object, so a spot now
also needs room for one (tools/kwadroom.js): somewhere along it, a 0.8 m wide stretch with open air under it (0.45 m tall at least), over
it (1.2 m above its top) and 1.5 m deep on both sides, 12 cm clear of every collider; what stands on the object (rails, a sign) is flown
over, its legs and posts are in the way. Out: Haunt's Tower Roof and Pink Ring, the playground's Swing Set (trees), the ship's Lifeboats,
Sawhorse Barricades and Crime Scene Tape, TC's Corner Rack Shelf, Clappy's Alley Walkway (just passes: a loop in a narrow alley, left out
by hand). In: Haunt's Hauntland Gate, Bowl Beam, Shade Beam, Coaster Tunnel Roof; Clappy's Race Gate, Footbridge Tower Beam, Campus Arch;
the playground's Scaffold Deck and Covered Walkway; the Murderdome's Rebar Gate and War Rig Trailer; the ship's DJ Truss, Crane Boom and
Diving Platform. TC's Barani Door stays fixed (bob's pick). Open: the margins are first picks, not flown by hand.
## 2026-12-11: the hallway and graphics door back, the dip rack wider
bob asked what happened to the little hallway and the door by the red shelf: they had gone with his 2026-12-10 "remove the door behind the shelf" (read then as the graphics door; he likely meant the back office door seen under the dip rack). Restored them (slant to ZH 8.6, hallway to the roof, the door on the saw room wall's hall face, the Red Rack back to z 5.45), kept the back office door removed and the west slant. The dip rack ('the red shelf' in his picture) gets a third bay west so its back corner touches the west slant.

## 2026-12-11: one rack along the dip's back wall

bob marked a screenshot: white blocks jutting out of the dip's wall (the office ceiling strips behind the west slant poking through it),
the Christmas lights stopping short (they ended in mid-air where the west slant began), and seams. From the real footage he says the
shelf along the dip is one shelf along its back wall, likely because the wall before the dip sits further out. Built: the west slant
is gone; the dip's west side is a straight wall at XS (x ~7.25), the back wall runs on west to it, and the Dip Rack is one five-bay rack
from that wall to the east slant (x 7.37..14.6). Lights run on along the rack's top to the saw room corner; the south wall's teal rack
stops at x 7 (it poked into the dip). Open: whether the wall west of the dip should also step out further into the offices.

## 2026-12-11: My profile on the main menu
bob asked to bring My tricks "to the front as 'my profile' as a new block". A first mockup put a My profile panel (you, three stats,
the last 30 sessions, three tricks) between the logo box and the buttons; bob: "nah, just a button to my profile, which is the my
tricks page". Built: a **My profile ▸** button under Review Hub opens the My tricks screen, whose heading now reads MY PROFILE; the
★ My tricks entry left Training ▸. Mockups in the project files (roadmap/my-profile-*.png). Not changed: the pause menu's MY TRICKS
box, the Tricktionary's ☆, code and store names.

## 2026-12-12: calls lost when the detector worker falls behind

bob: "tricks with high camera angle aren't being called properly on recent runs anymore", suspecting the trippy change. Re-flying
every run of 12-10..12 with and without it: the trippy change makes no difference, and live calls match the re-fly within ~10 % for
every pilot but birdy (47 deg camera). His live calls were the right ones arriving 15-90 s late, the lag growing through each run:
the detector worker on his computer ran slower than real time, nothing noticed, and what was still queued when the 2:00 session
ended was never called (0-5 calls live against 5-24 re-flown on his 12-11 sessions; off and on from 12-08, before the trippy change,
every run since 12-08 22:35 UTC). Decided: the game counts the steps the worker has not answered; more than `DW_LAG` 1 s of them for
`DW_LAG_T` 2 s hands detection back to the page for the rest of that page load (`dwSlow`), the old worker finishing what it holds so
those calls still come, and a note in the error log that rides with shared flights. Answers about steps from before a reset are
dropped (`DW.gen`: a backlog's calls had spilled into the next run). The worker now gets the learned witness too, as the page does.
Open: making the detector cheaper on maps with many poles (Moose costs about twice Haunt).

## 2026-12-12: sessions stay in the review queue for 30 days
bob asked whether user640kFPV flies (he does: 27 sessions, 3 posted, all on Moose on 11-24) and whether other pilots were missing from
the boards (a dozen fly with sharing on and never post: Free Fly can't post, and posting a session is a click each time). Auto-posting
to the boards was considered and dropped (bob: "not post, but rather, we just keep the data in the review queue"); no backfill of old
runs onto the boards. Decided (bob picked 30 days over "every flight" and "keep 7"): the queue reaches back 30 days (`DESK_DAYS`; the
relay's `REVIEW_DAYS` 7 -> 30), reads the 24 newest flights plus 36 older ones taken a day at a time (`deskQPick`), skips flights older
than three days with nothing left to answer (`store 'deskQEmpty'`), caches the listings of day folders older than three days
(`store 'deskDirs'`), takes age off at 3 points a day for three days then half a point, and shows at most 6 rows from one day's flights
while other days have rows waiting (`DESK_Q_DAY`). Open: pilots with sharing off still never reach the queue (their choice).

## 2026-12-12 · The Leaderboards page laid out again, and pilot profiles
bob: "the all leaderboards page needs a bit of a refresh, can you mock up a better UI?", then on the mockup "looks awesome. push it live /
can we make it so that you can also click on another pilot and view their profile page?". Built as mocked (in the style of the new main
menu): a strip of map pictures with each board's pilot count instead of the banner, arrows and dots; the rules paragraph behind a small
"how scores work" chip; your best on the map for the tab's period with your places and the pilot to pass; the tabs in one row (time tabs,
then Event / Records / Me, with the time left); a podium and rows with a bar against #1; on the right the picked run, the board's #1 until
one is picked (what it landed, how far you are behind and which of its tricks your run lacked, watch, beat-this link, the scoring sheet
on demand), this week's event, K.W.A.D. and the Tricks of the Week. **Pilot profiles**: every name on the boards and the main menu's board
opens that pilot's profile, made only from their posted board cards (best session, runs, K.W.A.D. completes, biggest combo, best trick,
trophies, a chart of posted scores, best and rank on each map, tricks landed most, head to head with you, recent runs to watch). A pilot's
badges' progress, practice list and unposted runs stay in their own browser, so they are not on it (only the three pinned badges, which
travel with posted runs). One profile per pilot NAME, as on the boards. Open: nothing.
## 2026-12-12: high cameras, trick by trick; Power Roll read from its loop

bob asked whether the picture-based reading built for birdy should go to every trick. Re-flying all 338 labelled flights by camera
band: found 76 % low / 70 % mid / 63 % high, but 72 % of the high band's labels are RodFPV's at 35 deg, and other high-camera pilots
are found as often as low and mid ones (71 vs 72 %). Decided: convert one trick at a time, worst first (Immelmann + Power Roll, Juicy
Flick, Yaw Spin), each with a before/after by camera band. bob's idea to use the Tricktionary clips as "the same trick at other camera
angles": built as a test bench (tools/tiltbench.js: each clip replayed at 0-50 deg as the same picture or the same gyro), not as
training data (the library and witness cannot make a missed call). Immelmann, Roll, Yaw Spin, Rubik's Cube and Inverted Yaw Spin read
from their clips break somewhere from 30 to 50 deg; the Power Roll, Juicy Flick, Flip and Powerloop clips are too blurred to test with.
Power Roll (bob: "that's essentially what a power roll is", push): Rod's were cut into Immelmann + Split S because the loop's pitch
broke up over a slow top or ran on from the loop before. The loop may now be read from the pitch turned between the two passes under
(280-480 deg, `prLoop`), the roll from the turn round the camera's line of sight (`prRoll`). High camera 358 -> 364 found, rejected
calls still made 99 -> 95, low and mid unchanged, nothing lost; 12 new Power Roll calls at unlabelled moments, most replacing an
Immelmann + Split S pair. Next: Immelmann.

## 2026-12-12: Immelmann read from the attitude at high cameras
At 35 deg the half loop reads 109-154 deg and the half roll splits into roll plus the other way's yaw, so `P+180 Ra180` missed RodFPV's Immelmanns. `immelWitness` reads it from the attitude and the line-of-sight roll where no rule fits. Re-flown on 340 labelled flights: high 364 -> 366 found (+5 Immelmann, -3 of Rod's Immelloops on mx2lkxn8jwa6), mid +1, low unchanged; rejected made 95 -> 97 (the Immelloop moments). A wait for the Immelloop's pass back under cost another Immelmann and was dropped. bob: push it live.

## 2026-12-13: Juicy Flick read from the picture
bob: "Juicy it up big steez" (next after Power Roll and Immelmann in the high-camera ranking). Of 17 confirmed Juicy Flicks only 4 were
found (high cameras 0 of 6). Re-flown, the flick and the half roll each read 115-150 deg on the gyro, under the table's 130 for both; at
47 deg birdy's were read as Rubik's Cubes. Built `juicyViewTick`: over by a quick forward pitch (300 deg/s), a half roll about the line of
sight back upright, and the roll stops there (a cube's carries on through upright at about its pitch rate or more). Before/after over every
labelled flight: low 153 -> 155, mid 320 -> 321, high 366 -> 368 found; rejected calls still made unchanged (23 / 102 / 97); lost one of
birdy's labelled Rubik's Cubes (mxfabyhv7cuk 619.9: flick, half roll, forward flip, the same shape bob labelled Juicy Flick at
mxerqrc8tv5u 317.7: no reading tells them apart). New unlabelled Juicy Flick calls over whole flights: ~180 (MoPenguinz 81, RodFPV 36,
heyheykoolaid 18, toasty 16, mistawintaz 14); the ones looked at are a forward flick and a half roll back upright. A first draft without
the flick speed read a slow 1.1 s pitch over as one (test/phase2.js caught it).

## 2026-12-13: Yaw Spin loosened to 265-455 deg
Last item of the high-camera ranking. Probing the missed high-camera Yaw Spins showed the heading turn (from the nose's level direction) agrees with the gyro's yaw: wonkyfpv flies short spins (287-290 deg) and one long one (442), not a picture problem. Loosening `Y*360` to `Y*~360`: low 155 -> 155, mid 321 -> 321, high 368 -> 371 confirmed found; rejected calls still made unchanged in every band; ~80 new unlabelled Yaw Spin calls over whole flights. Offered with a recommendation to leave it; bob chose "Loosen it and push".

## 2026-12-13: The Map Editor upgrade: plan, and phase 1 (the workspace)
bob sent a long brief for a professional, approachable level editor (layout, assets, snapping, building blocks, hierarchy, materials,
lighting, map settings, fly-and-return, recognition-aware diagnostics, validation, save / revert / recovery, import / export, tests) and
said to leave out the flight-path overlay and its timeline ("kinda weird"). The plan (https://claude.ai/artifact/FMWk7V8GbMGfnVuiRTda7h)
splits it into four phases: 1 the workspace, 2 building blocks (sizes, tilt, materials, tags, two-point tools, hierarchy folders, map
settings, lighting), 3 fly / return keeping state, diagnostics, collision view, 4 the checks panel, import report, a tour, tests. Nothing
in any phase changes physics, controls, collisions, trick detection or scoring; the layer stays `pro-whooper-mapedit/1` with optional new
fields (the relay's cleanLayer has to learn them in phase 2). **bob decided: the editor stays the owner's until phase 4 is done, then
opens to every pilot.** Still open: an "Empty Lot" base map, and whether workspace or building blocks comes first (went workspace first).
**Phase 1 built** (src/meshell.js): top bar (name, saved state, undo / redo, Save, File menu, FLY, Exit), tool rail, inspector with
collapsible groups (a piece's transform, what the detector reads on it, the piece; several pieces edited at once; the map when nothing is
picked), bottom tabs (Assets with categories, Pieces, Checks, History), view bar (perspective / orthographic, top / front / side, frame,
what to show), snapping bar (grid, turn and scale steps, surface; Ctrl turns snapping off while dragging), box select, the 3D view centred
between the panels, Save marks a point that File → Revert goes back to (autosave still keeps every change between saves), Save as. Only
the screen changed: every edit still goes through the same layer code.

**Phase 2 built the same day** (bob: "yes" to the Empty Lot, then "Start" on phase 2): the **Empty Lot** (`emptylot`, hidden and `blank`:
a flat 120 m asphalt lot with a painted 10 m grid, no board, offered first in the base picker); **building blocks** (Block, Ramp, Wall,
Platform, Pole / column, Over/under bar, Gate, Round gate: an added `block:<type>` with its own size, tilt, material, colour, what the
detector reads on it and a name; ramps stand on the ground and the Surveyor reads their slope); **two-point drawing** (wall, bar, a beam
2 m up, ramp: click one end, then the other); **mirror copies** across x = 0 or z = 0; **folders** in the Pieces tab (pick, hide while
editing, rename); **map settings** (where the quad starts, more room to fly, sun / sky fill / haze, a description). All optional fields of
`pro-whooper-mapedit/1` (`added[].d / rx / rz / mat / col / tag / name`, `spawn`, `area`, `look`, `meta`, `folders`); the relay's
cleanLayer keeps them through copies of `cleanBlock` / `cleanSettings` (test/blocks.js holds the two alike), so **the relay needs a
redeploy** before maps with blocks can be shared. Choices made on the way: the room can only grow (the edges already sit 25 m past
everything built) and is capped at ±250 m (the sky dome is 300 m); light and haze scale the map's own lights rather than replace them;
mirroring only moves and turns a piece, so a piece that is not the same both ways (a slide) cannot truly flip; new room shows on the
ground only after the map is reloaded. Not in phase 2: a materials picker for map pieces (only blocks), the old Training / Trick Park
pieces as blocks.

**Phase 3 built the same day** (bob: "'the word' ;D" after phase 2 merged; src/mediag.js): **fly and come back**: ▶ FLY flies from the map's
start, its ▾ (or V) from where the view looks (3 m short of the view's middle toward the camera, 1.2 m over what is under it, stepped back and
up until clear of every collider, facing the way the view looks; R comes back there). B or the pause menu's "Back to Map Editor" returns to
the editor as it was: the camera, the view mode, what was picked (pieces and the trick helper), the tool, the open tab, the side panel's
scroll, undo / redo (only when the layer is unchanged), the official draft. A flight not started by the editor ends it (startFlyGo);
"run it back" during a test flight stays one. **Diagnostics** (a bottom tab): every over/under, round crown, gap and pole the detector
reads, with its numbers (heights, length, gap size and in whoop widths of the pilot's own quad, Knife Edge / Ninja Star, gap points, low
gaps, pole thickness), where it came from (the map, the Surveyor, the pilot's helper or piece), filters, "only what you changed", a search;
a row picks the helper and frames it, so its handles and "Fly it" are a click away. Above it the map's size (colliders, objects, drawn
pieces, lamps, draw calls, triangles) and the mismatches: drawn with nothing solid, solid with nothing drawn (the pilot's own first; most
of the map's are trim on purpose). **The collision view** (Show ▾ or K): colliders near the view drawn as lines over the look, solid
orange, foliage green, solid-and-not-drawn red, drawn-and-not-solid pieces in a cyan box, rebuilt as the view moves or the map changes;
editor only. Reads the world only: no layer, physics or detector change. Checked in a headless browser (Moose: 505 rows, the collision
view, fly from the view and back with camera, selection, helper, tab and undo kept, fly from the start, menu then Free Fly is not a test
flight); **not used by hand**. Left for phase 4: the checks panel with fixes, the import report, the tour, tests, and opening it to everyone.

**Phase 4 (bob, same day: "phase 4. however, one thing i want to address is, how do people build new structures and whatnot?"; he
picked both building tools on the card).** **Face and edge snapping** (Faces in the snapping bar, on by default; Ctrl turns it off for
a drag): a moved piece's box is pulled up to ~0.1-0.4 m (with the zoom) so a face touches the face beside it, sits on top of it, or
lines up flush with its edge; a green box and "⇲ against …" in the coordinates show it. Pure: `S.snapBox` (test/build4.js). Boxes are
the colliders' axis-aligned bounds, so a turned block snaps by its outer box. **My assets**: pick pieces, ★ Save as my asset (kept in
this browser, 60 at most, with a picture), and they show in the library's My assets on every map; placing one adds its pieces as an
ordinary group (blocks keep their size, tilt, material, colour, tag and name; models come along), so nothing new goes in the map format
or the relay. **Several pieces now turn and scale as one** about their shared centre (drag, handle, Q / E, [ / ]): before, each turned on
its own spot, which pulled a structure apart. **Checks** (the Checks tab runs itself the first time it opens): errors, warnings and
notes, each a click from where it is; fixes where one is safe: drop a floating piece, remove the same piece placed twice in one place,
move a start that sits inside something; "Fix what is safe" does those. Also: the start inside something, nothing added that counts for
tricks, heavy imported models; the old blocked gap / over/under checks stay. Pieces past the map's edge were dropped as a check: the edge
walls are made 25 m beyond everything built, so nothing can be past them. **Import report**: once an imported model is placed, its size,
triangles, collision boxes and the over/unders and gaps the game reads on it, with warnings (no collision, thinner than 3 cm, over 60 m,
nothing to trick on, heavy). **The tour**: seven steps the first time the editor opens (top bar, tools, assets, inspector, snapping,
view, fly), again from ? → Take the tour. **The editor is every pilot's now**: the Maps screen's ✎ Map Editor, My maps' New map and
Edit, B back from a test flight; official maps stay read-only and Official map mode stays the owner's. Checked in a headless browser as
a pilot who is not the owner (the button, the base picker, the tour, checks and Fix what is safe, save / place / turn an asset, a real
drag snapping a block against a wall, an STL import and its report, the start fix); **not used by hand**.

**Shapes to reshape by hand (bob, same day: "okay, last request, can we have a suite of primitive objects where you can drag the
edges/corners to alter the shapes?").** Six more block types in a **Shapes** group of the library: **Wedge** (a solid slope), **Stairs**
(steps of 18 cm or so to its height), **Arch** (an opening with a round top, elliptical when lower than wide; a gap and an over/under),
**Tunnel** (two walls and a roof; a gap through it and an over/under across it), **Ball** and **Cone** (scenery, solid). With one block
or shape picked, white handles sit on its four sides and its top, yellow ones on its four top corners: dragging one moves that side (a
corner two) while the far side stays where it is, snapped to the grid step (Shift 0.5 m, Ctrl free), shown live as "⇔ 3.50 × 1.00 ×
2.00 m" in the coordinates, one undo step ("Reshape block"). A ball stays round, a pole or cone stays round across. The math is pure
(`S.blockExt`, `S.blockHandles`, `S.blockResize` in maps.js; test/shapes.js). Tilted blocks take handles as if level. The relay's copy of
`cleanBlock` knows the new types (**redeploy the relay** before sharing a map with them). Checked in a headless browser with real mouse
drags (a turned block's side, its top, undo, a ball); not used by hand.

## 2026-12-13: BPM and genre for byTe_me Radio
bob: "an option to sort by bpm, and genre? do we get genre info?" Checked all three archive.org items: no genre or BPM anywhere (item
subject only "FPV; drone music…"; files list name / size / length; ID3 has title, artist and a "made with Suno" comment). 2,450 songs,
2,446 by 8BiT_, 200 hours, 17.8 GB. Options put to bob: a one-time scan shipped as a table (picked), measuring in each player as songs
play, or genre words only. BPM measured from a 40 s middle slice per song (~2.5 GB in all) in bob's linked browser; genre from title
words (about a quarter name a style). Open: a style list from 8BiT_ would tag the rest; half / double tempo reads are not corrected.

## 2026-12-13: House of Giants (a new map, the owner's for now)
bob's brief: an original freestyle map where the pilot feels shrunk inside an ordinary family home (inspired by toy-army games, rat
maps, arena shooters and the shrunk-kids films, nothing copied), six areas (living room hub, kitchen, desk, bedroom, hallway, toy zone),
secret routes, realistic and warm, not gate-heavy, built with the existing map kit and no changes to physics, detection, scoring or other
shared systems. The plan (docs/house-of-giants-plan.json, a top-down drawing in the project files) was shown first, with three scales
(6x, 8x, 10x). **bob decided: 8x (a real house's metres times eight: the couch's 12 cm a 1 m tunnel, a door 16 m tall) and the map is
owner-only** (hidden, `owner: true`) until he says otherwise. Built as `buildHouse` in src/maps.js with theme 'house' (materials and a
daylight look in src/worldview.js). Secrets: under the couch, behind the bookshelf (a slot and missing-book holes), the mouse hole from
the hallway into the toy room under the toy chest, the toe-kick tunnel under the kitchen cabinets, the return-air duct inside the study /
bedroom wall, the laundry cave with a sleeve tunnel into it, the toy garage's three decks. Limits kept, not worked round: the floor
cannot be dug (the vent runs inside a thick wall instead), nothing moves (fabric is solid with a soft bounce, the existing `surf` hook),
keyboard keys are spaced wider than real ones so a whoop fits between them. No shared code changed. Open: whether to open it to every
pilot, put it in the rotation and give it K.W.A.D. spots; a ceiling fan, open cupboards and more clutter once bob has flown it.

### 2026-12-13 (later): House of Giants, the cozy lo-fi pass
bob after a first look: the keyboard "a little cursed", the walls "quite barren", the lighting "a bit... stark"; then "think like cozy lo fi
homework house, can we have some sun shafts and dust motes?" and "heck yeah big jazz". Done: a normal tenkeyless keyboard; wall dressing in
every room (prints, wallpaper accents, shelves, clock, corkboard, mural, beadboard, crown moulding, fairy and string lights); a lower golden
sun with a softer warm fill and dimmer ceiling lights; drawn sun shafts through the four sunlit windows and dust motes. Drawn only (two
shelves and a plant pot collide); every gap, over/under and pole is as before (gapcheck 56/56, floatcheck 0, clipcheck 0).

### 2026-12-13 (later still): House of Giants at 7 pm, into the rotation
bob: "a bit more like... 7pm ish", "lets lean into that lo-fi", "swap it out with vessel night cruise and push it live". The sun is low and
orange, the sky dusk, the lamps carry the rooms; a sleeping cat that meows and a mug of tea. The house takes Vessel Night Cruise's place in
the rotation (the ship hidden, still built for old flights). Open: K.W.A.D. spots for the house (none yet: the book's fixed set).
### 2026-12-13 (evening): House of Giants, wall and corner flicker
bob flew it live: "there's some glitching on the stuff on the walls, and on the corners, it looks like edges overlap". Three causes, all
drawn-only: picture and mat board a few millimetres apart (depth fighting from ~25 m: now depth-offset decals), crown moulding and
baseboards overlapping in inside corners with misaligned texture (now butted), and a bright strip of sun down room corners (the sun's
shadow box was square round the map's half size, too small for the house's corners seen from a low sun: now sized by the corner distance).
Nothing that collides moved more than 12 mm (baseboard ends); every check clean, all suites passing.

### 2026-12-13 (night): House of Giants, solid lamps and the plant's soil
bob: "the lamps have no collision on the giants map, the dirt in the potted plant looks weird". Lamp shades were `noCollide` cones, or
`Cyl` drums whose capsule shrinks to half their height; now `Solid` (octagon boxes inside the drawn shape) for every shade, base, pendant
and ceiling light, and the glowing lamps collide. The soil was a square box level with the round pot's top cap (corners poking out, the
faces fighting); `Pot` draws a rim and a round soil disc as a decal inside it. Map only; gapcheck 56/56, clipcheck 0, floatcheck 0.

## 2026-12-13: KISS rates
bob: "can we add KISS rates to the game?" Added as a third rates type beside ACTUAL and BETAFLIGHT, by Betaflight's own `applyKissRates`
(src/main/fc/rc.c): RC Rate, Rate and RC Curve, kept in the same three numbers Betaflight stores for its own rates (`rcRate`,
`superRate`, `rcExpo`; the CLI's `rc_rate`, `srate`, `expo`), so a `diff all` with `rates_type = KISS` and a Blackbox log with
rates_type 2 (read as Betaflight rates before) now come in as KISS. ACTUAL and BETAFLIGHT give exactly what they did (test/rates.js);
the default stays ACTUAL. Trick detection reads the gyro, never the rates, so nothing there changes. Open: nothing.

## 2026-12-13: Maverick Loop loosened for steep tops (happyants)
bob: happyants' Maverick Loops "were having a hard time registering". Re-flown: on Moose's power lines he flew ~16 forward-under,
backward-over, forward-under loops and 3 were called; over the top his quad leans back to up.y 0.2-0.5 (the rule wanted 0.5) and dips to
-0.45 on the way round (the rule allowed -0.3). Loosened to 0.15 and -0.5, with the pass back under at least 0.4 s after the over (a guard
the K.W.A.D. test needed). His calls 7 -> 16 over 23 flights. Every labelled flight by camera band: low unchanged, mid +1 found, high -1
(a RodFPV Yaw Spin), rejected calls unchanged; 13 new unlabelled Maverick Loops. bob chose "Loosen it and push". Not a camera problem.
Also tried and NOT shipped (bob has not decided): a Flip reading waiting 3.2 s for a Powerloop's late pass back under (mid +3 / -3,
all on one of toasty's flights). tools/tiltbench.js ALL=1 runs every Tricktionary clip; only 6 read at all.

## 2026-12-13: The music player made friendlier
bob: "the music player has grown a lot … make it work better / flow better / be friendlier?" Mockup first
(https://claude.ai/artifact/UbnZT7Nc6qUSkrh1qVk8Ue), bob: "looks good big boss, build away." Built as drawn: a small bar while flying
(spinning disc, song, artist · BPM · style, a thin progress line, prev / play / next / heart; a click on the song opens it), the mini
button shows a note (bob, same day: the BPM there was "not for the tiniest version"). Open: the song with a seekable bar and times, ＋ to a playlist, volume, and four tabs (Radio, Favorites,
Playlists, My tracks) in place of the source dropdown and the radio on / off button. Radio and Favorites share Style chips (several at
once, top 8 by count and More…), Tempo chips Chill / Cruise / Fast / Hyper (one at a time) and Play: Shuffle / Slow → fast / Fast → slow;
the radio and the favorites queue play only what matches. Playlists are cards (swatch, count, Play), opened to edit; ＋ on any song opens
an "Add to…" popover. My tracks takes dropped files. Changed from the mockup: the heart key is **Shift+M**, not F (F flags a wrong call
while flying, and the Map Editor and race editor use it too). Dropped: the Genre and Title orders (the chips do that job). Open:
playlist lengths in minutes (archive.org's lengths are not in the table yet).

## 2026-12-13: Half Matty read from the picture (bob's House of Giants run)
bob: "in my recent run on the big house, a lot of my half mattys weren't being called". Re-flown, his run had ~19 Half Matty shaped
moves (half roll onto its back, forward half flip out, flying backward) and no Half Matty call: most were swings through door frames, under
the dinosaur, through the car loop or in open air (the book's rule wants a pass under an object), and the flip out read ~70 deg of pitch so
the half roll and the flip were joined into one Roll. bob: "that kinda half matty should be called as well" (open air and gaps too). Built
`halfMattyViewTick` (CLAUDE.md). Before/after on every labelled flight: found +1 low, +1 mid, +2 high; rejected calls -1 mid, -1 high; nothing
lost; ~150 new unlabelled Half Matty calls. Open: whether open-air ones should score like the object version (they do now, named "open air").

## 2026-12-13: Split S from level flight at a high camera (bob: "work on the rest of the high cam tricks")
Immelmann, Power Roll, Juicy Flick and Yaw Spin were already live. Re-ranked what the high band (35 deg and up) still misses on today's rules:
most of it is RodFPV's (35 deg) and not a picture problem; among the other high pilots the clearest picture miss was birdy's Split S from
level flight, which the picture witness turned away because a 47 deg camera looks at the sky when the quad flies level. Now a sky look counts
against a Split S only with the nose up as well, and a half roll whose pull runs on round a loop is left to the Powerloop. Before -> after on
every labelled flight by band: low 156 / mid 366 / high 374 -> 376 found, rejected still made 23 / 109 / 97 unchanged, nothing lost.

## 2026-12-13: the Leaderboards page calmed down
bob: the new page "might be slightly overwhelming". Mocked up a calmer one (one ranked list, a map menu instead of the strip of pictures, four
tabs and More, one line for you, a row that opens in place, the event / K.W.A.D. / Tricks of the Week / scoring rules as links under it), then the
profile the same way (three stats, map cards with "you N behind", five signature tricks, three recent runs, trophies). bob: "push it live". Dropped
from the page: the podium, the side column, chips and dates on rows, the bar against #1, the big score chart on profiles.

## 2026-12-14: Powerloops read as Flips (bob: "powerloop as a flip miss, engage!")
Two causes, both in `src/sim.js`. (1) Big loops whose pass back under comes late (toasty.fpv's rack loops: under, over the top, the loop
closes in front of the beam, the pass back under 2-3.5 s later): a Flip reading now waits up to `PL_WAIT` 3.2 s for it when the loop
(300+ deg of P+) went under then over one object (`loopBackComing`). (2) An open-air loop beyond an object (omnipotions' Race Gate:
over the gate, back down through it, then a loop past it) was refused as an open loop because the earlier over pass looked like the
loop going round the gate: an over pass made before the loop went in under the same object is now the way in, and the "wait for the
way back under" skips a pass under that came straight after an over of the same object. Re-flown on every labelled flight (baseline
cand_sv5): low 156 -> 156 found, mid 366 -> 371, high 376 -> 378; rejected calls still made 23 / 109 / 97 -> 23 / 106 / 95; nothing
lost. Over those whole flights about 44 new and 9 gone Powerloop calls, 26 new and 51 gone Flip calls. test/loops.js has a late-return
loop. Not fixed: a loop that hit something on the way round (still a broken loop), danonfpv's loop that came out over the bars.

## 2026-12-13: Mainframe: calmer on the eyes, and one flowing lap (the Data Stream)
bob asked what would improve Mainframe; of the six ideas he picked "try 1 and 2": make it easier on the eyes, and link the districts
into one line. Decided: keep the holograms and the core's effects (he loves them) and calm everything behind them: board, rack,
firewall and floor glow about halved, softer neon colours, LEDs breathe rather than blink, a gentler BURST, no random hologram flicker,
dimmer data bits and light shafts, more haze. The lap is 15 floating Relay Gates through every district, the trail of light between
them drawn only, three low Data Cables across it for loops. Placed by clearance checks (not by eye); not flown by hand. Open: a ring
of the processor's holo rings sits at plaza height and fills the view when flown through (drawn only); fan push, K.W.A.D. spots,
secrets, sound.

## 2026-12-14: TC Warehouse at its real size (bob: "Real size (about 2/3)")
bob agreed to try VGGT-Ω (Meta's feed-forward 3D reconstruction, research licence) offline on his PC: nothing from it ships. The HD
flight (901 frames at 2 fps) was solved with COLMAP for the camera path and VGGT-Ω for depth, fused into one point cloud. Lined up with
the game by the 2:21 run along the south wall, it matches draft 4's layout once scaled, so draft 4 (same flight, earlier solve) had the
plan right and the size wrong. Scale from an 80 in steel door (bob: "a standard door in usa/canada"): that wall reaches the roof deck at
~2.5 door heights, so the roof is ~5.1 m, not 7.6; the office drop ceiling then reads ~2.75 m and TC More's photos ~5.4 m agree. The
shop is about two thirds the size the game has it. bob chose to build a copy at real size beside the live map. **TC Warehouse (real
size)** (`tcreal`, owner-only): built by `tcRealSize` from the same code: walls, rooms, long runs and the floor plan x 0.66 in plan,
the height above 4.4 m pressed under a 5.1 m roof, people doors built wider first so they come out 0.9 m, props under 3 m across keep
their size and move to their place (a few nudged off each other). Open: rack bays shrank with their racks (1.4 m, real ones are ~2.4 m);
the footage only covers the south two thirds of the hall, so the north end is the game's guess scaled; whether it replaces the live map.

## 2026-12-25: 0802 27000KV motor (bob: "we need 0802 27k kv motors in the game")
The T-Motor (T-Hobby) M0802 KV27000: the only 0802 at that KV found with a maker's bench table. 1.78 g with its lead; 30.7 g and 5.1 A at
3.6 V on a 1219-size 3-blade. Winding fitted to 92 % of that thrust (0.204 ohm), the 0702s' rule. Air75 on 40 mm 2-blades: thrust to weight
6.1 (3.2 with the 0802SE 19500KV); an Air65 flies about like the 0702 II 30000KV. NewBeeDrone's Flow 0802 27000KV lists 142 mOhm but no
thrust. The game does not limit current: on 40-45 mm props it draws about its published 5.65 A peak or more. No preset uses it. Drawn from
the shop photos: blue can, five arms with bright edges.

## 2026-12-25: canopies less stretched (bob: "the canopies look a bit stretched", "this canopy has a gap")
Measured again from BETAFPV's own drawings. The Micro shells were egg-shaped: now a wide flat roof with near upright walls, the lower edge at
its real height (it had been 3 mm too high and met the side window: the gap), the window's own shape with plastic all round it. Micro 2022:
short blunt horns on a band, a low visor, a mostly closed roof. Meteor: low saddle, wide arms, plain front toe with no screw. Air canopies kept.

## 2026-12-25: Trophies worth earning (bob: "feel more meaningful and people to be stoked to earn one")
The season trophy (a month in a map's top three, the hardest to win) had been drawn as the same coin as a RaceGOW lap medal, and K.W.A.D., Verified and On the board were a text symbol. Now each is its own 3D
trophy engraved with the pilot, what for and when; it can be turned round, saved as a picture to post, and is unveiled with confetti the next time its pilot is on the main menu. The Event and Season tabs show the
three to be won. Who wins what did not change. Pilots who already have trophies get them unveiled once, together. Later the same day (bob: "jazz up the trick badges", a duct cutting through the lap medal, the
quad off centre in the event trophy's ring): both fixed, and trick badges became 3D pins that show the trick being flown and gain more on the frame with every tier. What earns them did not change. Open: a trophy for more things (map records, streaks of weeks).

## 2026-12-25: bob's own SLRRRP motors
bob: his own branded motors, purple and black, "SLRRRP in cool laser engraved writing, 0702, 29,666 kv", not "heyheykoolaid". Built as a
Garage part, `slrrrp`. The top is a whirlpool (Claude's suggestion; the others offered were a mouth and a splash crown): six black arms
spiral down a drain to a purple straw round the shaft, purple edges, drips over the rim, three small 6s round the straw. Half of the four
bells are mirrored so every whirlpool pulls inward with its motor, and in flight the bell is seen turning, slowed down for the eye.
It is not a real product, so there is no bench data: weight, idle current and inertia are the 0702 II 30000KV's, the winding taken to
29,666 KV (0.265 to 0.271 ohm). On an Air65 it makes about 2 % less thrust than that motor. bob would like RCinPower to make them; no maker's name is on it.
