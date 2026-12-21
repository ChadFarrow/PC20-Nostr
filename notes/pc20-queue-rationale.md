# Why the Up Next queue format is the way it is

Companion to [pc20-queue.md](../pc20-queue.md). **Nothing here is
normative.** The spec states rules; this file records why each one exists —
what was seen, what was measured, and what was considered and rejected.

Every section is anchored so the spec can link to it.

The spec is a draft written on 2026-12-05. **No app writes kind 10334 yet**, so
read each rule as a decision with a named failure behind it, not as observed
practice. Every claim about an app's code names the commit it was read at.

---

## How this started
<a id="history"></a>

Reed asked for it first, on Boost Me Bitch's tracker:
[boostmebitch#523](https://github.com/ChadFarrow/boostmebitch/issues/523),
opened 2026-11-08. Browse onlyboosts.social, add an episode to your queue
there, and find it in Boost Me Bitch's Up Next. A plan comment on 2026-11-22
worked out most of the design — its own kind, a replay of changes — and ended
with nine questions. Nothing moved after that: no reply on the issue, no spec
here, no code in either app. It stopped on open decisions, not on a technical
problem.

An older Boost Me Bitch design (2026-07-19) synced the queue as an encrypted
kind `30078` event for Boost Me Bitch alone. It was cut from that app's PR #132
on 2026-09-06 and never shipped. It could not have let another app add.

Reed raised it again on 2026-12-05, and Chad settled three questions the same
day: the queue is **private**, its item tag is **item first**, and its kind is
**10334**. Each section below that one of them settled says so.

On 2026-12-20 Chad said how he sees it (dictated to the dispatcher, trimmed
as he said it):

> "I'm not really interested in doing, but Reed seems to want it. So if he
> kind of thinks it's a good idea, I'm willing to try it out ... his idea was
> to be on OnlyBoosts, find something you want to listen to, hit add to
> queue, and then you go to Boost Me Bitch, and it sees that and updates it
> ... when you hit add to queue ... that's kind of like on your device and it
> adds it real quick ... So maybe that's like a background thing ... You can
> be on OnlyBoosts, clicking stuff, and it just kind of gets added, and then
> when you go to Boost Me Bitch, it pulls that in and loads your queue, and
> then it can just kind of be passed back and forth ... add some overwrite
> protections like we do with the favorites, where you ... make sure it's the
> new one ... before you write over it."

Each part of that was already a rule, but one: the tap changes the queue on the
device at once, and the publish runs behind it
([The cycle](../pc20-queue.md#the-cycle), its first rule). "Loads your queue"
when you go to the other app is the read on load and on coming back into view;
"make sure it's the new one before you write over it" is the trusted read of
step 1, the stale-read stop of step 2 and the check of step 8.

## A blind publish deletes what the other apps added
<a id="blind-publish"></a>

The same failure as favorites, and the same answer: see
[the favorites rationale](pc20-favorites-rationale.md#blind-publish). What is
new for a queue is how often it happens. A favorites list changes when the
user taps a heart. A queue changes at every finished episode, on every device
that plays — so two writers working from the same read is not an edge case.

## A queue is not a playlist
<a id="not-a-playlist"></a>

A playlist format now exists here:
[pc20-playlists.md](../pc20-playlists.md), kind `32333`, one addressable event
per playlist (merged 2026-12-16, moved from `30333` on 2026-12-20). A queue is
an ordered list of items, which is close to a playlist, so the question is
whether one format serves both. **The item tag can be shared. The kind should
not be.** Three facts decide it:

1. **How many.** A user has one queue and any number of playlists.
   [NIP-51](https://github.com/nostr-protocol/nips/blob/master/51.md) already
   draws this line: a *standard list* is one replaceable event per user (no
   `d` tag), and a *set* is one of many (a `d` tag, plus `title` and `image`).
   It pairs them by kind — `10003` bookmarks and `30003` bookmark sets — with
   the same items in both.
2. **Who writes.** Every app the user plays in writes the queue, at every
   finished episode. A playlist is usually written by its author, in one app,
   now and then. The queue needs the [cycle](../pc20-queue.md#the-cycle);
   a playlist mostly does not.
3. **What other apps do with it.** A queue stored as a playlist — a set with
   `d` `queue`, say — shows up in every playlist browser as a playlist, and a
   playlist editor that rebuilds its tags can drop or reorder its entries.

Size separates them too. A queue of 50 items is about 8 KB encrypted. Chad's
MMM playlist — 2,086 `<podcast:remoteItem>` tags in
[`docs/MMM-music-playlist.xml`](https://github.com/ChadFarrow/chadf-musicl-playlists/blob/86a5b9c/docs/MMM-music-playlist.xml)
at `chadf-musicl-playlists@86a5b9c` — would be about 240 KB as `i` tags,
computed, not measured — past the 65,536-byte default of
[strfry](https://github.com/hoytech/strfry/blob/master/strfry.conf) and the
131,072-byte default of
[nostr-rs-relay](https://github.com/scsibug/nostr-rs-relay/blob/master/config.toml).
These are configuration defaults, not measurements of any one relay. A
playlist format needs an answer for size; the queue does not.

Prior art: [registry-of-kinds](https://github.com/nostr-protocol/registry-of-kinds)
lists kind `34139`, "Music Playlist", an addressable event that points with `a`
tags at Nostr track events (kind `36787`). It holds no RSS guids, so it does
not fit Podcasting 2.0 items as it stands.

## Its own kind, and why 10334
<a id="kind"></a>

**Not kind `30078`.** [NIP-78](https://github.com/nostr-protocol/nips/blob/master/78.md):
"These kinds are not meant to be used as a generic interchange format for data
that should be public or exchanged between different applications.
Applications that need such interoperability should use dedicated kinds
instead." Another app adding to the queue is the whole point.

**Not inside kind `10333`.** An app that reads favorites and does not know
queue entries would show them as favorites, and every finished episode would
republish the favorites list — a shared event with no undo.

**Not a NIP-51 list kind.** Bookmarks (`10003`) hold `e` and `a` tags, and
favorite podcasts (`10054`) hold NIP-F4 pubkeys and feed URLs. Neither names an
episode, and NIP-51 has no merge rule. The
[favorites review](pc20-favorites-review-2026-11-29.md) found the same for
kind `10333`.

**Why `10334`** (Chad, 2026-12-05). Checked that day: it is not in the NIPs
kind table (`nostr-protocol/nips@7b2b463`) or in registry-of-kinds (`@204f47c`),
and a read-only REQ found no kind `10334` event on the seven relays that
answered (relay.primal.net, relay.damus.io, relay.ditto.pub, purplepag.es,
nostr.wine, offchain.pub, relay.wavlake.com; nos.lol and relay.snort.social did
not connect). That is a floor, and the lesson of `10333` is that unregistered
is not unused.

**Do not take `30334` as a matching set kind.** The same REQ found 17 kind
`30334` events from 6 pubkeys on relay.ditto.pub, dated 2026-05-22 to
2026-12-03, from an app not identified.

A queue lives for days, so moving to another number later — for a NIP that
other apps agree on — is cheap: read the old event once, write the
new one.

## The queue is private
<a id="private"></a>

On 2026-11-07 Chad decided the queue would be public: a queue is not a secret,
and encryption would cost every writer NIP-44 just to append one episode. On
2026-12-05 he changed it: **"private if we can."**

The fact that changed it: a queue drains. Every finished episode is a publish,
so anyone who subscribes to a public queue receives a list of what the user
finished, and when. That is a timed listening history — the exact concern the
[playback events spec](../nip-value-playback-events.md) puts first for its
receipts.

What made it affordable: both apps it was asked for already do NIP-44 for private
favorites. onlyboosts opens and seals the private half through its login
widget's signer, and a signer without NIP-44 is read-and-carry only there
(`docs/favorites.md` at
[`ReedBTC/onlyboosts@016bfea`](https://github.com/ReedBTC/onlyboosts/blob/016bfea/docs/favorites.md)).

What it still costs:

- **An add is a decrypt, an encrypt and a sign**, not only a sign.
- **An app whose signer has no NIP-44 cannot add.** It should say so.
- **A NIP-55 signer cannot open the queue on a cold start** (see
  [Signers](#signers)).
- **Relays still see when the queue changes and how big it is.** Waiting
  before a publish blurs the times; nothing hides them.
- **No public mode.** Favorites allow both and pay for it in rules: the mode
  belongs to the list, a mode change is a merge, a claim retires with its
  entry. A queue with one mode needs none of them.

## The item comes first
<a id="item-first"></a>

`["i","podcast:item:guid:<item>","","podcast:guid:<feed>"]` is the form the
[favorites review](pc20-favorites-review-2026-11-29.md), finding 2, proposes
for kind `10333`. Position 1 is the item, which is what NIP-73 readers and the
`#i` index expect; position 2 is NIP-73's URL hint; position 3 is the feed.
Chad chose the new form for the queue on 2026-12-05.

- **No migration.** No queue data exists, so the queue starts in the form a
  NIP author would ask for.
- **Inside the encryption, the index argument is moot.** It still matters for
  readers that share code with NIP-73 tools, and for any playlist format that
  uses the same tag.
- **Kind `10333` keeps the feed-first form until favorites move**, so an app
  that writes both reads two item forms.
- **Do not run queue tags through a favorites merge.** The review's finding 3:
  the favorites reference, and onlyboosts' vendored copy of it (PC20-Nostr
  `ca652a9`), rewrite a four-value item-first tag with the wrong feed.

## Nothing in position 2
<a id="no-url"></a>

NIP-73 allows a URL hint there. A feed URL can be a credential: onlyboosts'
docs carry the rule "A PRIVATE FEED ADDRESS IS A CREDENTIAL AND NEVER LEAVES
THE DEVICE", for Patreon, Supercast, Supporting Cast, Memberful and Glow hosts.
The queue is encrypted, but a writer that copies position 2 into some public
event later would leak it. The guid pair is enough: Boost Me Bitch already
rebuilds a playable item from the two guids (its "+ queue" button on a note).

## Changes are replayed, not lists merged
<a id="replay"></a>

Favorites tell "another app added this" from "I removed this" with a baseline:
the set the device last agreed on with the relay. A queue fits that badly.
Entries leave all the time — every finished episode — and order is part of the
data, which a set of claims does not carry.

So a writer keeps its own **changes**, not its view of the list, and applies
them to whatever it reads. A change that does nothing is dropped, so each one
is safe to apply twice. This is the 2026-11-22 plan's idea, kept.

- **Clear is a remove per entry the user saw.** "Publish an empty list" would
  delete what another app added in the meantime.
- **A move names up to three entries above it.** If the entry it was placed
  after has since finished and gone, it lands after the next one up, not at the
  end of the queue.
- onlyboosts already works this way for favorites: `syncFavorites` takes an
  array of changes and applies them in order into one event.

## `previous`
<a id="previous"></a>

A replay log has one blind spot, and the 2026-11-22 plan had it. A device adds
`X` and publishes. Later it reads a list without `X`. Two stories fit:

- another writer published from an older read, and the add was **lost** — so
  apply it again;
- another device read the add, **played `X` and removed it** — so do not.

Without more information a writer must pick one failure for both cases: lose
adds, or bring back episodes the user already heard. `previous` gives it the
information. Each event names the event it was built on, and that event's own
`previous` values, up to 10. If the list you read was built on your publish,
the removal was deliberate; if it was not, your add was lost.

- **The name and the shape come from
  [NIP-29](https://github.com/nostr-protocol/nips/blob/master/29.md)**, which
  uses a `previous` tag of 8-character id prefixes for timeline references.
- **8 hex characters are 32 bits.** A false match among 10 entries is about 1
  in 400 million.
- **It costs about 120 bytes per event.** It is public, and says only what
  relays already know: that the queue changed.

**When a change is final.** The first draft dropped a change from the log as
soon as the device read back its own event. A builder check on 2026-12-05
found the hole: another writer can read the older event, wait minutes on a
NIP-46 or NIP-55 signer, and then publish over the change after it was
dropped. Three rules close it:

- **A change is final when a later event names it**, or when its event has
  stood as the newest for 30 seconds after a relay accepted it. Until then it
  stays in the log, where applying it again changes nothing. The count starts
  at the `OK`, not at `created_at`: `created_at` is set before the signer
  runs, and a signer can hold an event for minutes.
- **A writer checks again after its signer returns.** If the list moved on
  while it waited, it throws the signed event away. Then the 30 seconds
  need to cover only the time a publish takes to reach the relays.
- **A change counts as sent only when a relay answered `OK` `true`.** An
  event that no relay took must not raise the mark, or every later read looks
  stale and the device never publishes again.

**When the chain is full.** A device that published, then went away for a
day, can come back to a list ten publishes on, whose `previous` no longer
reaches its event. It cannot tell, so the spec picks a default: if the event
was accepted and the list is at least 10 minutes newer, the change is final.
By then the other writers almost certainly read it and built on it, so
re-applying is far likelier to bring back an episode already played than to
recover a lost add.

**What is left.** Writers that publish within about a second of each other,
past the check after signing, can still lose one change. So can a device that
has no mark yet and reaches only relays holding a stale copy. Both are the
favorites format's limits too.

## Never publish on a stale read
<a id="stale-read"></a>

The [favorites review](pc20-favorites-review-2026-11-29.md), finding 1,
counted stale copies on live relays: damus 5 of 19, purplepag.es 3 of 12,
wavlake 2 of 3, nostr.wine 2 of 7, ditto 2 of 29. A writer that reads an old
copy and publishes over it erases every change after that copy. The trusted
read cannot catch it — the stale relay answered. A device can: it keeps a
**mark**, the newest queue event it has read or seen accepted, and stops the
cycle on any read older than that.

- **Older is NIP-01's order**, not `created_at` alone: an event that lost a tie
  (same second, higher id) is older than the one that won it.
- **Stop the cycle, do not just skip the publish.** A stale copy can make a
  pending change look done — an `add X` on a copy that still holds `X` — and
  a cycle that went on would drop it.
- **The mark is kept across page loads**, with the log. An app that forgets
  it at every load, as a site of full page loads would, has no protection on
  its next read.
- **The read waits for every reached relay**, and takes the newest event among
  them, not the first to arrive. The first answer can be the stale one.
- **A stale read needs a way out.** The mark can rise on one relay's answer.
  If that relay then loses the event, every later read is older than the mark
  and the device would never publish again. So after a minute of stale reads
  it sends the marked event again — its own signed bytes, which any relay may
  take and no new signature is needed for.

The `created_at` rule is the review's: max(now, read + 1). A device with a slow
clock otherwise signs an event older than the one it read, and the relays keep
the older one.

## The entry stays while it plays
<a id="head"></a>

Boost Me Bitch removes a queue entry when it ends or the listener steps past
it, not when it starts (`handlePlaybackEnded` and `stepTo` in `lib/store.ts`,
`ChadFarrow/boostmebitch@f23ac5bc`). The spec keeps that: another device that
opens the queue mid-episode still sees what is playing, and a crash mid-episode
loses nothing.

"That pair only, never everything above it" is there because a listener may
start any entry. Removing everything above the one that ended would delete the
entries they skipped past on purpose.

## A cap refuses; it never cuts
<a id="cap"></a>

Boost Me Bitch caps its queue at 50 (`LISTEN_QUEUE_CAP`, `lib/util.ts`) and
refuses an add at the cap. onlyboosts has no queue and no cap. If Boost Me
Bitch cut a 60-entry list to 50 on its next publish, ten entries another app
added would vanish. So a local cap refuses adds and carries the rest.

The wire limit is 200 entries: about 33 KB of `content`, half of strfry's
default event size. See [Sizes](#sizes).

## Relays
<a id="relays"></a>

Two apps that read and write different relays do not see each other's
changes. The only set both can work out on their own is the user's NIP-65
write relays, so the spec makes that the base. The defaults today, from the
[favorites review](pc20-favorites-review-2026-11-29.md) and onlyboosts
`favorites-read.js` at `016bfea`:

- Boost Me Bitch reads and writes NIP-65 plus relay.damus.io,
  relay.primal.net, nos.lol and relay.fountain.fm (the review, at
  `fd50f103`).
- onlyboosts reads nos.lol, relay.primal.net, relay.ditto.pub and
  relay.mostr.pub, plus NIP-65. It stopped reading relay.damus.io on
  2026-10-30, when that relay answered nothing; it still publishes there.
- **Both read only nos.lol and relay.primal.net by default.**
- relay.fountain.fm refused kind `10333` ("kinds not supported") and will
  probably refuse `10334`. Not measured.

## Signers
<a id="signers"></a>

A private queue reads with a decrypt. Boost Me Bitch's 2026-11-22 plan records
that a NIP-55 signer (Amber on Android, called from a web app) leaves the app
for every request and shows the plaintext on its approval sheet. So a NIP-55
user opens the queue with a button, as Boost Me Bitch's favorites unlock
already works. A NIP-07 extension or a NIP-46 bunker can decrypt without
leaving the app; whether Clave asks for each request was not checked.

## Sizes
<a id="sizes"></a>

Computed on 2026-12-05 with UUID guids: one item entry is 117 bytes of
plaintext. NIP-44 v2 pads, adds 67 bytes, and is base64.

| entries | plaintext | `content` |
|---|---|---|
| 1 | 119 | 260 |
| 10 | 1,181 | 1,796 |
| 50 | 5,901 | 8,284 |
| 100 | 11,801 | 16,476 |
| 200 | 23,601 | 32,860 |
| 300 | 35,401 | 54,704 |
| 500 | 59,001 | 87,472 |

The 60,000-byte plaintext limit falls at about 508 entries. Item guids that are
URLs make each entry longer, so the limit comes sooner.

## Considered and rejected
<a id="rejected"></a>

- **Add requests (design B).** Apps that show the queue write the list; an app
  that only adds publishes a small "add X" event, and the next queue app folds
  it in. The adder can never damage the list. Rejected as the default because
  an add from onlyboosts would not appear until Boost Me Bitch next ran, the
  format needs two kinds, and requests need an expiry. It is the fallback if
  Reed prefers it.
- **One event per entry (design C).** An addressable event per item, with a
  rank tag for order. No write is lost between apps. Rejected: a queue of 50 is
  50 events, a clear or a reorder is many signatures — a NIP-46 or NIP-55
  signer can prompt for each — and a missed event is a silently missing
  entry.
- **The playlist kind with a reserved `d`.** See
  [A queue is not a playlist](#not-a-playlist).
- **Public.** See [The queue is private](#private).
- **Kind `30078`, kind `10333`, NIP-51 lists.** See [Its own kind](#kind).
- **An append-only log of change events.** Every load replays them, it still
  needs a snapshot to compact, and a wrong clock reorders an add and a remove.
- **An "added by" field.** It would let Boost Me Bitch say "added from
  onlyboosts". Not needed to sync; left out of the first version.

## Who would build what
<a id="adoption"></a>

Read on 2026-12-05. Nothing below has run; re-read the code before trusting a
line number.

**Boost Me Bitch** (`f23ac5bc`). Today the queue is local only
(`bmb:listen_queue:<npub>`), ordered, at most 50. It would need: a module that
reads, writes and applies changes; the log and the read-back; a read on load
and on focus, and a live subscription; a batch lookup of the entries, keeping
any that do not resolve; a union of a signed-out queue with the synced one at
sign-in; items with no feed guid kept on the device; the signer checks, with a
button for NIP-55; tests against a test relay with a throwaway key.

**onlyboosts** (`016bfea`). It has no queue and no player that lasts across
pages (`assets/js/player.js`: every link is a full page load). Its episode
page holds both guids (`EPISODE.itemGuid`, and `EPISODE.guid` sent as
`podcastGuid` in `assets/js/episode-page.js`). It would need: an "Add to Up
Next" button where both guids are known and the user is signed in; a trusted
read with `favorites-read.js`; decrypt, append if absent, encrypt; publish
with the `created_at` rule; the log kept across page loads until the add is
confirmed. Its signing still uses the device clock for favorites
(`favorites-sync.js`, the `created_at` line).

## Open questions
<a id="open-questions"></a>

- **Design A or B** — Reed's call. **A** (this spec): every app reads the one
  queue, adds to it, and writes it back. **B**: onlyboosts writes a small
  "add this episode" event, and Boost Me Bitch folds it into the queue the next
  time it runs; only Boost Me Bitch writes the queue. A shows an add in Boost
  Me Bitch at once; B means onlyboosts can never damage the queue, but needs a
  second kind and an expiry. Chad will try either if Reed wants it
  (2026-12-20). See [design B](#rejected).
- **One default relay set** for both apps, beyond NIP-65.
- **How Boost Me Bitch shows an add that arrives while it plays.**
- **When playlists write the same item tag.** Since 2026-12-21
  ([PR 65](https://github.com/ChadFarrow/PC20-Nostr/pull/65)) every reader of a
  playlist reads a song in both orders, and the item-first one is this queue's
  tag, so one parser reads both. Playlist writers keep feed-first
  (`["i","podcast:guid:F","podcast:item:guid:X"]`) until every reader is live;
  the queue has no old data and starts item-first.
