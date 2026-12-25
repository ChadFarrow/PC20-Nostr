# Why the playlist format is the way it is

Companion to [pc20-playlists.md](../pc20-playlists.md). **Nothing here is
normative.** The spec states rules; this file records why each one exists, what
was measured, and what was considered and rejected. An implementation written
against this file alone will not interoperate.

Every section is anchored so the spec can link to it.

**Sources, read 2026-12-16.** `boostmebitch` at `4aad7eed` (branch `ui-batch`)
and `2e333c04` (`main`): the design
`docs/superpowers/specs/2026-12-14-nostr-only-playlists-design.md`, the event
module `lib/nostr/playlist-event.ts`, and the feed writer
`lib/community/feed-doc.ts`. Chad's answers to the nine questions of the plan
"playlist directory and the Nostr update signal", 2026-12-16. No app wrote the
pointer form then, so nothing below was measured on a pointer in production.
**Since 2026-12-20** Boost Me Bitch writes it on its alpha site
(`boostmebitch@b100184f`), and one event, the spec's
[live example](../pc20-playlists.md#a-live-example), was read back from four
relays and is trusted against its feed. That is one maker and one playlist, not
a measurement of the format at any scale.

---

## A pointer, not a copy
<a id="pointer-not-copy"></a>

This format began, at kind `30333`, as a Nostr-only playlist: one signed event
that is the whole playlist, with no server and no feed (Boost Me Bitch design,
2026-12-14). Then the same design added a "Nostr copy" of every RSS playlist
that an account saves: every song as an `i` tag, plus an `r` tag naming the
feed. That copy ran on Boost Me Bitch's alpha site only, behind
`NEXT_PUBLIC_NOSTR_PLAYLISTS`, until the pointer replaced it there on 2026-12-20.
A copy that is still on a relay has an `r` tag and no feed-GUID `i` tag, so a
reader takes it as a pointer and refuses it until its maker saves again.

The copy has three costs:

- **Two copies of the songs.** The feed and the event can disagree, and a reader
  cannot tell which one is current.
- **No event for a long playlist.** The copy stops at a byte budget of about 300
  songs ([Size](#size)), and Chad's own playlists run to 1,000–2,100 songs. Those
  playlists sent no signal at all.
- **A signal that is mostly payload.** Each save re-sent every song to every
  relay to say one thing: this feed changed.

Three ways were weighed on 2026-12-16:

| | A. Keep the copy | B. A pointer form of the same kind | C. A second kind for pointers |
|---|---|---|---|
| An RSS playlist's event | every song, plus `r` | `r`, the GUID, the title, the cover | a new kind with the same |
| Copies of the songs | two | one | one |
| A playlist past ~300 songs | no event | an event | an event |
| Filter for every playlist | one kind | one kind | two kinds |

Chad chose B (question 1). A was the "two copies" problem. C made every app
watch two kinds for one thing, and a playlist that moved from Nostr-only to RSS
would change kind and therefore address.

## The kind number
<a id="kind-choice"></a>

**`32333` since 2026-12-20; `30333` before that.** Chad first chose `30333`
(question 6; first named 2026-12-14), because it sits beside `10333`, the
favorites list. It was absent from `nostr-protocol/registry-of-kinds` on
2026-12-14 and 2026-12-16, and this spec called it free. That check was too
small, in two ways:

- **The registry file is not the whole registry.** An open pull request there,
  [#3](https://github.com/nostr-protocol/registry-of-kinds/pull/3), has asked
  for `30333` as "Agent Heartbeat" since 2026-04-14.
- **Nobody had asked the relays.** On 2026-12-20, relay.primal.net and nos.lol
  returned 633 different `30333` events between them, from several unrelated
  apps. One was a playlist. So `{"kinds":[30333]}` is not a directory of
  playlists: a reader pages through everyone else's events to find them.

Chad chose `32333` on 2026-12-20. It keeps the `333` ending. The registry file,
its open pull requests and the NIPs kind table did not name it, and it had no
event on relay.primal.net, nos.lol, relay.damus.io, relay.ditto.pub, nostr.wine
or chadf.nostr1.com. An app that registered nothing can still use it on a relay
that was not read. `34140`, next to the registered "Music Playlist", was as
clean; Chad preferred the pattern. A registry pull request for `32333` is Chad's
step.

The change was cheap because no live site wrote `30333`. An event at the old
number is at another address, so a new version at `32333` does not replace it:
an app that wrote one deletes it with a kind `5` that names the `30333` address.

Kind `34139` is registered as "Music Playlist", and it was the obvious
alternative. It was not used, because its tracks are `a` tags that point at
kind `36787` track events, and most RSS songs have no such event. The Boost Me
Bitch design (`4aad7eed`) records that one `34139` reader, zaptrax, takes
tracks from `a` tags only (`parseNostrMusicPlaylist`), so a `34139` with `i`
tags would show there as a playlist of 0 tracks. That design read zaptrax's
code and did not run it, and this repo did not re-read it. A new
kind shows another app nothing rather than a broken playlist.

## The order inside a song tag
<a id="song-order"></a>

Until 2026-12-21 a song had one form, the feed-first item entry of the favorites
list. On that day Chad chose item-first for playlists, as he had for favorites
two days before
([PR 59](https://github.com/ChadFarrow/PC20-Nostr/pull/59), not merged then).
The tag is the same in both formats, so one parser reads both.

**Why item-first.** NIP-73 puts an identifier at position 1 and its URL hint at
position 2. Feed-first puts the item where that hint belongs, which costs two
things:

- **A general NIP-73 reader resolves position 1,** so it shows the album where
  the playlist holds one song of it.
- **A relay indexes position 1 only.** Feed-first answers "which playlists hold
  something from this album" and cannot answer "which playlists hold this song".
  Item-first is the reverse. A playlist is a list of songs, so the second
  question is the useful one.

The feed stays in the tag, at position 3, because an item guid is unique only
inside its feed. NIP-73 defines no position 3; a reader that knows only NIP-73
ignores it. Position 2 is `""` because an app looks the song up by its guids, and
a URL there goes stale.

**Why readers go first.** An app that reads only feed-first sees no song in an
item-first event, so it refuses the playlist; in a mixed list it drops some songs
and says nothing. No order of writing avoids that, only the order of shipping.
At `boostmebitch@393d505f` (branch `ui-batch`, read 2026-12-21), the one app
that writes this kind, the code that opens a playlist (`songFromTag`) reads both
orders, and the code that classifies an event (`classifyPlaylist`) reads
feed-first only: it passes every vector but 11. Moving is cheap now, because no
live site writes the songs form.

**Why only the event.** Chad limited the new order to the Nostr event the same
day. A `musicL` feed names a song with the two attributes of
`<podcast:remoteItem>`, and attributes have names and no order. An app's
database and its exports are its own.

The change is about 3 bytes a song (the `""`), so the [size](#size) limits stand.

## No payee in the event
<a id="no-payee"></a>

"No `<podcast:value>`, ever" (Chad, 2026-11-15) covers the playlists that Boost
Me Bitch hosts: a playlist maker gets no cut. A song pays its own feed's value
block. A pointer adds nothing here: the feed it names carries its own value
block, or none.

## `d` is not the GUID
<a id="d-is-not-the-guid"></a>

Chad chose the database row id for `d` (question 3), and the feed GUID goes in
the `i` tag. A playlist that lives only on Nostr has no feed, so it has no feed
GUID to use; an id that the writer keeps works for both forms. And one playlist
keeps one address for life, whatever happens to its feed.

An earlier revision of this note gave another reason, and it was wrong: that no
row stores Boost Me Bitch's feed GUID, so a feed that moved would get a new one.
The GUID is a UUIDv5 of the feed URL when the playlist is made, and then the row
keeps it (`podcast_guid text not null unique` in `scripts/community-schema.sql`
at `2e333c04`), so a move does not change it there. The risk is real only for an
app that computes the GUID from the URL each time: with `d` = the GUID, its
moved feed would get a second address, and the old one would keep a live pointer
to a dead URL.

The spec states this app-neutrally: `d` is an id that the writer keeps, and a
reader never parses it. Another app may use any stable id.

## `r` wins over song tags
<a id="r-wins"></a>

The alpha copy carries `r` and every song. A reader that read its songs would
show a list that may be older than the feed it points at, and the
spec's rule is that the feed wins. So an event with `r` is a pointer, whatever
else it holds, and its song tags are not read. An alpha copy has no
`["i", "podcast:guid:<G>"]` tag, so it fails [trust](#trust) and no reader
shows it. That costs nothing outside alpha. Most of those copies are at the old
kind `30333`, so a reader of `32333` does not get them
([The kind number](#kind-choice)); alpha wrote some at `32333` for a few hours
on 2026-12-20, and a reader refuses those. The rule stays for any writer that
sends both.

A tombstone is checked first, before `r`, so that a delete that still carries
an old `r` or old songs is a delete.

## Trust
<a id="trust"></a>

**Anyone can sign an event whose `r` names any feed.** Without a check, a
stranger could put any playlist in every reader's directory under their own
name, or point a familiar title at their own feed.

The check uses what the feed says about itself. Boost Me Bitch's playlist feeds
name their maker in a channel-level `<podcast:txt purpose="npub">`
(`lib/community/feed-doc.ts`). Two spellings of that purpose are live: Podhome
writes `npub` and other hosts write `nostr`, so a reader that takes one spelling
misses real feeds (Boost Me Bitch `docs/feeds.md`).

Where the key is read matters:

- **The channel only.** A `<podcast:liveItem>` in the channel header carries its
  own `<podcast:txt>`; read as the feed's, one broadcast's guest becomes the
  playlist's owner. An `<item>`'s tag speaks for that item.
- **Never `<podcast:person npub>`.** A person tag names a participant. A
  playlist that features an artist is not the artist's playlist.

**The GUID check.** The key check alone does not stop this: an attacker signs a
pointer whose `r` is the attacker's own feed, which names the attacker's key,
and whose `i` is a victim's playlist GUID. The key matches. Requiring the feed's
`<podcast:guid>` to equal the `i` GUID stops the lazy form. It does not stop an
attacker whose feed also claims the victim's GUID: a feed's GUID is whatever
the feed says. So the spec says what that leaves: a GUID lookup can return
several trusted pointers, and a reader that already knows the feed URL for the
GUID uses only the pointer at that URL.

**The GUID compares case-blind, the medium exactly** (Chad, 2026-12-16). A
`<podcast:guid>` is a UUID, and the case of its hex digits carries no meaning;
a tool may write it in capitals. An exact compare would refuse a maker's own
pointer, and, worse, would let two spellings of one GUID pass as two playlists.
`musicL` is a fixed word of the podcast namespace, so it has one spelling.

A relay does not share this rule: it matches a `#i` filter exactly. A lookup for
the lowercase GUID does not return a pointer whose `i` tag holds capitals, and
the reader never gets to compare it. So the writer puts the GUID in lowercase
(Chad, 2026-12-16), and one spelling finds every conforming pointer. The feed
itself does not have to change. The reader's case-blind compare stays, for a
feed in capitals and for a writer that missed the rule.

**The medium check.** `32333` is a music playlist. Without the check, any
trusted pointer could list an album or a podcast as a playlist.

**Three results, not two.** A reader that files a timeout or a 503 as "refused"
or "deleted" drops a real playlist from its directory each time a host
restarts. So "unreadable" keeps what the reader last trusted, and only a 410 is
a delete: Boost Me Bitch answers 410 for a deleted community playlist.

**The feed wins** on the title and the cover; on the GUID, a mismatch refuses
the pointer. The event's copies of
those are for a reader that lists playlists before it fetches any feed.

## `r` is hostile input
<a id="r-is-hostile"></a>

A pointer is signed by anyone, and its `r` makes a reader's server send a GET.
A plain `fetch` of it can reach the reader's own network. This repo learned the
cost once: an image-proxy recipe claimed to refuse private addresses and had
three bypasses — redirects followed unchecked, `::ffff:` hosts, and hostnames
never resolved — and was withdrawn. The [safe feed
fetch](../catalog/recipes/safe-feed-fetch/) recipe is the one to copy.

## Send after the feed is ready
<a id="send-after-feed"></a>

A reader that sees a new pointer fetches the feed at once. If the event leaves
before the feed is stored, or while a CDN still serves the old feed, the reader
gets the old feed — and with `If-None-Match` it may keep it until the next
signal. Boost Me Bitch's podping already runs in this order: save the row, drop
the CDN copy, then send.

## The tombstone
<a id="tombstone"></a>

NIP-09 is a request, and some relays ignore it. A relay keeps only the newest
version of an address, so a tombstone version replaces the live one even on a
relay that ignores kind `5`. A relay that honours the kind `5` drops the
tombstone too, which is why a reader also asks for the kind `5` by `#a`. A relay
that missed both still serves the old version, and the reader that asked the
other relays still reads it as deleted.

For a pointer, the feed itself is a third signal: a 410 says deleted when both
events were lost.

## Size
<a id="size"></a>

Only the songs form has a size problem. Measured in the Boost Me Bitch design on
2026-12-14 (events built and computed locally; nothing signed or sent):

- strfry's default `maxEventSize` is 65,536 bytes, with `maxNumTags` 2000. A
  playlist past about 1,990 songs fails on a default strfry by tag count alone.
- A NIP-46 bunker gets the event inside a kind `24133` request, NIP-44 padded
  and then base64 encoded. On a signer relay with strfry's default cap, the
  largest playlist a bunker can sign is about 310 songs.
- So Boost Me Bitch refuses a songs event over 37,000 bytes of unsigned JSON,
  about 300 songs with normal guids.

A pointer is a few hundred bytes whatever the playlist holds, which is one more
reason the pointer form exists.

## Who writes
<a id="who-writes"></a>

Chad, 2026-12-16 (question 2): the maker's key signs, for account playlists
only, and guest playlists stay RSS only and send no pointer. A Boost Me Bitch
guest playlist's feed does name a key — the random key the guest's browser made
— so a guest pointer would pass trust. Sending none is Boost Me Bitch's choice
("Keep rss only", Chad, 2026-12-14), not a rule of the format: the guest key
lives in one browser, and if it is lost nobody could delete the event.

## How to watch
<a id="watch"></a>

The relay limit is from the Boost Me Bitch design (2026-12-14): `max_limit` is
500 on every relay that states it (damus, primal, fountain, basspistol,
purplepag.es, powr), so an unpaged read is the newest few hundred playlists.

NIP-09 says a deletion request SHOULD carry a `k` tag for each kind it deletes.
The spec makes it required for `32333`, because a watcher can only ask for kind
`5` by `#k` without first knowing every address: a relay that honours the
request drops every version, and nothing else arrives.

The `since` overlap of 600 seconds catches an event that a relay received late,
or whose `created_at` is a little behind. `If-None-Match` makes the fetch on
each signal cheap when the feed did not change.
