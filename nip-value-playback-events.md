# Value Playback Events on Nostr

`draft` `optional`

Kinds `3369`, `33369`, `23369`

A Podcasting 2.0 app can pay while something plays: streaming sats on a timer,
or an auto-boost for each song. **Kind `3369` is a quiet record of one such
payment.** It says what a boost note says — what was paid, where it was heard,
how much, by whom, from which app — but it is not a post. It is there so that
apps such as Boost Me Bitch and OnlyBoosts can share the data of automatic
boosts. It fills nobody's feed and it notifies nobody, the artist included.

To read them, ask a relay:

```json
{"kinds": [3369], "#i": ["podcast:guid:<feed guid>"]}
{"kinds": [3369], "#i": ["podcast:item:guid:<item guid>"]}
{"kinds": [3369], "authors": ["<the listener's public key, hex>"]}
```

The first finds all records of a show or an album, the second those of a song or
an episode, the third those of one listener.
[If you only read](#if-you-only-read) says how to use the answer.

**Status, 30 December 2026.** Boost Me Bitch wrote about 200 records in an
earlier form from August to 12 December 2026, then stopped. Since 30 December 2026
it writes the form below on its test site only, for a listener who chose it. No
other app is known to write it, so read each rule as a design decision and not as
observed practice.

## A boost note and a quiet record

A person who presses boost gets a [boost note](pc20-boost-notes.md), kind `1`.
An automatic payment gets a quiet record, kind `3369`, when the listener turned
that on. The two hold the same information:

| What it says | Boost note, kind `1` | Quiet record, kind `3369` |
|---|---|---|
| What was paid | the `i` tags: feed, then item | the same: the **first** feed and its item |
| Where it was heard | the `i` tags after that | the same |
| The kinds of those ids | one `k` for each kind | the same |
| A web page for each id | position 2 of the `i` tag | the same |
| How much | `amount`: what the person **chose** | `amount`: what **settled** |
| Who paid | the key that signs, or `sender`; the name in the text | the key that signs; `name`. [An anonymous record](#an-anonymous-record) does not say it |
| Which app | `client`; `via <app>` in the text | `app`; `via <app>` in `alt` |
| The sentence | in the text | in `alt` |
| The page of the paid thing | a link in the text | `r` |
| Boost, stream or auto | always a boost | `action` |
| When it was heard | — | `start`, `end`, `position`, `session` |
| Message, picture, mentions, zap receipt | in the note | [left out on purpose](#left-out-on-purpose) |

**One difference in order.** When a person boosts an episode and a split pays
the song in it, the note names the episode first, because that is what they
boosted. A quiet record covers one payment, so the thing that got **this**
payment comes first: the song.

## Two examples

The guids, names and addresses are made up. `id`, `pubkey` and `sig` are left
out.

**A song, heard in a podcast episode.** The first two `i` tags are the song's
own feed and the song. They were paid. The next two are the show and the
episode where the listener heard it.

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

**A plain episode.** The episode was paid, and there is no other place to name.

```json
{
  "kind": 3369,
  "created_at": 1798632605,
  "content": "",
  "tags": [
    ["i", "podcast:guid:bbbbbbbb-bbbb-5bbb-8bbb-bbbbbbbbbbbb", "https://app.example.com/show/example-podcast"],
    ["i", "podcast:item:guid:https://podcast.example.com/episodes/42", "https://app.example.com/episode/42"],
    ["k", "podcast:guid"],
    ["k", "podcast:item:guid"],
    ["amount", "50000"],
    ["action", "stream"],
    ["start", "1798632000"],
    ["end", "1798632600"],
    ["position", "2120"],
    ["session", "example-session-1"],
    ["app", "ExampleApp"],
    ["name", "Example Listener"],
    ["r", "https://app.example.com/episode/42"],
    ["alt", "50 sats streamed to Episode 42 from Example Podcast via ExampleApp"]
  ]
}
```

## Kinds

| Kind | Range | Kept by relays | Purpose |
| --- | --- | --- | --- |
| `3369` | regular | yes | the quiet record: one per automatic payment |
| `33369` | addressable | the latest per `(pubkey, kind, d)` | one person's total for a feed, an item or an artist |
| `23369` | ephemeral | no | the same record, live, for a dashboard or a stream overlay |

An app that writes only `3369` is complete. The other two are optional.

**The numbers are self-assigned, not given by a NIP.** On 30 December 2026 none
of the three was in the
[NIPs table](https://github.com/nostr-protocol/nips/blob/master/README.md) or in
the [registry of kinds](https://github.com/nostr-protocol/registry-of-kinds).
If a later NIP takes one, a filter for that kind returns both types of event.
Check again before you depend on them.

## Kind 3369: the quiet record

### When to write one

1. **One record for each automatic payment, when it settled.** Not one per
   listen, and not one per show: three songs paid in one episode are three
   records. A payment that a value block splits across several recipients is
   still one payment, so it gets one record and not one per recipient.
2. **Automatic payments only.** A boost that a person pressed has its boost note
   or its zap receipt. A second event would only make each reader remove
   duplicates.
3. **Off until the listener turns it on.** Quiet is not private: anyone can look
   up what this person listened to, when, and what they paid. A listener who
   agreed to post boosts did not agree to this. Ask for it by itself.
4. **An anonymous payment never gets a record under the listener's key.** Leaving
   `name` out is not enough: that key is the person. A payment is anonymous when
   the listener chose to hide who they are, also when the app then sends a default
   name. `start` and `end` of another record never cover time that was heard as
   anonymous. When the listener chose it, the app MAY sign
   [an anonymous record](#an-anonymous-record) with its own key.
5. **No record when you do not know that the payment settled.** A wallet that
   does not answer in time may have paid or not
   ([NIP-47](https://github.com/nostr-protocol/nips/blob/master/47.md)). A signed
   record cannot be corrected later, so write nothing.
6. **No private feed in a record.** When the paid feed is private — a members'
   feed, or one whose address holds a key — write no record. When a song was
   heard in a private show, write the song and leave the show out everywhere: no
   guid, no URL, no title in `alt`.

### Tags

| Tag | Value | Required |
| --- | --- | --- |
| `i` | `podcast:guid:<feed guid>`, optional URL hint | yes |
| `i` | `podcast:item:guid:<item guid>`, optional URL hint | when an item was paid |
| `i` | more pairs: where it was heard | when that is another place |
| `i` | `podcast:publisher:guid:<guid>`, optional URL hint | no; the artist of the paid thing, after the pairs |
| `k` | the kind of an `i` tag's id | one for each kind the `i` tags hold |
| `amount` | millisats that settled, as a string | yes |
| `action` | `stream` or `auto`, as in the payment's boostagram | yes |
| `start` | unix seconds: start of the time this payment is for | yes, but never in an anonymous record |
| `end` | unix seconds: end of that time | the same |
| `alt` | the sentence | yes |
| `app` | the boostagram's `app_name` | yes, when the payment carried one |
| `name` | the boostagram's `sender_name` | when the payment carried one |
| `position` | seconds into what was playing, the boostagram's `ts` | no |
| `session` | any string; the same for all records of one listen | no |
| `r` | the page of the paid thing on the sender's site | no |
| `bolt11`, `preimage` | the invoice and its preimage, when the payment had exactly one | no |

`content` is an empty string. `created_at` is the moment the payment settled, also
when the record is signed later.

7. **The `i` and `k` tags follow [the boost note's rules 13 to
   16](pc20-boost-notes.md#tags):** one id in each `i` tag, the URL hint at
   position 2, each item right after its own feed, and a guid too long to send is
   left out, never cut. Rule 8 sets the order of the pairs. The feed always comes
   before its item, also when there is only one pair. Leave out an item whose feed
   you cannot name; when that item is the paid one, write no record.
8. **The first feed and its item are what was paid. All later ones are where it
   was heard:** first the show and the episode, then the playlist. Write only what
   you know. A song played from its own album needs no second pair, because its
   feed is already the first tag.
9. **Take the ids from the payment, not from the player.** A payment is for time
   already heard, so the player is often on the next song when it settles.
10. **`amount` is what settled.** Add up the parts that succeeded. This is not the
    boost note's rule, where the amount is what the person chose: a record says
    that money moved.
11. **`alt` is the boost note's sentence**, with the
    [same rules](pc20-boost-notes.md#the-sentence) for `<what>`, `<artist>`,
    `<where>` and `<app>`, and for cleaning a name. Only the start is different.
    `<N>` is `amount` ÷ 1000, rounded down:

    ```
    <N> sats streamed to <what>[ by <artist>][ from <where>][ via <app>]
    ```

12. **`name` is the name that the payment itself carried.** Do not add one for the
    record alone.
13. **An auto-boost with a fixed amount for each song** puts the time the song was
    heard in `start` and `end`. If it fires at one moment, both hold that moment.

### Left out on purpose

**A writer MUST NOT add a `p` tag for the artist or the show.** The other rows say
what this format has no place for.

| Not in a record | Why |
|---|---|
| `p` for the artist or the show | it could notify them every few minutes |
| `imeta`, a picture | nothing shows the record, so nothing shows the picture |
| `t` `boostagram` and `value4value` | readers find boost notes by them, and would show the records as boosts |
| `q`, a zap receipt | an automatic payment has none |
| the message | an automatic payment has none that the listener typed for it |

### An anonymous record

The app signs it with its own key, for a listener who chose that. It says what was
paid, where it was heard, how much and when it settled. **It has no name and no key
of the listener.** All other rules stay.

- **No `name`, no `position`, no `start` and no `end`.** The end of one record is
  the start of the next one, so these times would join the records of one listen.
- **`session` holds a new random value for each record**, or it is left out. With
  it, two listeners who pay the same in the same second make two events.
- **Send it to the app's own relays**, never to the listener's list, which points
  to them.
- **It has no proof of payment.** An app's server that signs for its listeners
  signs what a browser tells it. So it takes no text from there, only guids and
  numbers, and reads each title itself.

```json
{
  "kind": 3369,
  "created_at": 1798632005,
  "content": "",
  "tags": [
    ["i", "podcast:guid:aaaaaaaa-aaaa-5aaa-8aaa-aaaaaaaaaaaa", "https://app.example.com/album/example-album"],
    ["i", "podcast:item:guid:example-song-1", "https://app.example.com/song/example-song-1"],
    ["k", "podcast:guid"],
    ["k", "podcast:item:guid"],
    ["amount", "100000"],
    ["action", "auto"],
    ["session", "11111111-1111-4111-8111-111111111111"],
    ["app", "ExampleApp"],
    ["r", "https://app.example.com/song/example-song-1"],
    ["alt", "100 sats streamed to Example Song by Example Artist via ExampleApp"]
  ]
}
```

### Signing and sending

14. **Never open a signer's question from a page that is not on the screen.** A
    record comes every few minutes, and an app often cannot know before the first
    question whether the signer will ask.
    - An app MAY ask while it is on the screen, once for each record at most. Its
      settings tell the listener to allow kind `3369` for always in the signer.
    - A record that waits for a signature stays on the device. It goes out only
      under the account that paid. When the listener turns the records off, drop it.
    - One "no" drops all records that wait, and the app does not ask again in that
      session.
15. **To try again, send the same signed event.** A relay keeps one copy of it. A
    new signature makes a second record, and it counts as a second payment.
16. **A record never stops a payment.** The sats have already moved. A relay or a
    signer that fails costs one record and nothing else.

### If you only read

- **Use the three filters at the top.** `"kinds": [1, 3369]` with `#i` finds the
  notes and the quiet records together. A playlist has a feed guid, so the first
  filter finds its records too. An item guid is unique only inside its feed, so
  check the feed in each answer.
- **Tell paid from heard by order.** Go through the `i` tags from top to bottom
  and skip the other tags. A `podcast:guid` starts a pair, and a
  `podcast:item:guid` belongs to the feed before it. The first pair was paid. Each
  later pair with an item is an episode where it was heard. A later feed alone is
  a playlist, or a show with no episode. A `podcast:publisher:guid` is the artist
  of the paid thing.
- **Add an amount only to what was paid.** The filter also returns records where
  your show is only the place where a song was heard. Those sats went to the song.
- **Read the tags, never `alt`.** Its words can change.
- **Accept the older records.** They are still on relays. They hold one pair, a
  `k` after each `i` tag, and other words in `alt`. The steps above read them as
  they are; skip an item with no feed before it. An earlier version of this
  document put the item guid at position 2 of the feed's `i` tag. No app is known
  to have written that, but if position 2 starts with `podcast:item:guid:`, it is
  the item and not a URL.
- **A record is a claim by the key that signed it, not a proof.** Most ways to pay
  give no public proof. It is good for statistics and wrong for settling an account.
- **A record with no `start` is an anonymous one.** An app signed it, so its author
  is not a listener. Add it to the song's sum, never to a person's.

## Kind 33369: one person's total

An addressable event with one person's total for one feed, item or artist, so
that a reader gets one event and not hundreds of records.

**The total is calculated from the `3369` records each time, never counted up.**
It covers all records of its author for that thing, from every app. An app's key is
not a person, so nobody writes a total of anonymous records. Two apps with one key
then read the same records, get the same total, and the second one has nothing to
write. An app that keeps its own counter gets a number that nobody else can check,
and the next app replaces it.

| Total of | `i` tags | `d` | Counts each record with |
|---|---|---|---|
| a feed | `F` | `F` | paid feed `F`, with any item or none |
| an item | `F`, `X` | `F:X` | paid feed `F` and paid item `X` |
| an artist | `P` | `P` | artist `P` in an `i` tag |

`F` is `podcast:guid:<feed guid>`, `X` is `podcast:item:guid:<item guid>`, `P` is
`podcast:publisher:guid:<guid>`. `d` is the `i` ids joined with a colon.

- **Count the paid pair only.** A record that names the feed as the place where a
  song was heard adds nothing to that feed's total.
- **An item's `d` holds the feed too.** Item guids are unique only inside a feed.
  With the item guid alone, two feeds with the same item guid would share one
  address, and each write would replace the other.
- **To split `d`, cut at the first colon after `podcast:guid:`.** A feed guid is a
  UUID and has no colon. An item guid is often a URL and has some.
- **Do not put the app's name in `d`.** A reader would then have to know every app
  the person ever used.

### Tags

| Tag | Value | Required |
| --- | --- | --- |
| `d` | what the total is for, as above | yes |
| `i`, `k` | as in `3369`, for that one thing | yes |
| `amount` | total millisats | yes |
| `count` | number of records in the total | yes |
| `alt` | the total in words, for one person | yes |
| `first`, `last` | unix seconds of the earliest and latest record | no |

```json
{
  "kind": 33369,
  "created_at": 1798632700,
  "content": "",
  "tags": [
    ["d", "podcast:guid:aaaaaaaa-aaaa-5aaa-8aaa-aaaaaaaaaaaa:podcast:item:guid:example-song-1"],
    ["i", "podcast:guid:aaaaaaaa-aaaa-5aaa-8aaa-aaaaaaaaaaaa"],
    ["i", "podcast:item:guid:example-song-1"],
    ["k", "podcast:guid"],
    ["k", "podcast:item:guid"],
    ["amount", "1420000"],
    ["count", "14"],
    ["first", "1797000005"],
    ["last", "1798632005"],
    ["alt", "1420 sats streamed to Example Song by me in total"]
  ]
}
```

`alt` says "by me", because without it the number reads as the total of all
listeners.

### Publishing rules

1. **Read the current total before you write.**
2. **`amount` and `count` MUST NOT go down.** A payment does not un-happen, so a
   lower number means that you did not see all the records. Write nothing. `count`
   lets a reader who sees more records know that the total is behind.
3. **Never write after a read you do not trust.** A relay that did not answer is
   not a zero.
4. **Write only when `amount` or `count` changes.** Compare these two numbers, not
   the whole event. Two apps use other words in `alt`, and a comparison of the
   whole event makes them replace each other's event forever.

### Totals across people

To find what a song earned from all listeners who publish, add up the `33369`
events of all authors with one `#d` filter. **Use `#d`, not `#i`:** `#i` for a feed
returns the feed's total and also the totals of its items, which the feed's total
already holds.

A total signed by the podcaster is not a `33369`. They did not make those payments
and have no records to calculate it from.

## Kind 23369: the live record

The same event as `3369`, tag for tag, with another kind number. A relay sends it
to the apps that listen at that moment and does not keep it. An app MAY send both
for one payment. A reader that listens to both kinds then counts only the `3369`.

An empty read afterwards is correct and is not a refusal.

## Relays

- **Send `3369` to relays that the listener's other apps read**, such as the write
  relays of their
  [NIP-65](https://github.com/nostr-protocol/nips/blob/master/65.md) list. A total
  is only right when each app can see all the records. Never an anonymous one.
- **Plan for one record per song, not for the timer.** A payment every ten minutes
  is 144 records in a full day. A music show with one payment per song is several
  times that rate, and that rate meets a relay's limit first.
- **Test each relay: write, then read back.** A relay can answer `OK` and keep
  nothing.

Read on 30 December 2026, with nothing written: `relay.damus.io` and
`relay.primal.net` still hold records from August to December.
`relay.fountain.fm` answers "kinds not supported".

## Privacy

**The records of one key are a public listening history with times.** That is why
they are off by default (rule 3).

- **The key.** Sign with the listener's own key only after they turned the records
  on. For everyone else there is [the anonymous record](#an-anonymous-record), under
  the app's key. A pattern stays: some records of one show, a few minutes apart, can
  be one listen, and a playlist that one person plays can point to them.
- **The totals are easier to search than the records.** One `#d` filter shows who
  paid a song and how much, and a total never goes down. Ask for `33369` with its
  own switch, also off by default.
- **There is no way back.** A deletion (kind `5`) is only a request, and it does not
  lower a total. Say this before the listener turns it on.

## Test vectors

Write these as tests in your app. Each one names an error that the simple code
makes.

1. **One of four recipients fails.** `amount` is the sum of the three that
   succeeded.
2. **The wallet never answers.** No record.
3. **An anonymous payment.** The listener's key signs nothing. A test that only
   checks for a missing `name` does not find the leak. When the app writes anonymous
   records: two payments of one listener give two records with another `session`
   each, and with no `name`, `position`, `start` or `end`.
4. **The song changes before the payment settles.** The first pair is the song that
   was paid, not the one that plays now.
5. **A song `S` of feed `A`, heard in episode `E` of show `F`.** The `i` tags in
   order: `A`, `S`, `F`, `E`. Then two `k` tags, and no `p` tag, also when the feed
   names the artist's key. A sum for show `F` or episode `E` does not count this
   record. A sum for `S` does.
6. **A song `S` of feed `A`, played from playlist `P`.** The `i` tags in order: `A`,
   `S`, `P`.
7. **Three songs paid in one episode.** Three records.
8. **A song heard in a private show.** The record names the song only, and nothing
   in it names the show. When the private show itself is paid: no record.
9. **A reader gets a record with a `k` after each `i`,** and one with all `k` tags at
   the end. It reads the same pairs from both.
10. **Two feeds use the same item guid.** Two totals with two `d` values, each with
    its own records only.
11. **Two apps, one key, the same records, other words in `alt`.** After the first
    app writes the total, the second writes nothing.
12. **A stored total of 84 records, and a read that returns 40, or none.** Nothing
    is written.
13. **A `23369` that reads back empty.** The test passes. Only a refused write is a
    failure.

## What this format does not do

- **It does not count listeners.** The number of authors is only the number of
  people who publish. Do not show it as the audience.
- **It does not join two apps.** Records from two apps are two payments, so add
  both. `session` has a meaning inside one app only.
- **It does not say what each recipient got.** One record holds the payment's total.

## Open question

**May a total ever go down?** Rule 2 is right for payments that happened, and wrong
for a person who wants less of their history in public. A "reset" mark would also
let an app that sees only half of the records erase the total. No answer yet.

## Implementations

Boost Me Bitch (`boostmebitch`) is the only app known to write these kinds. Its
earlier form of `3369`, and its `33369` totals for whole feeds, are in
[`lib/nostr/value-playback.ts`](https://github.com/ChadFarrow/boostmebitch/blob/05d32038/lib/nostr/value-playback.ts),
read at `05d32038`. That code has been switched off since 12 December 2026. It
does not write `23369`.
