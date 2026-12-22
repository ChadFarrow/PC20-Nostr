# Add podcast IDs to your Nostr app

This page is for a developer, or a developer's coding agent. It shows how to
tag a Nostr event with the podcast or song it is about, and how to read those
tags back. The standard is
[NIP-73](https://github.com/nostr-protocol/nips/blob/master/73.md). This page
is a how-to and defines nothing: where it and a NIP differ, follow the NIP.

The code is plain JavaScript for Node 18 or later, with no packages. What the
relays and the Podcast Index API do was checked on 2026-12-21.

## 1. The two IDs

| ID | What it names | Where it is in the RSS feed |
|---|---|---|
| feed GUID | a show, an album, a music feed | `<channel><podcast:guid>` |
| item GUID | one episode or one song | `<item><guid>` |

- **A feed GUID is a UUID. Write it in lower case.** NIP-73 does not say so,
  but a relay filter matches exact text, and lower case is what apps publish.
- **An item GUID is any string**: a UUID, a URL, `PC20-229`. Copy it exactly as
  your XML parser returns it. Do not change its case, and do not parse it as a
  number: `0012345` and `12345` are two different items.
- **An item GUID is unique only inside its feed.** Send the feed GUID with it,
  or a reader cannot look the episode up.

## 2. Get the IDs

### A. You read the RSS feed (no API key)

Take `<podcast:guid>` from the channel and `<guid>` from the item. That is all.

If your server fetches a feed URL that a user typed, do not use a plain `fetch`:
the URL can point into your own network. Use
[`safe-feed-fetch`](catalog/recipes/safe-feed-fetch/). To parse the feed, use
[`podcast-feed-parser`](catalog/recipes/podcast-feed-parser/).

### B. You have a feed URL or a name, not the GUIDs

Ask [Podcast Index](https://podcastindex.org), a free and open directory.

**Get a key.**

1. Go to <https://api.podcastindex.org/signup> and enter an email address.
   **You cannot use a Gmail address.**
2. Open the activation link in the email that Podcast Index sends you.
3. A second email brings your API key and your API secret.

**Keep both on your server.** Never put them in browser code, a mobile app
binary, a `NEXT_PUBLIC_` variable or a git repository. Set them as
`PODCAST_INDEX_KEY` and `PODCAST_INDEX_SECRET`.

**Sign each request** with four headers:

| Header | Value |
|---|---|
| `User-Agent` | your app's own name and version |
| `X-Auth-Key` | the key |
| `X-Auth-Date` | the Unix time now, in whole seconds (3 minute window) |
| `Authorization` | SHA-1 hex, lower case, of `key + secret + X-Auth-Date` |

```js
// pi.mjs - server only
import { createHash } from 'node:crypto';

const USER_AGENT = 'YourApp/1.0'; // put your app's name and version here

export async function pi(path) {
  const { PODCAST_INDEX_KEY: key, PODCAST_INDEX_SECRET: secret } = process.env;
  if (!key || !secret) throw new Error('Set PODCAST_INDEX_KEY and PODCAST_INDEX_SECRET');
  const now = String(Math.floor(Date.now() / 1000));
  const res = await fetch('https://api.podcastindex.org/api/1.0' + path, {
    headers: {
      'User-Agent': USER_AGENT,
      'X-Auth-Key': key,
      'X-Auth-Date': now,
      Authorization: createHash('sha1').update(key + secret + now).digest('hex'),
    },
  });
  if (!res.ok) throw new Error(`Podcast Index ${res.status}`);
  return res.json();
}
```

```js
import { pi } from './pi.mjs';

const feedUrl = 'http://mp3s.nashownotes.com/pc20rss.xml';
const { feed } = await pi('/podcasts/byfeedurl?url=' + encodeURIComponent(feedUrl));
console.log(feed.podcastGuid); // 917393e3-1b1e-5cef-ace4-edaa54e1f810
```

**The calls you need.** URL-encode each value.

| You have | Call | Read |
|---|---|---|
| a name | `/search/byterm?q=…` | `feeds[].podcastGuid` |
| a feed URL | `/podcasts/byfeedurl?url=…` | `feed.podcastGuid` |
| a feed GUID, you want the show | `/podcasts/byguid?guid=…` | `feed` |
| a feed GUID, you want its episodes | `/episodes/bypodcastguid?guid=…` | `items[].guid` |
| a feed GUID and an item GUID | `/episodes/byguid?guid=<item>&podcastguid=<feed>` | `episode` |

Note the two names: a **feed** has `podcastGuid`; an **episode** has `guid`.
The `id` and `feedId` numbers are Podcast Index row numbers. Never put one in a
tag: no other app can resolve it.

**What the errors mean:**

| Answer | Meaning |
|---|---|
| 401 | the key, the secret or the clock is wrong |
| 403 | the `User-Agent` is refused: it is a library default such as `node`, or sample text |
| 400, or 200 with an empty `feed` | Podcast Index does not have it (400 also means that there is no `User-Agent`) |

The full reference is at <https://podcastindex-org.github.io/docs-api/>. To
copy a tested client instead of the block above, use the recipe
[`podcast-index-client`](catalog/recipes/podcast-index-client/). It keeps "not
found" apart from "could not ask", so you never cache a rate limit as a miss.

### C. The feed has no `<podcast:guid>`

Use the `podcastGuid` that Podcast Index returns for it. Do not make your own
from the current URL: the URL can change, and then your GUID matches nothing.
The
[guid rule](https://github.com/Podcastindex-org/podcast-namespace/blob/main/docs/tags/guid.md)
(a UUIDv5 of the URL) is for the person who publishes the feed. When the feed
does have the tag, the value in the feed wins.

## 3. Tag your event

An event about one episode:

```json
[
  ["i", "podcast:guid:917393e3-1b1e-5cef-ace4-edaa54e1f810", "https://example.com/show/917393e3"],
  ["k", "podcast:guid"],
  ["i", "podcast:item:guid:PC20-229", "https://example.com/episode/PC20-229"],
  ["k", "podcast:item:guid"]
]
```

For an event about the show itself, send only the first two tags.

```js
// tags.mjs
export function podcastTags({ feedGuid, itemGuid, feedPage, itemPage }) {
  const tag = (id, page) => (page ? ['i', id, page] : ['i', id]);
  const tags = [
    tag(`podcast:guid:${feedGuid.toLowerCase()}`, feedPage),
    ['k', 'podcast:guid'],
  ];
  if (itemGuid) {
    tags.push(tag(`podcast:item:guid:${itemGuid}`, itemPage), ['k', 'podcast:item:guid']);
  }
  return tags;
}
```

- **Put one ID in each `i` tag.** The third element is a web page for the
  thing. Leave it out if you have none. Some clients can only link an episode
  through it.
- **Add one `k` for each kind of ID**, not one for each `i`.
- `podcast:publisher:guid:<guid>` (the publisher or artist feed) is optional.
- **More than one feed** (a song inside an episode, a playlist): put each item
  right after its own feed, and put the thing the event is about first. NIP-73
  does not say this. It is the convention in
  [`pc20-boost-notes.md`](pc20-boost-notes.md), a draft. Some readers take the
  first feed and some take the last one, so with two feeds no order is safe in
  every app today.

## 4. Which event

| You want | Kind | Tags |
|---|---|---|
| a boost or comment that most Nostr clients show | `1` | as above |
| a comment in the NIP-22 style | `1111` | `I`, `K` (the thing) and `i`, `k` (the parent) |
| a like | `17` | as above ([NIP-25](https://github.com/nostr-protocol/nips/blob/master/25.md)) |
| a payment | `9734` zap request | as above, and the tags in "Zaps" below |

Kind `1111` is the newer comment kind, but most podcast comments on relays
today are kind `1`. Read both.

### A NIP-22 comment

A top-level comment on an episode
([NIP-22](https://github.com/nostr-protocol/nips/blob/master/22.md)):

```json
[
  ["I", "podcast:item:guid:PC20-229", "https://example.com/episode/PC20-229"],
  ["K", "podcast:item:guid"],
  ["i", "podcast:item:guid:PC20-229", "https://example.com/episode/PC20-229"],
  ["k", "podcast:item:guid"]
]
```

A NIP-22 comment has one root, so this layout has no place for the feed GUID.
That makes the web page in the third element matter more here: without it, a
reader has an item GUID and no feed to look in.

A reply to a comment keeps `I` and `K`. Its lower case tags name the comment
instead: `e` (the comment's id), `["k", "1111"]` and `p` (its author).

### Zaps

1. Read a Lightning address from the feed's `<podcast:value>` block. For
   `name@host`, fetch `https://host/.well-known/lnurlp/name`.
2. Check that the answer has `"allowsNostr": true` and a `nostrPubkey`. Not
   every server does. If they are missing, you can still pay the address, but
   there will be no zap receipt.
3. Build a kind `9734` zap request and sign it with the listener's key
   ([NIP-57](https://github.com/nostr-protocol/nips/blob/master/57.md)). It
   must have exactly one `p` tag, the recipient's Nostr key. A feed seldom
   names one; the podcast zap receipts that we read have the server's
   `nostrPubkey` there.
4. Send the signed event to the `callback` URL. **Do not publish it to a
   relay.** The answer holds an invoice in `pr`.
5. Check that the amount in the invoice is the amount you asked for, then pay
   it. The server publishes the kind `9735` receipt to your `relays`.

```js
// zap.mjs
export function zapRequest({ msats, nostrPubkey, relays, podcastTags, comment = '' }) {
  return {
    kind: 9734,
    created_at: Math.floor(Date.now() / 1000),
    content: comment,
    tags: [
      ['relays', ...relays],
      ['amount', String(msats)],
      ['p', nostrPubkey],
      ...podcastTags,
    ],
  };
}

export function zapCallbackUrl(callback, msats, signedRequest) {
  const url = new URL(callback); // the callback can already have a query
  url.searchParams.set('amount', String(msats));
  url.searchParams.set('nostr', JSON.stringify(signedRequest)); // encodes it for you
  return url.href;
}
```

Amounts are in millisats: 21 sats is `21000`. For the wallet, the invoice and
the amount check, use
[`lightning-wallet-payments`](catalog/recipes/lightning-wallet-payments/).

## 5. Read the events

```json
["REQ", "show", {
  "kinds": [1, 17, 1111, 9735],
  "#i": ["podcast:guid:917393e3-1b1e-5cef-ace4-edaa54e1f810"],
  "limit": 100
}]
```

- For one episode, use `"#i": ["podcast:item:guid:PC20-229"]`. An item GUID is
  unique only in its feed, so also check the feed GUID on each event you get.
- For everything about podcasts, use
  `"#k": ["podcast:guid", "podcast:item:guid"]`.
- For NIP-22 comments and their replies, use `"#I"`. The filter above finds
  only a comment that carries the feed GUID, and most do not.
- **A zap receipt is signed by the payment server, not by the listener.** To
  find a listener's zaps, filter on `#P`, not `authors`. NIP-57 makes the `P`
  tag optional, so this can miss some.
- **Check the tags of every event yourself.** A relay can ignore a filter that
  it does not support: `relay.fountain.fm` ignores `#P` and returns other
  people's zaps.
- Relays to try: `wss://relay.fountain.fm`, `wss://relay.primal.net`,
  `wss://nos.lol`. The first one does not accept kind `1111`.

**Read the IDs of a zap** from the receipt, then from the request inside it.
NIP-57 does not require the server to copy `i` and `k` to the receipt. The
servers that we saw do copy them.

```js
// ids.mjs
export function podcastIds(event) {
  const ids = (tags) =>
    tags.filter((t) => /^i$/i.test(t[0]) && /^podcast:/.test(t[1] ?? '')).map((t) => t[1]);
  const found = ids(event.tags);
  if (found.length || event.kind !== 9735) return [...new Set(found)];
  try {
    const request = event.tags.find((t) => t[0] === 'description')[1];
    return [...new Set(ids(JSON.parse(request).tags))];
  } catch {
    return []; // no zap request, or not JSON
  }
}
```

**Do not trust an amount without a check.** Anyone can write any number in a
kind `1`, and anyone can sign a kind `9735`. A receipt counts only when its
`pubkey` is the `nostrPubkey` of the recipient's Lightning address (NIP-57,
Appendix F).

## 6. Check your work

- [ ] The feed GUID is in lower case. The item GUID is exactly as in the feed.
- [ ] Each item tag has its feed tag (a NIP-22 comment has the web page).
- [ ] There is one `k` for each kind of `i`.
- [ ] No tag holds a Podcast Index row number.
- [ ] The browser gets no API key and no secret.
- [ ] The `User-Agent` names your app, not `YourApp`.

## More

- [Open Podcast Payments with Bitcoin and Nostr](https://primal.net/merryoscar/open-podcast-payments-with-bitcoin-and-nostr),
  a how-to for zaps by Oscar Merry of Fountain. Two notes: its `#i` example with
  `authors` finds a person's own notes, not zap receipts; and use
  `encodeURIComponent` for the zap request, not `encodeURI`, which leaves `&`
  and `#` as they are.
- The other terms on this page: [`GLOSSARY.md`](GLOSSARY.md).
