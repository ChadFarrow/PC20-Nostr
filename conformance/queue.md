# The 65 queue vectors

Behaviors a conforming app must pin for the Up Next queue: the list, kind
`32334`, and the add note, kind `8334`. They are executable in
[`queue.test.mjs`](queue.test.mjs):

```bash
node --test conformance/queue.test.mjs
```

The rules they pin are in [`../pc20-queue.md`](../pc20-queue.md), a **draft**; the
reasons are in
[`../notes/pc20-queue-rationale.md`](../notes/pc20-queue-rationale.md). They are
numbered apart from the favorites and the playlist vectors.

## Point it at your app

```bash
PC20_QUEUE_ADAPTER=./scripts/queue-adapter.mjs \
  node --test ../PC20-Nostr/conformance/queue.test.mjs
```

Your module exports the functions in [`queue-adapter.d.ts`](queue-adapter.d.ts),
by role. **An app that only adds exports four and `roles = ['add']`**; it is not
asked for a merge. A queue app with another `d` than `boostmebitch` exports it as
`d`:

| role | functions | vectors |
|---|---|---|
| `add` | `newest`, `openQueues`, `addNote`, `offer` | 13, 46, 47, 53, 54 |
| `queue` | `newest`, `gather`, `plan`, `start`, `mayPublish`, `settle` | all but 46, 47, 54 |

All are pure. Your shim checks signatures, encrypts and decrypts: an event
reaches `plan` beside its plaintext, and leaves it as a plaintext and tags to sign.
Without the variable, the suite runs against
[`reference/queue.mjs`](reference/queue.mjs), which is authored, not extracted: no
app runs it.

**What the suite cannot see.** Real NIP-44 and real signatures; which relays you
read, and which answers of a relay you count as a refusal; the
waits (3 seconds after a change, the read-backs, the random wait after a note); that
an add app sends the same signed bytes again; that a signer is asked once per note;
that you call `start` at each press of play; anything on screen. Test those in your app, against a local relay, with throwaway
keys.

## The list: 1 to 29

Letters are item pairs. `A` is item `a` in feed `F`. `E0`, `P`, `O` and `G1`
are events; their `previous` is written newest first. The mark is the newest event
this device has read, or had accepted.

| # | Input | Expected |
|---|---|---|
| 1 | read `[A, B]`; log `add C` | publish `[A, B, C]`; `previous` names the read event |
| 2 | read `[A, B]`; log `add B` | publish nothing; drop the change |
| 3 | read `[(F1,x), (F2,x)]`; log `remove (F1,x)` | publish `[(F2,x)]` |
| 4 | read `[A, U, B]`, `U` = `["i","podcast:guid:F","podcast:item:guid:x"]`; log `remove A`, `add C` | publish `[U, B, C]`, `U` byte for byte |
| 5 | read `["i","podcast:item:guid:x","https://h.example/a.mp3","podcast:guid:f"]`; log `add C` | the entry is `(f,x)`, carried with its hint; `C` is written with `""` |
| 6 | read `["i","podcast:item:guid:x"]` | unreadable: carried, not played, no feed guessed |
| 7 | read `podcast:guid:ABCD…`; log `add` the same item with `podcast:guid:abcd…` | publish nothing |
| 8 | read 120 entries; log `remove` one | publish 119 entries; an add by the listener is refused, as at 50, and not at 49 |
| 9 | `E0 = [A]`. This device publishes `P = [A, X]`, previous `E0`. Another app publishes `O = [A, Y]`, previous `E0`, and `O` wins. This device reads `O` | `P` is not in `O`'s `previous`: publish `[A, Y, X]`, previous `O, E0` |
| 10 | this device publishes `P = [A, X]`. Another device reads `P`, plays `X` and publishes `G1 = [A]`, previous `P, …`. This device reads `G1` | `G1` names `P`: the add is done. Publish nothing; `X` stays off |
| 11 | the mark is an event at `created_at` 1000; a read returns one at 990, or one at 1000 with a higher id | stale: stop the cycle; read again later |
| 12 | the read event's `created_at` is 5 s ahead of the clock / 1 hour ahead | `created_at` = read + 1 / publish nothing, and say so |
| 13 | two events, the same `created_at` | the one with the lower id is the queue |
| 14 | decrypt fails, or the plaintext is `{}` | publish nothing; say the queue could not be opened |
| 15 | the tags hold `["i","podcast:item:guid:x","","podcast:guid:f"]` | not played, not moved into `content`, carried; new entries go in `content` |
| 16 | the read list re-encrypted, nothing changed | publish nothing |
| 17 | the user moved `K` after `A`, above `A` was `H`; another device removed `A` | `K` goes right after `H`; with `H` gone too, to the top |
| 18 | the user clears, having seen `[A, B]`; another app added `C` meanwhile, so the read is `[A, B, C]` | publish `[C]` |
| 19 | the last entry is removed | `content` `""` |
| 20 | an item guid holds `?` | the plaintext holds `\u003f` |
| 21 | the plaintext would pass 60,000 bytes | publish nothing; say so |
| 22 | no event in hand; two relays answered empty, a third reached relay stayed silent | rule 1 of the favorites spec: not trusted, publish nothing |
| 23 | this device publishes `P = [A, X]`, built on `E0`, and its read-back 2 s later returns `P`, because `O` has not reached those relays yet. Another writer read `E0`, checked again just before `P` reached it, and publishes `O = [A, Y]` 1 s after `P`; `O` wins | at 2 s the add is not final (`P` is under 30 s old); the read 30 s later returns `O`, which does not name `P`: publish `[A, Y, X]` |
| 24 | this device read `E0` and asked the signer; it answered 40 s later; meanwhile `P` arrived | throw the signed event away; run the cycle on `P` |
| 25 | an `add X` was sent in `P` two hours ago and never confirmed; the read holds 10 `previous` values, none `P`, and lacks `X` | the add is final: drop it; `X` stays off |
| 26 | the publish of `P` got no `OK` `true` from any relay read | the change stays unsent; the mark stays; the next cycle applies it again, and drops it if it changes nothing |
| 27 | a sent `add X` is in the log; a read returns a stale copy, older than the mark, that holds `X` | stop the cycle: the add is neither confirmed nor dropped |
| 28 | every read for a minute returns an event older than the mark | send the mark event again, unchanged; the next read is fresh, or the app says the relays refused it |
| 29 | as 23, but the signer held `P` for 2 minutes, so `P`'s `created_at` is 2 minutes old when a relay accepts it | the 30 s count from the `OK`: the read-back 2 s later still does not make the add final |

## The add note, in the queue app: 30 to 45

`N` is a note that asks for `X` from OnlyBoosts; `t(N)` is its `taken` tag;
`X·OB` is the entry of `X` with that name at position 4.

| # | Input | Expected |
|---|---|---|
| 30 | read `[A]`; note `N` | publish `[A, X·OB, t(N)]`, nothing about it in the public tags; several notes go in oldest first; one that two relays sent counts once; a later `add C` goes above `t(N)` |
| 31 | read `[A, t(N)]`; note `N`, opened or not | publish nothing. And `remove X` on `[A, X·OB, t(N)]` publishes `[A, t(N)]` |
| 32 | as 31, and a second note for `X` with another id | publish `[A, X·OB, t(N), t(N2)]` |
| 33 | read `[X·OB, A]`; a note for `X`, its feed guid in capitals, from another app | publish `[X·OB, A, t(N)]`: same place, same bytes. When `X` is then removed, it stays off |
| 34 | read 50 entries; two notes | publish nothing; both wait, the older one first. With one entry removed in the same cycle: the older one goes in. A note for an entry that is there is taken. An unreadable entry does not count, and a pair that is there twice counts once. The listener's own adds in a join are not refused |
| 35 | a note with the word `remove`, `move`, `clear`, `Add` or `""`; one with no word; one whose word is not the first tag | publish nothing, no `taken` tag, not waiting; the entry it names is still there. An `add` with a tag it does not define is taken |
| 36 | a note that does not decrypt; that holds no array of string arrays; no `i` tag, half an entry, or two items | as 35, and the listener's own change and a good note in the same cycle still go |
| 37 | a note 601 s ahead of the clock | publish nothing, no `taken` tag; one second later it is taken |
| 38 | a note 30 days old, with any `expiration` or none; a younger one whose `expiration` has passed | publish nothing. One second younger than 30 days, with no `expiration`: taken |
| 39 | `taken` tags for notes 31 days old and one second younger | nothing to publish; at the next publish the older one goes and the younger one stays, values after position 2 included |
| 40 | two devices read `E0`, both take `N`, both publish | the loser reads the winner: publish nothing, one `X`. A winner that never saw `N`: take it again |
| 41 | read `[X, A]`; `N` pressed 10 minutes ago; log `remove X`, made after the press / before it | `[A, t(N)]` / `[A, X·OB, t(N)]`. A move of `X` that followed its arrival works. With the sender's clock 5 minutes fast, a removal made after this device showed `X` still wins |
| 42 | a note signed by another key; another kind | publish nothing |
| 43 | 300 `taken` tags in date; 200 entries; a plaintext near 60,000 bytes; each with a note | the note waits, the listener's own change goes, and no `taken` tag is dropped early. `taken` tags past 31 days do not count |
| 44 | a note whose `i` tag has a hint, capitals in the feed guid and a fifth value; a `client` of 0, 40 and 41 characters, or none | the entry is built new: no hint, lower case, no fifth value but the name; no name past 40 characters |
| 45 | the listener turns the sync off everywhere, and on again | off: no entries, the `taken` tags, tags `d`, `alt`, `previous`, `["deleted","1"]` only. Another device that reads it publishes nothing and keeps its log. On: `deleted` goes, `N` is not taken again. On with an empty queue still publishes |

## The add app: 46 and 47

| # | Input | Expected |
|---|---|---|
| 46 | a press for `next` on an episode whose item guid holds `?` and whose feed guid has capitals | kind `8334`; tags `alt` and `expiration` = `created_at` + 30 days, nothing else; inside `["action","add"]` first, the address of the chosen queue, the entry in lower case with an empty hint, `["position","next"]`, `client`; `\u003f` for `?`. For the end: `["position","end"]` or no such tag. With a guid missing: no note |
| 47 | the newest event of one queue of the listener: none; closed; there but not opened; opened | hidden; hidden; `+ Queue`; and opened: "in your queue" when the pair is on it, else "full" at 50 item entries, else `+ Queue` |

## The list again: 48 to 52

Found while the prose became code, and by a review of the result.

| # | Input | Expected |
|---|---|---|
| 48 | the mark is there; a read finds no event at all | stale, as 11: stop the cycle |
| 49 | a change made while the signer held `P` | not sent in `P`: when `P` confirms, that change is still in the log, and goes out next |
| 50 | read 200 entries; log `add X` | publish nothing; the add stays in the log, unsent. A longer list from another writer is carried whole |
| 51 | `P = [A]` removed `X`; a read returns `P`, but one relay answered with an older event | not final; send `P` again. When another device then writes `[X, A, Y]` over `P` from that old copy: publish `[A, Y]`. With no relay behind, 30 s after the `OK`: final, nothing to send |
| 52 | this device published `P`, then `P2` on top of it, and reads `P2` back after 2 s | the change in `P` is not final, though `P2` names `P`; 30 s after `P2`'s `OK` both are. A later event of another writer that names `P` confirms it |

## One queue per app: 53 and 54

| # | Input | Expected |
|---|---|---|
| 53 | relays return this queue, an older copy of it, and newer events with another `d`, with no `d`, of kind `32333` and of another key | the queue is the newest with this kind, pubkey and `d`; with none of those: no queue |
| 54 | in an add app: two queues, one with an older copy; one closed by its newest event; a `d` that is empty, has a capital, a space or a `:`, or has 41 characters | both, each by its newest event; the closed one is left out and the other stays; no queue for the rest, and one for 40 characters |

## Which queue, which place: 55 to 60

In the queue app. `A` plays on this device where the row says so.

| # | Input | Expected |
|---|---|---|
| 55 | notes with an `a` tag for another `d`, another key, kind `10334`, the `d` in capitals, no `d`, the `d` alone; a note with no `a` tag; one with two | publish nothing, no `taken` tag, not waiting. A note for this queue in the same cycle is taken, a relay hint behind the address or not |
| 56 | read `[A, B]`; a `next` note for `X`; `A` plays / nothing plays / `B` plays / something else plays | `[A, X, B]` / `[X, A, B]` in the other three. An unreadable entry above `A` changes nothing. A note for `end`, or with no position: the bottom |
| 57 | two `next` notes, `X` pressed first and `Y` later; `A` plays | `[A, Y, X, B]`, in one cycle or in two |
| 58 | a `next` note and 50 entries; then the first one ends and the second one plays | waits, and nothing is pushed off; then it goes in right behind the one that plays |
| 59 | a `next` note for `X`, which is the last of `[A, B, C, X]`; `A` plays | `[A, X, B, C]`: one entry, its own bytes. For `A` itself: `taken`, and no move. For `B`, when `B` plays: the top. In a full queue too. Removed after the press: it stays off |
| 60 | a note with the position `first`, `Next`, `""`, or a tag with no word | the bottom, and `taken` |

## What plays: 61 and 62

| # | Input | Expected |
|---|---|---|
| 61 | read `[A, B, C]`; `C` starts / an item that is not there starts / `A` starts | `[C, A, B]` / no change / nothing to publish. `A` ends, `B` starts, and a `next` note pressed before that comes in now: `[B, X, C]` |
| 62 | read `[X, A, B]`; `A` plays here | publish nothing; show `A, X, B` |

## A relay that refuses, and changes that are done: 63 to 65

| # | Input | Expected |
|---|---|---|
| 63 | one relay returns `P`, one an older event, one nothing, and one that refuses the kind returns nothing or an older event | the queue is `P`; the second and the third are behind, the one that refuses is not. Alone, its "nothing" is not trusted; beside a relay that has nothing, the read is. An event that only it returns counts |
| 64 | read `[X, A]`; log `remove X`, made before note `N` for `X`; publish `P = [A, X, t(N)]`; read `P` back after 2 s | nothing to publish: `X` stays, and the change is in the log until `P` confirms. An event that saw neither: both again, `X` stays. An older move does not undo a `next`; in the next event it counts as sent |
| 65 | read `[X, A, t(N)]`, taken by another device; log `remove X`, made before `N` / after it | publish nothing and drop the change / `[A, t(N)]` |

## The suite is mutation-tested

Each row below was applied to the reference on 2026-12-25 and the suite was run
against the broken copy. Every vector is killed by at least one row. A new vector
earns a row here before it lands: add your break to
[`queue.mutations.data.mjs`](queue.mutations.data.mjs) and confirm that yours is what
fails. This prints the table:

```bash
node conformance/queue.mutations.mjs
```

| Break the reference this way | Vectors that catch it |
|---|---|
| Publish the log over an empty list, ignoring the read | 1, 2, 3, 4, 5, 6, 7, 8, 9, 15, 17, 18, 19, 20, 21, 23, 25, 26, 30, 31, 32, 33, 34, 35, 36, 37, 39, 40, 41, 43, 45, 49, 50, 51, 52, 55, 56, 57, 58, 59, 60, 61, 62, 64, 65 |
| Add at the top | 1, 4, 5, 6, 7, 9, 15, 20, 23, 25, 26, 30, 32, 34, 36, 37, 39, 40, 41, 43, 49, 52, 55, 56, 60, 64 |
| Add an item that is there again | 2, 7, 26, 33, 34 |
| Key on the item guid alone | 3, 47, 56, 61 |
| Compare feed guids exactly | 7, 33, 47, 56, 59 |
| Compare item guids case-blind | 3 |
| Write the feed guid as it came | 7, 44, 46 |
| Drop unreadable entries | 4, 6, 43, 56, 58 |
| Rebuild an entry from its pair when it is read | 5, 7, 33, 57, 59 |
| Accept an entry with an empty half | 6 |
| Read a malformed taken tag as one | 6 |
| Cut the list to 50 on publish | 8, 34, 50, 59 |
| Never say full | 8, 34 |
| Full only past 50 | 8, 34 |
| Never write previous | 1, 9, 15, 45 |
| Name only the event read in previous | 1, 9 |
| Let previous grow past 10 | 1 |
| Ignore previous when confirming | 10, 52 |
| Confirm as soon as a relay said OK | 9, 23, 25, 26, 29, 51, 52, 64 |
| Confirm our own event at once | 23, 29, 52, 64 |
| Never confirm on our own event | 23, 29, 49, 51, 52, 64 |
| Count the 30 s from created_at | 29 |
| No default for a full chain | 25 |
| Confirm on a short chain | 25 |
| Confirm on a full chain at once | 25 |
| Ignore the mark | 11, 27, 28, 48 |
| Compare the mark by created_at alone | 11 |
| Read no event as an empty queue, whatever the mark says | 48 |
| Never send the mark again | 28 |
| Send the mark again at the first stale read | 11, 28 |
| Sign with the device clock alone | 12 |
| Follow an event any distance ahead | 12 |
| Break a created_at tie to the higher id | 11, 13, 24 |
| Take the first event that arrives | 13, 53, 54, 63 |
| Read an unopened queue as empty | 14 |
| Accept any JSON array | 14, 36 |
| Drop the public tags | 15 |
| Carry the old alt and previous too | 1, 9, 15 |
| Always publish | 2, 3, 7, 10, 16, 17, 23, 25, 31, 34, 35, 36, 37, 38, 39, 40, 42, 43, 45, 50, 51, 55, 58, 61, 62, 64, 65 |
| Compare the plaintext as it came | 16, 39 |
| Put a move under the last entry named | 17 |
| Put a move whose neighbours are gone at the end | 5, 17, 41, 58, 61 |
| Encrypt [] for an empty queue | 19, 45 |
| Leave a literal ? | 20, 46 |
| No byte limit | 21 |
| Count characters, not bytes | 21 |
| Read an untrusted read as empty | 22 |
| Publish what was signed, whatever arrived | 24, 40 |
| Publish over the first queue of another device | 24 |
| Throw a signed event away for an old copy | 24 |
| Count an event no relay took as sent | 26 |
| Raise no mark after a publish | 23 |
| Count every change in the log as sent | 49 |
| Keep an unsent change that does nothing | 2, 26, 61, 65 |
| Drop a sent change that does nothing | 23, 26, 29, 51, 52, 64 |
| Drop an add that 200 entries refuse | 50 |
| Say an add that had no room was in the event | 50 |
| No limit of 200 | 43, 50 |
| Confirm while a relay is behind | 51 |
| Leave a relay that is behind as it is | 51 |
| Send the event again at every read | 51 |
| Spread an event from the far future | 51 |
| Send the old event again beside a new one | 51 |
| Let our own next event confirm the one before it | 52 |
| Ignore the notes | 30, 32, 33, 34, 35, 36, 37, 38, 40, 41, 43, 44, 55, 56, 57, 58, 59, 60, 61, 62, 64 |
| Write no taken tag | 30, 32, 33, 34, 35, 36, 37, 40, 41, 43, 55, 56, 57, 58, 59, 60, 64 |
| Ignore the taken tags | 31, 32, 33, 40, 45, 57, 64, 65 |
| Put the taken id in the public tags | 30 |
| Take notes in the order they arrive | 30, 34, 57 |
| Take a note once per relay that sent it | 30 |
| Write entries after the taken tags | 30, 31, 32, 33, 34, 35, 36, 37, 39, 40, 41, 43, 44, 45, 55, 56, 57, 58, 59, 60, 64, 65 |
| Remember taken episodes, not taken notes | 32, 43, 57 |
| Leave a note for an episode that is there untaken | 33, 34, 41, 59 |
| Take a note into a full queue | 34, 58 |
| Mark a note taken that had no room | 34, 43, 58 |
| Make a note for an episode that is there wait for room | 34, 41, 59 |
| Count unreadable entries toward the 50 | 34, 47 |
| Count a pair that is there twice as two | 34 |
| Refuse the listener's own replayed add at 50 | 34 |
| Take the newest waiting note first | 30, 34, 57 |
| Read any word as add | 35 |
| Find the word anywhere in the note | 35 |
| Carry out a remove note | 35 |
| Refuse an add note with a tag it does not know | 35 |
| Take the first of two items | 36 |
| Stop the cycle at a note that does not open | 31, 36 |
| Take a note from the future | 37 |
| Refuse any note ahead of the clock | 37, 41 |
| Trust the expiration alone | 38 |
| Ignore a shorter expiration | 38 |
| Refuse a note with no expiration | 38 |
| Never drop a taken tag | 39, 43 |
| Drop a taken tag at 30 days | 39 |
| Publish to drop an old taken tag | 39 |
| Rebuild a taken tag from its two values | 39 |
| Take the notes after the log | 36, 41, 59 |
| Take the notes before the log | 41, 64 |
| Trust the sender's clock over our own screen | 41 |
| Take anybody's note | 42 |
| Take any kind | 42 |
| No limit on taken tags | 43 |
| Count expired taken tags toward the 300 | 43 |
| Take a note that 200 entries refuse | 43, 58 |
| Let a note push the queue past the byte limit | 43 |
| Copy the note's entry as it came | 30, 32, 34, 35, 36, 37, 40, 41, 44, 55, 56, 60, 64 |
| Leave the app's name out | 30, 32, 34, 35, 36, 37, 40, 41, 44, 55, 56, 60, 64 |
| Take a name of any length | 44 |
| Cut a taken name at 39 | 44 |
| Write over a closed queue | 45 |
| Keep the deleted tag after the switch goes on | 45 |
| Lose the taken tags when the queue closes | 45 |
| Leave the entries in a closed queue | 45 |
| Carry public tags into a closed queue | 45 |
| Publish no empty queue when the switch goes on | 45 |
| Publish at every press of on | 45 |
| Close a queue that is not there | 45 |
| Say the word outside | 46 |
| Write no expiration | 46 |
| Write a note with no feed guid | 46 |
| Put the word last | 46 |
| Show the button with no queue | 47 |
| Show the button on a closed queue | 47 |
| Show the button with half a pair | 47 |
| Hide the button when the queue does not open | 47 |
| Say full before there | 47 |
| Never refuse at 50 in the add app | 47 |
| Leave d out of the list | 1, 15, 40, 45 |
| Carry the old d too | 1, 15 |
| Read the newest event of any queue | 53, 54, 63 |
| Read a queue of any key | 53, 54 |
| Read a queue of any kind | 53, 54 |
| Offer a closed queue | 54 |
| Offer a queue under any name | 54 |
| Refuse a name of 40 characters | 54 |
| Take a note for any queue | 55, 65 |
| Take a note that names no queue | 55 |
| Take a note that names two queues | 55 |
| Compare the address case-blind | 55 |
| Compare the d of the address alone | 55 |
| Say the queue outside | 46 |
| Write a note that names no queue | 46 |
| Ignore the position | 56, 57, 58, 59, 61, 62, 64 |
| Take any position as next | 56, 60 |
| Lose a note with a position it does not know | 60 |
| Put next at the top always | 56, 57, 59, 64 |
| Put next second always | 56, 57, 59, 62 |
| Put next behind what plays, wherever that is | 56, 59, 62 |
| Count an unreadable entry as the first | 56 |
| Leave an entry that is there where it is, for next | 59 |
| Add an entry that is there again, for next | 59 |
| Rebuild an entry that next moves | 59 |
| Let next move the item that plays | 59 |
| Let next into a list of 200 | 58 |
| Let next past the 50 | 58 |
| Push the last entry off for next | 58 |
| Start an entry where it stands | 58, 61 |
| Add an item that starts and is not on the queue | 61 |
| Say nothing when the first entry starts | 58, 61 |
| Show what plays where the list has it | 62 |
| Publish to put what plays back on top | 56, 62 |
| Count a relay that refuses | 63 |
| Trust a read that only refusing relays answered | 63 |
| Ignore an event that a refusing relay holds | 63 |
| Trust a read before every relay answered | 63 |
| Count a silent relay as behind | 63 |
| Count only an older event as behind | 63 |
| Apply a change again to the event that has it | 64 |
| Leave a change that is in the event read out of the next one | 64 |
| Never apply a sent change again | 9, 23, 25, 51, 52, 64 |
| Let an old removal undo a press that is taken | 65 |
| Let a taken press undo a later removal | 31, 33, 65 |
| Let a taken press undo every removal | 65 |
| Let a note that is not taken stop a removal | 41, 64 |
| Look at the events of every queue on a relay | 63 |
