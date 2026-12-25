# Cross-app Podcast Favorites on Nostr

Favorite a show or a track in one Podcasting 2.0 app, and it is favorited in
every other app you sign into. One flat list, one event.

**It is also just a list.** The entries are Podcasting 2.0 guids on a public
Nostr event, so any app may read one and do what it likes with it — render,
count, recommend, import — without ever writing. Sharing guids between apps is
what the format does; syncing is the use it was built for, not the only one.
[If you only read](#if-you-only-read) is where that starts and stops.

**Writing is the part with teeth.** Any app may write it too, and the event is
replaceable, so a writer that publishes without reading first does not lose a
race — it deletes every entry the other apps added, silently, on someone else's
device, with no undo. [Merging](#merging) is what makes wholesale replacement
safe, and for a writer it is not optional.
([why](notes/pc20-favorites-rationale.md#blind-publish))

This document is rules. The reasons, the measurements and the history are in
[the rationale](notes/pc20-favorites-rationale.md), and every rule links its
own with a `(why)`. Every **MUST** here is a claim about bytes, so another app
can check it. The few **SHOULD**s are about what the user sees — no other app
can observe those, and they still decide whether somebody trusts their own
library. The 35 test vectors are stated in
[conformance/vectors.md](conformance/vectors.md) and are code you can run
against your own merge:

```bash
node --test conformance/vectors.test.mjs
```

## The event

Kind **`10333`**, a plain (non-`d`-tagged) replaceable event: exactly one per
pubkey. Republishing the full tag list replaces the previous version wholesale,
and that replacement *is* the sync mechanism.

`10333` is **self-assigned, not NIP-allocated**, and relay filters are
kind-scoped, so a collision costs every query either app makes. Unregistered is
not unused: other software has published events on it.
([why](notes/pc20-favorites-rationale.md#kind-choice))

```json
{
  "kind": 10333,
  "tags": [
    ["alt", "PC 2.0 Favorites"],
    ["visibility", "public"],

    ["medium", "podcast"],
    ["i", "podcast:guid:917393e3-1b1e-5cef-ace4-edaa54e1f810"],
    ["i", "podcast:guid:bfd4d7c4-eec0-5f6b-90b0-c1eae84b2392",
          "podcast:item:guid:cc59b81e-28a0-4e55-a457-54285c06830a"],

    ["medium", "music"],
    ["i", "podcast:publisher:guid:7f2e9c11-4b83-5e07-9d62-3a1f5c8b0e94"],
    ["i", "podcast:guid:9b0a2a1e-7c3d-53f8-b6a4-2f1c8d0e5b77"],
    ["i", "podcast:guid:4c1f8e2b-0d6a-5a91-8e35-7b9c2d4f6a10",
          "podcast:item:guid:d2b7f014-3a58-4c6e-9f21-8ad5c3e70b46"],
    ["i", "podcast:guid:4c1f8e2b-0d6a-5a91-8e35-7b9c2d4f6a10",
          "podcast:item:guid:e8c04a97-165b-4d2f-a730-5c9e1b8f2a41"],

    ["k", "podcast:guid"],
    ["k", "podcast:item:guid"],
    ["k", "podcast:publisher:guid"]
  ],
  "content": ""
}
```

Six favorites, six `i` tags: one podcast, one episode of a podcast they do not
follow, one artist, one album, and two tracks from an album they do not follow.
You can count the user's choices by counting the lines.

`content` is empty here **only because this list has no private entries.** It
is not a constant — see [rule 4](#4-carry-what-you-cannot-read).

### Relays

**Read the list from, and publish it to, the user's
[NIP-65](https://github.com/nostr-protocol/nips/blob/master/65.md) write
relays** — the `r` tags of their kind `10002` that carry no marker or the
`write` marker. You may add your own defaults; with no kind `10002`, your
defaults are the set. The set you publish to need not be the set you wait on
when you read: a relay too slow to read from is still worth a copy.
([why](notes/pc20-favorites-rationale.md#relays))

### Which copy is the list

Relays keep stale copies, so the first copy to arrive is not the list. **The
list is the newest copy you received: the highest `created_at`, and on a tie
the lowest `id`** — NIP-01's rule for a replaceable event. This binds a reader
as much as a writer. (Vector 33)
([why](notes/pc20-favorites-rationale.md#newest-copy))

**When a read finds an older copy on a relay you read or publish to, send that
relay the newest event you have, unchanged** — the same signed event: no new
`created_at`, no new signature, no signer prompt. It cannot lose an entry of
the newest list, because a relay replaces a copy only with a newer one; the
older copy is what it replaces. It is not a publish
under [rule 5](#5-publish-only-when-the-bytes-change), because nothing is
signed. A writer does this; a reader may, since it needs no key. It asks for
no read beyond the one you made. (Vector 35)
([why](notes/pc20-favorites-rationale.md#resend-newest))

**Send it only over a copy that your own safety check compared with the newest
list on this same read, and only while that check has no doubt.** The older
copy may be the only way back to a list wiped by mistake, and the send destroys
it. A copy you did not compare — it is older than the one this device saved,
you could not open it, any reason — is sent nothing. When the check flags the
newest list (a sharp shrink, say) or cannot check it, send nothing to any relay
until the user confirms that list. An app with no such check does not send. The
check and its thresholds are yours. (Vector 35)
([why](notes/pc20-favorites-rationale.md#resend-hold))

### `created_at`

**A writer sets `created_at` to `max(now, read.created_at + 1)`**, where
`read` is the copy it merged into. A clock that runs behind otherwise signs an
event older than the one it replaces: the relay keeps the newer one, and the
publish is lost behind an `OK`. With nothing read, `created_at` is now.
(Vector 33) ([why](notes/pc20-favorites-rationale.md#created-at))

## Entries

One `i` tag per favorite, holding
[NIP-73](https://github.com/nostr-protocol/nips/blob/master/73.md) identifiers
with their prefixes. Nothing is on the list for structural reasons: if it is
there, the user chose it.

| tag | meaning |
|---|---|
| `["i","podcast:guid:F"]` | feed favorite — a podcast or an album |
| `["i","podcast:guid:F","podcast:item:guid:X"]` | item `X` of feed `F` — an episode or a track; **feed-first**, the form writers write |
| `["i","podcast:item:guid:X",H,"podcast:guid:F"]` | the same item, **item-first**; `H` is `""`, or a URL hint another writer put there. Read it, do not write it yet |
| `["i","podcast:publisher:guid:P"]` | artist; belongs to no feed |
| `["i","podcast:item:guid:X"]` | **legacy** item, exactly two elements; feed from the entry above |

In the feed-first form position 1 is the feed and position 2 the item; in the
item-first form position 1 is the item, position 2 its URL hint and position 3
the feed. **Nothing is defined past those.** Every entry names its own feed, so no reader reconstructs it from
position and no reorder can move it
([why](notes/pc20-favorites-rationale.md#entry-names-its-feed)); an item guid
is unique only inside its feed, so it is not an address on its own
([why](notes/pc20-favorites-rationale.md#item-guid-not-an-address)). The two
positions are `<podcast:remoteItem>`'s two attributes, restated as one tag
([why](notes/pc20-favorites-rationale.md#remoteitem)).

Four rules, all load-bearing:

- **Tell a feed entry from a feed-first item entry by LENGTH, never by
  position 1.** Their position 1 is byte-for-byte the same string, so keying on
  it folds them together and one disappears. (Vector 25)
- **An entry that names an item is of kind `podcast:item:guid`**, wherever the
  item sits: position 2 in the feed-first form, position 1 in the item-first
  form, whose LAST identifier is the feed. Read the kind off one fixed position
  and `podcast:item:guid` never reaches the `k` tags, so `#k` discovery stops
  finding item favorites. (Vector 6)
- **A position 2 you cannot read makes a `podcast:guid:` entry unreadable, not
  a feed favorite.** Carry it whole; reading it as one turns a newer writer's
  entry into a followed show. (Vector 4)
- **Derive kinds from a known-kinds table, never by splitting the string.**
  Item guids are routinely permalink URLs, so "everything before the last
  colon" yields `podcast:item:guid:https` — a `k` value no relay filter
  matches. (Vector 6)

**Letter case.** A feed guid and a publisher guid are UUIDs: write the ones you
originate in lower case, and compare them without letter case. An item guid is
whatever string the feed chose, often a permalink: copy it byte for byte and
compare it exactly. A tag you read keeps the case it arrived in. (Vector 34)
([why](notes/pc20-favorites-rationale.md#letter-case))

**An artist entry is bare and belongs to no feed.** It is never an item of the
entry above it. Carrying one is mandatory; offering the feature is not — and an
app that does offer it owes the `k` tag, or `#k` discovery misses every artist
favorite it publishes. (Vector 28)
([why](notes/pc20-favorites-rationale.md#artist-entries))

**The item-first form** is NIP-73's own layout — the identifier, then its URL
hint — with the feed the item needs named after it.
([why](notes/pc20-favorites-rationale.md#item-first))

- **A reader MUST read it** as item `X` of feed `F`: the same entry, and the
  same pair, as the feed-first form. It is item-first when position 1 is a
  `podcast:item:guid:` and position 3 a `podcast:guid:`. (Vector 32)
- **A writer keeps writing feed-first.** No writer originates item-first until
  a later version of this document says so: a writer that does not read it yet
  files it under the album above. Readers first, in every app; writers after.
- **When a later version turns writing on, position 2 is `""`.** Put no URL
  there; an app looks each guid up with a Podcast Index API key
  ([below](#looking-an-entry-up)).
  ([why](notes/pc20-favorites-rationale.md#no-url))
- **A writer that reads one carries it byte for byte**, position 2 included —
  a URL hint another writer put there too — and never converts it to
  feed-first. Holding that pair already, it does not
  add a feed-first copy beside it. (Vectors 26, 27)
- It names its own feed, so it neither opens nor closes a legacy run, and it
  sits in [band 3](#bands) with the other items of `F`.

**Legacy lists** write items as two elements, with the feed carried by the
entry above. Every list published before this revision looks like that.
([why](notes/pc20-favorites-rationale.md#legacy-items))

- **A reader MUST accept both forms.**
- **Legacy is exactly two elements.** A `podcast:item:guid:` tag with anything
  after it is not legacy: it is item-first when position 3 names a feed, and
  otherwise one you cannot read — a NIP-73 URL hint alone names no feed. Carry
  it whole (rule 4) and never file it under the entry above: that rewrites
  another writer's tag with the wrong feed. (Vector 32)
- **A writer rewrites such a tag on its next publish**, replacing the whole tag
  — position 1 included — from the feed it just read positionally. The rewrite
  must be idempotent, or the list republishes on every load. (Vector 27)
- **An item with no feed entry above it is unresolvable by anyone.** Carry it
  as it arrived, render what you can, and never delete it. Never invent or
  borrow a feed guid: a wrong one resolves to the wrong thing. Emit it in [band
  0](#bands). (Vector 20)

## `medium`

A **running value**: it applies to every entry after it until the next `medium`
tag. It is the only tag whose position carries meaning.

- **An entry before any `medium` tag is UNKNOWN.** Do not default it to
  `podcast`, and do not invent a `["medium","unknown"]` tag. A new entry whose
  medium you do not know goes there, before the first `medium` tag: at the end
  of the event it sits under the last run and takes that run's medium.
  (Vector 5)
- **Compare `medium` values without letter case.** `musicL` and `musicl` are
  one run: a new entry joins the run that is there, and its `medium` tag is
  carried as read. (Vector 34)
  ([why](notes/pc20-favorites-rationale.md#letter-case))
- **Publish only a medium the feed declared** in `<podcast:medium>`. An app's
  internal classification carries a default, and a guess here is sticky — no
  other app has reason to correct it.
- **It is a hint, not truth.** A Podcast Index lookup on the guid wins whenever
  they disagree. ([why](notes/pc20-favorites-rationale.md#medium-hint))

Keep same-medium entries contiguous. A medium must not open a second run.

## Looking an entry up

[Podcast Index](https://podcastindex-org.github.io/docs-api/) answers each
entry with one call. This is a Podcasting 2.0 format, so an app that renders
entries needs a Podcast Index API key: the list carries guids, not URLs.

| entry | call |
|---|---|
| feed `podcast:guid:F` | `/api/1.0/podcasts/byguid?guid=F` |
| item `X` of feed `F` | `/api/1.0/episodes/byguid?guid=X&podcastguid=F` |
| artist `podcast:publisher:guid:P` | `/api/1.0/podcasts/byguid?guid=P` |

URL-encode `X`: item guids are often URLs. `/episodes/byguid` refuses an item
guid with no feed beside it, which is why every item entry names its feed. An
artist's `P` is the guid of the publisher feed — the feed whose
`<podcast:medium>` is `publisher` — so it is looked up with the feed call.

## Tag order

| tag | where |
|---|---|
| `alt` | first, exactly once; regenerated rather than carried, discarded on read (Vector 21) |
| `visibility` | **second, immediately after `alt`** — the mode is declared before any entry |
| `medium` | opens a run; applies until the next one |
| `i` | inside its run, by band |
| `k` | at the end, one per distinct kind; order among them unspecified |

Emit one `k` per distinct kind, not one per `i`. **A reader MUST accept both
layouts and MUST ignore `k` when parsing entries**, deriving the kind from the
identifier. A reader that walks `i`/`k` in pairs shows an empty library rather
than an error. (Vector 7) ([why](notes/pc20-favorites-rationale.md#trailing-k))

`visibility` goes second, immediately after `alt`, so **the mode is marked at
the top of the list** and a reader knows it before parsing a single entry. A
**reader MUST accept it anywhere** in the tag array and never depend on that
position: an older list may carry it elsewhere, and
[rule 5](#5-publish-only-when-the-bytes-change) is what stops the difference
costing a republish. (Vector 21)

### Bands

Prescribing the order is what makes two writers converge; preserving it does
not. ([why](notes/pc20-favorites-rationale.md#band-order)) Inside one `medium`
run, emit entries in four bands:

| band | what | order inside it |
|---|---|---|
| 0 | items naming **no** feed | as read, untouched |
| 1 | artists — `podcast:publisher:guid` | as read; a new one at the end |
| 2 | albums and podcasts — two-element `podcast:guid` | as read; a new one at the end |
| 3 | episodes and songs | grouped by the feed they name, groups in order of first appearance; a new item joins its feed's group |

- **A new entry goes at the end of its band, inside its run** — not ahead of
  what you read, and not at the end of the event, which opens a second run for
  a medium that already has one. (Vector 18)
- **A run holding a tag you cannot classify is emitted as read**, in wire
  order. A tag with no kind has no band; do not invent a place for it. (Vector
  4)
- **A duplicate feed entry is well-formed.** Fold it or carry it; neither can
  move an item. (Vector 19)

## Public and private

**Supporting private lists is optional; carrying `content` is not.** An app
that never encrypts anything conforms, provided it republishes the bytes it
read — [rule 4](#4-carry-what-you-cannot-read). Such an app writes into the
tags and needs nothing from [Private lists](#private-lists); what it still owes
is the last three rules below.

**A list is public or private. It is never both, and never partly.** A public
list's entries are the plaintext `i` tags; a private list's are the encrypted
`content`. No entry is in both, and a list that arrives with entries in both
places is broken — carried, then repaired, never tidied away.

`["visibility","public"]` or `["visibility","private"]` states the mode of the
whole list, and any app may change it. It is marked at the top, right after
`alt`, so the list says what it is before it says what is on it. It is
multi-letter on purpose: relays index single-letter tags, and a `#v=private`
filter would enumerate the pubkeys keeping a private list.

- **An empty, untagged list is public.** No `visibility` tag, no `i` tag, and
  `content` the empty string: publish into the tags. Nobody has chosen a mode,
  and this is where every new user starts. The default writes **no** tag — it
  is a behavior, not a declaration. (Vector 16)
- **Otherwise the entries say which:** entries only in the tags means public,
  entries only in `content` means private. **Entries in both, or a `content`
  you cannot read: publish nothing.** A default there discloses entries
  somebody already hid, and an `i` tag cannot be taken back. You SHOULD ask the
  user; what you must not do is guess.
  ([why](notes/pc20-favorites-rationale.md#no-safe-default))
- **The tag is written on a user's choice and carried thereafter.** A writer's
  standing setting never stamps it onto a list that has none.
- **Changing the mode requires reading BOTH the tags and `content`.** An app
  whose signer has no NIP-44 carries `content` verbatim and does not restate
  the mode. It SHOULD say on screen that it cannot open the encrypted entries.
  (Vector 17)
- **A writer that can read both, and finds the tag and the entries disagreeing,
  converges toward the tag** — one copy of each entry, where the tag says, and
  nothing left where it does not. An entry found in both is emitted **once**.
  (Vectors 15, 16)
- **With no tag the move is asymmetric:** public → private may move another
  app's entries; private → public may move **only** what your baseline claims,
  because an `i` tag is a disclosure and cannot be undone. (Vector 13)
- **Show a private list's entries whatever your own last choice was** — but
  rendering is not adopting. Out of `content`, adopt only what your baseline
  already claims.
  ([why](notes/pc20-favorites-rationale.md#privacy-belongs-to-the-list))
- There is no third value. "Not on Nostr" is a local choice: withdraw what your
  baseline claims and publish nothing further.

## Private lists

A private list's entries are a tag array, stringified, encrypted to your own
key with [NIP-44](https://github.com/nostr-protocol/nips/blob/master/44.md), in
`content`. The `medium` and [band](#bands) rules apply inside it unchanged.

**Ship it in this order.** Land [the carry rule](#4-carry-what-you-cannot-read)
in every writer first, and only then let any of them start writing an encrypted
list. An app must also read and render encrypted entries before anything moves
entries into `content` on its behalf, or the move is indistinguishable from a
deletion on that app's screen.
([why](notes/pc20-favorites-rationale.md#private-list-sequencing))

- **A `content` you cannot read is a degraded read, never an empty one.** That
  covers a decrypt that failed and a plaintext that is not a tag array: `{}`, a
  string, and an array holding a non-string all decode to null, while `[]` is a
  genuinely empty list. Carry `content` byte for byte and publish nothing
  derived from it; you SHOULD say so on screen. (Vector 23)
- **No `?` in the plaintext** — write its six-character JSON escape, `\u003f`.
  A NIP-55 signer splits the decoded URI on `?`, and the truncated request
  comes back as "signer not installed". (Vector 22)
- **Refuse to publish a plaintext past 60,000 bytes.** A signer built to NIP-44
  v2 as first published rejects more, and the list then reads back as empty
  rather than as an error. (Vector 24)
- **A warning, below that cap:** a private list of more than 40,960 bytes of
  plaintext makes an event of more than 65,536 bytes, the default event size
  limit of the strfry relay software. A relay with that limit refuses it.
  ([why](notes/pc20-favorites-rationale.md#strfry-limit))
- **When nothing is private, `content` is the empty string** — not the
  encryption of an empty array, and not of a `medium` run you emptied. Prune a
  run you emptied, on either side. (Vector 30)
- **Compare decrypted arrays, never ciphertext.** NIP-44 draws a fresh nonce
  per encryption, so a ciphertext comparison republishes on every load forever.

## If you only read

Reading a list is not the same job as keeping one in sync. A recommender, a
counter, a public profile view, a one-way importer — none of them publish, so
none of them owe [Merging](#merging) anything. That section exists to stop a
writer destroying another writer's entries; it costs a reader nothing.

What a reader owes is short, and every line of it is above:

- **Read the user's write relays, and take the newest copy**, the lowest `id`
  on a tie. ([Relays](#relays), [Which copy is the list](#which-copy-is-the-list))
- **Accept all three item forms** — feed-first, item-first, and the legacy two.
  ([Entries](#entries))
- **Accept both `k` layouts, and ignore `k` when parsing entries.** Derive the
  kind from the identifier instead. ([Tag order](#tag-order))
- **Take an entry's kind from the item when it names one**, from a known-kinds
  table, never by splitting the string. ([Entries](#entries))
- **Compare feed guids and `medium` without letter case**, item guids exactly.
  ([Entries](#entries), [`medium`](#medium))
- **Treat `medium` as a hint.** A resolved lookup wins. ([`medium`](#medium),
  [Looking an entry up](#looking-an-entry-up))
- **Render what you cannot resolve, and do not drop it.** An entry is guids and
  nothing else, and one nobody can look up is still somebody's favorite.

And three things not to assume:

- **`#i` for a feed guid returns the feed favorite and every feed-first item
  favorite under it.** Relays index position 1 only, so one saved episode puts
  that show into the index. An item-first entry is indexed under its item
  instead, and a list can hold both forms.
- **A kind:1 boost note tags the episode at position 1, as the item-first form
  does; the feed-first form tags the feed.** Writers write feed-first, so a
  filter written for a boost note misses most of these lists today.
- **You cannot read somebody else's private list.** `content` is encrypted to
  the author's own key, so it opens for that person's apps and for nobody else.
  A list kept private looks empty to you, and that is the point — an empty list
  is not evidence of an empty library.

If you never publish, you can stop here.

---

## Merging

Everything below is for writers. A writer's job is not "serialize my
favorites". It is **read the current event, fold your changes into it, and
write everything else back untouched** — on the user's write relays, with a
`created_at` later than the copy it read ([The event](#the-event)).

### 1. Read first, and never publish on a read you do not trust

A relay query returning nothing means either "nobody has it" or "nothing
answered in time", and acting on the second republishes the whole list as
empty. Count relays yourself:

```
trustworthy = event_in_hand OR (reached > 0 AND answered == reached)
```

`event_in_hand` is [the newest copy](#which-copy-is-the-list) of those you
received. `reached` excludes relays that never connected, or one dead default degrades
every read forever. **An aggregate EOSE from a relay library is not proof:**
libraries fold failed connections into the same callback and synthesize EOSE on
a timer. A withheld publish SHOULD be visible in the UI: it renders identically
to "your favorites are gone". (Vector 2)
([why](notes/pc20-favorites-rationale.md#trustworthy-read))

### 2. Keep a baseline

The event carries no provenance, so "on the list, absent from your local state"
is ambiguous: another app just added it, or you just removed it. Identical
bytes, opposite meanings.
([why](notes/pc20-favorites-rationale.md#no-provenance))

A **baseline** is the set of identifiers you last agreed with the relay on,
stored privately on the device. It is not on the wire, and no two writers need
theirs to agree.

- **Record it only after a relay confirms the publish.** A baseline written for
  an event that never landed says "I am already asserting this", which stops
  the entry from ever being retried. (Vector 10)
- **Record only what you will keep asserting.** You may claim an entry you have
  adopted and will keep asserting; you may never claim one you are merely
  carrying.
- **A claim on an item is the PAIR**, feed guid and item guid. (Vector 25)
- **A baseline describes one list.** Never seed it from another list, another
  address, or an older format's baseline.
- **Losing it is safe; guessing is not.** An empty baseline yields no removals,
  so the next publish is a pure union.
- **Answer separately for the tags and for `content`.** Whichever you published
  into is recomputed; **claims for the other are carried, never recomputed** —
  recompute them and [the removal row](#3-the-merge) fires on all of them at
  once. (Vector 14)
- **Retire a carried claim when the entry is gone from there AND you no longer
  hold it.** Either alone keeps it. A `content` you could not read is one you
  did not edit. (Vector 31)

### 3. The merge

Walk the entries you read, **in order**, and emit:

| what you find | what to do |
|---|---|
| an entry you hold locally | keep it |
| an entry not in your baseline | **carry it** — another app added it |
| an entry in your baseline, absent locally | drop it — you removed it |
| anything you cannot parse | carry the whole tag — [rule 4](#4-carry-what-you-cannot-read) |

Then append entries you hold that were not on the list — **unless your baseline
names them**, in which case another app removed them and re-adding is a
resurrection loop. (Vectors 8, 9)

Run those rows against **every** entry, feeds and items alike: unfavoriting an
item whose feed you dropped still propagates, and dropping a feed favorite
never touches an item. (Vectors 11, 26) Match on the whole key. Emit each run
in [band order](#bands). **Changing a list's mode is a merge, not a copy** —
the rows run on the tags and on `content` that cycle like any other, and
claiming an entry back on the baseline alone does not keep a removal, it
**publishes** it. (Vector 29)

### 4. Carry what you cannot read

An identifier kind outside your table, a tag type you have no meaning for, a
`k` naming a kind you never emit, a malformed guid — carry the **whole tag**,
every element, not a value re-rendered from your own model. A writer that
rebuilds entries as `["i", id]` strips every item of the guid that makes it
resolvable, and position 3 is undefined — exactly where a newer writer puts the
next thing. (Vector 27) An unparseable entry must not end a legacy run. (Vector
4) ([why](notes/pc20-favorites-rationale.md#carry-rule))

> **`content` is carried too. Republish `event.content` byte for byte, unless
> you encrypted the bytes you are replacing it with.**

**Carrying is mandatory; using `content` is optional** — that combination is
the only one that does not destroy data. An `event.content` you never read is
one you cannot put back. (Vector 12)

### 5. Publish only when the bytes change

Compare your merged array against the array you read, **put through your own
framing first**: regenerate `alt`, `visibility` and the trailing `k` on both
sides, then compare byte for byte. If they match, publish nothing.

Two conforming events differ, so comparing the read as it arrived reports a
change on a list nothing changed about — and if the other app compares raw too,
neither of you ever stops. Compare against **the read**, never against a digest
of your own last publish; only the former notices that another app has edited
the event since. (Vectors 3, 7)
([why](notes/pc20-favorites-rationale.md#reframed-bytes))

## What it does not do

Alternatives considered are in [the
rationale](notes/pc20-favorites-rationale.md#what-this-format-does-not-do).

- **One event holds everything**, so a large list risks relay size caps (~128
  KB on nos.lol), reached at ~90 KB of entries once encrypted. Item favorites
  fill it an order of magnitude faster than feed favorites.
- **No URL in any form writers write.** A feed entry is exactly
  `["i","podcast:guid:F"]`, the feed-first form spends position 2 on the item,
  and the item-first hint is `""`. An entry is guids and nothing else. An
  unresolvable entry is still somebody's favorite: carry it and render what
  you can. ([why](notes/pc20-favorites-rationale.md#no-url))
- **A generic NIP-73 consumer shows the wrong thing for a feed-first item
  favorite** — it resolves position 1, which is the feed.
- **No per-item relay filter on the feed-first form.** Relays index `i` at
  position 1, so `#i` for a feed returns feed and item favorites together. A
  kind:1 boost note tags the episode instead, so a filter written for one does
  not find the other. The item-first form is how both of these end, once
  writers may write it.
- **No way to say an item is NOT a favorite.** A removal is an absence, which
  is what makes [the baseline](#2-keep-a-baseline) load-bearing.
- **No provenance, so no last-write-wins, and no concurrency control.** Two
  apps publishing within a second of each other still lose one set of changes;
  `created_at` and relay last-write-wins decide the survivor.
- **The pubkey, the kind, `created_at` and the event size stay public in either
  mode.** Padding hides the exact count, not the order of magnitude.

## Relation to NIPs

| NIP | follows | differs, and why |
|---|---|---|
| [01](https://github.com/nostr-protocol/nips/blob/master/01.md) | a replaceable event (10000–19999), one per pubkey; newest wins, lowest `id` on a tie | adds the `created_at` rule; gives `medium` and band order meaning ([why](notes/pc20-favorites-rationale.md#band-order)) |
| [65](https://github.com/nostr-protocol/nips/blob/master/65.md) | read and publish on the user's write relays | — |
| [73](https://github.com/nostr-protocol/nips/blob/master/73.md) | `podcast:guid:`, `podcast:item:guid:`, `podcast:publisher:guid:` identifiers and their `k` tags; the item-first form | the feed-first item tag puts the item where NIP-73 has its URL hint ([why](notes/pc20-favorites-rationale.md#what-this-format-does-not-do)); position 3 is not in NIP-73 |
| [51](https://github.com/nostr-protocol/nips/blob/master/51.md) | private entries: a stringified tag array, NIP-44-encrypted to self, in `content` | its own kind, not a NIP-51 list: NIP-51 has no rule to carry an unread tag ([why](notes/pc20-favorites-rationale.md#why-no-nip-51-list-kind-at-all)); never public and private in one list ([why](notes/pc20-favorites-rationale.md#privacy-belongs-to-the-list)); entries in band order, not appended ([why](notes/pc20-favorites-rationale.md#band-order)) |
| [44](https://github.com/nostr-protocol/nips/blob/master/44.md) | v2 encryption | the 60,000-byte cap is for signers built to the first text of v2, not a NIP-44 limit |
| kind `10054` | — | NIP-51's "Favorite podcasts" holds `p` and `url` tags and cannot name an episode or a track; it is not this ([why](notes/pc20-favorites-rationale.md#why-not-nip-51-kind-10054)) |
| kind `10333` | — | self-assigned; in no NIP and not in registry-of-kinds ([why](notes/pc20-favorites-rationale.md#kind-choice)) |

---

Why each rule exists: [the rationale](notes/pc20-favorites-rationale.md). The
vectors: [conformance/vectors.md](conformance/vectors.md).
