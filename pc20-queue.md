# Cross-app Up Next Queue on Nostr

`draft` — written 2026-12-05 for review by Chad and Reed, brought up to date
2026-12-20. **No app writes this yet.** The kind is self-assigned. One question
is open for Reed: every app writes the queue (this document), or onlyboosts
sends an "add" event that Boost Me Bitch folds in.
([open questions](notes/pc20-queue-rationale.md#open-questions))

Find an episode or a song in one Podcasting 2.0 app, add it to your queue, and
play it from that queue in another app. One private list, one event, at kind
`10334`.

It was asked for as: add on onlyboosts.social, play in Boost Me Bitch. An app that only adds needs [Writing](#writing) and nothing about
playback.

**Writing is the part with teeth.** Every app may write this event, and it is
replaceable: a writer that publishes what it holds without reading first
deletes everything the other apps added. A queue also changes far more often
than a favorites list — at every finished episode — so two writers meet
often. [Writing](#writing) is what makes that safe, and it is not optional.
([why](notes/pc20-queue-rationale.md#blind-publish))

This document is rules. The reasons, the measurements and the history are in
[the rationale](notes/pc20-queue-rationale.md), and every rule links its own
with a `(why)`. Every **MUST** is a claim about bytes another app can check;
the few **SHOULD**s are about what the user sees. The test vectors are
[at the end](#test-vectors), as prose until the format is approved.

Where this document says "rule N of the favorites spec", it means
[pc20-favorites.md](pc20-favorites.md); those rules apply here as written.

## The event

```json
{
  "kind": 10334,
  "content": "<NIP-44 v2, encrypted to your own key>",
  "tags": [
    ["alt", "PC 2.0 Up Next queue (private)"],
    ["previous", "3f9c0a12", "b81e44d0", "07aa9c3e"]
  ]
}
```

The plaintext of `content` is a stringified tag array, in queue order — the
same shape as a [NIP-51](https://github.com/nostr-protocol/nips/blob/master/51.md)
private list:

```json
[
  ["i","podcast:item:guid:cc59b81e-28a0-4e55-a457-54285c06830a","","podcast:guid:bfd4d7c4-eec0-5f6b-90b0-c1eae84b2392"],
  ["i","podcast:item:guid:d2b7f014-3a58-4c6e-9f21-8ad5c3e70b46","","podcast:guid:4c1f8e2b-0d6a-5a91-8e35-7b9c2d4f6a10"]
]
```

- **One plain replaceable event per pubkey.** Kind `10334`, no `d` tag. A user
  has one queue. ([why](notes/pc20-queue-rationale.md#not-a-playlist))
- **The queue is private. Entries go in `content`, never in the tags.** An `i`
  tag in the tags is relay-indexed and cannot be taken back.
  ([why](notes/pc20-queue-rationale.md#private))
- **The tags hold `alt` and `previous` only**, plus whatever you
  [carry](#carry-what-you-cannot-read).
- **`previous` names the events this one was built on**: the first 8 hex
  characters of the id of the event you read, then that event's own
  `previous` values, at most 10 in all, newest first. Write no `previous` tag
  when you read no event. ([why](notes/pc20-queue-rationale.md#previous))
- **An empty queue is `content` `""`.** Read an empty string, and an encrypted
  `[]`, as an empty queue.

## Entries

An **item entry** is one episode or one song:

```
["i", "podcast:item:guid:<itemGuid>", "<hint>", "podcast:guid:<feedGuid>"]
```

- **Position 1 is the item, position 3 is the feed it came from.** Both are
  [NIP-73](https://github.com/nostr-protocol/nips/blob/master/73.md)
  identifiers with their prefixes. This is the `<podcast:remoteItem>` pair,
  item first. ([why](notes/pc20-queue-rationale.md#item-first))
- **Position 2 is NIP-73's URL hint. Write `""` there.** Never write a feed or
  enclosure URL: a private feed's address is a credential. Read position 2 as
  nothing, and carry what is there.
  ([why](notes/pc20-queue-rationale.md#no-url))
- **An item is the PAIR.** Two entries are the same item when their feed guids
  match without regard to letter case and their item guids match byte for
  byte. An item guid alone is not an address: it is unique only inside its
  feed. Write a feed guid in lower case; copy an item guid exactly. (Vectors
  3, 7)
- **No feed guid, no entry.** Never publish an item whose feed guid you do not
  know, and never make one up from a URL. Keep such an item on the device, and
  SHOULD say it is on this device only.
- **The order of the array is the queue order.** The first entry plays next,
  or is playing now.
- **Anything else is an unreadable entry**: an `i` tag with fewer than four
  values, a position 1 that is not `podcast:item:guid:`, a position 3 that is
  not `podcast:guid:`, any other tag. You MUST NOT play it or guess a feed for
  it. You MUST [carry it](#carry-what-you-cannot-read). (Vectors 4, 6)

## Playing

These rules are for an app with a player. An app that only adds can skip
them.

- **Play from the top.** A listener may start any entry.
- **An entry stays on the list while it plays.** Remove it when it ends or the
  listener moves past it — that pair only, never "everything above it".
  ([why](notes/pc20-queue-rationale.md#head))
- **An entry that does not resolve stays.** A Podcast Index miss or a dead
  feed is not a reason to remove an entry. SHOULD show it as "could not load".
- **Your own cap refuses adds; it never cuts the list.** You MAY refuse an add
  when the list holds as many entries as you show. You MUST still carry every
  entry you do not show. (Vector 8)
  ([why](notes/pc20-queue-rationale.md#cap))

## Writing

A writer's job is not "publish my queue". It is **read the event, apply your
own changes to it, and write everything else back untouched.**

### Changes

A writer keeps its own changes in a **log** on the device: each change the
user made that the relays have not yet shown back. The log is private and per
device; no two writers' logs need to agree.

| change | applied to a list |
|---|---|
| `add K` | append `K` at the end. If `K` is on the list, nothing. |
| `remove K` | remove the entry `K`. If it is not there, nothing. |
| `move K after A₁ A₂ A₃` | put `K` right after the first of `A₁ A₂ A₃` still on the list, or at the top if none is. If `K` is not there, nothing. |

- `K` and `A` are item pairs. `A₁ A₂ A₃` are the entries above `K` in the order
  the user saw, nearest first. (Vector 17)
- **A clear is a `remove` for each entry the user saw.** It never removes an
  entry that another app added after that. (Vector 18)
- **Apply the log in the order the user made the changes.**

([why](notes/pc20-queue-rationale.md#replay))

### The cycle

**A tap changes the queue on the device at once.** Put the change on screen
and in the log; the cycle runs behind it. Never make the user wait for a
relay or a signer. ([why](notes/pc20-queue-rationale.md#history))

Run it after a change (SHOULD wait about 3 seconds after the last one), on
load, when the app comes back into view, and when a subscription delivers a
new event.

The device keeps two things, per pubkey, across page loads: the **log**, and
the **mark** — the newest event of this kind it has read, or published and
seen accepted, kept whole, signed bytes and all. "Newer" is NIP-01's order:
the later `created_at`; on a tie, the lower id. A change is **sent in** an
event when a relay you read answered `OK` `true` to that event — note the time
of that answer; until then the change is unsent. A change sent again is sent
in every event it went out in.

1. **Read, and never publish on a read you do not trust.** Rule 1 of the
   favorites spec applies. Read from the relays you publish to, give every
   reached relay its chance to answer, and take the newest event among all
   of them — not the first to arrive. (Vectors 13, 22)
2. **A read older than the mark is stale. Stop the cycle.** Do nothing more
   with it — no confirm, no apply, no publish — and read again later. If the
   reads stay stale for a minute, send the mark event again, its own signed
   bytes, to the relays you publish to; SHOULD say so on screen if they refuse
   it. (Vectors 11, 27, 28)
   ([why](notes/pc20-queue-rationale.md#stale-read))
3. **Open `content`.** A `content` you cannot decrypt, or a plaintext that is
   not an array of string arrays, is a degraded read: stop the cycle. SHOULD
   say on screen that the queue could not be opened. (Vector 14)
4. **Confirm.** A change is final — drop it from the log — when any event
   `P` it was sent in passes one of these:
   - the event you read names `P` in its `previous`; or
   - the event you read is `P`, and at least 30 seconds have passed since a
     relay accepted `P` — counted from the `OK`, not from `created_at`; or
   - the event you read holds 10 `previous` values, none of them `P`, and is
     at least 10 minutes newer than `P`.

   Whatever happened to that entry after that is another device's choice.
   (Vectors 9, 10, 23, 25, 29)
   ([why](notes/pc20-queue-rationale.md#previous))
5. **Apply the log** to the list you read, in order. Drop an **unsent**
   change that changes nothing. Keep a **sent** change until step 4 drops it,
   even when it changes nothing. (Vectors 2, 26)
6. **Publish only when the list changed.** Compare the decrypted arrays, never
   the ciphertext: NIP-44 draws a new nonce each time. (Vector 16)
7. **Sign** the new list, with `previous` as [above](#the-event), and
   `created_at` = max(now, the read event's `created_at` + 1). If the read
   event is more than 10 minutes ahead of your clock, publish nothing and
   SHOULD say so. (Vector 12)
8. **Check again before you publish.** If an event newer than the one you
   read has arrived since — or the signer took more than a few seconds and a
   fresh read shows one — throw the signed event away and run the cycle
   again. A signer can hold a request for minutes. (Vector 24)
9. **Publish.** When a relay you read answers `OK` `true`, record the changes
   in it as sent in this event too, with the time, and raise the mark to it.
   With no such answer, the changes are not sent in this event and the mark
   stays where it was. (Vector 26)
10. **Run the cycle again** a few seconds after a publish, and again after 30
    seconds. Those reads are how step 4 tells a change another writer lost
    from one another device undid.

An app that only adds runs the same cycle with one `add` in its log, and keeps
the log and the mark until the add is final — across page loads too.

### Carry what you cannot read

Rule 4 of the favorites spec applies, to `content` and to the tags:

- **An unreadable entry keeps its bytes and its place** among its neighbours.
  (Vector 4)
- **A tag you have no meaning for is carried**, whole, in the tags. That
  includes an `i` tag that another writer put in the tags: do not play it, do
  not move it into `content`, carry it. (Vector 15)
- **Never rebuild an entry from your own model.** A writer that writes back
  `["i", item, "", feed]` from its records strips whatever a newer writer put
  after position 3.

### Limits

- **Add nothing past 200 entries**, unreadable entries included. A list longer
  than that, from another writer, is carried; your adds are refused.
- **Refuse to publish a plaintext past 60,000 bytes** — favorites'
  [Private lists](pc20-favorites.md#private-lists) rule, and its reason.
  (Vector 21)
- **No `?` in the plaintext.** Write `\u003f`, as favorites'
  [Private lists](pc20-favorites.md#private-lists) says. (Vector 20)

## Relays and updates

- **Publish to, and read from, the user's
  [NIP-65](https://github.com/nostr-protocol/nips/blob/master/65.md) write
  relays, plus your own defaults.** Read every relay you publish to. Two apps
  that read different relays do not see each other's adds.
  ([why](notes/pc20-queue-rationale.md#relays))
- **An app that shows the queue SHOULD hold a subscription** to
  `{"kinds":[10334],"authors":[<pubkey>]}` while it is in view, and read again
  when it comes back into view. A new event runs [the cycle](#the-cycle); it
  publishes only when the log is not empty.
- **A signer that needs a person for each decrypt** (a NIP-55 signer) SHOULD
  open the queue only on a user action, never on a cold start.
  ([why](notes/pc20-queue-rationale.md#signers))

## What it does not do

Alternatives considered are in
[the rationale](notes/pc20-queue-rationale.md#rejected).

- **No play position and no history.** Where you stopped in an episode, and
  what you finished, are not in this event.
- **No "now playing" for other people.** [NIP-38](https://github.com/nostr-protocol/nips/blob/master/38.md)
  kind `30315` with `d` `music` already does that.
- **Not a playlist.** No title, no `d` tag, no second queue, nothing to share
  or follow.
- **No "added by".** An entry does not say which app added it.
- **Relays still see the pubkey, the kind, `created_at` and the size.** So the
  times you change your queue — often the end of an episode — stay visible.
  Waiting before a publish blurs them; it does not hide them.
- **Two reorders at once: the later one wins** for the entries both moved.
- **Two writers within about a second can still lose one change**, and so can
  a device with no mark yet that reaches only stale relays.
  ([why](notes/pc20-queue-rationale.md#previous))

## Test vectors

Each row is one input and what a conforming writer does. Prose until the
format is approved; then code under [conformance/](conformance/), the way the
favorites vectors became code.

Letters are item pairs. `A` is item `a` in feed `F`. `E0`, `P`, `O` and `G1`
are events; their `previous` is written newest first.

| # | Input | Expected |
|---|---|---|
| 1 | read `[A, B]`; log `add C` | publish `[A, B, C]`; `previous` names the read event |
| 2 | read `[A, B]`; log `add B` | publish nothing; drop the change |
| 3 | read `[(F1,x), (F2,x)]`; log `remove (F1,x)` | publish `[(F2,x)]` |
| 4 | read `[A, U, B]`, `U` = `["i","podcast:guid:F","podcast:item:guid:x"]`; log `remove A`, `add C` | publish `[U, B, C]`, `U` byte for byte |
| 5 | read `["i","podcast:item:guid:x","https://h.example/a.mp3","podcast:guid:f"]`; log `add C` | the entry is `(f,x)`, carried with its hint; `C` is written with `""` |
| 6 | read `["i","podcast:item:guid:x"]` | unreadable: carried, not played, no feed guessed |
| 7 | read `podcast:guid:ABCD…`; log `add` the same item with `podcast:guid:abcd…` | publish nothing |
| 8 | the app shows 50; read 120 entries; log `remove` one | publish 119 entries; an `add` would be refused |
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

---

Why each rule exists: [the rationale](notes/pc20-queue-rationale.md).
