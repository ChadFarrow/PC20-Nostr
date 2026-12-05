# Review: PC 2.0 Favorites (kind 10333) against the Nostr NIPs

> **This is a review with proposed changes. It is not part of the spec.**
> Nothing here is normative, and none of the changes it proposes has been
> made. The rules are in [pc20-favorites.md](../pc20-favorites.md) and its
> [vectors](../conformance/vectors.md) only; the reasons behind them are in
> [the rationale](pc20-favorites-rationale.md). A proposal below becomes a
> rule only if it is discussed, accepted, and then written into those files.
>
> A Claude agent wrote this review on 2026-11-29, read-only, for the spec's
> author. "You" in the text means the spec's author. It was added to this repo
> on 2026-12-05 so it can be read and discussed; its findings, verdict, the
> commits it read and its "Not tested" list are as written then. Every claim
> is about the commit named in "Read at" below. Re-read the code before you
> act on one. When it was added, the spec, the vectors and the rationale were
> unchanged since `e71edb6`, the commit the review read.

Date: 2026-11-29. Read-only review. No repo, GitHub item or relay event was changed.

## Read at

| What | Commit |
|---|---|
| PC20-Nostr (the spec) | [`e71edb6`](https://github.com/ChadFarrow/PC20-Nostr/commit/e71edb690a24af47108a3349d732fec48a7c4e18) |
| nostr-protocol/nips | [`bec0fc8`](https://github.com/nostr-protocol/nips/commit/bec0fc89e75645e77a06d145598246efca844457) (2026-11-16) |
| nostr-protocol/registry-of-kinds | [`204f47c`](https://github.com/nostr-protocol/registry-of-kinds/commit/204f47cd83d488f3486fae82ef421b13517e0d80) |
| boostmebitch, `origin/main` | [`fd50f103`](https://github.com/ChadFarrow/boostmebitch/commit/fd50f103559a482ed115af50e66f5ea6a2e18e88) |
| onlyboosts (onlyboosts.social) | [`a97d960`](https://github.com/ChadFarrow/onlyboosts/commit/a97d9609cf5b83da0796a31842bff0dd591b97fd) (2026-11-08) |
| stablekraft-app, `origin/HEAD` | [`07fbc79b`](https://github.com/ChadFarrow/stablekraft-app/commit/07fbc79bf4a236321a74025d3ed9a7e9af8d509b) (2026-11-28) |

The other app is **onlyboosts.social**.

## Verdict

**Keep the format. It is mostly correct Nostr. It has one real NIP conflict (the item `i` tag, NIP-73) and two missing safety rules (`created_at` and relay choice).** Fix the safety rules now. They do not change the event format.

| Question | Short answer |
|---|---|
| 1. Kind | A plain replaceable 10000-series kind is correct. Do not move to a NIP-51 kind. 10333 is unregistered, but it is not unused. |
| 2. Public and private | The encryption follows NIP-51 (NIP-44 to self, a stringified tag array). The "never both" rule and the `visibility` tag are your own additions. |
| 3. NIP-73 | The identifiers and `k` values are correct. Feed and artist tags are correct. The item tag is not. |
| 4. Tag order | Safe on relays. Not safe in an app that sorts or rebuilds the tags. |
| 5. Other | See findings 1, 3, 4 and 8. |

## Findings, by weight

### 1. No rule for `created_at`, and no rule for relays

**NIP:** NIP-01 (replaceable events: only the latest is kept; on an equal time, the lowest id wins). NIP-65 (read a user's events from their write relays; publish to them).

**Facts.**
- `pc20-favorites.md` has no `created_at` requirement. It names the field twice, in "What it does not do".
- It names no relay set and no NIP-65.
- Boost Me Bitch and onlyboosts both sign with the device clock (`favorites.ts` `publishFavoritesTags`; `favorites-sync.js` `syncFavorites`). Neither one makes the new time later than the time of the event that it read.
- Stale copies are common. For each relay, "older than the newest copy seen": damus 5 of 19, purplepag.es 3 of 12, wavlake 2 of 3, nostr.wine 2 of 7, ditto 2 of 29, offchain.pub 1 of 3, snort 1 of 2.
- onlyboosts recorded this failure in its `docs/favorites.md`: on 2026-09-08 a favorite did not reach Boost Me Bitch, because primal held an old copy.

**Risk (from the code and the rules; not tested, because a test needs a relay write).** A device with a slow clock signs an event that is older than the one on the relay. By NIP-01 the newer one stays. If a relay still answers `OK true`, the app records its baseline. On the next read the entry is missing, the baseline names it, and the merge does not add it again. The favorite is lost. How real relays answer an older replaceable event was not tested.

**Change.**
- A writer MUST set `created_at` to `max(now, read.created_at + 1)`. If the read time is far in the future, it should warn and not publish.
- A reader MUST take the newest event, and on an equal time the lowest id.
- A writer MUST read from, and publish to, the user's NIP-65 write relays plus its own defaults. It should read every relay that it publishes to.
- Add one vector for the time rule.

**Cost.** No format change. Events on relays: none affected. Code: a few lines in each writer. Boost Me Bitch: `publishFavoritesTags` needs the read time, and `fetchLatestEventDetailed` needs the id tie-break (it compares `created_at` only). onlyboosts already has the tie-break; it needs the time rule and one relay-list change.

### 2. The item tag breaks the NIP-73 `i` tag layout

**NIP:** NIP-73, "Optional URL Hints": the second argument of an `i` tag is a URL hint. Examples in NIP-22 and NIP-25 use that slot for a URL. NIP-01: relays index only the first value.

**Spec today:** `["i","podcast:guid:F","podcast:item:guid:X"]`.

**What goes wrong.**
- A NIP-73 reader sees a favorite of the show F, with the "URL" `podcast:item:guid:X`.
- `{"#i":["podcast:item:guid:X"]}` finds none of these favorites. NIP-73 says its purpose is that clients can find all events for an id.
- The `k` tags do not match the indexed values. A list with only item favorites has `["k","podcast:item:guid"]`, but each indexed `i` value is a `podcast:guid:`.
- NIP-25 reactions and NIP-22 comments put the episode id in the first value. This list does not, so one filter cannot find both.

A NIP author will ask for this change first. The rationale already knows about the first two points.

**Change, if you make it:** `["i","podcast:item:guid:X","","podcast:guid:F"]`. The first value is the item. The second is a URL hint or `""`. The third is the feed.
- The prefix of the first value tells feed from item. This answers the rationale's objection to "item first".
- Each tag still names its own feed, so bands and sorting stay safe.
- NIP-73 says nothing about values after the URL hint.

**What you lose:** `#i` for a feed returns only feed favorites. You can no longer ask a relay for "all lists with something from show F". (It also means one saved episode no longer puts the show in that index.) Item guids are unique only in their feed, so a reader must check the third value.

**Cost.**
- Bytes: 3 more for each item entry (the added `"",`). With UUID item guids, an item entry goes from 115 to 118 bytes. A 128 KB event of item entries only then holds about 1,110 in place of 1,139 (29 fewer; plain tags, before the event fields and encryption). The largest list seen is 39.9 KB for 455 entries, 227 of them items: it grows by 681 bytes (1.7%).
- Events on relays: 518 item entries in the newest copies of the 27 favorites-shaped lists (floor).
- A third item form that readers must accept.
- The same staged order as the last migration: every writer reads the new form first (plus the reference and the vectors), and only then does any writer send it.
- onlyboosts and the reference are **not safe** for this today (finding 3).
- Boost Me Bitch: the parser, the writer, the `k` derivation, the baseline stays a (feed, item) pair. Its parser already carries the new form whole.
- StableKraft: the same changes. It was not tested against the new form.

### 3. The reference and onlyboosts rewrite a longer item-first tag

**Rule:** spec rule 4, "carry the whole tag". NIP-73 URL hint.

**Tested** with the current merge modules. Input: an album entry, then an `i` tag with an item id first and more values. One new favorite is added, so the merge publishes.

| Input tag | Reference and onlyboosts | Boost Me Bitch |
|---|---|---|
| `["i","podcast:item:guid:X","https://…"]` | Rewritten to `[album above, item]`. The URL is lost. | Carried whole |
| `["i","podcast:item:guid:X","","podcast:guid:F"]` | Rewritten with the **album above** as the feed. F is lost. | Carried whole |

The spec defines the legacy form as **two** elements. These tags are longer, so they are not legacy. The first row is exactly a correct NIP-73 tag. No vector covers this. No such tag was on the relays queried, so no data is damaged today.

**Change.** Treat a tag as legacy only when it has two elements. Add a vector. Then onlyboosts copies the reference again.

**Cost.** Small. No format change. Boost Me Bitch: none. This must come before finding 2.

### 4. Kind 10333 is unregistered, but other software uses the number

**NIP:** NIP-01 (replaceable: one event for each pubkey and kind). The NIPs README kind table.

- No file in the NIPs repo at `bec0fc8` contains `10333`. registry-of-kinds at `204f47c` has no entry for it.
- **ClawVine** (`memory-of-star/clawvine`, repo created 2026-03-11) uses 10333 as a heartbeat: JSON in `content`, tag `["d","clawvine-heartbeat"]`. No such event was found on the queried relays.
- **Four pubkeys** have 10333 events that are not favorites, dated 2026-02-25 to 2026-03-06. That is before the first spec commit (2026-08-13). Three have `name` and `L` tags; one has JSON with position and size fields. Their shapes do not match ClawVine. Their apps are unknown.
- The rationale calls the number "unclaimed". That is true only for the registries.

**What it costs a user.** A user of two such apps has one slot. The other app can replace the whole favorites list. In the other direction, I tested the reference with two foreign-shaped events:
- Custom tags and empty content: it publishes and keeps the tags. In private mode it moves the foreign tags into the encrypted `content`.
- No tags and JSON content: it publishes only in public mode. It keeps `content` and adds its tags.

The overlap is probably very small (a different audience).

**Change.** Keep 10333. Send a pull request to registry-of-kinds (its README accepts any reasonable event definition and asks for links to the apps). Add to the spec: a writer should not publish over a 10333 event that has no `i` tag, no matching `alt`, and content that is not NIP-44. Correct the rationale.

**Cost of a new number:** every list moves, and old app versions continue to write the old number. Not worth it. **Cost of registration:** one pull request.

Registration also helps discovery. The Amethyst kind survey of 2026-10-08 found two 10333 events and wrote "no spec found".

### 5. Own kind, or a NIP-51 list? Keep your own kind

**NIP:** NIP-51 standard lists and sets; NIPs README, "Criteria for acceptance", rule 4.

| Candidate | NIP-51 tags | Result |
|---|---|---|
| 10003 Bookmarks | `e`, `a` | No `i`. Mixed with note bookmarks. A bookmark editor that rebuilds the list can remove your tags. |
| 10015 Interests | `t`, `a` | Wrong meaning. |
| 30003 Bookmark sets | `e`, `a` | The same risk. Addressable events add nothing here. |
| 10054 Favorite podcasts | `p` (NIP-F4), `url` | Closest name. It cannot name an episode or a track. |

- 10054 sample: 8 pubkeys on the relays that answered (ditto, purplepag.es, nostr.wine). They use `url`, `p` and app tags. None has an `i` tag. This is a floor.
- NIP-51 has no merge rule. A client that follows it can drop tags that it does not know. Your own kind avoids that.
- A standard kind does not help with relay support: relay.fountain.fm answered "kinds not supported" for 10003, 10015, 10054, 30003, 30078 and 10333.
- A NIP author can use rule 4 ("no more than one way of doing the same thing") against a new kind. Your answer: 10054 cannot hold items, and a URL is a weak shared key. The rationale already has this.

**Change:** none. **Cost of a move:** all lists, all three writers, and a shared slot with apps that do not merge.

### 6. Public and private

**NIP:** NIP-51 (public items in `tags`; private items as a stringified tag array, NIP-44 to self, in `content`); NIP-44.

**Follows the NIP:** the encryption, the plaintext shape, and no NIP-04. NIP-51 says that old lists can be NIP-04; this kind never was, so it needs no fallback.

**Differs:**
- NIP-51 permits public and private items in one list. The spec says "never both". With a mixed list and no tag, a writer publishes nothing until the user picks a mode.
- `visibility` is not in any NIP. It is multi-letter, so relays do not index it. That is a good choice. On relays: 7 favorites lists have it (5 public, 2 private).
- onlyboosts `docs/favorites.md` records that **Reed wants a public or private choice for each entry**, as in NIP-51 bookmarks. It is "tabled" until Reed talks with you (2026-09-09). Reed will probably raise it.

**Keep:** one mode for each list (the rationale measured why), the `?` escape, the 60,000-byte limit, and "carry `content`". Current NIP-44 permits much larger plaintext. The limit protects old libraries only, so say that it is an interoperability limit.

**Change:** state in the spec that these two points differ from NIP-51 on purpose. **Cost:** text only.

### 7. Tag order that carries data

**NIP:** NIP-01 (the event id is a hash of the tags as an array); NIP-51 and NIP-02 ("append to the end"); NIP-10 ("Deprecated Positional e tags").

- **Relays are safe.** A relay cannot reorder tags without breaking the id and the signature.
- The NIPs do not forbid meaningful order. NIP-29 uses order for pinned items and child groups.
- A NIP author will cite NIP-10: positional meaning was deprecated there because it is ambiguous.
- NIP-51 says to append new items at the end. An app that does this puts a new `i` tag after the `k` tags, under the last `medium`. Its medium hint is then wrong.
- An app that sorts or rebuilds the tags breaks `medium` runs. It also breaks legacy two-element items. The newest copies in the combined relay run had no legacy items. **Do not remove the legacy reader because of this.** The first run saw two lists whose newest visible copy was still legacy (226 and 3 items). The combined run found newer copies on other relays. The old copies can still be served.
- Bands are a writer rule for convergence. A reader does not need them.

**A client or relay that breaks tag order:** I found none, and I tested no generic client. The risks above come from the NIP texts. What I did measure on relays is different: fountain refuses the kind, relays serve stale copies, and `relay.mostr.pub` answers with a 301 to ditto.

**Change:** keep. `medium` is only a hint, so the damage is small. In a NIP, make the bands a SHOULD for readers' purposes and keep the MUST for writers that sync. A per-entry medium value would remove the last positional data, but it needs a free slot in each tag and one more migration. I do not advise it alone.

**Cost:** none to keep.

### 8. Small points

| Point | NIP | Advice | Cost |
|---|---|---|---|
| `alt` tag | NIP-31 is now marked `unrecommended` | Keep it. It is harmless, and vector 21 requires it. Do not require it in a NIP. | None |
| GUID letter case | NIP-73 is silent; relay filters match exact text | Say: write feed and publisher UUIDs in lower case; copy an item guid byte for byte. All feed guids found were lower case. | Text |
| `medium` spelling | none | Relays have `musicL` and `musicl`. Say that readers compare without letter case. | Text, one reader line |
| `k` for medium | NIPs PR 2468 (open) proposes `k` = `podcast:medium:music` | Watch it. The carry rule already protects unknown `k` tags. | None |
| Migration page | none | `pc20-favorites-feed-guid-migration.md` is old (read at 2026-09-07 code, no onlyboosts). Mark it as history. | Text |

## What is good and should stay

- One plain replaceable event with no `d` tag.
- NIP-73 identifiers with prefixes, and one `k` for each kind.
- Each item names its feed. An item guid alone is not an address.
- Read, merge, then publish. The baseline.
- Carry unknown tags and `content` byte for byte. NIP-51 has nothing like this.
- NIP-44 to self, and the same private array shape as NIP-51.
- The multi-letter `visibility` tag.
- The `k` tags at the end.
- Executable vectors. Few NIPs or app specs have them.

## onlyboosts and Boost Me Bitch

**The bytes agree.** onlyboosts uses the three-element item, bands, the `visibility` tag, NIP-44, and the public default for an empty list.

**Vectors** (I ran them against the current suite):
- onlyboosts: **31 of 31**. Its merge is a copy of this repo's reference with a different crypto and byte-count layer. So this is not a second independent implementation of the merge. The differences are in the read and publish code, which the vectors do not cover.
- Boost Me Bitch: **28 of 31**. Red: 25, 26, 27. Its docs call them deliberate.

| Subject | onlyboosts | Boost Me Bitch |
|---|---|---|
| Trust a read | Two relays answered, then 1.5 s for the rest. A silent relay does not count. | An event in hand, or every reached relay answered. It stops 1.5 s after the first event. |
| Against the spec rule 1 | **Differs in both directions.** Stricter: an event with one answer is not trusted. Looser: two empty answers and one silent relay are trusted as "no list". If only the silent relay has the list, it can publish a new list over it. | Follows the formula. A fast stale copy can win. |
| Equal `created_at` | Lowest id wins (NIP-01) | No tie-break |
| Read relays | nos.lol, primal, ditto, mostr, plus NIP-65 write relays | NIP-65 write relays plus damus, primal, nos.lol, fountain. A user relay override replaces all of them. |
| Publish relays | nos.lol, damus, primal, ditto, snort, plus NIP-65 | The same set as its reads |
| Relay notes | `relay.mostr.pub` answered a WebSocket handshake with a 301 to ditto. It looks like a dead entry. | `relay.fountain.fm` refuses the kind. |
| Guards beyond the spec | None found for mass removal or a remembered list | Wholesale-delete refusal, mass-removal confirmation, two answers before it creates a list, holds a create if the device saw a list |
| Library | No own library. It adopts and claims the whole list. | Own local library and baseline |
| Artist favorites | Creates and shows them | Carries them. I found no UI for them. So an artist favorited on onlyboosts does not show in Boost Me Bitch. |
| Item-first longer tag | Rewrites it (finding 3) | Carries it |
| App setting for mode | Own kind 30078 `onlyboosts:settings` | Own kind 30078 `boostmebitch:settings`. The list's tag has priority. |
| Words | "Follow" for a podcast | Favorite. The same bytes. |

**Worth copying:** onlyboosts could take the removal guards from Boost Me Bitch. Boost Me Bitch could take the id tie-break from onlyboosts. The spec should say whether a quorum is permitted; today onlyboosts does not follow rule 1.

## Who reads or writes kind 10333 today

**Code**
- Boost Me Bitch: reads and writes.
- onlyboosts (public repo ChadFarrow/onlyboosts): reads and writes in the browser. I found no collector or bot code that reads the kind.
- **StableKraft: its code on `origin/HEAD` still writes and reads 10333.** So three apps write the kind, all in ChadFarrow repos. The searches found no outside code that writes favorites on it. I did not measure how much people use StableKraft's sync now. With the current vectors its adapter scores 26 of 31. With the artist feature declared off in the adapter, it scores 27 of 31 (red: 16, 18, 30, 31). The adapter header still says "24 vectors", so these reds can be an old adapter and not app defects. I ran an export of `origin/HEAD` with an already cached `tsx`, with no app dependencies installed.
- ClawVine: uses the number for something else.
- Amethyst: has the kind in a survey file only.
- GitHub code search is incomplete: it did not return your own public apps. Treat it as a floor.

**Relays** (read-only REQ for kind 10333; newest copy for each pubkey; this is a floor)
- Answered in the combined run: damus (19 events), ditto (29), purplepag.es (12), nostr.wine (7), offchain.pub (3), wavlake (3), snort (2).
- primal answered one earlier run (20) and not the combined run. **nos.lol never answered from this machine.** nostr.band did not answer. fountain refused.
- **31 pubkeys: 27 have favorites-shaped events, 4 do not.**
- 17 of the 27 were updated in November 2026.
- **No event has a `client` tag**, so the relays cannot show which app wrote a list.
- `visibility`: 5 public, 2 private, 20 with no tag. 3 lists have NIP-44-shaped content.
- Entries in tags: 1,108 = 590 feed, 518 item (three-element), 0 legacy, 0 artist.
- **"0 legacy" counts the newest copies only.** The first run, on fewer relays that answered, saw two lists as legacy (226 and 3 items). Newer copies of both were found later, and ditto still held 2 stale copies. This is also the best measured evidence for finding 1: the relays you ask decide which list you see. Keep the legacy reader.

## Option: keep or change, and when to propose a NIP

**My advice, in order:**
1. **Now, no format change:** add the `created_at` and relay rules (finding 1). Fix the legacy-length bug and add its vector (finding 3). Register 10333 in registry-of-kinds and correct the rationale (finding 4).
2. **Then decide the item tag (finding 2).** This is your decision.
   - **Keep it** if this is a convention for a few podcast apps that all read your spec. It works for them today. Say in the spec that item tags do not follow the NIP-73 URL slot.
   - **Change it** if you want general Nostr apps to find and show these favorites, or you want a NIP. If so, change it **now**: the cost grows with each list and each app. Use the staged order. I advise this path only if you want a NIP.
3. **Propose a NIP** only after the item tag is settled and stays stable. The README asks for two clients and one relay. You have Boost Me Bitch and onlyboosts (one merge is a copy of the reference; say so honestly). Common relays store the kind; some refuse it.
   - Make the NIP short: the event, the tags, public and private, and the carry rule. Keep the long merge rules and vectors in this repo and link them. This is my judgment of what gets a good review, not a NIP rule.
   - Prepare answers for: why not 10054, why not bookmarks, why tag order, why not mixed public and private.
   - First ask in the NIP-F4 / 10054 context whether they prefer `i` tags in 10054. Expect the merge-safety problem there.

## Not tested

- No relay write. So the answers of relays to an older replaceable event are unknown.
- No browser test of any app. The app findings come from code and the merge modules.
- StableKraft was not tested against the item-first tags.
- nos.lol was not counted.
- The foreign-event test (finding 4) ran on the reference only. It does not cover Boost Me Bitch or StableKraft.
- The 1.5 s grace of Boost Me Bitch comes from a constant (`FIRST_EVENT_GRACE_MS`) and from the onlyboosts notes. I did not read `perRelayRead`.
- Whether any app writes an undeclared (default) `medium` was not confirmed.

## Links

Added on 2026-12-05 with this note. The review text above names these
sources; the NIP links point at the NIPs commit it read.

- In this repo: [pc20-favorites.md](../pc20-favorites.md),
  [conformance/vectors.md](../conformance/vectors.md),
  [the rationale](pc20-favorites-rationale.md),
  [pc20-favorites-feed-guid-migration.md](../pc20-favorites-feed-guid-migration.md).
- NIPs at `bec0fc8`: [NIP-01](https://github.com/nostr-protocol/nips/blob/bec0fc89e75645e77a06d145598246efca844457/01.md), [NIP-02](https://github.com/nostr-protocol/nips/blob/bec0fc89e75645e77a06d145598246efca844457/02.md),
  [NIP-10](https://github.com/nostr-protocol/nips/blob/bec0fc89e75645e77a06d145598246efca844457/10.md), [NIP-22](https://github.com/nostr-protocol/nips/blob/bec0fc89e75645e77a06d145598246efca844457/22.md), [NIP-25](https://github.com/nostr-protocol/nips/blob/bec0fc89e75645e77a06d145598246efca844457/25.md),
  [NIP-29](https://github.com/nostr-protocol/nips/blob/bec0fc89e75645e77a06d145598246efca844457/29.md), [NIP-31](https://github.com/nostr-protocol/nips/blob/bec0fc89e75645e77a06d145598246efca844457/31.md), [NIP-44](https://github.com/nostr-protocol/nips/blob/bec0fc89e75645e77a06d145598246efca844457/44.md),
  [NIP-51](https://github.com/nostr-protocol/nips/blob/bec0fc89e75645e77a06d145598246efca844457/51.md), [NIP-65](https://github.com/nostr-protocol/nips/blob/bec0fc89e75645e77a06d145598246efca844457/65.md), [NIP-73](https://github.com/nostr-protocol/nips/blob/bec0fc89e75645e77a06d145598246efca844457/73.md),
  [NIP-F4](https://github.com/nostr-protocol/nips/blob/bec0fc89e75645e77a06d145598246efca844457/F4.md), [the NIPs README](https://github.com/nostr-protocol/nips/blob/bec0fc89e75645e77a06d145598246efca844457/README.md) (the kind table and
  "Criteria for acceptance").
- [NIPs PR 2468](https://github.com/nostr-protocol/nips/pull/2468), "NIP-73 -
  Add Podcast Medium K Tags" (open on 2026-12-05).
- [registry-of-kinds at `204f47c`](https://github.com/nostr-protocol/registry-of-kinds/tree/204f47cd83d488f3486fae82ef421b13517e0d80).
- onlyboosts [`docs/favorites.md` at `a97d960`](https://github.com/ChadFarrow/onlyboosts/blob/a97d9609cf5b83da0796a31842bff0dd591b97fd/docs/favorites.md):
  the primal stale-copy failure of 2026-09-08 (finding 1) and the tabled
  per-entry public/private choice (finding 6).
- [ClawVine](https://github.com/memory-of-star/clawvine), the other software
  that uses kind 10333 (finding 4).
