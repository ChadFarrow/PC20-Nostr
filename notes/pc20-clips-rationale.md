# Why the clip format is the way it is

Companion to [pc20-clips.md](../pc20-clips.md). **Nothing here is normative.**
The spec states rules; this file records why each one exists, what was measured,
and what was considered and rejected.

**Sources, read 2026-12-20.** `boostmebitch` at `b100184f` (branch `ui-batch`):
`lib/community/clip-rules.ts`, the clip routes, and the older draft
`docs/superpowers/specs/2026-12-17-clips-nostr-draft.md`. `ReedBTC/onlyboosts`
at `3da4b0b6`. `nostr-protocol/nips` at `6de9d24` and
`nostr-protocol/registry-of-kinds` at `c3fb60f`, with the open pull requests of
the registry. No app had written a clip event, so nothing below was measured on
one.

---

## Saved data, not a post
<a id="not-a-post"></a>

The first draft (2026-12-17) was a kind `1` note with clip tags, as a boost note
is. Chad changed that on 2026-12-20: a clip on Nostr is saved data, as the
playlists are.

| | kind `1` note | kind `9802` highlight (NIP-84) | a kind of its own, addressable |
|---|---|---|---|
| The maker changes the times or the title | the note keeps the old ones | the same | the new version replaces it |
| In the maker's timeline | yes, one post for each clip | in some clients | no |
| Another app can ask for all clips | only with a `t` tag anyone uses | mixed with text quotes | yes, by kind and `k` |
| A client that does not know it | shows a post | shows an empty quote | shows the `alt` text, or nothing |

NIP-84 allows a highlight of audio with an empty `content`, but a kind `9802`
event cannot be replaced. Fountain writes kind `9802` for podcasts: one read on
2026-12-20 (`cb07e518…`) has the spoken text in `content`, the two podcast `i`
tags, and the place only as `?t=3467` in its link, with no end. That is a quote
with a place to start, and this format does not replace it.

NIP-71 video events hold media that the event itself names. Its `segment` tag
(start, end, title) is a chapter inside that media. A clip names somebody else's
episode, so the event would have nothing to put in `imeta`.

A person who also wants to post a clip gets a second event, the clip note (next
section).

## Why there is a note too
<a id="why-a-note-too"></a>

Seven days after the first draft, Chad asked for clips to be replies to the
episode when they go to Nostr, as boosts are. A saved clip cannot do that: no
other app shows kind `35333` among the comments of an episode. A note alone
cannot do the other half: it is signed for good, so an edit would need a second
post. So there are two events, and each does what it is good at.

**The form is Hopp's, not a new one.** Its page was read on 2026-12-27 (format
version 1), with its reader in `ClipNotes.kt`. A clip that Hopp published that
day is on public relays (`0487daf3…`): kind `1`, the two `i` and `k` pairs, one
`["clip","1405.6","168.8"]`, and `client`. One format for two apps is worth more
than the same names as the saved clip, so the note has a start and a length, and
the saved clip keeps `start` and `end`.

**The link between them is a `q` tag** on the note, with the address of the saved
clip. An `a` or `e` tag on a kind `1` note means a reply (NIP-10), and some
clients would then take the note out of the episode's comments and look for a
parent. The note's `["k","35333"]` is there for one query: a maker's own clip
notes, from any device.

**One note for one clip.** A second one is worse than none: followers see the same
clip twice, and only one can be found again by its maker. So a writer first asks
the relays, and an answer that did not come counts as "maybe".

<a id="why-a-video-too"></a>

### Why a video too

A link asks a follower to leave the feed. An MP4 address on the last line is what
most Nostr clients play in place, and `imeta` tells them its size and shape before
they load it. The link stays, because the page has the episode around the clip and
the video does not (Chad, 2026-12-29: "just being embedded is better or maybe both").

**The whole clip or none of it,** because a note is signed for good: the first two
minutes of a longer clip would stand under the full clip's name for ever.

**The file is not the source of the clip.** The `clip` tag is, as before: a file on
an upload server can go away, and the episode's own file is what a podcast app plays.

## The kind number
<a id="kind-choice"></a>

The number follows the `333` ending of this repo's other two lists: favorites
`10333` and playlists `32333`. It must be in 30000-39999 to be addressable.

Chad chose `35333` on 2026-12-20, the first number of the pattern, after the
playlists' own, that nobody uses. Each was checked for the mistake that moved
playlists off `30333` ([that story](pc20-playlists-rationale.md#kind-choice)):
the registry file, its 13 open pull requests, the pull requests and issues of
`nostr-protocol`, public code, and the relays.

| number | result |
|---|---|
| `33333` | taken. [NIP-333](https://nip-333.github.io/) publishes Bitcoin block headers on it, with new events that same day, and the [sidestr](https://github.com/sidestr/spec) sidechains use it too. The relays held more than 1,000 events of it from 790 keys. Cyberspace left the number for this reason (nips #2554) |
| `31333` | no request, but 5 events from 2 keys: one app's story characters, and one test of a breakdown service |
| `34333` | no request, but 717 events from 701 keys |
| **`35333`** | **no event, no registry entry, no request** |

A number that is free today can have a second user tomorrow. So a query for clips
also asks for the `k` tag `podcast:item:guid`, and a reader classifies by tags.
That is why a writer must send the `k` tags, and why the tombstone keeps them:
without them the query would not return the delete.

The relays that answered: relay.primal.net, nos.lol, relay.damus.io,
relay.ditto.pub, nostr.wine, chadf.nostr1.com, offchain.pub, relay.snort.social,
nostr.mom, basspistol.org, relay.nostrplebs.com, relay.nostr.net,
relay.powr.build, nostr.bitcoiner.social and relay.onlyboosts.social.
relay.fountain.fm refuses a query for any of these kinds. Another app can use the
number on a relay that was not read.

## One identifier in each `i` tag
<a id="two-i-tags"></a>

"All clips of this episode" is the query that makes the format useful, and a
relay indexes only position 1 of a tag. The favorites form,
`["i", "podcast:guid:F", "podcast:item:guid:X"]`, answers a query for the show
and nothing for the episode. Favorites and playlists hold many items in one
event, so there each item must carry its feed in its own tag. A clip event has
one episode and one feed, so two plain NIP-73 tags cannot be paired wrongly, and
both queries work. This is also the form of the
[boost notes](../pc20-boost-notes.md), so a reader of those already reads these.

NIP-73 allows a URL after the identifier. It is left out: a clip's app can move
to another address, and then three links would change in place of one.

## The times
<a id="times"></a>

Plain seconds go into a player with no parsing. `<podcast:soundbite>`, and the
podcast NIP proposal that copies it (nips #2211), use a start and a duration in
one element. Two named tags were chosen because a reader cannot mix up an end
with a duration. The duration is `end - start`.

The times are never a fragment on the GUID (`…#t=754`): that makes another
identifier, and every exact `#i` query misses it.

The 300-second limit is Boost Me Bitch's own. It is a SHOULD here, because
another app can have a reason for another limit.

## No audio address
<a id="no-audio-address"></a>

The episode's feed already has the address, and a host changes it without
notice. A signer could also put any file beside a known show's GUIDs. A reader
that looks the episode up gets the file that the show publishes now.

The cost: an app with no feed reader and no index cannot play a clip from the
event alone. An optional tag for the address, and one for the episode's length
on the day of the clip (so a reader can see that the file changed), were
considered. Both are open: they can be added later, and nothing breaks.

## The maker
<a id="maker"></a>

The signature is the only proof of who made the clip. A name in a tag would be a
claim that nobody can check, and it would go out of date.

An event always names its signer. So a person with no Nostr account, or one who
hides their name on the clip, gets no event. An app that signed for them with
its own key would fill one address book with every hidden person's clips, and
they could not change or delete them.

Hiding the name later sends a delete. It cannot undo the save: the tombstone and
the kind `5` both hold the maker's key and the clip's id. Leaving the id out was
looked at (a kind `5` that names only event ids) and not done: the tombstone
that covers relays without NIP-09 needs the `d`, and an old copy of the clip
says the same.

## Not a boost
<a id="not-a-boost"></a>

A boost index finds boosts by the podcast `i` and `k` tags, and it decides by
the payment marks: `boostagram`, `value4value` or `boost` in a `t` tag, an
`amount`, or a quoted zap receipt. A clip has the same `i` and `k` tags. Its own
kind keeps it out of a kind `1` query, and the ban on payment marks keeps it out
of one that asks for any kind.
