# PC20-Nostr

Working code from five live Podcasting 2.0 sites, packaged so you can drop a
feature into your own app. Plus draft specs for carrying Podcasting 2.0 data
over Nostr.

New to the terms? → **[GLOSSARY.md](GLOSSARY.md)**

## Take a feature

Each recipe holds the code, a `feature.json` saying where every file goes, and
a README saying what breaks if you skip a step.

| Recipe | Files | Install | Running on |
|---|---|---|---|
| [Podcast feed parser](catalog/recipes/podcast-feed-parser/) | 8 | 1 package | [MSP 2.0](https://musicsideproject.com) |
| [Safe feed fetch](catalog/recipes/safe-feed-fetch/) | 2 | nothing | [Boost Me Bitch](https://boostmebitch.com) |
| [Podcast Index client](catalog/recipes/podcast-index-client/) | 1 | nothing | [Boost Me Bitch](https://boostmebitch.com) |
| [musicL playlist feed](catalog/recipes/musicl-playlist-feed/) | 2 | nothing | [Project StableKraft](https://stablekraft.app/playlist/maker) |
| [Chapters JSON](catalog/recipes/chapters-json/) | 1 | nothing | [Boost Me Bitch](https://boostmebitch.com) |
| [Lightning wallet payments](catalog/recipes/lightning-wallet-payments/) | 5 | 3 packages | [DoerfelVerse](https://itdv.podtards.com) |
| [Boostagram over keysend](catalog/recipes/boostagram-keysend/) | 3 | nothing | nobody yet |
| [BoostBox client](catalog/recipes/boostbox-client/) | 3 | nothing | nobody yet |
| [Feed validator](catalog/recipes/pc20-feed-validator/) | 1 | nothing | [DoerfelVerse](https://itdv.podtards.com/feed-validator) |
| [PWA install prompt](catalog/recipes/pwa-install-prompt/) | 2 | nothing | [DoerfelVerse](https://itdv.podtards.com) |

To read feeds, start with **Podcast feed parser**, and fetch on a server with
**Safe feed fetch**: a feed URL is user-supplied, and a plain `fetch` of it can
reach your own network.

To send sats, start with **Lightning wallet payments** — the other two build on
it. Read its safety section first: this code had a bug that let a stranger
charge any amount, and the recipe is where it is fixed.

*Running on "nobody yet"* means the code was written for this repo rather than
taken from a site. Both say so in their first line.

→ **[catalog/](catalog/)** — where the code came from, and what it is missing.

**Pointing a coding agent at this repo?** Start it at [AGENTS.md](AGENTS.md).
[`catalog/recipes/index.json`](catalog/recipes/index.json) lists every recipe
in one file. The code is MIT ([LICENSE](LICENSE)).

## Tag Nostr events with podcast IDs

**[nip73-podcast-ids.md](nip73-podcast-ids.md)** is the how-to for a Nostr app
that wants to say which podcast, episode or song an event is about: where the
feed and item GUIDs come from, how to get a Podcast Index API key, which
[NIP-73](https://github.com/nostr-protocol/nips/blob/master/73.md) tags to
write on a note, a like, a comment or a zap, and how to read them back. Start
there if you are new to this. It defines nothing of its own.

## The specs

**Only the three specs under Normative define anything an implementation has
to match.** The documents under Background record why a rule exists, how a
decision was reached, what each app has to change, and what a review proposes,
and an implementation written against them will not interoperate. If you are
implementing, read the normative spec you need and stop there.

All three normative specs are proposals with real failure modes behind them,
not settled practice. All three use self-assigned kinds — check the registry
for a collision before you depend on one.

### Normative — implement against these

**[pc20-favorites.md](pc20-favorites.md)** shares Podcasting 2.0 guids between
apps over Nostr, as one replaceable event at kind 10333. Two apps ship it.
Syncing a user's favorites is what it was built for; the event is public, so
any app may read one and render, count or import it without ever writing —
and a read-only app can stop at the spec's `If you only read` section.
Four favorites — a podcast, one episode of a podcast the user does not follow,
an artist, and one track from an album they do not follow — look like this:

```json
{
  "kind": 10333,
  "content": "",
  "tags": [
    ["alt","PC 2.0 Favorites"],
    ["medium","podcast"],
    ["i","podcast:guid:917393e3-1b1e-5cef-ace4-edaa54e1f810"],
    ["i","podcast:guid:bfd4d7c4-eec0-5f6b-90b0-c1eae84b2392",
         "podcast:item:guid:cc59b81e-28a0-4e55-a457-54285c06830a"],
    ["medium","music"],
    ["i","podcast:publisher:guid:7f2e9c11-4b83-5e07-9d62-3a1f5c8b0e94"],
    ["i","podcast:guid:4c1f8e2b-0d6a-5a91-8e35-7b9c2d4f6a10",
         "podcast:item:guid:d2b7f014-3a58-4c6e-9f21-8ad5c3e70b46"],
    ["k","podcast:guid"],
    ["k","podcast:item:guid"],
    ["k","podcast:publisher:guid"]
  ]
}
```

One favorite, one tag. An item names the feed it came from at position 1 and
itself at position 2, so nothing on the list is there for structural reasons
and you can count the user's choices by counting the lines. `content` is empty
only because nothing on this list is private; it is carried verbatim, never
assumed.

Adding it to a third? The spec is about 360 lines of rules; the reasons are in
a separate note, and the 35 test vectors run against your own code:

```bash
node --test conformance/vectors.test.mjs
```

No dependencies and no build step — point the adapter at your merge and the
same 35 run against it. → **[conformance/](conformance/)**. Both existing apps
found their defects by shipping instead; one of them logged fifteen, and the
worst passed every check the other fourteen added.

**[nip-value-playback-events.md](nip-value-playback-events.md)** is the quiet
record of an automatic payment, kind 3369: what a boost note says about a
streaming-sats payment or an auto-boost, in an event that no client shows in a
feed. Two optional kinds go with it, 33369 for totals and 23369 for a live
display. One record, for a song heard in a podcast episode:

```json
{
  "kind": 3369,
  "created_at": 1798632005,
  "content": "",
  "tags": [
    ["i", "podcast:guid:aaaaaaaa-aaaa-5aaa-8aaa-aaaaaaaaaaaa", "https://app.example.com/album/example-album"],
    ["i", "podcast:item:guid:example-song-1", "https://app.example.com/song/example-song-1"],
    ["i", "podcast:guid:bbbbbbbb-bbbb-5bbb-8bbb-bbbbbbbbbbbb", "https://app.example.com/show/example-podcast"],
    ["i", "podcast:item:guid:https://podcast.example.com/episodes/42", "https://app.example.com/episode/42"],
    ["k", "podcast:guid"],
    ["k", "podcast:item:guid"],
    ["amount", "100000"],
    ["action", "auto"],
    ["start", "1798631800"],
    ["end", "1798632000"],
    ["position", "1520"],
    ["session", "example-session-1"],
    ["app", "ExampleApp"],
    ["name", "Example Listener"],
    ["r", "https://app.example.com/song/example-song-1"],
    ["alt", "100 sats streamed to Example Song by Example Artist from Episode 42 of Example Podcast via ExampleApp"]
  ]
}
```

The first feed and item were paid; the next pair is where the song was heard.
`amount` is what SETTLED, never what was owed — a value block splits one
payment across several recipients and any leg can fail on its own.

It is a draft. One app wrote an earlier form until 12 December 2026, and no app
writes this one yet. Read its privacy section first: records under a listener's
own key are a public timestamped listening history, and "share my boosts" is
not consent for it.

**[pc20-playlists.md](pc20-playlists.md)** is one addressable event per music
playlist, at kind 32333. A playlist that lives only on Nostr carries its songs.
A playlist that is already a `musicL` RSS feed carries a pointer instead — the
feed URL, the feed's GUID, a title and a cover — so the songs have one copy and
the event is the signal that the feed changed:

```json
{
  "kind": 32333,
  "content": "",
  "tags": [
    ["d", "7c0e9a52-3f1d-4b8e-a6c2-91d4e0b7f315"],
    ["title", "Songs for the drive"],
    ["r", "https://example.com/feeds/playlists/7c0e9a52.xml"],
    ["i", "podcast:guid:5d2f8b61-0c7a-5e93-b4d1-8a6e2f0c9b37"],
    ["alt", "Music playlist: Songs for the drive"]
  ]
}
```

Anyone can sign an event that names any feed, so a reader trusts a pointer only
when the feed's own channel names the key that signed it. Boost Me
Bitch writes the pointer on its alpha site, and one is
[on public relays](pc20-playlists.md#a-live-example) to read. Its 12 reader vectors run the same way as the favorites ones:
`node --test conformance/playlists.test.mjs`.

### Draft — under review, not yet normative

**[pc20-boost-notes.md](pc20-boost-notes.md)** gives every boost one
sentence, in every app that writes one up — a sender app's own note, a
bot's note, an IRC line:

```
rev.hodl boosted 121 sats to Sing For You by The Doerfels from ITDV music playlist via BoostMeBitch
```

What got the sats comes first, where the listener found it second, and the app
they used last, so a boost to a song on a playlist no longer reads as a boost
to the playlist. It also fixes the order of a kind `1` boost note's `i` tags,
so a reader finds the item's own feed first. No app writes it yet; it is a
proposal for review, and Chad answered its five open questions on 2026-11-16.
[notes/pc20-boost-notes-survey.md](notes/pc20-boost-notes-survey.md) records
what eight repos write today, and
[notes/pc20-boost-notes-rationale.md](notes/pc20-boost-notes-rationale.md)
why each rule is there.

**[pc20-queue.md](pc20-queue.md)** keeps one Up Next queue across apps: add an
episode in one, play it from the queue in another. The queue is one
addressable event at kind `32334`, one per app, and only the app that its `d` tag
names writes it. Any other app
sends an "add this" note, a small event of its own at kind `8334`. Both are
private (NIP-44 to your own key), and both name an episode the same way:

```json
["i","podcast:item:guid:cc59b81e-28a0-4e55-a457-54285c06830a","","podcast:guid:bfd4d7c4-eec0-5f6b-90b0-c1eae84b2392"]
```

An app that only adds never touches the queue itself, so a bug there cannot wipe
it. The list names the notes it took, so an episode already played does not come
back. Its 65 vectors run with `node --test conformance/queue.test.mjs`. No app
writes it yet.
[notes/pc20-queue-rationale.md](notes/pc20-queue-rationale.md) says why each
rule is there, and why a queue is not a playlist.

### Background — not specs, do not implement against these

None of these defines wire format. They exist so the normative pair can stay
short: the reasoning lives here rather than inside the spec.

**[notes/pc20-playlists-rationale.md](notes/pc20-playlists-rationale.md)** is
the playlist spec's companion, in the same role.

**[notes/pc20-favorites-rationale.md](notes/pc20-favorites-rationale.md)** is
the favorites spec's companion — why each rule exists, what was measured, and
what was considered and rejected. The spec links into it with a `(why)` beside
the rule. Read it to understand a rule, never to implement one.

**[pc20-favorites-vs-list-feeds.md](pc20-favorites-vs-list-feeds.md)** puts the
favorites spec beside the format Podcasting 2.0 already has for the same
payload: a `musicL` feed of `<podcast:remoteItem>`s. Spec against spec, no
proposal, and it prices what each side pays for its choice.

**[pc20-favorites-feed-guid-migration.md](pc20-favorites-feed-guid-migration.md)**
is what the two shipping apps each have to change so an item entry carries the
guid of its feed. Both rebuild `i` tags from their own model today, which
strips that guid — and an item guid is not an address on its own, so the first
stage is work in both repos and it comes before either may write one. It is a
work plan for two named repos, not a rule any third app has to follow.

**[notes/pc20-favorites-review-2026-11-29.md](notes/pc20-favorites-review-2026-11-29.md)**
is a review of the favorites spec against the Nostr NIPs, with proposed
changes: a `created_at` rule, a relay rule, a fix for longer item-first tags,
registering kind 10333, and an option to put the item first in its `i` tag.
None of them is made. It is there to be discussed; a proposal becomes a rule
only when it is written into the spec and its vectors.

## Working on this repo

→ **[CLAUDE.md](CLAUDE.md)**. `catalog/check-recipes.sh`,
`catalog/check-drift.sh`, `node --test conformance/vectors.test.mjs`,
`node --test conformance/playlists.test.mjs` and
`node --test conformance/queue.test.mjs` decide whether a change may land.
