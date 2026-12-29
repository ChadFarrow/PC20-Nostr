# Podcast Clips on Nostr

One addressable event per clip, at kind `35333`. A clip is a start time, an end
time and a title on a podcast episode. The event names the episode by its
Podcasting 2.0 GUIDs and holds no audio: a player plays the episode's own file
from the start to the end.

The event is **saved data, not a post.** It shows in no timeline. When the maker
changes the clip, a new version replaces the old one.
([why](notes/pc20-clips-rationale.md#not-a-post))

**The post is a second event, [the clip note](#the-clip-note):** a normal kind `1`
comment on the episode, in the clip format of the Hopp app. An app can read or
write either one without the other.
([why](notes/pc20-clips-rationale.md#why-a-note-too))

This document is rules. The reasons are in
[the rationale](notes/pc20-clips-rationale.md), and a rule links its own with a
`(why)`.

**This is a draft for review, and it changes.** [Changes](#changes) lists each
change with its date and its reason.

**State of play, 2026-12-29.** Boost Me Bitch can write both events, on its alpha
site only, and reads clip notes there. Hopp writes and reads clip notes.

## The event

Kind **`35333`**, an addressable event: the address is
`35333:<pubkey>:<d>`, and a relay keeps only the newest version of each
address.

`35333` is **self-assigned, not NIP-allocated.** On 2026-12-20 neither
`nostr-protocol/registry-of-kinds` (read at `c3fb60f`) nor any open pull request
there named it, and 15 public relays returned no event of it. Confirm there is
still none before you depend on it.
([why](notes/pc20-clips-rationale.md#kind-choice))

**The kind alone does not make an event a clip; its tags do.** Nothing
stops another app from using the number too. A reader asks for the kind together with
`"#k":["podcast:item:guid"]`, and then applies
[What a reader refuses](#what-a-reader-refuses) to each event.

```json
{
  "kind": 35333,
  "created_at": 1766257200,
  "content": "",
  "tags": [
    ["d", "a1b2c3d4e5"],
    ["title", "Why the feed is the source"],
    ["i", "podcast:item:guid:d98d189b-dc7b-45b1-8720-d4b98690f31f"],
    ["i", "podcast:guid:c90e609a-df1e-596a-bd5e-57bcc8aad6cc"],
    ["k", "podcast:item:guid"],
    ["k", "podcast:guid"],
    ["start", "754.5"],
    ["end", "812"],
    ["r", "https://example.com/clip/a1b2c3d4e5"],
    ["published_at", "1766250000"],
    ["client", "ExampleApp"],
    ["alt", "Podcast clip: Why the feed is the source, 12:34 to 13:32 of Episode 146, Example Show"]
  ]
}
```

| tag | meaning |
|---|---|
| `["d", <id>]` | the clip's address. Required |
| `["title", <text>]` | the clip's name, one line. Required, and not empty except in a tombstone |
| `["i", "podcast:item:guid:<X>"]` | the episode. Required, exactly one |
| `["i", "podcast:guid:<F>"]` | the feed that the episode is in. Required, exactly one |
| `["start", <seconds>]` | where the clip starts in the episode. Required |
| `["end", <seconds>]` | where the clip ends in the episode. Required |
| `["k", "podcast:item:guid"]`, `["k", "podcast:guid"]` | the NIP-73 kinds of the two `i` tags. A writer MUST add both, also to a tombstone: a reader's query asks for them |
| `["r", <https URL>]` | the clip's page for people. Optional |
| `["published_at", <unix seconds>]` | when the clip was first made. Optional |
| `["deleted", "1"]` | this clip is deleted ([Delete](#delete)) |
| `["client", <name>]` | the app that wrote the event. Optional |
| `["alt", <text>]` | NIP-31 text for a client that does not know the kind. Optional |

A reader ignores a tag it does not know. `content` is empty.

**The signer is the maker.** The event's `pubkey` is who made the clip, and no
tag repeats it. A reader gets the name from that key's own kind `0`.
([why](notes/pc20-clips-rationale.md#maker))

### `d`

`d` is an id the writer keeps for the clip's life, and a reader never parses it.
A writer MUST NOT use one `d` for two clips. Because `d` and `pubkey` are both
in the address, an app that also has a public page for that id ties the maker's
key to the page ([What a delete cannot do](#what-a-delete-cannot-do)).

### The episode

**The two `i` tags together are the episode:** an item GUID is unique only
inside its feed.

- **One identifier in each `i` tag, at position 1.** A relay indexes position 1
  only, so this form answers `#i` for the episode and for the show. It is not
  the form of kinds `10333` and `32333`, which put the item at position 2.
  ([why](notes/pc20-clips-rationale.md#two-i-tags))
- **The feed is the one that the episode lives in,** never a playlist or another
  list where the listener found it.
- **The item GUID is sent byte for byte.** It can be a URL or any other text. A
  GUID too long to send means no event: a shortened one names another episode.
- **The feed GUID is sent in lowercase.** A relay matches `#i` exactly.
- A reader ignores anything after position 1. A writer puts no page link there:
  the only link is in `r`, so a link that moves changes one tag.

### The times

`start` and `end` are seconds from the start of the episode's file, written as
digits with an optional fraction (`754`, `754.5`). No sign, no exponent, no
`12:34`.

- `end` is later than `start`.
- A writer SHOULD keep a clip to 300 seconds or less. A reader MAY refuse a
  longer one.
- A player starts at `start` and stops at `end`.

([why](notes/pc20-clips-rationale.md#times))

**The audio is the episode's own `<enclosure>`,** found by the two GUIDs in the
feed or in an index such as Podcast Index. The event carries no audio address.
A file with inserted ads can have another length today than on the day of the
clip, and then the clip starts in the wrong place.
([why](notes/pc20-clips-rationale.md#no-audio-address))

### The link

`r` is the clip's page on the app that made it. It is for people, and it is
**not the clip's identity:** the episode and the times are. It can change or
stop to answer, and the clip is still complete without it. The newest version
has the current link.

`r` is text that a stranger signed. Show it as a link only when it is `https`.
A server that fetches it uses a fetch that refuses private addresses, as the
[safe feed fetch](catalog/recipes/safe-feed-fetch/) recipe does.

## A clip is not a boost

A clip moves no money. The event MUST NOT carry an `amount`, a `zap` tag, a `t`
tag of `boost`, `boostagram` or `value4value`, or a quoted zap receipt. An app
that counts boosts does not count a clip.
([why](notes/pc20-clips-rationale.md#not-a-boost))

To pay a clip's show, read the `<podcast:value>` of the episode's own feed.

## What a reader refuses

Pick the newest version of the address first, then classify it, in this order:

1. **Deleted** — it has `["deleted", "1"]` and a `k` tag of
   `podcast:item:guid`. Nothing else in it is read.
2. **Refused** — no `d`, no title, not exactly one item GUID and one feed GUID,
   or times that break [the rules](#the-times). It is a broken clip or another
   app's event, and a reader does not show it.
3. **A clip** — anything else.

**Anyone can sign a clip of any show.** The event proves who made the clip. It
does not prove that the show agrees, or that the episode exists. A reader that
finds no such episode in that feed shows no clip. The title is a stranger's
text: show it as text, never as HTML.

## Who writes

- **The maker's own key signs,** and only when the person asked for this clip to
  go to Nostr. No app sends old clips in bulk, or a clip as a side effect of
  another action.
- **A maker who hides their name gets no event,** and an app does not sign one
  with its own key in their place.
  ([why](notes/pc20-clips-rationale.md#maker))
- Publish to the maker's NIP-65 write relays.
- A change sends a new version at the same address, with a `created_at` later
  than the version it replaces, also when the device clock is slow.
  `published_at` stays.

## The clip note

A clip note is a **kind `1` note under the episode** that names a stretch of it.
It follows [Hopp's clip format, version 1](https://gitlab.com/nodesignal/hopp/-/blob/main/docs/clip-format.md),
which is the source for its rules. This section says only what stands beside it.

```json
{
  "kind": 1,
  "created_at": 1766257200,
  "content": "Why the feed is the source\n\nClip from Example Show: Episode 146\n12:34 to 13:32\nhttps://example.com/clip/a1b2c3d4e5",
  "tags": [
    ["i", "podcast:guid:c90e609a-df1e-596a-bd5e-57bcc8aad6cc"],
    ["k", "podcast:guid"],
    ["i", "podcast:item:guid:d98d189b-dc7b-45b1-8720-d4b98690f31f"],
    ["k", "podcast:item:guid"],
    ["clip", "754.5", "57.5"],
    ["q", "35333:79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798:a1b2c3d4e5"],
    ["k", "35333"],
    ["r", "https://example.com/clip/a1b2c3d4e5"],
    ["client", "ExampleApp"]
  ]
}
```

- **`["clip", <start>, <duration>]`, exactly one,** in seconds with at most three
  decimals. The second number is a length, not an end: the saved clip has `end`.
- **The `q` tag names the saved clip,** when there is one, with
  `["k", "35333"]` beside it. A reader that knows neither loses nothing.
- **A note is signed for good.** One clip gets one note. A change to the clip
  sends a new version of the saved clip, and never a second note. A writer that
  cannot tell whether its note is out does not post one.
- **The content is for people,** and it says everything by itself: the title, the
  times, and the page's link alone on the last line. A reader MUST NOT take the
  times from it.
- **The clip itself MAY be in the note, as a video.** Then the address of an MP4 is
  alone on the last line, below the page's link and an empty line, and one `imeta`
  tag ([NIP-92](https://github.com/nostr-protocol/nips/blob/master/92.md)) describes it: `url`, `m`, `x`, `size`, `dim`, `duration`. It is the
  whole clip: a writer that cannot make or upload all of it posts the link only. A
  reader that shows the clip with a player of its own MAY leave the file's address out of the text.
  ([why](notes/pc20-clips-rationale.md#why-a-video-too))
- **Somebody who posts a clip that is not theirs** sends the same note with no `q` and
  no `["k", "35333"]`: the saved clip is not theirs to name.
- **No payment mark,** as for [the saved clip](#a-clip-is-not-a-boost).
- **A note with no `clip` tag, with two, or with a number that is not plain
  decimal digits is an ordinary comment.** So is one with no show or with two
  episodes, for a reader that looks episodes up by both GUIDs.
- **A reader plays it only as a clip of the show it names.** Notes of an episode are
  found by the item GUID alone, and two feeds can carry the same one. Before it
  plays a note from an episode's page, a reader MUST compare the note's
  `podcast:guid` with that show, without regard to case.
- A reader MAY refuse a stretch by its length. Hopp plays 3 seconds to 5 minutes,
  so a writer keeps the content complete for a clip outside that.

An app asks the person before the first post, in words that say it is public and
stands under the episode. A yes to saved data is not a yes to a post.

To delete, sign one kind `5` for both: the `a` and `k` tags of
[Delete](#delete), and `["e", <note id>]` with `["k", "1"]`.

```text
notes of one episode:  {"kinds":[1], "#i":["podcast:item:guid:<X>"]}
a maker's own notes:   {"kinds":[1], "authors":[<pubkey>], "#k":["35333"]}
```

## Versions

**The newest version of an address wins:** the higher `created_at`; on a tie,
the lowest `id` (NIP-01). A newer version that is refused hides the older ones;
it does not bring an older clip back.

## Delete

A delete is two events, as for
[playlists](pc20-playlists.md#delete):

1. **A tombstone:** a new version at the same address with `["deleted", "1"]`,
   an empty title, the two `k` tags, and no episode, times or link. A relay that
   ignores NIP-09 still serves it in place of the clip.
2. **A NIP-09 kind `5`** from the same key, not older than the tombstone, with
   `["a", "35333:<pubkey>:<d>"]` and `["k", "35333"]`.

```json
[
  {
    "kind": 35333,
    "created_at": 1766260800,
    "content": "",
    "tags": [
      ["d", "a1b2c3d4e5"],
      ["title", ""],
      ["deleted", "1"],
      ["k", "podcast:item:guid"],
      ["k", "podcast:guid"],
      ["client", "ExampleApp"],
      ["alt", "Deleted podcast clip"]
    ]
  },
  {
    "kind": 5,
    "created_at": 1766260800,
    "content": "",
    "tags": [
      ["a", "35333:79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798:a1b2c3d4e5"],
      ["k", "35333"]
    ]
  }
]
```

A clip is deleted when its newest version is a tombstone, or when a kind `5`
from its author names the address and is at least as new as the newest version.

### What a delete cannot do

A delete is a request. A relay or an app that kept a copy can still show it, and
both delete events name the maker's key and the `d`. So a maker who hides their
name after a save is not fully hidden again. An app says this before the first
save, not after it.

## How to read

```text
every clip:       {"kinds":[35333], "#k":["podcast:item:guid"]}
of one episode:   {"kinds":[35333], "#i":["podcast:item:guid:<X>"]}
of one show:      {"kinds":[35333], "#i":["podcast:guid:<F>"]}
of one maker:     {"kinds":[35333], "authors":[<pubkey>]}
deletes:          {"kinds":[5], "#k":["35333"], "since": <last seen - 600>}
```

Keep the newest version of each address. A relay answers a limited number of
events per query, so page back with `until`. Watch the kind `5` too: a relay
that honours it drops the tombstone, and nothing else arrives.

An episode query can return another show's clip when two feeds use the same item
GUID. Check the `podcast:guid` before you show one.

To show a clip, a reader needs its own copy of three things: the episode's title
and its audio address, from the feed or an index by the two GUIDs, and the
maker's kind `0`.

## Test data

Behaviors to pin in a reader, with the events above:

1. The first example is a clip of 57.5 seconds.
2. The same event with the two `i` tags in the other order is the same clip.
3. A version with a later `created_at` and other times replaces it, also when
   the old version arrives last.
4. The tombstone deletes it. So does the kind `5` alone.
5. A kind `5` from another key deletes nothing.
6. `end` of `754.5` or less, `start` of `12:34`, `-1` or `1e3`, a missing item
   GUID and a second item GUID are each refused.
7. An event of this kind with a `d` and a title but no podcast `i` tags is not a
   clip and not an error: another app can use the number.
8. An `r` of `javascript:alert(1)` makes no link, and the clip still shows.
9. No boost total, count or leaderboard changes when a clip arrives.
10. The [clip note](#the-clip-note) example plays from 754.5 to 812.
11. The same note with a second `clip` tag, or with a duration of `0`, `1e2` or
    `-5`, is an ordinary comment.
12. The same note, read on the page of an episode of another feed with the same
    item GUID, does not play there.

## Changes

Newest first. A change to a rule gets a line here, with its reason.

- **2026-12-29: a clip note may hold the clip as a video,** because a video plays in
  every feed and a link does not. A note with a link only is as valid as before.
- **2026-12-27: the clip note is added,** a kind `1` note in Hopp's format beside
  the saved clip, because a clip should stand under its episode as a boost does.
  Nothing in the saved clip changed.
- **2026-12-20: first version,** a draft for review.
