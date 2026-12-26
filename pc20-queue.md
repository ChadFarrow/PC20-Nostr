# Cross-app Up Next Queue on Nostr

`draft` — written 2026-12-05 for review by Chad and Reed. The add note, one queue
per app and "next" are from 2026-12-25. **No app writes this yet.** Both kinds are
self-assigned.
([open questions](notes/pc20-queue-rationale.md#open-questions))

Find an episode or a song in one Podcasting 2.0 app, add it to your queue, and
play it from that queue in another app. Two private events do it:

| | kind | what it is |
|---|---|---|
| **the list** | `32334` | the whole queue of one app, in play order; replaced at each change |
| **the add note** | `8334` | "add this episode to that queue"; one per press, good for 30 days |

It was asked for as: add on onlyboosts.social, play in Boost Me Bitch.

## Who writes what

An app has one of two roles.

| role | today | the list | the add note |
|---|---|---|---|
| **queue app** | Boost Me Bitch | reads and writes its own | reads it |
| **add app** | OnlyBoosts | may read it | writes it |

- **A list has one writer: the app that its [`d` tag](#which-queue) names.** Every
  other app is an add app for that list. It asks with a note, and the queue app
  makes the change. ([why](notes/pc20-queue-rationale.md#two-roles))
- **An app MUST NOT write a list with the `d` of another app**, not with a full
  queue screen either. An app with no queue of its own keeps kind `32334` off the
  list of kinds its code can sign. One that has a queue checks the `d` at the one
  place where it signs.
- **Only a queue app removes or reorders.** Version 1 has one word for a note,
  `add`. ([Later words](#later-words))
- **You build an add app?** Read [the add note](#the-add-note) and what it
  links to. The rest is for a queue app.

**Writing the list is the part with teeth.** It is replaceable, and one user
runs a queue app on several devices: a device that publishes what it holds
without reading first deletes everything the others changed. A queue also
changes far more often than a favorites list — at every finished episode — so
two devices meet often. [Writing the list](#writing-the-list) is what makes
that safe, and it is not optional.
([why](notes/pc20-queue-rationale.md#blind-publish))

This document is rules. The reasons, the measurements and the history are in
[the rationale](notes/pc20-queue-rationale.md), and every rule links its own
with a `(why)`. Every **MUST** is a claim about bytes another app can check;
the few **SHOULD**s are about what the user sees. The 65 test vectors are in
[conformance/queue.md](conformance/queue.md) and
[run against your code](#test-vectors).

Where this document says "rule N of the favorites spec", it means
[pc20-favorites.md](pc20-favorites.md); those rules apply here as written.
All times are unix seconds.

## The list

```json
{
  "kind": 32334,
  "content": "<NIP-44 v2, encrypted to your own key>",
  "tags": [
    ["d", "boostmebitch"],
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
  ["i","podcast:item:guid:d2b7f014-3a58-4c6e-9f21-8ad5c3e70b46","","podcast:guid:4c1f8e2b-0d6a-5a91-8e35-7b9c2d4f6a10","OnlyBoosts"],
  ["taken","3f9c0a12b81e44d0","1766700000"]
]
```

- **One addressable event per queue**: kind `32334`, the listener's pubkey, and
  the `d` of the app that owns it. See [Which queue](#which-queue).
- **The queue is private. Entries go in `content`, never in the tags.** An `i`
  tag in the tags is relay-indexed and cannot be taken back.
  ([why](notes/pc20-queue-rationale.md#private))
- **The tags hold `d`, `alt` and `previous` only**, plus whatever you
  [carry](#carry-what-you-cannot-read).
- **`previous` names the events this one was built on**: the first 8 hex
  characters of the id of the event you read, then that event's own
  `previous` values, at most 10 in all, newest first. Write no `previous` tag
  when you read no event. ([why](notes/pc20-queue-rationale.md#previous))
- **The entries come first, then the [`taken` tags](#taken-tags).** A reader
  finds either anywhere.
- **Nothing inside is `content` `""`**: no entry and no `taken` tag. Read an
  empty string, and an encrypted `[]`, as an empty queue. (Vector 19)
- **A closed queue has `["deleted","1"]` in its tags.** See
  [On and off](#on-and-off).

### Which queue

A listener can have several queues, one for each app that keeps one. A queue is
**kind + pubkey + `d`**, and its address is `32334:<pubkey>:<d>`.

- **`d` is the name of the app that owns the queue**: 1 to 40 characters, only `a`
  to `z`, `0` to `9` and `-`. An app that keeps two queues gives each its own, for
  example `onlyboosts-radio`. (Vector 54)
  ([why](notes/pc20-queue-rationale.md#one-per-app))
- **One `d` for all your sites, versions and devices, for ever.** Another `d` is
  another queue, and an empty one.
- **Take a `d` that no other app has.** In use:

  | `d` | app | show it as |
  |---|---|---|
  | `boostmebitch` | Boost Me Bitch | Boost Me Bitch |

  Show a `d` that you do not know as it is.
- **All that this document says of "the list" is about one address.** The newest
  event, a trusted read, the mark, `previous`, a closed queue: each one goes by
  kind, pubkey and `d`. A newer event of another queue is no news about yours, and
  a closed one closes only itself. (Vectors 53, 54)
- **To read your own queue**: `{"kinds":[32334],"authors":[<pubkey>],"#d":["<d>"]}`.
- **To find a listener's queues**: the same without `#d`. Take the newest event of
  each `d`. Leave out one with `["deleted","1"]`, and one whose `d` has another
  form or is not there. (Vector 54)

## Entries

An **item entry** is one episode or one song:

```
["i", "podcast:item:guid:<itemGuid>", "<hint>", "podcast:guid:<feedGuid>", "<added from>"]
```

- **Position 1 is the item, position 3 is the feed it came from.** Both are
  [NIP-73](https://github.com/nostr-protocol/nips/blob/master/73.md)
  identifiers with their prefixes. This is the `<podcast:remoteItem>` pair,
  item first. ([why](notes/pc20-queue-rationale.md#item-first))
- **Position 2 is NIP-73's URL hint. Write `""` there.** Never write a feed or
  enclosure URL: a private feed's address is a credential. Read position 2 as
  nothing, and carry what is there.
  ([why](notes/pc20-queue-rationale.md#no-url))
- **Position 4 is optional: the name of the app that asked for the entry**, for
  a line such as "added from OnlyBoosts". Only an entry that came from an
  [add note](#the-add-note) has it. It is text to show, at most 40 characters
  (Unicode code points, not UTF-16 units); nothing depends on it. (Vector 44)
  ([why](notes/pc20-queue-rationale.md#added-from))
- **An item is the PAIR.** Two entries are the same item when their feed guids
  match without regard to letter case and their item guids match byte for
  byte. An item guid alone is not an address: it is unique only inside its
  feed. Write a feed guid in lower case. Copy an item guid exactly: the text of
  the item's `<guid>`, XML-decoded, without the white space around it. (Vectors
  3, 7)
- **No feed guid, no entry.** Never publish an item whose feed guid you do not
  know, and never make one up from a URL. Keep such an item on the device, and
  SHOULD say it is on this device only.
- **The order of the array is the queue order.** The first entry is the one that
  [plays](#playing), or that plays next.
- **A pair that is on the list twice** counts once, at its first place, and once
  toward the 50. (Vector 34)
- **Anything else is an unreadable entry**: an `i` tag with fewer than four
  values, a position 1 that is not `podcast:item:guid:<something>`, a position
  3 that is not `podcast:guid:<something>`, any other tag but a well-formed
  `taken`. You MUST NOT play it or guess a feed for
  it. You MUST [carry it](#carry-what-you-cannot-read). (Vectors 4, 6)

## `taken` tags

A `taken` tag says that this list has dealt with one add note, so that an
episode the listener played or deleted does not come back:

```
["taken", "<first 16 hex characters of the note's id>", "<the note's created_at>"]
```

- **It is written in the same event as the change the note asked for**, never
  before it and never in a second event. ([why](notes/pc20-queue-rationale.md#taken))
- **Drop it 31 days after the date it holds**, in the next event you publish
  anyway. Its end alone is no reason to publish. Never drop one earlier, for
  room or for any other reason. (Vector 39)
- **At most 300.** At 300 take no more notes; they [wait](#a-note-that-waits).
  Tags that may go do not count. (Vector 43)
- **Carry one whole**, values after position 2 included. A `taken` tag of any
  other form — not 16 lower-case hex characters, or not a date of 1 to 12
  digits — is an unreadable entry. (Vectors 6, 39)

## Playing

- **The item that plays is the first entry.** A listener may start any entry. The
  one that starts moves to the top, and the rest keeps its order. In the log that is
  a [`move`](#changes) under nothing. Write it at each press of play, a resume too,
  and when one entry ends and the next one starts; write it also when the entry is
  the first already. (Vector 61) ([why](notes/pc20-queue-rationale.md#head))
- **An item that is not on the queue adds nothing and moves nothing** when it
  plays. (Vector 61)
- **Another device may put an entry above the one that plays here.** Keep playing,
  show the one that plays first, and publish nothing for that. Else two devices
  that both play take turns for ever. (Vector 62)
  ([why](notes/pc20-queue-rationale.md#two-players))
- **An entry stays on the list while it plays.** Remove it when it ends or the
  listener moves past it — that pair only, never "everything above it".
- **An entry that does not resolve stays.** A Podcast Index miss or a dead
  feed is not a reason to remove an entry. SHOULD show it as "could not load".
- **A queue is full at 50 item entries.** Refuse an add by the listener at
  the tap, and let a note [wait](#a-note-that-waits). Unreadable entries do not
  count. An add that is in the log already is not refused at 50 when it is
  applied, only at [200](#limits).
  (Vectors 8, 34)
- **Full refuses adds; it never cuts the list.** You MUST carry and publish
  every entry past 50. (Vector 8) ([why](notes/pc20-queue-rationale.md#cap))

## The add note

One press of "+ Queue" is one event of its own:

```json
{
  "kind": 8334,
  "created_at": 1766700000,
  "content": "<NIP-44 v2, encrypted to your own key>",
  "tags": [
    ["alt", "PC 2.0 Up Next queue note (private)"],
    ["expiration", "1769292000"]
  ]
}
```

The plaintext of `content` is a stringified tag array, as in the list:

```json
[
  ["action","add"],
  ["a","32334:<your own pubkey>:boostmebitch"],
  ["i","podcast:item:guid:cc59b81e-28a0-4e55-a457-54285c06830a","","podcast:guid:bfd4d7c4-eec0-5f6b-90b0-c1eae84b2392"],
  ["position","next"],
  ["client","OnlyBoosts"]
]
```

- **Kind `8334` is a regular event**: relays keep each one, and no note replaces
  another. ([why](notes/pc20-queue-rationale.md#note-kind))
- **The listener's own key signs it**, and it is encrypted to that same key.
- **`expiration` is `created_at` + 2,592,000** (30 days,
  [NIP-40](https://github.com/nostr-protocol/nips/blob/master/40.md)).
- **`alt` and `expiration` are the only tags.** The word, the queue, the episode,
  the place and your app's name go inside; a tag outside is public and cannot be
  taken back. ([why](notes/pc20-queue-rationale.md#note-queue))
- **The first tag inside is `["action", "<word>"]`.** Version 1 has one word,
  `add`. The other tags may stand in any order.
- **Exactly one `a` tag: the address of the [queue](#which-queue)** it is for.
  (Vectors 46, 55)
- **`["position", "<word>"]` says where the episode goes**: `end`, at the bottom, or
  `next`, right after what plays. A note with no such tag means `end`.
  ([why](notes/pc20-queue-rationale.md#position))
- **Exactly one `i` tag, an [item entry](#entries)**: position 2 `""`, the feed
  guid in lower case, nothing after position 3.
- **`client` is your app's name**, 1 to 40 characters, with no white space around
  it. SHOULD be there.
- **No `?` in the plaintext**: write `\u003f`, as in [Limits](#limits).

(Vector 46)

### In the add app

- **Show "+ Queue" only when both are true.** You know the feed guid and the
  item guid; and the listener has a [queue](#which-queue) that is not closed. Its
  event means that the sync is on, and seeing it needs no decrypt. (Vectors 47,
  54)
- **Several queues: the listener chooses.** You MAY remember the choice. With one
  queue there is nothing to ask.
- **SHOULD show the queue too, read-only at least.** A listener who adds to a queue
  will ask what is on it. Show the entries in the order of the list, and a note that
  you sent and that the list has no [`taken` tag](#taken-tags) for as "added, waits
  for" the queue app. ([why](notes/pc20-queue-rationale.md#show-it))
- **When you opened the list, the button can say more**: the pair is on it, "in
  your queue"; it is full, refuse the add. A `next` for an episode that is on it is
  fine: it moves. When you did not open it, or it did not open, send the note: the
  queue app sorts it out. (Vector 47)
- **One press, one signed event.** When no relay took it, send the same signed
  bytes again. Never sign a second note for the same press: it has another id,
  so an episode the listener finished in between comes back.
  ([why](notes/pc20-queue-rationale.md#one-press))
- **Sent means that one relay of [the shared set](#relays-and-updates) answered
  `OK` `true`.** Until then keep the signed event on the device, per pubkey and
  across page loads, and SHOULD show "not sent". Past its `expiration`, drop
  it.
- **There is no undo.** The listener deletes the episode in the queue app.

### In the queue app

Read the notes with the list, and again when a new one arrives:
`{"kinds":[8334],"authors":[<pubkey>],"since":<now - 30 days>}`. **A note is
never needed for a trusted read**: one you did not get now comes later.

Skip a note, in this order, when:

1. it is not kind `8334`, or not signed by the queue's own pubkey (Vector 42);
2. the list has a `taken` tag with the first 16 characters of its id. Do not
   decrypt it, but for [one case](#changes) (Vector 31);
3. its `created_at` is more than 10 minutes ahead of your clock. Look at it
   again later (Vector 37);
4. it is 30 days old by `created_at`, whatever its tags say, or its
   `expiration` has passed. A relay may still send it (Vector 38);
5. it does not decrypt, or what is inside is not an array of string arrays
   (Vector 36);
6. its first tag inside does not start with `"action","add"` (Vector 35);
7. it has no `a` tag, more than one, or one that is not the address of this queue,
   compared as text (Vector 55);
8. it has no `i` tag, more than one, or one that is not an item entry (Vector
   36).

**A skipped note changes nothing**: no entry, no `taken` tag, no publish, and no
stop to the cycle. For 5 and 6 that is on purpose: a later version of your app
may know the word. A note for another queue is that app's to take. Keep on the
device what each note said, so a signer is asked once per note and not once per
load.

What is left is an `add` to this queue. Take the oldest first, by `created_at`, then
by the lower id:

- **Put the entry in its place, and a `taken` tag after the entries**, in the same
  event. (Vectors 30, 56, 60)

  | `position` | the place |
  |---|---|
  | `end`, no such tag, or any word that you do not know | the bottom |
  | `next` | right behind the first entry, when that is the item in this device's player, playing or paused; else the top |

  An unreadable entry is not "the first entry". Of two `position` tags, the first
  counts.
- **Two `next` notes:** the same rule for each, the oldest first. So the later press
  plays first, whether the two come in one cycle or in two. (Vector 57)
- **Build the entry new, from the pair and the `client` name alone**: position 2
  `""`, the feed guid in lower case. Copy no hint and no other value. Take the
  white space around the name away. A name that is missing, or longer than 40
  characters, gives an entry with no position 4. (Vector 44)
- **The pair is on the list already:** never a second entry, and always the `taken`
  tag. With `end` the entry keeps its place. With `next` it moves to that place, but
  the first entry stays where it is when it is the one that plays. The entry keeps
  its bytes. (Vectors 33, 59)
- **The pair was there, and was played or deleted:** a new note adds it again.
  It is a new press. (Vector 32)
- **Ignore a tag inside that `add` does not name**, and take the note.
  (Vector 35)

A note is not a tap by the listener on this device. SHOULD wait a random 1 to 5
seconds before the cycle it starts, so that a second open device finds it taken.

### A note that waits

A note waits when taking it would

- add an entry to a list that holds 50 item entries or more, or 200 entries of
  any sort;
- make a 301st `taken` tag; or
- take the plaintext past 60,000 bytes.

It gets no entry and no `taken` tag, and the rest of the cycle goes on. Try it
again in each cycle, the oldest first; a change that makes room lets it in
with the same publish. Its place is worked out when it goes in. SHOULD say how many
wait. A note whose pair is on the list adds no entry, so a full list does not stop
it. **`next` pushes nothing off a full queue**: it waits like the rest. (Vectors 34,
43, 58)

### Later words

`add` is complete: it never gets a new meaning. A later `position` word may come,
and an app that does not know it puts the episode at the end. Everything else that a
note can ask for grows by a new action word, with its own tags beside it. **The list
does not change for that**: a `taken` tag says that a note was dealt with, whatever
its word.

- **`move`** is meant to come with a queue screen in an add app: the `i` tag of
  the entry, and up to three entries it goes under, as in the log's
  [`move`](#changes). A word that goes stale soon sets a shorter `expiration`; a
  queue app respects that today. Until this document defines it, do not send
  it.
- **`remove` is not allowed.** An add app MUST NOT send it, and a queue app that
  gets one skips it, as any word it does not know. Only the queue app deletes;
  a change to that needs a new yes from Chad.
  ([why](notes/pc20-queue-rationale.md#two-roles))

## Writing the list

For a queue app only. A writer's job is not "publish my queue". It is **read
the event, apply your own changes to it, and write everything else back
untouched.**

### Changes

A writer keeps its own changes in a **log** on the device: each change the
user made that the relays have not yet shown back, with the time it was made.
The log is private and per device; no two writers' logs need to agree.

| change | applied to a list |
|---|---|
| `add K` | append `K` at the end. If `K` is on the list, nothing. |
| `remove K` | remove every entry `K`. If there is none, nothing. |
| `move K after A₁ A₂ A₃` | put `K` right after the first of `A₁ A₂ A₃` still on the list, or at the top if none is. If `K` is not there, nothing. |

- `K` and `A` are item pairs. `A₁ A₂ A₃` are the entries above `K` in the order
  the user saw, nearest first. (Vector 17)
- **A clear is a `remove` for each entry the user saw.** It never removes an
  entry that another app added after that. (Vector 18)
- **Apply the log in the order the user made the changes.**
- **An add note is not in the log.** Each cycle works out again which notes the
  list has not taken, and puts each one among the changes of the log: before the
  first change made at or after the note's time. That time is its `created_at`,
  or the moment this device first decrypted it if that is earlier. So an episode
  deleted after the press stays off, and one deleted before the press comes
  back. (Vector 41)
  ([why](notes/pc20-queue-rationale.md#note-time))
- **A `remove` from before a press does nothing once the list has taken that note.**
  Another device may have taken it while this one was offline. So when the log has a
  `remove` older than the date in a `taken` tag, open that note and look. (Vector 65)

([why](notes/pc20-queue-rationale.md#replay))

### The cycle

**A tap changes the queue on the device at once.** Put the change on screen
and in the log; the cycle runs behind it. Never make the user wait for a
relay or a signer. ([why](notes/pc20-queue-rationale.md#history))

Run it after a change (SHOULD wait about 3 seconds after the last one), on
load, when the app comes back into view, and when a subscription delivers a
new list or a new add note.

The device keeps two things, per pubkey and `d`, across page loads: the **log**,
and the **mark** — the newest event of this queue it has read, or published and
seen accepted, kept whole, signed bytes and all. "Newer" is NIP-01's order:
the later `created_at`; on a tie, the lower id. A change is **sent in** an
event when a relay you read answered `OK` `true` to that event — note the time
of that answer; until then the change is unsent. A change sent again is sent
in every event it went out in.

1. **Read, and never publish on a read you do not trust.** Rule 1 of the
   favorites spec applies. Read from the relays you publish to, give every
   reached relay its chance to answer, and take the newest event among all
   of them — not the first to arrive. When a relay that answered returned an
   older event, or none, it is **behind**: send it the newest event again, its
   own signed bytes, unless this cycle publishes a new one or that event is more
   than 10 minutes ahead of your clock. (Vectors 13, 22, 51)
   A relay that [refuses the kind](#a-relay-that-refuses) is asked, but its "nothing"
   does not count.
   ([why](notes/pc20-queue-rationale.md#behind))
2. **A read older than the mark is stale. Stop the cycle.** So is a read that
   found no event when you have a mark. Do nothing more
   with it — no confirm, no apply, no publish — and read again later. If the
   reads stay stale for a minute, send the mark event again, its own signed
   bytes, to the relays you publish to; SHOULD say so on screen if they refuse
   it. (Vectors 11, 27, 28, 48)
   ([why](notes/pc20-queue-rationale.md#stale-read))
3. **Stop at a [closed queue](#on-and-off)**, before you open it. Else **open
   `content`.** A `content` you cannot decrypt, or a plaintext that is
   not an array of string arrays, is a degraded read: stop the cycle. SHOULD
   say on screen that the queue could not be opened. (Vector 14)
4. **Confirm.** A change is final — drop it from the log — when any event
   `P` it was sent in passes one of these:
   - the event you read is `P`, no relay that answered is behind, and at least 30
     seconds have passed since a relay accepted `P` — counted from the `OK`, not
     from `created_at`. When the event you read is one the change was sent in,
     only this line decides; or
   - the event you read names `P` in its `previous`; or
   - the event you read holds 10 `previous` values, none of them `P`, and is
     at least 10 minutes newer than `P`.

   Whatever happened to that entry after that is another device's choice.
   (Vectors 9, 10, 23, 25, 29, 51, 52)
   ([why](notes/pc20-queue-rationale.md#previous))
5. **Apply the log and the notes** to the list you read, [in order](#changes).
   **Not a change that was sent in the event you read**: it is in there already, and a
   second time it can undo a note that came after it. It stays in the log. In your next
   event it counts as sent too. (Vector 64)
   ([why](notes/pc20-queue-rationale.md#once))
   Drop an **unsent** change that changes nothing. Keep a **sent** change until
   step 4 drops it, even when it changes nothing. Keep an `add` that the limit
   of 200 refused: it is unsent. (Vectors 2, 26, 50)
6. **Publish only when an entry changed or you took a note.** Compare the
   decrypted arrays, never the ciphertext: NIP-44 draws a new nonce each time.
   (Vector 16)
7. **Sign** the new list, with `previous` as [above](#the-list), and
   `created_at` = max(now, the read event's `created_at` + 1). If the read
   event is more than 10 minutes ahead of your clock, publish nothing and
   SHOULD say so. (Vector 12)
8. **Check again before you publish.** If an event newer than the one you
   read has arrived since — or the signer took more than a few seconds and a
   fresh read shows one — throw the signed event away and run the cycle
   again. A signer can hold a request for minutes. (Vector 24)
9. **Publish.** When a relay you read, one that refused until now too, answers `OK` `true`, record the changes
   in it as sent in this event too, with the time, and raise the mark to it.
   With no such answer, the changes are not sent in this event and the mark
   stays where it was. A change made while the signer worked was not in the
   event, so it was not sent in it. (Vectors 26, 49)
10. **Run the cycle again** a few seconds after a publish, and again after 30
    seconds. Those reads are how step 4 tells a change another writer lost
    from one another device undid. A note needs nothing more: a list that lost
    its entry lost its `taken` tag too, so the next cycle takes it again.
    (Vector 40)

### On and off

The sync is off until the listener turns it on in the queue app.

- **On:** empty the log, put the device's own queue in it, one `add` per item in
  its order, and run the cycle. The list that is there stays first. These adds are
  not refused at 50, only at 200. **Publish even when the queue is empty**: that
  event is what an add app looks for. (Vectors 34, 45)
- **Off for this device:** stop the cycle. Publish nothing.
- **Off everywhere** ("Remove from Nostr"): run the cycle, but publish a
  **closed queue**. Its tags are `d`, `alt`, `previous` and `["deleted","1"]`,
  nothing else. Inside are the `taken` tags that are still in date, and no
  entry. The log is empty after it. (Vector 45)
  ([why](notes/pc20-queue-rationale.md#closed))
- **A press of the switch holds until a relay you read accepted its event.** Until
  then each cycle is still that "on" or that "off". Else a device that was just
  turned on reads the closed queue again, and turns itself off.
- **A queue app that reads a closed queue** turns its own sync off, keeps its
  queue on the device, and publishes nothing. SHOULD say so.
- **On again** starts from the closed queue: its `taken` tags stay, and
  `deleted` goes. (Vector 45)

### Carry what you cannot read

Rule 4 of the favorites spec applies, to `content` and to the tags:

- **An unreadable entry keeps its bytes and its place** among its neighbours.
  (Vector 4)
- **A tag you have no meaning for is carried**, whole, in the tags. That
  includes an `i` tag that another writer put in the tags: do not play it, do
  not move it into `content`, carry it. (Vector 15)
- **Never rebuild an entry from your own model.** A writer that writes back
  `["i", item, "", feed]` from its records strips whatever a newer writer put
  after position 4.

### Limits

- **Add nothing past 200 entries**, unreadable entries included; `taken` tags are
  not entries. A list longer than that, from another writer, is carried; your
  adds are refused. (Vector 50)
- **Refuse to publish a plaintext past 60,000 bytes** — favorites'
  [Private lists](pc20-favorites.md#private-lists) rule, and its reason.
  (Vector 21)
- **No `?` in the plaintext.** Write `\u003f`, as favorites'
  [Private lists](pc20-favorites.md#private-lists) says. (Vector 20)

## Relays and updates

- **Both events go to, and are read from, one shared set:** the user's
  [NIP-65](https://github.com/nostr-protocol/nips/blob/master/65.md) write
  relays, plus `wss://nos.lol`, `wss://relay.primal.net`,
  `wss://relay.ditto.pub` and `wss://relay.onlyboosts.social`. You MAY add your own;
  read every relay you publish to. Two apps that read different relays do not see
  each other's events. ([why](notes/pc20-queue-rationale.md#relays))
- **This set is for kinds `32334` and `8334` only.** It is no reason to send anything
  else to one of these relays.
- **A queue app SHOULD hold a subscription** to both kinds of the user while it
  is in view, and read again when it comes back into view. A new event runs
  [the cycle](#the-cycle).
- **A signer that needs a person for each decrypt** (a NIP-55 signer) SHOULD
  open the queue and the notes only on a user action, never on a cold start.
  ([why](notes/pc20-queue-rationale.md#signers))

### A relay that refuses

Not every relay takes these kinds. One that does not must not hold up the others.
([why](notes/pc20-queue-rationale.md#refuses))

- **A relay refuses a kind when it answers an event of it with `OK` `false`, or a
  read of it with `CLOSED`.** That is no refusal when the message starts with
  `duplicate:` or `replaced:` (it has this event, or a newer one), or with
  `auth-required:` and you can sign in. With `rate-limited:` or `error:`, try once
  more at the next read; a second one in a row is a refusal.
- **A relay that is still behind after you sent it the same event again refuses too**,
  whatever it answered, until your next new event. Some say yes and keep nothing.
- **It refuses until it answers `OK` `true` to an event of that kind.** Keep this on
  the device, per relay and kind. **`wss://relay.onlyboosts.social` starts as one
  that refuses**: its owner must allow both kinds first.
- **Go on asking it**, for both kinds, at every read. A note may be on that relay
  alone. For the notes a refusal changes nothing more: no read of them needs trust.
- **Its "nothing" is no answer.** It counts for nothing in a trusted read, and nobody
  waits for it. An event that it does return is an event like any other.
- **It is never behind.** Send it no old event again, and let no change wait for it.
- **Offer it each new event, once.** That is how it comes back into the set.
- **The listener sees no error**, while one other relay takes the event.
- **When every relay refuses, begin again** at the next start of the app: forget all of
  it but the start of `wss://relay.onlyboosts.social`. SHOULD say that nothing was
  saved.

(Vector 63)

## What it does not do

Alternatives considered are in
[the rationale](notes/pc20-queue-rationale.md#rejected).

- **No play position and no history.** Where you stopped in an episode, and
  what you finished, are not in this event.
- **No "now playing" for other people.** [NIP-38](https://github.com/nostr-protocol/nips/blob/master/38.md)
  kind `30315` with `d` `music` already does that.
- **Not a playlist.** No title, nothing to share or follow, and no second queue in
  one app unless that app gives it a `d` of its own.
  ([why](notes/pc20-queue-rationale.md#not-a-playlist))
- **Nothing stops an app that breaks the rule of one writer.** All apps sign with
  the listener's key, so a relay cannot tell them apart.
- **Relays still see the pubkey, the kind, `created_at` and the size**, of both
  events, and the `d` of the list: which app the listener keeps a queue in. So the
  times you change your queue — often the end of an episode — stay visible, and so
  does each press of "+ Queue": how many, and when. Not visible: the episode, the
  show, the word, the queue that a note is for, and the app that added. Waiting before
  a publish blurs the times; it does not hide them.
  ([why](notes/pc20-queue-rationale.md#outside))
- **An expired note may live on.** A relay may keep it, and anyone may have a
  copy; it stays encrypted.
- **A note that arrives late can bring an episode back once**: the listener
  pressed, no relay got it, they found the same episode and played it, and then
  the note arrived.
- **Two reorders at once: the later one wins** for the entries both moved.
- **What plays is known only on the device that plays it.** A `next` that another
  device takes goes to the top, above the item that plays. The device that plays
  still [shows it right](#playing): what plays, then the new one.
- **Two writers within about a second can still lose one change.** So can a
  device that reaches only relays that never got the newest event, when its mark
  is as old as they are, or when it has none.
- **More than ten publishes in ten minutes can bring one entry back**, or take one
  away again: another device made that change, and slept before it could confirm
  it.
- **A list dated far in the future stops every device** until that date: no
  device publishes over it. It takes a device whose clock is wrong by more than
  10 minutes and a relay that accepts such a date.
  ([why](notes/pc20-queue-rationale.md#previous))

## Test vectors

65 behaviors, stated in [conformance/queue.md](conformance/queue.md) and
executable, with no dependency and no build step:

```bash
PC20_QUEUE_ADAPTER=./my-adapter.mjs node --test conformance/queue.test.mjs
```

1 to 29, 48 to 53 and 61 to 65 are the list, 30 to 45 and 55 to 60 the add note in a
queue app, 46, 47 and 54 the add app. An add app runs only its own five (13, 46, 47,
53 and 54).

---

Why each rule exists: [the rationale](notes/pc20-queue-rationale.md).
