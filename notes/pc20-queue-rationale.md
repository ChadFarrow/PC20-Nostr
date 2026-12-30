# Why the Up Next queue format is the way it is

Companion to [pc20-queue.md](../pc20-queue.md). **Nothing here is
normative.** The spec states rules; this file records why each one exists —
what was seen, what was measured, and what was considered and rejected.

Every section is anchored so the spec can link to it.

The spec is a draft written on 2026-12-05; the add note, kind `8334`, was added
on 2026-12-25, and the list moved from kind `10334` to `32334` the same day. **No
app writes either kind yet**, so read each rule as a decision with a named failure behind it, not as observed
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
**10334** (since replaced, see [below](#kind)). Each section below that one of them
settled says so.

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

On 2026-12-25 Chad decided to build it, and changed who writes: OnlyBoosts sends
a small add note, and only Boost Me Bitch writes the list. He told Reed so, with
the reason, in
[a comment on #523](https://github.com/ChadFarrow/boostmebitch/issues/523#issuecomment-8076820999).
The next section says why.

Reed
[agreed the same evening](https://github.com/ChadFarrow/boostmebitch/issues/523#issuecomment-8080054800):
the add note works for him, and only one app should write a given queue. He is not
ready to build his side yet. He proposed one queue per app, a note that names its
queue, a "next" beside "end", and, in
[boostmebitch#1064](https://github.com/ChadFarrow/boostmebitch/issues/1064), a
playing item that is always first. Chad said yes to all four that night.

## Two roles
<a id="two-roles"></a>

Until 2026-12-25 this draft let every app read the list, add to it and write it
back (design A). Reed preferred that in November, because OnlyBoosts already runs
the same cycle for favorites. Chad chose add notes (design B), for one reason:
**the queue is one event, and both apps sign with the listener's key.** No relay
can tell the two apart, so no relay can stop a bug or an old copy in either one
from wiping the queue. An app that never writes the list cannot do it by accident.

What each design gives:

| | the add app writes the list (A) | the add app sends a note (B) |
|---|---|---|
| worst bug in the add app | the whole queue is gone | a wrong episode at the bottom |
| what the add app builds | trusted read, decrypt, merge, log, read-back | encrypt, sign, send, send again |
| an add while the queue app is closed | on the list at once | waits up to 30 days for the queue app |
| two presses at the same moment | one can be lost | two events; neither replaces the other |
| kinds | one | two |

The kinds make the rule something code can hold. OnlyBoosts signs only the kinds
in `SITE_SIGN_KINDS` (`login-widget/src/lib/siteApi.js`,
[`ReedBTC/onlyboosts@5e207f2`](https://github.com/ReedBTC/onlyboosts/blob/5e207f2/login-widget/src/lib/siteApi.js))
and names the same kinds to a remote signer. `8334` goes on that list and `32334`
stays off it, for as long as OnlyBoosts has no queue of its own.

### One queue per app
<a id="one-per-app"></a>

The draft had one queue per listener, and one app that may write it. Reed saw what
that means: the kind belongs to Boost Me Bitch, and "if another app wanted a queue
of its own, there would be nowhere for it to go". With the owner's name in `d`, the
rule of one writer is part of the address, and music and podcasts stay apart when
two apps keep them.

- **What it does not give.** The address says who may write; nothing enforces it.
  An app with a queue of its own has `32334` on the list of kinds it signs, and then
  only its own check of the `d` keeps it away from the others. That is one line of
  code, at the place where it signs.
- **What it costs.** `d` is public. Anyone can see that a key keeps a queue in Boost
  Me Bitch. With the old kind they saw only that it keeps one, though with one
  possible writer that said the same.
- **A name, not a random id**, because an add app must show the listener which
  queue is which without opening it. The form has no `:`, so an address can be cut
  at it, and no capitals, so there is one way to write it.
- **One `d` for all sites of an app.** Boost Me Bitch has several sites. A `d` for
  each would give a listener several queues with one name.

**Why `remove` is not a word.** "Only Boost Me Bitch deletes" is Chad's rule, not a
technical limit. With notes, a wrong `remove` would cost one episode and not the
queue, so the format could hold it. It needs his yes first. `move` is fine with him
when an add app gets a queue screen; its details are left to that day, because the
screen decides what they must say.

## The add note
<a id="note-kind"></a>

**A regular event.** Kinds 1000 to 9999 are kept by relays, each event on its own
([NIP-01](https://github.com/nostr-protocol/nips/blob/master/01.md)). A
replaceable kind would let the second press of a minute replace the first.

**Why `8334`.** Checked on 2026-12-25: it is not in the NIPs kind table
(`nostr-protocol/nips@d391871`), not in the
[registry of kinds](https://github.com/nostr-protocol/registry-of-kinds)
(`@c3fb60f`), and not in any of the registry's 15 open pull requests. A read-only
REQ for kinds `8334` and `10334` found no event of either on the ten relays that
answered: nos.lol, relay.primal.net, relay.ditto.pub, relay.nostr.net, nostr.mom,
nostr.wine, offchain.pub, relay.snort.social, relay.onlyboosts.social and
purplepag.es. relay.damus.io and relay.mostr.pub did not connect. Its neighbour
`8333` is "Onchain Zap", in the registry. As with every kind here, unregistered is
not unused.

**A tag array inside, like the list.** One parser reads both. It also passes the
check that OnlyBoosts puts on every text it decrypts with the member's key: an
array of string arrays (`isOwnListPlaintext`, the same file and commit).

**The word inside, not outside.** Kind and date already say that the listener asked
for something. A word outside would say what.

**A shape that can grow.** The first tag is the word. A queue app that does not know
it leaves the note alone, so a new word reaches old apps as nothing at all. That
only works if `add` never changes its meaning, so it does not.

### The note names its queue, inside
<a id="note-queue"></a>

A listener can have several queues, so a note must say which. Reed proposed the
address, `32334:<pubkey>:<d>`, the value that Nostr puts in an `a` tag.

**Inside or outside?** Outside, a queue app can ask a relay for its own notes only
(`#a`), and its signer never opens one for another app. That is a real gain, but only
for a listener with two queue apps, and there is one today. Inside costs that
listener one decrypt per foreign note on each device, once, because a device keeps
what a note said. The gain in privacy is small as well: the list shows its `d` anyway.
What decides it: a tag outside can be added later, when a second queue app asks for
it, and one that is out cannot be taken back. With two queues it would also say which
one each press was for.

**No note without a queue.** "No `a` tag means the only queue there is" would put one
note on two lists as soon as a second app has one.

**The whole address, not the `d` alone.** The pubkey says nothing new, as the note is
signed by the same key. But the address is what every other Nostr tool calls the
queue, and it costs nobody anything: one note is one small event.

### Where the episode goes
<a id="position"></a>

Reed asked for "end" and "next", with next "directly after what is playing". That
needs the [playing item to be first](#head).

- **Behind what plays on the device that takes the note.** That device knows only
  its own player. When nothing plays there, or something that is not the first entry,
  the top is what plays next.
- **The later of two presses plays first.** Each `next` goes to the same place, so the
  second one lands above the first. The other order would need a memory of which
  entries came by `next`, and the result would depend on whether the notes came in one
  cycle or in two.
- **An episode that is there moves.** Somebody who presses "Play next" on the
  fourteenth entry wants to hear it next. Nothing is deleted or added; the queue app
  makes the move.
- **A full queue does not make room for `next`.** To push the last entry off is a
  delete, and only the listener deletes.
- **An unknown word is the end.** An unknown *action* is left alone, because nobody
  can guess what it wants. An unknown *place* still names an episode that the listener
  wants, and the end is the one place that is never wrong.

### Show the queue
<a id="show-it"></a>

Reed: otherwise "a listener will reasonably ask what queue they just added to". It is
a SHOULD, because an app whose signer cannot decrypt can still add. An add app that
shows the queue still writes nothing to it. The `taken` tags tell it which of its own
notes are in.

### One press, one signed event
<a id="one-press"></a>

A `taken` tag knows a note by its id. An app that signs again to try again makes a
second note with a second id. Take the first, play the episode, take the second:
the episode is back. The signed bytes sent twice are one event on every relay.

## The `taken` tags
<a id="taken"></a>

A note stays on the relays for 30 days, and each load of the queue app reads it.
Something must say that it was dealt with, and every device of the listener must
see it. So it is on the list.

- **In the same event as the entry.** The two then live or die together. When
  another device overwrites that event, the entry and the tag are both gone, and
  the next cycle takes the note again. When it does not, both are there. An app
  that wrote the tag first could lose an add; one that wrote the entry first
  could add it twice.
- **By note, not by episode.** A listener may want an episode again after they
  played it. A second press is a second note.
- **An episode that was there already needs one too.** Without it, the note would
  bring the episode back as soon as it is played.
- **Not a deletion of the note.** A kind `5` for each note costs one more
  signature, and a relay may ignore it.
- **16 hex characters** are 64 bits: enough that no two notes of one listener
  match, and 48 bytes shorter than the whole id.

**Why 31 days, and why nobody can take a note after its tag is gone.** A tag goes in
an event signed at least 31 days after the note. Its `created_at` is at least that
late. A device publishes over it only when its own clock is less than 10 minutes
behind that date (step 7), and by such a clock the note is past 30 days. So a
device with a slow clock is stopped by one rule or the other. The day between 30 and
31 is much more than those 10 minutes; it costs one tag for one more day.

**Why a tag is never dropped to make room.** The tag that goes is the one whose
episode comes back. A note that waits costs the listener nothing they had.

## A note among the listener's own changes
<a id="note-time"></a>

A device can be offline with changes in its log when a note arrives. Two cases look
the same on the list, and only the time tells them apart:

- `X` is on the queue. The listener presses "+ Queue" for `X` on the web at 10:00,
  and deletes `X` on the offline phone at 11:00. They want it gone.
- They delete it on the phone at 10:00, and press at 11:00. They want it.

So the note goes among the changes at its own time. The clocks of two devices
differ by seconds, and this needs no more than that. The one case where a few
minutes matter is a sender with a fast clock: the note arrives "from 11:05", the
listener sees it at 11:00 and deletes it at 11:01. Hence "or when this device
first opened it, if that is earlier": nobody can act on an entry before their
screen could show it.

The same two cases come back one cycle later, and a second opinion found on 2026-12-25
that the draft lost the second one there:

<a id="once"></a>

- **A change is applied to an event once.** A device removes `X`, the listener presses
  for `X` again, and the device publishes both: `X` is on the list, and the note is
  taken. Seconds later it reads its own event back. The removal is not final yet, so it
  was applied again; the note was taken, so it was not. `X` was gone, with nothing left
  to bring it back. A change that is in the event is now left alone.
- **A press that another device took still counts.** The phone removes `X` offline at
  10:00, the press comes at 11:00, and a laptop takes it. The phone comes back at 12:00
  with its old removal and sees only a `taken` tag. The tag has a date, and that is
  enough to know that the note is worth one decrypt.

Notes are not kept in the log, because the `taken` tags already say what is still to
do. That leaves nothing on the device that could disagree with the list.

## Added from
<a id="added-from"></a>

Reed asked for a mark that says which app added an entry, and Chad said yes to it
([#523](https://github.com/ChadFarrow/boostmebitch/issues/523)). The note names the
app. But a second device of the listener, or the same one after a reload, would have
to open the note again to know it, which is a request to the signer for one line of
text. So the name goes on the entry, at position 4: 13 bytes for "OnlyBoosts". A
reader that does not know it carries it, by the rule that was there already.

Only an entry that came from a note has it. An entry with no name was added in the
queue app itself.

## A closed queue
<a id="closed"></a>

The add app shows its button when it finds a queue of the listener: no
decrypt, no setting to share. So "Remove from Nostr" cannot just stop writing; the
button would stay, and its notes would go nowhere.

- **A last event, not a kind `5`.** A relay that misses the delete keeps serving the
  old queue. A newer event at the same address replaces it everywhere. The tag is the
  one that [pc20-playlists.md](../pc20-playlists.md) uses for a deleted playlist.
- **An empty queue is not a closed one.** A listener who played everything still
  wants the button.
- **The `taken` tags stay in it.** Without them, a listener who turns the sync on
  again within 30 days gets back every episode they added in that time.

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

1. **How many.** A user has one queue in each app that keeps one, and any number of
   playlists. The app names the queue; the listener names a playlist.
   [NIP-51](https://github.com/nostr-protocol/nips/blob/master/51.md) already
   draws this line: a *standard list* is one replaceable event per user (no
   `d` tag), and a *set* is one of many (a `d` tag, plus `title` and `image`).
   A queue sits between the two: one of many by its `d`, with no title and no
   picture.
2. **Who writes.** The app the user plays in writes the queue, on each of their
   devices, at every finished episode. A playlist is usually written by its author, in one app,
   now and then. The queue needs the [cycle](../pc20-queue.md#the-cycle);
   a playlist mostly does not.
3. **What other apps do with it.** A queue stored as a playlist — a set with
   `d` `queue`, say — shows up in every playlist browser as a playlist, and a
   playlist editor that rebuilds its tags can drop or reorder its entries.

Size separates them too. A queue of 50 items is about 10 KB encrypted. Chad's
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

## Its own kind, and why 32334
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

**Why `10334` is gone.** Chad chose it on 2026-12-05 for one queue per listener. A
kind from 10000 to 19999 is replaceable: a relay keeps one event per key and kind,
whatever its tags say. Two apps with a queue each would delete each other's.
[One queue per app](#one-per-app) needs an addressable kind, 30000 to 39999, where
a relay keeps one event per key, kind and `d`. No app shipped kind `10334`, and no
REQ ever found an event of it, so there is nothing to move and nothing to read. Do
not write it.

**Why `32334`** (Reed's proposal, Chad's yes, 2026-12-25). It stands beside
playlists at `32333`. Checked that day: it is not in the NIPs kind table
(`nostr-protocol/nips@d391871`), not in registry-of-kinds (`@c3fb60f`), and not in
any of the registry's 15 open pull requests. A read-only REQ found no event of it on
the eleven relays that answered: nos.lol, relay.primal.net, relay.ditto.pub,
relay.damus.io, relay.nostr.net, nostr.mom, nostr.wine, offchain.pub,
relay.snort.social, relay.onlyboosts.social and purplepag.es. relay.nostr.band did
not connect. That is a floor, and the lesson of `10333` is that unregistered is not
unused.

**Not `30334`**, the number that would match the old one. A REQ on 2026-12-05 found
17 events of it from 6 pubkeys on relay.ditto.pub, from an app not identified.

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

- **An add is an encrypt and a sign**, not only a sign. Taking it is a decrypt of
  the note, then an encrypt and a sign for the list.
- **An app whose signer has no NIP-44 cannot add.** It should say so.
- **A NIP-55 signer cannot open the queue on a cold start** (see
  [Signers](#signers)).
- **Relays still see when the queue changes and how big it is.** Waiting
  before a publish blurs the times; nothing hides them.
- **No public mode.** Favorites allow both and pay for it in rules: the mode
  belongs to the list, a mode change is a merge, a claim retires with its
  entry. A queue with one mode needs none of them.

### What is left to see from outside
<a id="outside"></a>

An add note is a public event with a private inside. Anyone can read the pubkey, the
kind, the date, the expiration and the size, and so count the presses and date them.
The kind itself says "this person uses a synced queue". An `alt` with the app's name
would say where they were browsing, so it has none.

The size says little. NIP-44 pads: a note with UUID guids is about 272 bytes inside
and 516 outside, and so is any note from 257 to 320 bytes. "End" and "next" look the
same, and so do queues with any `d`. A long item guid, such as a
URL, moves it to the next step, so a note for a show with long guids can look different
from the rest.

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
- **Kind `10333` is still written feed-first**, though its readers take both forms
  since 2026-12-25 ([PR 59](https://github.com/ChadFarrow/PC20-Nostr/pull/59)). So an
  app that writes both kinds writes two item forms.
- **Do not run queue tags through a favorites merge.** It bands entries by feed, which
  is not the order of a queue. An app that vendored the favorites reference before
  PR 59 also has the older fault: it rewrites a four-value item-first tag with the
  wrong feed (the review's finding 3).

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

**Our own event is no witness.** A device that publishes twice in a row reads back
an event that names its first one. That says only that the device read itself. So a
change counts from the last event of this device that holds it.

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

- **A relay that is behind gets the newest event again.**<a id="behind"></a> One
  relay's `OK` is enough to call a publish sent, and the others may have missed it.
  A second device that reaches only those others reads an old list, with an old mark
  that agrees, and writes over the new one. So the event is spread at the next read.
  It costs no signature, and the change stays in the log until every relay that
  answered has it. A relay that [refuses the kind](#refuses) is left out of that: with
  one device there is no next writer whose `previous` would confirm the change.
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

## The playing item is first
<a id="head"></a>

Until 2026-12-25 a listener could start any entry and it played where it stood. Reed
did that every day, because to move an episode up took many taps
([boostmebitch#1064](https://github.com/ChadFarrow/boostmebitch/issues/1064)). With
the playing item always first, the list reads "now playing, then what comes next", on
every device, and "next" has one meaning.

- **A `move`, not a new change.** The log had one for "to the top" already, and it
  replays like any other.
- **Written when the entry is first already**, because the list that it is applied to
  may be another one. A ends, B goes on, and only then an old `next` note comes in: at
  the time of its press A was still first, so it lands above B. The move of B, made
  later, puts it right. With nothing to move, the change is dropped and nothing is
  published.

### Two devices that play
<a id="two-players"></a>

A phone plays A. A laptop where nothing plays takes a `next` note and puts X at the
top. If the phone then published "A is first", and a second device that plays B did
the same, each would answer the other for ever. So only a press, or the next entry's
start, moves an entry. The phone shows A first by itself, and plays X after it, which
is what the listener asked for.

### The entry stays while it plays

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

The draft of 2026-12-05 left the number to each app. Now an add app refuses at the
same number that makes a note wait, so the spec names it: 50, which Reed accepted
on #523. A join is the exception. When a second device brings its own queue, a
refusal would delete episodes that the listener chose, so those go in up to 200.

**A note that finds no room waits; it is not refused.** The listener saw "added" on
another site. Nobody is there to read a refusal, and the next finished episode makes
room.

The wire limits are 200 entries and 300 `taken` tags. Both full, `content` is
54,704 bytes, under strfry's default event size of 65,536. With 400 `taken` tags it
would be 65,628, past it. 300 in 31 days is about ten adds a day from other apps.
See [Sizes](#sizes).

## Relays
<a id="relays"></a>

Two apps that read and write different relays do not see each other's
changes. The only set both can work out on their own is the user's NIP-65
write relays, so the spec makes that the base. A user with no NIP-65 list needs
more, so some relays are named for everybody. The first three are nos.lol,
relay.primal.net and relay.ditto.pub. All three answered a REQ for both kinds on 2026-12-25. **An answer
to a read is not a yes to a write**: whether they store the kinds is not measured,
because that takes a real event. relay.fountain.fm closed both REQs with "kinds not
supported", so it is no use here. The defaults on 2026-12-05, from the
[favorites review](pc20-favorites-review-2026-11-29.md) and onlyboosts
`favorites-read.js` at `016bfea`:

- Boost Me Bitch reads and writes NIP-65 plus relay.damus.io,
  relay.primal.net, nos.lol and relay.fountain.fm (the review, at
  `fd50f103`).
- onlyboosts reads nos.lol, relay.primal.net, relay.ditto.pub and
  relay.mostr.pub, plus NIP-65. It stopped reading relay.damus.io on
  2026-10-30, when that relay answered nothing; it still publishes there.
- **Both read only nos.lol and relay.primal.net by default.**

**relay.onlyboosts.social** is the fourth. Reed asked for it, and Chad said yes on
2026-12-25, for these two kinds and for nothing else: boost notes stay as they are, and
favorites, settings and the rest never go there. The relay's owner must allow the
kinds first.

### A relay that refuses
<a id="refuses"></a>

A relay that does not take a kind can still answer a read of it, with nothing.
relay.onlyboosts.social did so on 2026-12-25: an EOSE and no event. Without a rule,
that one honest answer breaks three others:

- **The trusted read.** When only that relay is reached, "nobody has a queue" looks
  proven, and a new device starts an empty one over the real one.
- **A relay that is behind gets the event again.** It is behind at every read, so it
  gets the event at every read, for ever.
- **A change is final when no relay is behind.** It never is.

So what it says about the kind does not count, until it takes one.

- **Why not go by the text of the refusal.**
  [NIP-01](https://github.com/nostr-protocol/nips/blob/master/01.md) has no prefix for
  "I do not take this kind": a relay may say `blocked:`, `restricted:`, or `error:`
  "for when none of that fits". So every no counts but the few that are clearly
  something else. `replaced:` is not in NIP-01;
  [strfry](https://github.com/hoytech/strfry/blob/1d71b84/src/apps/relay/RelayWriter.cpp)
  sends it with `false` when it holds a newer event.
- **Why the second `error:` in a row counts.** An error that comes back each time is a
  refusal, whatever it is called, and would be a loop.
- **A relay can say yes and keep nothing.** strfry can be set up to do that on purpose
  (`ShadowReject`, the same file). One more try, and then it counts as one that refuses.
- **Asked all the same.** The add app may have a note on that relay alone, and an event
  proves itself: it is signed.
- **Why relay.onlyboosts.social starts as one that refuses.** A new device has sent
  nothing, so it has no answer to go by. For this relay we know it. The first `OK`
  `true` ends it, so nobody has to change a list when Reed allows the kinds.
- **What is left.** The same can happen with a listener's own relay that a new device
  does not know yet: alone, reached first, and empty. That is rule 1 of favorites,
  with the same limit.

## Signers
<a id="signers"></a>

A private queue reads with a decrypt. Boost Me Bitch's 2026-11-22 plan records
that a NIP-55 signer (Amber on Android, called from a web app) leaves the app
for every request and shows the plaintext on its approval sheet. So a NIP-55
user opens the queue with a button, as Boost Me Bitch's favorites unlock
already works. A NIP-07 extension or a NIP-46 bunker can decrypt without
leaving the app; whether Clave asks for each request was not checked.

Each add note is one more decrypt. That is why the list names a taken note by its
id, outside the note: a device can skip it without opening it. And why a device
keeps what each note said.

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

Computed on 2026-12-25: "OnlyBoosts" at position 4 makes an entry 130 bytes, and a
`taken` tag is 42.

| entries, all with a name | `taken` tags | plaintext | `content` |
|---|---|---|---|
| 50 | 0 | 6,551 | 9,648 |
| 50 | 30 | 7,811 | 11,012 |
| 50 | 300 | 19,151 | 27,396 |
| 200 | 300 | 38,801 | 54,704 |
| 200 | 400 | 43,001 | 65,628 |

An add note is about 272 bytes of plaintext and 516 of `content`. The address of the
queue is 92 of them.

The 60,000-byte plaintext limit falls at about 508 entries. Item guids that are
URLs make each entry longer, so the limit comes sooner.

## Considered and rejected
<a id="rejected"></a>

- **Every app writes the list (design A).** The draft until 2026-12-25. See
  [Two roles](#two-roles).
- **The whole queue in the note.** An add app would send the list as it should be.
  That is design A again, with one more event.
- **A `taken` list in an event of its own.** The entry and the tag could then be
  lost apart, which is the one thing they must not do.
- **The queue's address in a public tag of the note.** See
  [The note names its queue](#note-queue).
- **A number for the place.** "Third" means another episode by the time the note is
  taken. "End" and "next" still mean the same.
- **One event per entry (design C).** An addressable event per item, with a
  rank tag for order. No write is lost between apps. Rejected: a queue of 50 is
  50 events, a clear or a reorder is many signatures — a NIP-46 or NIP-55
  signer can prompt for each — and a missed event is a silently missing
  entry.
- **One queue per listener, kind `10334`.** The draft until 2026-12-25. See
  [One queue per app](#one-per-app).
- **The playlist kind with a reserved `d`.** See
  [A queue is not a playlist](#not-a-playlist).
- **Public.** See [The queue is private](#private).
- **Kind `30078`, kind `10333`, NIP-51 lists.** See [Its own kind](#kind).
- **An append-only log of change events.** Every load replays them, it still
  needs a snapshot to compact, and a wrong clock reorders an add and a remove.

## Who would build what
<a id="adoption"></a>

Read on 2026-12-25. Nothing below has run; re-read the code before trusting a
name.

**Boost Me Bitch**, the queue app (`ui-batch` at `c909ee15`). Today the queue is
local only (`bmb:listen_queue:<npub>`), ordered, at most 50. It would need: a module
that reads, applies and writes; the log and the read-back; a read on load and on
focus, and a live subscription; a batch lookup of the entries, keeping any that do
not resolve; the switch, on and off; items with no feed guid kept on the device; the
signer checks, with a button for NIP-55; tests against a test relay with a throwaway
key. Two things in its code differ from this format:

- `storage.listenQueue` cuts the queue at `LISTEN_QUEUE_CAP` when it reads it
  (`lib/storage.ts`), and drops an item with no audio address. A join past 50 would
  lose items, and so would an entry that did not load yet.
- `epKey` (`lib/util.ts`) tells items apart by the item guid alone. Here an item is
  the pair.

**OnlyBoosts**, the add app (`main` at `5e207f2`). It has no queue. Its episode page
holds both guids (`assets/js/episode-page.js`). It would need: a "+ Queue" button
where both guids are known and the listener has a queue; the
note, encrypted and signed; the signed event kept until a relay takes it; `8334` in
`SITE_SIGN_KINDS`. The permissions that it asks of a remote signer name kinds to
sign and no `nip44_encrypt` (`signerPerms`, `login-widget/src/lib/siteApi.js`), so a
signer may ask the listener at the encrypt step.

## Open questions
<a id="open-questions"></a>

- **When relay.onlyboosts.social takes kinds `32334` and `8334`**: Reed's step.
- **Where the button goes on OnlyBoosts**, and whether its radio gets a queue of its
  own: Reed has not decided
  ([#523](https://github.com/ChadFarrow/boostmebitch/issues/523)).
- **`move`**: what a queue screen needs it to say, beyond "next".
- **`remove`**: Chad decides, if a queue screen asks for it.
- **Whether the named relays store both kinds.** A read cannot show it.
- **When playlists write the same item tag.** Since 2026-12-21
  ([PR 65](https://github.com/ChadFarrow/PC20-Nostr/pull/65)) every reader of a
  playlist reads a song in both orders, and the item-first one is this queue's
  tag, so one parser reads both. Playlist writers keep feed-first
  (`["i","podcast:guid:F","podcast:item:guid:X"]`) until every reader is live;
  the queue has no old data and starts item-first.
