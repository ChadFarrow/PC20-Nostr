# The 12 playlist vectors

Behaviors a conforming reader of kind `32333` must pin, stated so they can be
written against any test runner. They are executable in
[`playlists.test.mjs`](playlists.test.mjs):

```bash
node --test conformance/playlists.test.mjs
```

The rules they pin are in [`../pc20-playlists.md`](../pc20-playlists.md); the
reasons are in
[`../notes/pc20-playlists-rationale.md`](../notes/pc20-playlists-rationale.md).
They are numbered apart from the 35 favorites vectors in
[`vectors.md`](vectors.md): playlist vector 5 is not favorites vector 5.

**They test a reader only.** A writer's rules — send after the feed is ready, a
later `created_at`, nothing on a save that changes nothing — are about what an
app does in time, and a pure function cannot observe them. The lowercase GUID in
a pointer's `i` tag is a writer's rule too, and no function here writes an event.
Test those in your app, against a local relay, with throwaway keys.

## Point it at your reader

```bash
PC20_PLAYLISTS_ADAPTER=./scripts/playlists-adapter.mjs \
  node --test ../PC20-Nostr/conformance/playlists.test.mjs
```

Your module exports the five functions in
[`playlists-adapter.d.ts`](playlists-adapter.d.ts). All five are pure: a feed
reaches `trust` as `{status, body}` that your test fetched, or `null` for a
fetch that never answered. Without the variable, the suite runs against
[`reference/playlists.mjs`](reference/playlists.mjs), which is authored, not
extracted: no app runs it.

## The vectors

**1. A pointer holds no songs: the feed is the playlist.** An event with an
`https` `r` tag is a pointer, and its songs are the feed's. Pin that an event
with `r` AND song tags — the full copy that one app writes on its alpha site —
is a pointer whose song tags are not read, so a reader never shows a stale
half-list beside the feed; that copy has no feed GUID tag, so trust refuses it.
An `r` that is not `https` is refused, and a two-element
`["i", "podcast:guid:<G>"]` is never a song.

**2. A songs event: the pair is the song, and tag order is play order.**
`["i", "podcast:guid:<F>", "podcast:item:guid:<X>"]` is a song; anything after
position 2 is ignored, so a longer tag is still that song. (Vector 11 has the
other order.) A two-element item tag is not a song (there is no entry
above it to take a feed from), a feed GUID tag is not a song, and a song that
repeats keeps its first place. An event with no title, no `d`, or no song is
refused.

**3. A tombstone, a kind 5 and a 410 each read as deleted.** `["deleted", "1"]`
is read before anything else in the event. A kind `5` deletes the address only
when it is from the author, names that exact address, and is at least as new as
the newest version. A pointer whose feed answers 410 is deleted with no delete
event at all.

**4. The newest version wins.** The higher `created_at`; on a tie, the lowest
`id`; and arrival order never matters, so an old version that a slow relay sends
last does not replace the new one. A newer tombstone beats a live version. A
newer version that is refused still hides the older one: pick the newest, then
classify. The same `d` under another key is another address.

**5. A pointer from the wrong key is refused.** The feed's channel must name
the event's pubkey in `<podcast:txt purpose="npub">` or `purpose="nostr"`. Pin
each place that does NOT count: `<podcast:person npub>`, a `<podcast:txt>`
inside a `<podcast:liveItem>` or an `<item>`, and a `<podcast:txt>` with another
purpose. A feed that names no key trusts no pointer. A feed may name several
keys, and any one matches.

**6. A pointer must name its own feed: GUID and medium.** The feed's
`<podcast:guid>` must equal the pointer's `i` GUID, and its medium must be
`musicL`. A pointer with no `i` tag is refused.

**7. Unreadable is not refused, and neither is deleted.** A timeout, a 404, a
5xx and a 200 that is not a feed are "unreadable": the reader keeps what it last
trusted. Only a 410 is a delete. A reader that files a 503 as deleted drops a
playlist from its directory every time a host restarts.

**8. A GUID is a claim.** Two keys can each pass trust for their own feed while
both name one GUID. A reader that already knows the feed URL for that GUID takes
only the pointer whose `r` is that URL.

**9. A `#i` match is not a pointer.** A feed-first song tag's first value is its feed's
GUID, so `{"#i":["podcast:guid:<G>"]}` on a relay also returns a songs event that
holds a song of feed `G`. That event names no playlist `G`.

**10. GUID case does not matter, medium case does.** A pointer and a feed that
spell one GUID in different cases match, whichever of the two has the capitals,
and a GUID lookup finds the pointer in either spelling. A different GUID is
still refused. `musicl` and `MUSICL` are not `musicL`.

**11. A song reads the same in both orders.** Feed-first
`["i", "podcast:guid:<F>", "podcast:item:guid:<X>"]` and item-first
`["i", "podcast:item:guid:<X>", "", "podcast:guid:<F>"]` name one song. Pin a list
in each order and a list that mixes them: all three are the same playlist, in tag
order. A song that repeats in the other order keeps its first place, once. A URL
at position 2 of an item-first tag changes nothing. A tag with a missing or empty
half is not a song in either order, and it never takes a feed from the tag above
it.

**12. Text in a comment or a CDATA section is not a tag.** A feed's description
may quote a `<podcast:txt>`, and a comment may hold an old one; neither names the
feed's key. A `</podcast:liveItem>` inside a live item's CDATA or comment does not
end it, and a live item that never closes takes the rest of the channel with it.
The other way round, a description that mentions `<item>` does not end the
channel, and a GUID or an npub written as CDATA still counts.

## What each vector catches

| # | What it catches |
|---|---|
| 1 | A full copy's song tags shown beside, or instead of, the feed it points at |
| 2 | A song keyed on the item guid alone; a legacy two-element tag given a feed nobody named |
| 3 | A tombstone read as a playlist; a kind 5 from anyone, for any address, or one second too strict |
| 4 | The last event to arrive treated as the newest; a broken newer version skipped, so the old playlist comes back |
| 5 | Anyone's pointer accepted for anyone's feed; a participant's npub read as the feed's owner |
| 6 | A pointer that names a victim's GUID beside the attacker's own feed; an album listed as a playlist |
| 7 | A host outage or a 404 read as a delete |
| 8 | A GUID lookup that shows whichever trusted pointer came first |
| 9 | A songs event listed as a playlist because a relay matched its `#i` |
| 10 | A maker's own pointer refused because one tool wrote the GUID in capitals; a medium check loosened along with the GUID check |
| 11 | A playlist refused, or shown with songs missing, because another app wrote the item first; one song shown twice in two orders |
| 12 | A live item's guest, or an npub in a show description, read as the feed's owner; a maker's own feed refused for the words in its description |

## The suite is mutation-tested

Each row below was applied to the reference on 2026-12-16, or on 2026-12-21 for
the rows that name vector 11 or 12, and the suite was run against the broken
copy. Every vector is killed by at least one row. A new
vector earns a row here before it lands: break the reference on purpose and
confirm yours is what fails.

| Break the reference this way | Vectors that catch it |
|---|---|
| Read the song tags of an event that has `r` | 1 |
| Accept an `r` that is not `https` | 1 |
| Read songs before `deleted` | 3, 4 |
| Read a two-element item tag as a song | 2, 11 |
| Require a song tag of exactly three elements | 2, 11 |
| Keep a repeated song twice | 2, 11 |
| Accept an empty title | 2, 4 |
| Keep the first version seen, not the newest | 4 |
| Break a `created_at` tie to the highest `id` | 4 |
| Skip refused versions before picking the newest | 4 |
| Accept a kind 5 from any key | 3 |
| Require a kind 5 to be strictly newer | 3 |
| Accept a kind 5 for any address | 3 |
| Skip the key check | 5 |
| Read the key from the whole feed, not the channel | 5, 12 |
| Count `<podcast:person npub>` | 5 |
| Read any `<podcast:txt>`, whatever its purpose | 5 |
| Accept `purpose="npub"` only | 5 |
| Skip the GUID check | 1, 6, 10 |
| Skip the medium check | 6, 10 |
| Read a 404 as a delete | 7 |
| Read a 200 that is not a feed as refused | 7 |
| Read a timeout as refused | 7 |
| Ignore the known feed URL in a GUID lookup | 8 |
| Find pointers by a `#i` match | 9 |
| Compare the feed's GUID exactly | 10 |
| Lowercase only the feed's GUID, not the pointer's | 10 |
| Compare the GUID exactly in a GUID lookup | 10 |
| Compare the medium case-blind | 10 |
| Read feed-first songs only | 11 |
| Read item-first songs only | 2, 9, 11 |
| Take an item-first tag's feed from position 2 | 11 |
| Refuse an item-first tag whose position 2 is not empty | 11 |
| Accept a song with an empty half | 11 |
| Find a repeat by the raw tag, not the pair | 11 |
| Read tags inside a comment | 12 |
| Read CDATA text as tags | 12 |
| Drop CDATA text | 12 |
| Keep the rest of a live item that never closes | 12 |
