# Music Playlists on Nostr

One addressable event per playlist, at kind `32333`. It has two forms:

- **The songs form** holds the songs. It is the whole playlist, and nothing
  else holds it. A playlist that exists only on Nostr uses it.
- **The pointer form** holds no songs. It names a `musicL` RSS feed, and the
  feed is the playlist. The event is the signal that the feed is new or
  changed, and the relays that keep it are a directory of playlists.

A playlist that already has a feed uses the pointer form, so its songs have one
copy. ([why](notes/pc20-playlists-rationale.md#pointer-not-copy))

This document is rules. The reasons and the measurements are in
[the rationale](notes/pc20-playlists-rationale.md), and a rule links its own
with a `(why)`. The test vectors are stated in
[conformance/playlists.md](conformance/playlists.md) and run against your
reader:

```bash
node --test conformance/playlists.test.mjs
```

**This is a draft, and it changes.** [Changes](#changes) lists each change with
its date and its reason.

**State of play, 2026-12-20.** One app writes kind `32333`: Boost Me Bitch, on
its alpha site only and behind switches that are off on its live sites
(`boostmebitch@cf7f56c3`, branch `alpha`). It writes both forms, and
[a live pointer](#a-live-example) is on public relays. Until that day this
document used kind `30333`; a reader does not ask for that number.

## The event

Kind **`32333`**, an addressable event: the address is
`32333:<pubkey>:<d>`, and a relay keeps only the newest version of each
address.

`32333` is **self-assigned, not NIP-allocated.** On 2026-12-20 neither
`nostr-protocol/registry-of-kinds` (read at `c3fb60f`) nor any open pull request
there named it, the kind table of `nostr-protocol/nips` (at `6de9d24`) did not
list it, and six public relays returned no event of it. Relay filters are
kind-scoped, so a collision costs every query either kind's apps make. Confirm
there is still none. ([why](notes/pc20-playlists-rationale.md#kind-choice))

A pointer:

```json
{
  "kind": 32333,
  "tags": [
    ["d", "7c0e9a52-3f1d-4b8e-a6c2-91d4e0b7f315"],
    ["title", "Songs for the drive"],
    ["image", "https://example.com/feeds/playlists/7c0e9a52.jpg"],
    ["r", "https://example.com/feeds/playlists/7c0e9a52.xml"],
    ["i", "podcast:guid:5d2f8b61-0c7a-5e93-b4d1-8a6e2f0c9b37"],
    ["client", "ExampleApp"],
    ["alt", "Music playlist: Songs for the drive"]
  ],
  "content": ""
}
```

### A live example

"I hate christmas music", a 10-song playlist by ChadF, is a real pointer to test
a reader against. The event was read back from four public relays on 2026-12-20
(`relay.primal.net`, `nos.lol`, `relay.ditto.pub`, `chadf.nostr1.com`), and the
[reference reader](conformance/reference/playlists.mjs) trusts it against its
live feed.

- **Event:**
  `naddr1qvzqqqr7f5pzpauj9g9dk0aymkj7aj4x9ahhaes4nal4tcyqxe5xc68qswpvx3ugqyt8wumn8ghj7un9d3shjtnswf5k6ctv9ehx2aqqy3jkgcmzx3jnwvfdvsmnjc3dxsmnwvfdvgengwfdvs6nwcfcxs6ryetxv9nq0p0968`
- **Feed:**
  <https://www.boostmebuddy.com/feeds/playlists/edcb4e71-d79b-4771-b349-d57a8442efaf.xml>
- **Feed GUID:** `15d51822-b75a-580c-9983-611e5fdab207`

Its maker may change or delete it. The [vectors](conformance/playlists.md)
decide what a reader must do, not this event.

A songs event:

```json
{
  "kind": 32333,
  "tags": [
    ["d", "e41b6c07-9a2d-4f58-8e13-2c7d5a0f6b94"],
    ["title", "Road trip"],
    ["i", "podcast:guid:917393e3-1b1e-5cef-ace4-edaa54e1f810",
          "podcast:item:guid:cc59b81e-28a0-4e55-a457-54285c06830a"],
    ["i", "podcast:guid:bfd4d7c4-eec0-5f6b-90b0-c1eae84b2392",
          "podcast:item:guid:0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d"],
    ["client", "ExampleApp"],
    ["alt", "Music playlist: Road trip"]
  ],
  "content": ""
}
```

| tag | form | meaning |
|---|---|---|
| `["d", <id>]` | both | the playlist's address. Required |
| `["title", <text>]` | both | the playlist's name. Required, and not empty except in a tombstone |
| `["image", <https URL>]` | both | the cover. Optional |
| `["description", <text>]` | both | one paragraph. Optional |
| `["r", <https URL>]` | pointer | the `musicL` feed that is the playlist. Required in a pointer |
| `["i", "podcast:guid:<G>"]` | pointer | the feed's `<podcast:guid>` in lowercase, exactly two elements. Required in a pointer |
| `["i", "podcast:guid:<F>", "podcast:item:guid:<X>"]` | songs | one song, feed-first: the order a writer writes. Tag order is play order |
| `["i", "podcast:item:guid:<X>", "", "podcast:guid:<F>"]` | songs | the same song, item-first: read it, do not write it yet ([Songs](#songs)) |
| `["deleted", "1"]` | tombstone | this playlist is deleted ([Delete](#delete)) |
| `["client", <name>]` | both | the app that wrote it. Optional |
| `["alt", <text>]` | both | NIP-31 text for a client that does not know the kind. Optional |

A reader ignores a tag it does not know. A writer MAY add NIP-73 `k` tags; a
reader MUST NOT require them. `content` is empty.

**No payee is in the event:** no `zap` tag and no value block. A song pays its
own feed's value block, and a pointer's feed names its own.
([why](notes/pc20-playlists-rationale.md#no-payee))

### `d`

**`d` is an id the writer keeps for the playlist's life, and it carries no
meaning.** A reader never parses it. It is never a title, which changes on a
rename, and never the feed GUID, which is in the `i` tag. A feed that moves to a
new URL keeps its address: the writer sends a new version at the same `d` with
the new `r` and `i`. (Boost Me Bitch uses its database row id.)
([why](notes/pc20-playlists-rationale.md#d-is-not-the-guid))

### Songs

**One `i` tag is one song, and it names both the song's feed and its item.** An
item guid is unique only inside its feed, so the pair is the song. The tag has
two orders:

| order | tag |
|---|---|
| **feed-first** | `["i", "podcast:guid:<F>", "podcast:item:guid:<X>"]` |
| **item-first** | `["i", "podcast:item:guid:<X>", "", "podcast:guid:<F>"]` |

Playlists move from feed-first to item-first in two steps
([why](notes/pc20-playlists-rationale.md#song-order)):

1. **Now: a reader MUST read both orders,** also mixed in one list. They name the
   same song. Tell them apart by position 1: a `podcast:item:guid:` there is
   item-first, with the feed at position 3. Position 2 is then NIP-73's URL
   hint; a reader does not need it, and it may hold a URL. In either order,
   ignore anything after the last position named here. (Vector 11)
2. **Later: a writer writes item-first,** with `""` at position 2. **Until then a
   writer writes every song feed-first.** This document will say when that
   changes: after the reader of every app named here is live with both orders,
   and on Chad's word. An app that reads only feed-first shows an item-first
   playlist with songs missing, or not at all.

This order is for the kind `32333` event only: a `musicL` feed, an app's own
database and its exports stay as they are.

What is not a song:

- **A two-element `["i", "podcast:item:guid:<X>"]` is not a song.** There is no
  `medium` here and no entry above it to take a feed from, so it names nothing.
- **A two-element `["i", "podcast:guid:<F>"]` is not a song.** It is a pointer's
  feed GUID.
- **Any other `i` tag is not a song,** and a reader skips it. That includes a
  tag with one half missing or empty, in either order.

A reader keeps the songs in tag order. A song that repeats keeps its first
place, also when the two tags have different orders. (Vectors 2, 11)

## Telling the forms apart

Classify each event in this order. Every event is exactly one of these.
(Vectors 1, 2, 3)

1. **Tombstone** — it has `["deleted", "1"]`. Nothing else in it is read.
2. **Pointer** — it has an `r` tag whose value is an `https` URL. **Its song
   tags, if any, are not read:** the feed is the playlist. A reader opens it
   only through [Trust](#trust). An `r` that is not an `https` URL makes the
   event refused.
3. **Songs** — it has at least one song tag.
4. **Refused** — anything else, including an event with no `d` or no title. A
   reader does not show it.

A writer never puts song tags in a pointer.
([why](notes/pc20-playlists-rationale.md#r-wins))

## Trust

**Anyone can sign an event whose `r` names any feed.** So a reader shows a
pointer as a playlist only when the feed answers for the key that signed it:

- **The feed's channel names the event's pubkey** in a
  `<podcast:txt purpose="npub">` or `<podcast:txt purpose="nostr">` tag whose
  text is that key as an `npub`. The tag counts only at the channel level: not
  inside an `<item>`, not inside a `<podcast:liveItem>`, and never from
  `<podcast:person npub>`, which names a participant and not the feed. A feed
  may name more than one key; any one of them matches. (Vectors 5, 12)
- **The feed's `<podcast:guid>` equals the GUID of the pointer's `i` tag.**
  Compare the two without regard to case: a feed that writes its GUID in
  capitals still matches. (Vectors 6, 10)
- **The feed's `<podcast:medium>` is `musicL`,** compared exactly: `musicl` is
  not it. (Vectors 6, 10)

A trust check has three results, and a reader keeps them apart (Vector 7):

| result | when | the reader |
|---|---|---|
| trusted | the feed answered 200 and all three checks pass | shows the playlist, with the songs of the feed |
| refused | the feed answered 200 and a check fails | does not show it |
| unreadable | a timeout, a 404, a 5xx, a body that is not a feed | shows nothing new, and keeps what it last trusted |

A feed that answers **410** is deleted ([Delete](#delete)). No other status
means deleted.

When a trusted pointer and its feed disagree on the title or the cover, **the
feed wins.** A GUID that disagrees is not a disagreement to settle: the pointer
is refused. ([why](notes/pc20-playlists-rationale.md#trust))

**A GUID is a claim, not a proof.** An attacker can host a feed that names
their own key and a victim's GUID, and that pointer passes all three checks for
the attacker's feed. So a `#i` lookup can return trusted pointers from several
keys with several `r` URLs. Two GUIDs that differ only in case are one GUID
here too (Vector 10). A reader that already knows the feed URL for a GUID
uses only the pointer whose `r` is that URL. (Vector 8)

**`r` is hostile input.** It must be `https`. A server fetches it through a
fetch that refuses loopback, private, link-local and cloud-metadata addresses,
refuses a name that resolves to one, and checks every redirect again, as the
[safe feed fetch](catalog/recipes/safe-feed-fetch/) recipe does. ([why](notes/pc20-playlists-rationale.md#r-is-hostile))

## Who writes

**The key that the feed names signs the pointer.** An app sends a pointer only
for a feed it publishes, and never for another app's playlist: that app sends
its own. A feed that names no key gets no pointer, because no reader could
trust one. An app may choose to send no pointer for a feed that does name one.
([why](notes/pc20-playlists-rationale.md#who-writes))

**Write the pointer's GUID in lowercase,** whatever case the feed uses, and look
one up in lowercase. A relay matches `#i` exactly, so a GUID in capitals is a
playlist that a lowercase lookup never finds. A reader still accepts capitals in
an event it already has ([Trust](#trust)).
([why](notes/pc20-playlists-rationale.md#trust))

**Send after the feed is ready.** Store the change, drop any CDN copy of the
feed, then sign and send. A reader that fetches on the signal must get the new
feed. ([why](notes/pc20-playlists-rationale.md#send-after-feed))

**A new `created_at` is the "updated" signal.** Each change that changes the
feed sends a new version at the same address, with a `created_at` later than
the version it replaces, also when the device clock is slow. A save that
changes nothing sends nothing. There is no "updated" tag.

Publish to the author's NIP-65 write relays.

## Versions

**The newest version of an address wins:** the higher `created_at`; on a tie,
the lowest `id` (NIP-01). An older version is what the author replaced, also
when a relay sends it later or sends only it. Only events from the author of
the address count: the address includes the pubkey. (Vector 4)

**Pick the newest version first, then classify it.** A newer version that is
refused hides the older ones; it does not bring an older playlist back. A relay
keeps only the newest version, so a reader that skipped it would show what no
relay that got the update still holds. (Vector 4)

## Delete

A delete is two events:

1. **A tombstone:** a new version at the same address with `["deleted", "1"]`,
   an empty title, and no `r` and no song tags. A relay that ignores NIP-09
   still serves it, because it keeps only the newest version of the address.
2. **A NIP-09 kind `5`** from the same key with `["a", "32333:<pubkey>:<d>"]`
   and `["k", "32333"]`. The `k` tag is what lets a watcher find it
   ([How to watch](#how-to-watch)).

A reader reads a playlist as deleted when (Vector 3):

- the newest version is a tombstone; or
- a kind `5` from the author names the address and its `created_at` is at least
  that of the newest version; or
- the newest version is a pointer and its feed answers 410, also when no delete
  event arrived.

A reader that reads one playlist also asks
`{"kinds":[5], "authors":[<pubkey>], "#a":["32333:<pubkey>:<d>"]}`: a relay that
honoured the kind `5` dropped the tombstone too, and a relay that missed both
still serves the old version. ([why](notes/pc20-playlists-rationale.md#tombstone))

## How to watch

```text
first read:  {"kinds":[32333]}                      keep the newest version of each address
             page back with "until": <oldest created_at seen> until a page is empty
then:        {"kinds":[32333], "since": <last seen - 600>}
             {"kinds":[5], "#k":["32333"], "since": <last seen - 600>}
             keep both subscriptions open, or ask every 5-15 minutes
on a newer pointer:  GET the feed at r (If-None-Match), run Trust, read its remoteItems
on a kind 5:         apply it to each address its "a" tags name (Delete)
```

**A relay answers a limited number of events per query** (500 on the relays
that state it), so one `{"kinds":[32333]}` is the newest few hundred playlists,
not the directory. Page with `until`.

**Watch for the kind `5` too.** A relay that honours it drops every version of
the address, so the `32333` subscription shows nothing new, and a songs
playlist has no feed to answer 410. The kind `5` is the only signal left.

The 600-second overlap catches an event that a relay got late
([why](notes/pc20-playlists-rationale.md#watch)). An app that
wants one maker adds `authors`. A filter with `#i` for a GUID also finds a songs
event that holds a feed-first song of that feed, because that tag's first value
is its feed GUID too: **a `#i` match is not a pointer** until
[Telling the forms apart](#telling-the-forms-apart) says it is. (Vector 9) A
relay indexes an item-first song under its item instead, so a `#i` for a feed
does not find every playlist that holds a song of it.

## What it does not do

- **It holds no private playlist.** Every event is public.
- **It is not a moderation system.** What an app hides, features or bans is its
  own business.
- **It does not size the songs form.** A songs event is limited by what relays
  and signers accept; see [the rationale](notes/pc20-playlists-rationale.md#size).
  A pointer has no songs, so a playlist of any length has one.
- **It does not replace podping.** Podping tells the RSS world that a feed
  changed. This event tells Nostr apps. An app may send both from one save.

## Changes

Newest first. A change to a rule gets a line here, with its reason.

- **2026-12-21: a song tag may name the item first, and every reader reads both
  orders.** Item-first is NIP-73's own layout, the identifier and then its URL
  hint, so a general Nostr reader sees the song and not its album, and a relay
  can find the playlists that hold a song. Chad chose the same order for the
  favorites list. **No writer changes yet:** each app reads both orders first,
  and a later line here says when to write the new one. Only the Nostr event
  changes, not the `musicL` feeds. ([why](notes/pc20-playlists-rationale.md#song-order))
- **2026-12-21: the [reference reader](conformance/reference/playlists.mjs) is
  repaired.** No rule changed. It read text inside an XML comment or a CDATA
  section as tags, so it could trust a key that the feed's channel does not
  name. If you copied it before this date, copy it again. (Vector 12)
- **2026-12-20: a live example, and the first writer.** No rule changed. An
  implementer had only made-up events to read; now there is
  [a real pointer](#a-live-example) on public relays, with a feed that answers
  for its key.
- **2026-12-20: the kind is `32333`, not `30333`.** An open pull request in the
  kind registry has claimed `30333` for another use since April 2026, and
  unrelated apps already publish events at it, so a search for playlists
  returned almost none. Nothing else in the format changed.
  ([why](notes/pc20-playlists-rationale.md#kind-choice))
- **2026-12-18: first version,** at kind `30333`, with the songs form, the
  pointer form and the trust rule.
