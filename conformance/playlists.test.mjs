// The playlist vectors of conformance/playlists.md, executable.
//
//   node --test conformance/playlists.test.mjs
//
// Point it at your own reader with PC20_PLAYLISTS_ADAPTER=<path to your module>,
// which exports the functions in playlists-adapter.d.ts. Pure: no relay, no
// signer, no network. The keys below are invented test keys, not anybody's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const ADAPTER = process.env.PC20_PLAYLISTS_ADAPTER
  ? await import(pathToFileURL(path.resolve(process.env.PC20_PLAYLISTS_ADAPTER)).href)
  : await import('./reference/playlists.mjs');
const { classify, newest, isDeleted, trust, forGuid } = ADAPTER;

// --- fixtures ----------------------------------------------------------------

// bech32 encode, written here so the suite does not trust the reader's decoder.
const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
function polymod(values) {
  const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= G[i];
  }
  return chk >>> 0;
}
function npub(hex) {
  const bytes = hex.match(/../g).map((h) => parseInt(h, 16));
  const data = [];
  let acc = 0, bits = 0;
  for (const b of bytes) { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; data.push((acc >> bits) & 31); } }
  if (bits > 0) data.push((acc << (5 - bits)) & 31);
  const hrp = 'npub';
  const exp = [...[...hrp].map((c) => c.charCodeAt(0) >> 5), 0, ...[...hrp].map((c) => c.charCodeAt(0) & 31)];
  const mod = polymod([...exp, ...data, 0, 0, 0, 0, 0, 0]) ^ 1;
  const check = [0, 1, 2, 3, 4, 5].map((i) => (mod >> (5 * (5 - i))) & 31);
  return 'npub1' + [...data, ...check].map((v) => CHARSET[v]).join('');
}

const MAKER = 'a1'.repeat(32);
const OTHER = 'b2'.repeat(32);
const GUID = '5d2f8b61-0c7a-5e93-b4d1-8a6e2f0c9b37';
const VICTIM_GUID = '0f9e8d7c-6b5a-5493-8271-605f4e3d2c1b';
const FEED = 'https://example.com/feeds/playlists/7c0e9a52.xml';
const D = '7c0e9a52-3f1d-4b8e-a6c2-91d4e0b7f315';
const ADDR = `32333:${MAKER}:${D}`;
const ID = (n) => n.toString(16).padStart(64, '0');

const S1 = ['i', 'podcast:guid:917393e3-1b1e-5cef-ace4-edaa54e1f810', 'podcast:item:guid:cc59b81e-28a0-4e55-a457-54285c06830a'];
const S2 = ['i', 'podcast:guid:bfd4d7c4-eec0-5f6b-90b0-c1eae84b2392', 'podcast:item:guid:0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'];
const S3 = ['i', `podcast:guid:${GUID}`, 'podcast:item:guid:3c4d5e6f-7081-4293-a4b5-c6d7e8f90a1b'];

function ev({ pubkey = MAKER, d = D, created_at = 1_765_000_000, id = ID(1), tags }) {
  return { kind: 32333, pubkey, created_at, id, tags: [['d', d], ...tags], content: '' };
}
const pointer = (o = {}) => ev({
  ...o,
  tags: o.tags ?? [['title', 'Songs for the drive'], ['r', o.r ?? FEED], ['i', `podcast:guid:${o.guid ?? GUID}`], ['client', 'Test']],
});
const songsEvent = (o = {}) => ev({ ...o, tags: o.tags ?? [['title', 'Road trip'], S1, S2] });
const tombstone = (o = {}) => ev({ ...o, tags: [['title', ''], ['deleted', '1']] });

function feedXml({ keys = [MAKER], guid = GUID, medium = 'musicL', purpose = 'npub', extraChannel = '', items = '' } = {}) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:podcast="https://podcastindex.org/namespace/1.0">
<channel>
  <title>Songs for the drive</title>
  <podcast:guid>${guid}</podcast:guid>
  <podcast:medium>${medium}</podcast:medium>
${keys.map((k) => `  <podcast:txt purpose="${purpose}">${npub(k)}</podcast:txt>`).join('\n')}
${extraChannel}
  <podcast:remoteItem feedGuid="917393e3-1b1e-5cef-ace4-edaa54e1f810" itemGuid="cc59b81e-28a0-4e55-a457-54285c06830a"/>
${items}
</channel>
</rss>`;
}
const ok = (xml) => ({ status: 200, body: xml });

// --- the vectors -------------------------------------------------------------

test('1. A pointer holds no songs: the feed is the playlist', () => {
  const p = classify(pointer());
  assert.equal(p.form, 'pointer');
  assert.equal(p.feedUrl, FEED);
  assert.equal(p.feedGuid, GUID);
  assert.deepEqual(p.songs, []);
  // An event with r AND song tags (the alpha copy) is a pointer, and its songs are not read.
  const both = classify(pointer({ tags: [['title', 'Copy'], ['r', FEED], ['i', `podcast:guid:${GUID}`], S1, S2] }));
  assert.equal(both.form, 'pointer');
  assert.deepEqual(both.songs, []);
  // The alpha copy as it ships: r and songs, no feed GUID tag. A pointer, and not trusted.
  const alpha = pointer({ tags: [['title', 'Copy'], ['r', FEED], S1, S2] });
  assert.equal(classify(alpha).form, 'pointer');
  assert.equal(trust(alpha, ok(feedXml())), 'refused');
  // A two-element feed GUID tag is never a song.
  assert.equal(classify(ev({ tags: [['title', 'X'], ['i', `podcast:guid:${GUID}`]] })).form, 'refused');
  // An r that is not https is not a pointer anybody may open.
  assert.equal(classify(pointer({ r: 'http://example.com/feed.xml' })).form, 'refused');
});

test('2. A songs event: the pair is the song, tag order is play order', () => {
  const s = classify(songsEvent({ tags: [['title', 'Road trip'], S2, ['i', 'podcast:item:guid:lonely'], S1,
    ['i', `podcast:guid:${GUID}`], [...S3, 'https://hint.example'], S2] }));
  assert.equal(s.form, 'songs');
  assert.deepEqual(s.songs, [
    { feedGuid: S2[1].slice(13), itemGuid: S2[2].slice(18) },
    { feedGuid: S1[1].slice(13), itemGuid: S1[2].slice(18) },
    // Anything after position 2 is ignored: this song is still a song.
    { feedGuid: S3[1].slice(13), itemGuid: S3[2].slice(18) },
  ]);
  // No title, or no d: refused.
  assert.equal(classify(songsEvent({ tags: [S1, S2] })).form, 'refused');
  assert.equal(classify({ kind: 32333, pubkey: MAKER, created_at: 1, id: ID(1), tags: [['title', 'X'], S1], content: '' }).form, 'refused');
  // Only orphan two-element items: no song, refused.
  assert.equal(classify(songsEvent({ tags: [['title', 'X'], ['i', 'podcast:item:guid:a'], ['i', 'podcast:item:guid:b']] })).form, 'refused');
});

test('3. A tombstone, a kind 5 and a 410 each read as deleted', () => {
  const t = tombstone({ created_at: 1_765_000_100, id: ID(2) });
  assert.equal(classify(t).form, 'tombstone');
  // A tombstone that still carries r or songs is a tombstone: "deleted" is read first.
  assert.equal(classify(ev({ tags: [['title', ''], ['deleted', '1'], ['r', FEED], S1] })).form, 'tombstone');
  assert.equal(isDeleted(t, []), true);
  // A kind 5 at least as new as the newest version deletes it.
  const live = pointer({ created_at: 1_765_000_000 });
  const k5 = (created_at, pubkey = MAKER, a = ADDR) => ({ kind: 5, pubkey, created_at, id: ID(9), tags: [['a', a]], content: '' });
  assert.equal(isDeleted(live, [k5(1_765_000_000)]), true);
  assert.equal(isDeleted(live, [k5(1_764_999_999)]), false);
  assert.equal(isDeleted(live, [k5(1_765_000_001, OTHER)]), false, 'a kind 5 from another key deletes nothing');
  assert.equal(isDeleted(live, [k5(1_765_000_001, MAKER, `32333:${MAKER}:other`)]), false);
  assert.equal(isDeleted(live, []), false);
  // A feed that answers 410 is deleted, with no delete event at all.
  assert.equal(trust(live, { status: 410, body: '' }), 'deleted');
});

test('4. The newest version wins', () => {
  const v1 = songsEvent({ created_at: 100, id: ID(5) });
  const v2 = pointer({ created_at: 200, id: ID(6) });
  // Arrival order does not matter: the older one arriving last loses.
  for (const order of [[v1, v2], [v2, v1]]) {
    const n = newest(order);
    assert.equal(n.length, 1);
    assert.equal(n[0].id, v2.id);
  }
  // A tie on created_at goes to the lowest id.
  const a = pointer({ created_at: 300, id: ID(0xb) });
  const b = pointer({ created_at: 300, id: ID(0xa) });
  assert.equal(newest([a, b])[0].id, ID(0xa));
  assert.equal(newest([b, a])[0].id, ID(0xa));
  // A newer tombstone beats a live version.
  const gone = tombstone({ created_at: 400, id: ID(7) });
  assert.equal(classify(newest([v2, gone, v1])[0]).form, 'tombstone');
  // A newer version that is refused hides the older one: the old playlist does not come back.
  const broken = ev({ created_at: 500, id: ID(0xc), tags: [['title', ''], S1] });
  const n = newest([v2, broken]);
  assert.equal(n.length, 1);
  assert.equal(n[0].id, ID(0xc));
  assert.equal(classify(n[0]).form, 'refused');
  // The same d under another key is another address.
  const theirs = pointer({ pubkey: OTHER, created_at: 999, id: ID(8) });
  assert.equal(newest([v2, theirs]).length, 2);
});

test('5. A pointer from the wrong key is refused', () => {
  const p = pointer();
  assert.equal(trust(p, ok(feedXml())), 'trusted');
  assert.equal(trust(p, ok(feedXml({ purpose: 'nostr' }))), 'trusted', 'purpose="nostr" is the other live spelling');
  assert.equal(trust(p, ok(feedXml({ keys: [OTHER, MAKER] }))), 'trusted', 'any one of several keys matches');
  assert.equal(trust(p, ok(feedXml({ keys: [OTHER] }))), 'refused');
  assert.equal(trust(p, ok(feedXml({ keys: [] }))), 'refused', 'a feed that names no key trusts no pointer');
  assert.equal(trust(p, ok(feedXml({ purpose: 'verify' }))), 'refused', 'another purpose is not an identity claim');
  // The key named only where the channel does not speak for itself.
  assert.equal(trust(p, ok(feedXml({ keys: [], extraChannel: `  <podcast:person npub="${npub(MAKER)}">Maker</podcast:person>` }))), 'refused');
  assert.equal(trust(p, ok(feedXml({ keys: [], extraChannel: `  <podcast:liveItem status="live"><title>Live</title><podcast:txt purpose="npub">${npub(MAKER)}</podcast:txt></podcast:liveItem>` }))), 'refused');
  assert.equal(trust(p, ok(feedXml({ keys: [], items: `  <item><title>T</title><podcast:txt purpose="npub">${npub(MAKER)}</podcast:txt></item>` }))), 'refused');
  // The signer is the event's pubkey: a pointer by OTHER against MAKER's feed.
  assert.equal(trust(pointer({ pubkey: OTHER }), ok(feedXml())), 'refused');
});

test('6. A pointer must name its own feed: GUID and medium', () => {
  assert.equal(trust(pointer({ guid: VICTIM_GUID }), ok(feedXml())), 'refused', 'the i GUID is not the feed guid');
  assert.equal(trust(pointer({ tags: [['title', 'No guid'], ['r', FEED]] }), ok(feedXml())), 'refused', 'a pointer with no i tag');
  assert.equal(trust(pointer(), ok(feedXml({ medium: 'music' }))), 'refused', 'an album is not a playlist');
  assert.equal(trust(pointer(), ok(feedXml({ medium: 'podcast' }))), 'refused');
});

test('7. Unreadable is not refused, and neither is deleted', () => {
  const p = pointer();
  assert.equal(trust(p, null), 'unreadable', 'a timeout');
  assert.equal(trust(p, { status: 404, body: 'Not Found' }), 'unreadable');
  assert.equal(trust(p, { status: 500, body: '' }), 'unreadable');
  assert.equal(trust(p, { status: 503, body: '' }), 'unreadable');
  assert.equal(trust(p, { status: 200, body: '<html><body>Login</body></html>' }), 'unreadable', 'a 200 that is not a feed');
  assert.equal(trust(p, { status: 410, body: '' }), 'deleted');
  // Only a pointer is trusted against a feed.
  assert.equal(trust(songsEvent(), ok(feedXml())), 'refused');
});

test('8. A GUID is a claim: a reader that knows the feed URL picks that pointer', () => {
  const mine = pointer({ id: ID(1) });
  const theirFeed = 'https://attacker.example/feed.xml';
  const theirs = pointer({ pubkey: OTHER, r: theirFeed, id: ID(2) });
  // Both pass trust against their own feeds.
  assert.equal(trust(mine, ok(feedXml())), 'trusted');
  assert.equal(trust(theirs, ok(feedXml({ keys: [OTHER] }))), 'trusted');
  assert.deepEqual(forGuid([mine, theirs], GUID).map((e) => e.id).sort(), [ID(1), ID(2)]);
  assert.deepEqual(forGuid([mine, theirs], GUID, FEED).map((e) => e.id), [ID(1)]);
  assert.deepEqual(forGuid([mine, theirs], GUID, theirFeed).map((e) => e.id), [ID(2)]);
});

test('9. A #i match is not a pointer', () => {
  // A songs event that holds a song of feed GUID matches {"#i":["podcast:guid:GUID"]} on a relay.
  const s = songsEvent({ pubkey: OTHER, id: ID(3), tags: [['title', 'Mix'], S3, S1] });
  assert.ok(s.tags.some((t) => t[0] === 'i' && t[1] === `podcast:guid:${GUID}`), 'the fixture matches #i');
  assert.equal(classify(s).form, 'songs');
  assert.deepEqual(forGuid([s, pointer()], GUID).map((e) => e.id), [ID(1)]);
  assert.deepEqual(forGuid([s], GUID), []);
});

test('10. GUID case does not matter, medium case does', () => {
  const UP = GUID.toUpperCase();
  assert.notEqual(UP, GUID, 'the fixture has letters to change');
  assert.equal(trust(pointer(), ok(feedXml({ guid: UP }))), 'trusted', 'capitals in the feed');
  assert.equal(trust(pointer({ guid: UP }), ok(feedXml())), 'trusted', 'capitals in the pointer');
  assert.equal(trust(pointer({ guid: VICTIM_GUID.toUpperCase() }), ok(feedXml())), 'refused', 'another GUID is still another GUID');
  // A GUID lookup finds the pointer in either spelling.
  assert.deepEqual(forGuid([pointer({ guid: UP })], GUID).map((e) => e.id), [ID(1)]);
  assert.deepEqual(forGuid([pointer()], UP, FEED).map((e) => e.id), [ID(1)]);
  // The medium is one fixed word.
  assert.equal(trust(pointer(), ok(feedXml({ medium: 'musicl' }))), 'refused');
  assert.equal(trust(pointer(), ok(feedXml({ medium: 'MUSICL' }))), 'refused');
});

test('11. A song reads the same in both orders', () => {
  const F1 = S1[1].slice(13), X1 = S1[2].slice(18), F2 = S2[1].slice(13), X2 = S2[2].slice(18);
  const itemFirst = ([, feed, item], hint = '') => ['i', item, hint, feed];
  const read = (...tags) => classify(songsEvent({ tags: [['title', 'Road trip'], ...tags] }));
  const both = [{ feedGuid: F1, itemGuid: X1 }, { feedGuid: F2, itemGuid: X2 }];
  // Feed-first, item-first, and the two mixed in one list either way round: one playlist.
  assert.deepEqual(read(S1, S2).songs, both, 'feed-first');
  assert.deepEqual(read(itemFirst(S1), itemFirst(S2)).songs, both, 'item-first');
  assert.equal(read(itemFirst(S1)).form, 'songs', 'an item-first song alone makes a songs event');
  assert.deepEqual(read(S1, itemFirst(S2)).songs, both, 'mixed');
  assert.deepEqual(read(itemFirst(S1), S2).songs, both, 'mixed, the other way round');
  // Position 2 is a URL hint, and nothing after position 3 is read.
  assert.deepEqual(read([...itemFirst(S1, 'https://hint.example/a.mp3'), 'more'], S2).songs, both);
  // The pair is the song, so one song in both orders is one song, at its first place.
  assert.deepEqual(read(S1, S2, itemFirst(S1)).songs, both);
  assert.deepEqual(read(itemFirst(S1), S2, S1).songs, both);
  // Half a song is no song, and it takes no feed from the tag above it.
  const halves = [
    ['i', S1[2]], ['i', S1[2], ''], ['i', S1[2], '', ''], ['i', S1[2], '', 'podcast:guid:'],
    ['i', 'podcast:item:guid:', '', S1[1]], ['i', S1[2], '', S2[2]], ['i', S1[1], ''], ['i', S1[1], 'podcast:item:guid:'],
    // The feed belongs at position 3: at position 2 it is in the hint's place.
    ['i', S1[2], S1[1]],
  ];
  for (const half of halves) {
    assert.equal(read(half).form, 'refused', JSON.stringify(half));
    assert.deepEqual(read(S2, half).songs, [both[1]], JSON.stringify(half));
  }
});

test('12. Text in a comment or a CDATA section is not a tag', () => {
  const p = pointer();
  const txt = `<podcast:txt purpose="npub">${npub(MAKER)}</podcast:txt>`;
  const named = (extraChannel) => trust(p, ok(feedXml({ keys: [], extraChannel })));
  // The key is only written ABOUT, or commented out: the channel does not name it.
  assert.equal(named(`<!-- ${txt} -->`), 'refused', 'a comment');
  assert.equal(named(`<description><![CDATA[Add ${txt} to your feed]]></description>`), 'refused', 'a description');
  // The end of a live item, written inside it as text, does not end it.
  assert.equal(named(`<podcast:liveItem><description><![CDATA[</podcast:liveItem>]]></description>${txt}</podcast:liveItem>`), 'refused');
  assert.equal(named(`<podcast:liveItem><!-- </podcast:liveItem> -->${txt}</podcast:liveItem>`), 'refused');
  assert.equal(named(`<podcast:liveItem>${txt}`), 'refused', 'a live item that never closes');
  // The other way round: such text must not hide what the channel does say.
  assert.equal(named(`<description><![CDATA[Put it before <item>]]></description>${txt}`), 'trusted');
  assert.equal(named(`<!-- <item> -->${txt}`), 'trusted');
  assert.equal(named(`<podcast:txt purpose="npub"><![CDATA[${npub(MAKER)}]]></podcast:txt>`), 'trusted', 'a value may be CDATA');
  assert.equal(trust(p, ok(feedXml({ guid: `<![CDATA[${GUID}]]>` }))), 'trusted');
});
