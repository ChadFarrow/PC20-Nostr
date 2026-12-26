// The queue vectors of conformance/queue.md, executable.
//
//   node --test conformance/queue.test.mjs
//
// Point it at your own code with PC20_QUEUE_ADAPTER=<path to your module>,
// which exports the functions in queue-adapter.d.ts. Pure: no relay, no
// signer, no network. The keys and ids below are invented, not anybody's.

import { test as run } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const ADAPTER = process.env.PC20_QUEUE_ADAPTER
  ? await import(pathToFileURL(path.resolve(process.env.PC20_QUEUE_ADAPTER)).href)
  : await import('./reference/queue.mjs');
const { newest, openQueues, gather, plan, start, mayPublish, settle, addNote, offer } = ADAPTER;

const ROLES = ADAPTER.roles ?? ['queue', 'add'];
const forRole = (role) => (name, fn) => run(name, { skip: ROLES.includes(role) ? false : `the adapter is not a ${role} app` }, fn);
const test = forRole('queue');
const addTest = forRole('add');

// --- fixtures ----------------------------------------------------------------

const ME = 'a1'.repeat(32);
const OTHER = 'b2'.repeat(32);
/** The app under test, and another app with a queue of its own. */
const D = ADAPTER.d ?? 'boostmebitch';
const RADIO = 'some-other-radio';
const MINE = { pubkey: ME, d: D };
const TO = ['a', `32334:${ME}:${D}`];
const NOW = 1_800_000_000;
const DAY = 86_400;
const ID = (label) => createHash('sha256').update(label).digest('hex');
const p8 = (e) => e.id.slice(0, 8);

const F = 'bfd4d7c4-eec0-5f6b-90b0-c1eae84b2392';
const G = '4c1f8e2b-0d6a-5a91-8e35-7b9c2d4f6a10';
const it = (itemGuid, feedGuid = F) => ({ feedGuid, itemGuid });
const [A, B, C, H, X, Y] = ['a', 'b', 'c', 'h', 'x', 'y'].map((g) => it(g));
const e = (item, ...more) => ['i', `podcast:item:guid:${item.itemGuid}`, '', `podcast:guid:${item.feedGuid}`, ...more];
const many = (n, from = 0) => Array.from({ length: n }, (_, i) => it(`n${i + from}`));
const text = (tags) => (tags.length ? JSON.stringify(tags) : '');

/** An event of the list, beside the plaintext it holds. */
function list(label, tags, { created_at = NOW - 3600, previous = [], outer = [], id = ID(label), d = D } = {}) {
  return {
    event: {
      id, kind: 32334, pubkey: ME, created_at, content: tags.length ? `sealed ${label}` : '',
      tags: [['d', d], ['alt', 'PC 2.0 Up Next queue (private)'], ...(previous.length ? [['previous', ...previous]] : []), ...outer],
    },
    plaintext: text(tags),
  };
}
let n = 0;
const add = (item, o = {}) => ({ id: `c${++n}`, op: 'add', item, at: NOW - 60, ...o });
const remove = (item, o = {}) => ({ ...add(item, o), op: 'remove' });
const move = (item, after, o = {}) => ({ ...add(item, o), op: 'move', after });
const sentIn = (event, okAt = event.created_at) => ({ sent: [{ id: event.id, created_at: event.created_at, okAt }] });

function note(label, item, { word = 'add', to = TO, position, app = 'OnlyBoosts', created_at = NOW - 600, tags, inner, openedAt, pubkey = ME, kind = 8334 } = {}) {
  return {
    event: {
      id: ID(label), kind, pubkey, created_at, content: `sealed ${label}`,
      tags: tags ?? [['alt', 'PC 2.0 Up Next queue note (private)'], ['expiration', String(created_at + 30 * DAY)]],
    },
    plaintext: inner === undefined ? JSON.stringify([['action', word], to, e(item), ...(position === undefined ? [] : [['position', position]]), ...(app === null ? [] : [['client', app]])]) : inner,
    ...(openedAt === undefined ? {} : { openedAt }),
  };
}
const took = (nt) => ['taken', nt.event.id.slice(0, 16), String(nt.event.created_at)];

const cycle = (o) => plan({ now: NOW, ...MINE, mark: null, staleSince: null, log: [], notes: [], playing: null, turn: null, ...o });
const inside = (r) => { assert.ok(r.publish, `expected a publish, got ${r.status}`); return r.publish.plaintext === '' ? [] : JSON.parse(r.publish.plaintext); };
const nothing = (r, status) => { assert.equal(r.publish, null); assert.equal(r.status, status); };
const outer = (r, name) => r.publish.tags.filter((t) => t[0] === name);
/** The event a plan becomes once it is signed. */
const signed = (label, r) => ({
  event: { id: ID(label), kind: 32334, pubkey: ME, created_at: r.publish.created_at, tags: r.publish.tags, content: r.publish.plaintext && `sealed ${label}` },
  plaintext: r.publish.plaintext,
});

// --- the list ----------------------------------------------------------------

test('1. An add goes at the end, and the event names the one it was built on', () => {
  const E0 = list('E0', [e(A), e(B)], { previous: ['11111111', '22222222'] });
  const r = cycle({ read: E0, log: [add(C)] });
  assert.deepEqual(inside(r), [e(A), e(B), e(C)]);
  assert.equal(r.publish.kind, 32334);
  assert.deepEqual(r.publish.tags, [['d', D], ['alt', 'PC 2.0 Up Next queue (private)'], ['previous', p8(E0.event), '11111111', '22222222']]);
  // Ten names at most, the newest first.
  const ten = Array.from({ length: 10 }, (_, i) => `${i}`.repeat(8));
  const full = cycle({ read: list('E1', [e(A)], { previous: ten }), log: [add(C)] });
  assert.deepEqual(outer(full, 'previous'), [['previous', ID('E1').slice(0, 8), ...ten.slice(0, 9)]]);
  // Nothing on the relays: no `previous` at all.
  const first = cycle({ read: { event: null, plaintext: null }, log: [add(A)] });
  assert.deepEqual(inside(first), [e(A)]);
  assert.deepEqual(outer(first, 'previous'), []);
});

test('2. An add of an item that is there changes nothing', () => {
  const r = cycle({ read: list('E0', [e(A), e(B)]), log: [add(B)] });
  nothing(r, 'idle');
  assert.deepEqual(r.log, [], 'the change is dropped');
});

test('3. An item is the pair, never the item guid alone', () => {
  const r = cycle({ read: list('E0', [e(it('x', F)), e(it('x', G))]), log: [remove(it('x', F))] });
  assert.deepEqual(inside(r), [e(it('x', G))]);
  // The item guid is compared byte for byte.
  nothing(cycle({ read: list('E0', [e(it('abc'))]), log: [remove(it('ABC'))] }), 'idle');
});

test('4. An unreadable entry keeps its bytes and its place', () => {
  const U = ['i', `podcast:guid:${F}`, 'podcast:item:guid:x'];
  const r = cycle({ read: list('E0', [e(A), U, e(B)]), log: [remove(A), add(C)] });
  assert.deepEqual(inside(r), [U, e(B), e(C)]);
  const moved = cycle({ read: list('E0', [e(A), U, ['x', 'y'], e(B)]), log: [move(B, [A])] });
  assert.deepEqual(inside(moved), [e(A), e(B), U, ['x', 'y']]);
});

test('5. A hint and every later value are carried; a new entry has none', () => {
  const foreign = ['i', 'podcast:item:guid:x', 'https://h.example/a.mp3', `podcast:guid:${F}`, 'Some App', 'more'];
  const r = cycle({ read: list('E0', [e(A), foreign]), log: [move(X, []), add(C)] });
  assert.deepEqual(inside(r), [foreign, e(A), e(C)]);
  assert.deepEqual(r.queue[0], { ...X, via: 'Some App' });
});

test('6. Half an entry is unreadable: carried, never played, no feed guessed', () => {
  const halves = [
    ['i', 'podcast:item:guid:x'], ['i', 'podcast:item:guid:x', ''], ['i', 'podcast:item:guid:x', '', ''],
    ['i', 'podcast:item:guid:x', '', 'podcast:guid:'], ['i', 'podcast:item:guid:', '', `podcast:guid:${F}`],
    ['i', `podcast:guid:${F}`, '', 'podcast:item:guid:x'], [], ['taken'], ['taken', 'xyz', '1'], ['taken', '0123456789abcdef'],
  ];
  const r = cycle({ read: list('E0', [e(A), ...halves]), log: [add(C)] });
  assert.deepEqual(inside(r), [e(A), ...halves, e(C)]);
  assert.deepEqual(r.queue, [{ ...A, via: null }, { ...C, via: null }]);
});

test('7. Feed guids match in any letter case, and a new entry has lower case', () => {
  nothing(cycle({ read: list('E0', [e(it('x', F.toUpperCase()))]), log: [add(X)] }), 'idle');
  const r = cycle({ read: list('E0', [e(it('q', G.toUpperCase()))]), log: [add(it('Xx', F.toUpperCase()))] });
  assert.deepEqual(inside(r), [e(it('q', G.toUpperCase())), e(it('Xx', F))]);
});

test('8. A cap refuses adds and never cuts the list', () => {
  const all = many(120);
  const r = cycle({ read: list('E0', all.map((x) => e(x))), log: [remove(all[7])] });
  assert.deepEqual(inside(r), all.filter((_, i) => i !== 7).map((x) => e(x)));
  assert.equal(r.full, true, 'an add by the listener is refused');
  assert.equal(cycle({ read: list('E0', many(49).map((x) => e(x))) }).full, false);
  assert.equal(cycle({ read: list('E0', many(50).map((x) => e(x))) }).full, true);
});

test('9. An add that another writer overwrote is made again', () => {
  const E0 = list('E0', [e(A)]);
  const P = list('P', [e(A), e(X)], { created_at: NOW - 100, previous: [p8(E0.event)] });
  const O = list('O', [e(A), e(Y)], { created_at: NOW - 90, previous: [p8(E0.event)] });
  const r = cycle({ read: O, mark: P.event, log: [add(X, sentIn(P.event))] });
  assert.deepEqual(inside(r), [e(A), e(Y), e(X)]);
  assert.deepEqual(outer(r, 'previous'), [['previous', p8(O.event), p8(E0.event)]]);
});

test('10. An add that another device played stays off', () => {
  const E0 = list('E0', [e(A)]);
  const P = list('P', [e(A), e(X)], { created_at: NOW - 100, previous: [p8(E0.event)] });
  const G1 = list('G1', [e(A)], { created_at: NOW - 90, previous: [p8(P.event), p8(E0.event)] });
  const r = cycle({ read: G1, mark: P.event, log: [add(X, sentIn(P.event))] });
  nothing(r, 'idle');
  assert.deepEqual(r.log, [], 'the add is final');
});

test('11. A read older than the mark stops the cycle', () => {
  const M = list('M', [e(A)], { created_at: 1000, id: '5'.repeat(64) }).event;
  const log = [add(X)];
  for (const [created_at, id] of [[990, '0'.repeat(64)], [1000, '6'.repeat(64)]]) {
    const r = cycle({ now: 2000, read: list('old', [e(B)], { created_at, id }), mark: M, log });
    nothing(r, 'stale');
    assert.deepEqual(r.log, log);
    assert.equal(r.resend, null);
  }
  // The mark itself, and the winner of the tie, are not stale.
  assert.equal(cycle({ now: 2000, read: list('M', [e(A)], { created_at: 1000, id: M.id }), mark: M, log }).status, 'publish');
  assert.equal(cycle({ now: 2000, read: list('T', [e(A)], { created_at: 1000, id: '4'.repeat(64) }), mark: M, log }).status, 'publish');
});

test('12. created_at is after the event read, and a far future one stops the publish', () => {
  const ahead = (s) => cycle({ read: list('E0', [e(A)], { created_at: NOW + s }), log: [add(X)] });
  assert.equal(ahead(5).publish.created_at, NOW + 6);
  assert.equal(ahead(-5).publish.created_at, NOW);
  assert.equal(ahead(600).publish.created_at, NOW + 601);
  const r = ahead(3600);
  nothing(r, 'ahead');
  assert.equal(r.log.length, 1, 'the change waits');
});

run('13. The newest event is the queue; on a tie, the lower id', () => {
  const lo = list('lo', [e(A)], { created_at: 100, id: '1'.repeat(64) }).event;
  const hi = list('hi', [e(B)], { created_at: 100, id: '2'.repeat(64) }).event;
  const old = list('old', [e(C)], { created_at: 99, id: '0'.repeat(64) }).event;
  for (const order of [[lo, hi, old], [old, hi, lo], [hi, lo, old]]) assert.equal(newest(order, MINE).id, lo.id);
  assert.equal(newest([], MINE), null);
});

test('14. A queue that does not open is never written over', () => {
  const E0 = list('E0', [e(A)]);
  for (const plaintext of [null, '{}', '"x"', 'null', '[1]', '[["i",1]]', '[["i"', 'not json']) {
    const log = [add(X)];
    const r = cycle({ read: { ...E0, plaintext }, log, notes: [note('N', Y)] });
    nothing(r, 'unopened');
    assert.deepEqual(r.log, log, String(plaintext));
  }
  // Both spellings of an empty queue are empty, not unopened.
  for (const plaintext of ['', '[]']) assert.deepEqual(inside(cycle({ read: { ...E0, plaintext }, log: [add(X)] })), [e(X)]);
});

test('15. A public tag another writer put there is carried, not played', () => {
  const foreign = [e(X), ['z', 'later', 'thing']];
  const r = cycle({ read: list('E0', [e(A)], { outer: foreign }), log: [add(X)] });
  assert.deepEqual(inside(r), [e(A), e(X)], 'the public tag is no entry');
  assert.deepEqual(r.publish.tags.slice(3), foreign);
  assert.deepEqual(outer(r, 'd'), [['d', D]]);
  assert.equal(outer(r, 'alt').length, 1);
  assert.equal(outer(r, 'previous').length, 1);
});

test('16. New ciphertext is not a change', () => {
  const E0 = list('E0', [e(A), e(B)]);
  for (const content of ['one nonce', 'another nonce']) {
    nothing(cycle({ read: { ...E0, event: { ...E0.event, content } } }), 'idle');
  }
  // Nor is another spelling of the same array.
  nothing(cycle({ read: { ...E0, plaintext: JSON.stringify(JSON.parse(E0.plaintext), null, 1) } }), 'idle');
});

test('17. A move lands under the nearest entry that is still there', () => {
  const K = it('k');
  const moved = (tags) => inside(cycle({ read: list('E0', tags), log: [move(K, [A, H])] }));
  assert.deepEqual(moved([e(H), e(A), e(B), e(K)]), [e(H), e(A), e(K), e(B)]);
  assert.deepEqual(moved([e(H), e(B), e(K)]), [e(H), e(K), e(B)]);
  assert.deepEqual(moved([e(B), e(C), e(K)]), [e(K), e(B), e(C)]);
  assert.deepEqual(moved([e(K), e(B), e(A), e(C)]), [e(B), e(A), e(K), e(C)], 'downward too');
  nothing(cycle({ read: list('E0', [e(A), e(B)]), log: [move(K, [A])] }), 'idle');
});

test('18. A clear removes only what the listener saw', () => {
  const r = cycle({ read: list('E0', [e(A), e(B), e(C)]), log: [remove(A), remove(B)] });
  assert.deepEqual(inside(r), [e(C)]);
});

test('19. The last entry gone: an empty content', () => {
  const r = cycle({ read: list('E0', [e(A)]), log: [remove(A)] });
  assert.equal(r.status, 'publish');
  assert.equal(r.publish.plaintext, '');
});

test('20. No literal ? in a plaintext', () => {
  const Q = it('https://h.example/ep?id=1&b=?');
  const r = cycle({ read: list('E0', [e(A)]), log: [add(Q)] });
  assert.ok(!r.publish.plaintext.includes('?'));
  assert.ok(r.publish.plaintext.includes('\\u003f'));
  assert.deepEqual(inside(r), [e(A), e(Q)]);
});

test('21. Nothing past 60,000 bytes is published', () => {
  const long = (size) => it('é'.repeat(size / 2));
  const base = JSON.stringify([e(A), e(it(''))]).length;
  const fits = cycle({ read: list('E0', [e(A)]), log: [add(long(60_000 - base - (base % 2)))] });
  assert.equal(fits.status, 'publish');
  const r = cycle({ read: list('E0', [e(A)]), log: [add(long(60_002 - base + (base % 2)))] });
  nothing(r, 'too-big');
  assert.equal(r.log.length, 1);
});

test('22. A read that is not trusted publishes nothing', () => {
  const log = [add(X)];
  const r = cycle({ read: null, log, notes: [note('N', Y)] });
  nothing(r, 'untrusted');
  assert.deepEqual(r.log, log);
});

test('23. Reading our own event back too soon confirms nothing', () => {
  const E0 = list('E0', [e(A)]);
  const first = cycle({ read: E0, log: [add(X)] });
  const P = signed('P', first);
  const kept = settle({ log: first.log, mark: E0.event, event: P.event, changes: first.publish.changes, okAt: NOW });
  assert.equal(kept.mark.id, P.event.id);
  const at2 = cycle({ now: NOW + 2, read: P, ...kept });
  nothing(at2, 'idle');
  assert.equal(at2.log.length, 1, 'not final at 2 s');
  // Another writer built on E0 and won.
  const O = list('O', [e(A), e(Y)], { created_at: NOW + 1, previous: [p8(E0.event)] });
  const at30 = cycle({ now: NOW + 32, read: O, log: at2.log, mark: kept.mark });
  assert.deepEqual(inside(at30), [e(A), e(Y), e(X)]);
  // With no other writer, 30 s after the OK it is final.
  assert.equal(cycle({ now: NOW + 29, read: P, ...kept }).log.length, 1);
  assert.deepEqual(cycle({ now: NOW + 30, read: P, ...kept }).log, []);
});

test('24. A newer event while the signer worked: throw the signed one away', () => {
  const E0 = list('E0', [e(A)], { created_at: 100, id: '5'.repeat(64) }).event;
  const P = list('P', [e(A), e(X)], { created_at: 140 }).event;
  assert.equal(mayPublish({ read: E0, latest: P }), false);
  assert.equal(mayPublish({ read: E0, latest: { ...P, created_at: 100, id: '4'.repeat(64) } }), false, 'a won tie is newer');
  assert.equal(mayPublish({ read: null, latest: P }), false, 'the first queue of another device');
  assert.equal(mayPublish({ read: E0, latest: E0 }), true);
  assert.equal(mayPublish({ read: E0, latest: { ...P, created_at: 90 } }), true, 'an old copy is no news');
  assert.equal(mayPublish({ read: E0, latest: null }), true);
  assert.equal(mayPublish({ read: null, latest: null }), true);
});

test('25. A full chain, 10 minutes on, confirms by default', () => {
  const P = list('P', [e(A), e(X)], { created_at: NOW - 7200 });
  const names = (k) => Array.from({ length: k }, (_, i) => ID(`later ${i}`).slice(0, 8));
  const read = (k, created_at) => cycle({ read: list('L', [e(A)], { created_at, previous: names(k) }), mark: P.event, log: [add(X, sentIn(P.event))] });
  const r = read(10, NOW - 60);
  nothing(r, 'idle');
  assert.deepEqual(r.log, []);
  assert.deepEqual(inside(read(9, NOW - 60)), [e(A), e(X)], 'a short chain proves it was lost');
  assert.deepEqual(inside(read(10, P.event.created_at + 599)), [e(A), e(X)], 'too soon to assume it was read');
});

test('26. An event no relay took was not sent', () => {
  const E0 = list('E0', [e(A)]);
  const first = cycle({ read: E0, log: [add(X)] });
  const P = signed('P', first);
  const kept = settle({ log: first.log, mark: E0.event, event: P.event, changes: first.publish.changes, okAt: null });
  assert.equal(kept.mark.id, E0.event.id, 'the mark stays');
  assert.deepEqual(inside(cycle({ now: NOW + 60, read: E0, ...kept })), [e(A), e(X)]);
  // Another device added X meanwhile: unsent and pointless, so dropped. Sent, it stays.
  const O = list('O', [e(A), e(X)], { created_at: NOW + 1 });
  assert.deepEqual(cycle({ now: NOW + 60, read: O, ...kept }).log, []);
  const sent = settle({ log: first.log, mark: E0.event, event: P.event, changes: first.publish.changes, okAt: NOW });
  assert.equal(cycle({ now: NOW + 60, read: O, ...sent }).log.length, 1);
});

test('27. A stale copy that holds the change does not confirm it', () => {
  const P = list('P', [e(A), e(X)], { created_at: NOW - 100 });
  const M = list('M', [e(A), e(X), e(Y)], { created_at: NOW - 50 });
  const log = [add(X, sentIn(P.event)), add(Y)];
  const r = cycle({ read: P, mark: M.event, log });
  nothing(r, 'stale');
  assert.deepEqual(r.log, log);
});

test('28. A minute of stale reads: send the mark again', () => {
  const read = list('old', [e(A)], { created_at: NOW - 100 });
  const mark = list('M', [e(A), e(X)], { created_at: NOW - 50 }).event;
  assert.equal(cycle({ read, mark, staleSince: NOW - 59 }).resend, null);
  const r = cycle({ read, mark, staleSince: NOW - 60 });
  nothing(r, 'stale');
  assert.equal(r.resend.id, mark.id);
});

test('29. The 30 seconds count from the OK, not from created_at', () => {
  const E0 = list('E0', [e(A)]);
  const first = cycle({ read: E0, log: [add(X)] });
  const P = signed('P', first);
  const okAt = NOW + 120; // the signer held it for two minutes
  const kept = settle({ log: first.log, mark: E0.event, event: P.event, changes: first.publish.changes, okAt });
  assert.equal(cycle({ now: okAt + 2, read: P, ...kept }).log.length, 1);
  assert.deepEqual(cycle({ now: okAt + 30, read: P, ...kept }).log, []);
});

// --- the add note, in the queue app ------------------------------------------

test('30. A note becomes an entry at the bottom and a taken tag', () => {
  const N = note('N', X);
  const r = cycle({ read: list('E0', [e(A)]), notes: [N] });
  assert.deepEqual(inside(r), [e(A), e(X, 'OnlyBoosts'), took(N)]);
  assert.deepEqual(r.queue, [{ ...A, via: null }, { ...X, via: 'OnlyBoosts' }]);
  assert.deepEqual(outer(r, 'taken'), [], 'nothing about it in the open');
  // Several notes: oldest first, whatever order they arrive in, and one that two relays sent counts once.
  const M = note('M', Y, { created_at: NOW - 900 });
  assert.deepEqual(inside(cycle({ read: list('E0', []), notes: [N, M, N] })), [e(Y, 'OnlyBoosts'), e(X, 'OnlyBoosts'), took(M), took(N)]);
  // A new entry still goes above the taken tags.
  assert.deepEqual(inside(cycle({ read: list('E0', [e(A), took(N)]), log: [add(C)] })), [e(A), e(C), took(N)]);
});

test('31. A taken note adds nothing again after the episode was played or deleted', () => {
  const N = note('N', X);
  const r = cycle({ read: list('E1', [e(A), took(N)]), notes: [N, { ...N, plaintext: null }] });
  nothing(r, 'idle');
  // The removal itself keeps the tag.
  const gone = cycle({ read: list('E1', [e(A), e(X, 'OnlyBoosts'), took(N)]), log: [remove(X)], notes: [N] });
  assert.deepEqual(inside(gone), [e(A), took(N)]);
});

test('32. A second press is a second note: a played episode comes back', () => {
  const N = note('N', X, { created_at: NOW - 5 * DAY });
  const again = note('again', X, { created_at: NOW - 60 });
  const r = cycle({ read: list('E1', [e(A), took(N)]), notes: [N, again] });
  assert.deepEqual(inside(r), [e(A), e(X, 'OnlyBoosts'), took(N), took(again)]);
});

test('33. A note for an episode that is there: no second entry, and still taken', () => {
  const N = note('N', it('x', F.toUpperCase()), { app: 'Another App' });
  const E0 = list('E0', [e(X, 'OnlyBoosts'), e(A)]);
  const r = cycle({ read: E0, notes: [N] });
  assert.deepEqual(inside(r), [e(X, 'OnlyBoosts'), e(A), took(N)], 'its place and its bytes stand');
  const P = signed('P', r);
  assert.deepEqual(inside(cycle({ read: P, log: [remove(X)], notes: [N] })), [e(A), took(N)], 'it does not come back');
});

test('34. A full queue: the note waits, and is not taken', () => {
  const fifty = many(50);
  const E0 = list('E0', fifty.map((x) => e(x)));
  const N1 = note('N1', X, { created_at: NOW - 900 });
  const N2 = note('N2', Y, { created_at: NOW - 600 });
  const r = cycle({ read: E0, notes: [N2, N1] });
  nothing(r, 'idle');
  assert.deepEqual(r.waiting, [N1.event.id, N2.event.id]);
  // One place free, and the oldest gets it, in the cycle that made the room.
  const one = cycle({ read: E0, log: [remove(fifty[0])], notes: [N2, N1] });
  assert.deepEqual(inside(one), [...fifty.slice(1).map((x) => e(x)), e(X, 'OnlyBoosts'), took(N1)]);
  assert.deepEqual(one.waiting, [N2.event.id]);
  // A note for an episode that is there needs no room.
  const there = cycle({ read: E0, notes: [N1, note('N3', fifty[3])] });
  assert.deepEqual(inside(there).slice(50), [took(note('N3', fifty[3]))]);
  assert.deepEqual(there.waiting, [N1.event.id]);
  // 49 items and an entry nobody here can read: there is room.
  const mixed = cycle({ read: list('E0', [...many(49).map((x) => e(x)), ['x', 'y']]), notes: [N1] });
  assert.deepEqual(mixed.waiting, []);
  // A pair that is there twice is one item.
  const twice = cycle({ read: list('E0', [...many(49).map((x) => e(x)), e(it('n0'))]), notes: [N1] });
  assert.deepEqual(twice.waiting, []);
  assert.equal(twice.full, true, '50 with the new one');
  // A join is not refused at 50.
  assert.equal(inside(cycle({ read: E0, log: [add(X), add(Y)] })).length, 52);
});

test('35. A word this version does not know: nothing, and not taken', () => {
  const words = ['remove', 'move', 'clear', 'Add', ''].map((word) => note(`w ${word}`, A, { word }));
  const bare = [
    note('no word', X, { inner: JSON.stringify([TO, e(X)]) }),
    note('late word', X, { inner: JSON.stringify([TO, e(X), ['action', 'add']]) }),
  ];
  const r = cycle({ read: list('E0', [e(A), e(B)]), notes: [...words, ...bare] });
  nothing(r, 'idle');
  assert.deepEqual(r.queue.map((q) => q.itemGuid), ['a', 'b'], 'A is still there: nothing sends a remove');
  assert.deepEqual(r.waiting, [], 'and it does not wait for room');
  // A tag that `add` does not define is ignored.
  const later = note('later', X, { inner: JSON.stringify([['action', 'add'], TO, e(X), ['after', 'z'], ['client', 'OnlyBoosts']]) });
  assert.deepEqual(inside(cycle({ read: list('E0', []), notes: [later] })), [e(X, 'OnlyBoosts'), took(later)]);
});

test('36. A note that does not open stops nothing', () => {
  const bad = [
    null, '', '{}', 'not json', '[]', JSON.stringify([['action', 'add'], TO]), JSON.stringify([['action', 'add'], TO, ['i', 'podcast:item:guid:x']]),
    JSON.stringify([['action', 'add'], TO, e(X), e(Y)]), JSON.stringify([['action', 'add'], TO, e(X), 7]),
  ].map((inner, k) => note(`bad ${k}`, X, { inner }));
  nothing(cycle({ read: list('E0', [e(A)]), notes: bad }), 'idle');
  const N = note('N', Y);
  const r = cycle({ read: list('E0', [e(A)]), log: [add(C)], notes: [...bad, N] });
  assert.deepEqual(inside(r), [e(A), e(Y, 'OnlyBoosts'), e(C), took(N)], 'only the good one is taken');
});

test('37. A note from the future waits for its date', () => {
  const read = list('E0', [e(A)]);
  const N = note('N', X, { created_at: NOW + 601 });
  nothing(cycle({ read, notes: [N] }), 'idle');
  assert.deepEqual(inside(cycle({ now: NOW + 1, read, notes: [N] })), [e(A), e(X, 'OnlyBoosts'), took(N)]);
});

test('38. A note 30 days old, or past its expiration, is never taken', () => {
  const read = list('E0', [e(A)]);
  const at = (created_at, tags) => cycle({ read, notes: [note('N', X, { created_at, tags })] });
  assert.equal(at(NOW - 30 * DAY + 1).status, 'publish');
  nothing(at(NOW - 30 * DAY), 'idle');
  // A relay that keeps it, a note with no expiration, one with a later expiration: the date decides.
  assert.equal(at(NOW - 30 * DAY + 1, []).status, 'publish');
  nothing(at(NOW - 30 * DAY, []), 'idle');
  nothing(at(NOW - 30 * DAY - 1, [['expiration', String(NOW + DAY)]]), 'idle');
  assert.equal(at(NOW - DAY, []).status, 'publish');
  // A shorter expiration is respected.
  nothing(at(NOW - DAY, [['expiration', String(NOW)]]), 'idle');
});

test('39. A taken tag stays until 31 days after the note, and its end is no reason to publish', () => {
  const tag = (label, age) => ['taken', ID(label).slice(0, 16), String(NOW - age)];
  const old = tag('old', 31 * DAY);
  const young = tag('young', 31 * DAY - 1);
  nothing(cycle({ read: list('E0', [e(A), old, young]) }), 'idle');
  assert.deepEqual(inside(cycle({ read: list('E0', [e(A), old, young]), log: [add(C)] })), [e(A), e(C), young]);
  // Values a later version put behind it are carried.
  assert.deepEqual(inside(cycle({ read: list('E0', [[...young, 'more']]), log: [add(C)] })), [e(C), [...young, 'more']]);
});

test('40. Two devices take one note at the same moment: one entry', () => {
  const E0 = list('E0', [e(A)]);
  const N = note('N', X);
  const ours = signed('ours', cycle({ read: E0, notes: [N] }));
  const theirs = signed('theirs', cycle({ read: E0, notes: [N] }));
  const won = newest([ours.event, theirs.event], MINE).id === ours.event.id ? ours : theirs;
  const lost = won === ours ? theirs : ours;
  // The loser reads the winner. Its own event is no newer, so nothing is stale.
  nothing(cycle({ now: NOW + 5, read: won, mark: won.event, notes: [N] }), 'idle');
  assert.equal(mayPublish({ read: E0.event, latest: won.event }), false, 'and a slow signer finds out in time');
  assert.notEqual(lost.event.id, won.event.id);
  // A winner that never saw the note has no taken tag either: take it again.
  const O = list('O', [e(A), e(Y)], { created_at: NOW + 5, previous: [p8(E0.event)] });
  assert.deepEqual(inside(cycle({ now: NOW + 9, read: O, mark: O.event, notes: [N] })), [e(A), e(Y), e(X, 'OnlyBoosts'), took(N)]);
});

test('41. A note stands among the listener\'s own changes at the time of its press', () => {
  const N = note('N', X, { created_at: NOW - 600 });
  const has = list('E0', [e(X), e(A)]);
  // Removed after the press, offline: stays off. Removed before it: the press wins.
  assert.deepEqual(inside(cycle({ read: has, log: [remove(X, { at: NOW - 300 })], notes: [N] })), [e(A), took(N)]);
  assert.deepEqual(inside(cycle({ read: has, log: [remove(X, { at: NOW - 900 })], notes: [N] })), [e(A), e(X, 'OnlyBoosts'), took(N)]);
  // Moved to the top as soon as it showed up.
  assert.deepEqual(inside(cycle({ read: list('E0', [e(A)]), log: [move(X, [], { at: NOW - 5 })], notes: [N] })), [e(X, 'OnlyBoosts'), e(A), took(N)]);
  // The sender's clock is 5 minutes fast, and the listener deleted what this device had shown.
  const fast = note('fast', X, { created_at: NOW + 300, openedAt: NOW - 20 });
  assert.deepEqual(inside(cycle({ read: list('E0', [e(A)]), log: [remove(X, { at: NOW - 10 })], notes: [fast] })), [e(A), took(fast)]);
  // An offline removal in a full queue: the episode came and went, so it needs no room.
  const full = [e(X), ...many(50).map((x) => e(x))];
  assert.deepEqual(cycle({ read: list('E0', full), log: [remove(X, { at: NOW - 300 })], notes: [N] }).waiting, []);
});

test('42. Only the listener\'s own notes count', () => {
  const read = list('E0', [e(A)]);
  nothing(cycle({ read, notes: [note('N', X, { pubkey: OTHER })] }), 'idle');
  nothing(cycle({ read, notes: [note('N', X, { kind: 8333 })] }), 'idle');
});

test('43. At a limit a note waits, and the listener\'s own changes still go', () => {
  const N = note('N', X);
  const ids = (k, age = DAY) => Array.from({ length: k }, (_, i) => ['taken', ID(`t${i}`).slice(0, 16), String(NOW - age)]);
  // 300 taken tags: no more, and none dropped early to make room.
  const r = cycle({ read: list('E0', [e(A), ...ids(300)]), log: [add(C)], notes: [N] });
  assert.deepEqual(inside(r), [e(A), e(C), ...ids(300)]);
  assert.deepEqual(r.waiting, [N.event.id]);
  assert.deepEqual(cycle({ read: list('E0', [e(A), ...ids(299)]), notes: [N] }).waiting, []);
  // Tags that may go do not count.
  assert.deepEqual(cycle({ read: list('E0', [e(A), ...ids(300, 32 * DAY)]), notes: [N] }).waiting, []);
  // 200 entries, most of them unreadable here.
  const odd = Array.from({ length: 199 }, (_, i) => ['x', String(i)]);
  const at200 = cycle({ read: list('E0', [e(A), ...odd]), notes: [N] });
  nothing(at200, 'idle');
  assert.deepEqual(at200.waiting, [N.event.id]);
  // The byte limit.
  const big = it('b'.repeat(59_800));
  const small = cycle({ read: list('E0', [e(big)]), log: [add(it('s'))], notes: [N] });
  assert.deepEqual(inside(small), [e(big), e(it('s'))]);
  assert.deepEqual(small.waiting, [N.event.id]);
  const removed = cycle({ read: list('E0', [e(big), e(A)]), log: [remove(A)], notes: [N] });
  assert.deepEqual(inside(removed), [e(big)]);
  assert.deepEqual(removed.waiting, [N.event.id]);
});

test('44. Only the pair and the app\'s name leave the note', () => {
  const messy = (client) => note('N', X, {
    inner: JSON.stringify([['action', 'add'], TO, ['i', 'podcast:item:guid:x', 'https://private.example/feed?token=1', `podcast:guid:${F.toUpperCase()}`, 'junk'], ...(client === undefined ? [] : [['client', client]])]),
  });
  const entry = (client) => inside(cycle({ read: list('E0', []), notes: [messy(client)] }))[0];
  assert.deepEqual(entry('OnlyBoosts'), e(X, 'OnlyBoosts'), 'no hint, a lower-case feed guid, no junk');
  assert.deepEqual(entry(' OnlyBoosts '), e(X, 'OnlyBoosts'));
  for (const none of [undefined, '', '  ', 'n'.repeat(41)]) assert.deepEqual(entry(none), e(X));
  assert.deepEqual(entry('n'.repeat(40)), e(X, 'n'.repeat(40)));
});

test('45. Off closes the queue, and only the switch opens it again', () => {
  const N = note('N', X);
  const E0 = list('E0', [e(A), e(X, 'OnlyBoosts'), took(N)], { outer: [e(B)] });
  const off = cycle({ read: E0, turn: 'off', log: [add(C)], notes: [N] });
  assert.deepEqual(inside(off), [took(N)], 'the entries go, the taken tags stay');
  assert.deepEqual(off.publish.tags, [['d', D], ['alt', 'PC 2.0 Up Next queue (private)'], ['previous', p8(E0.event)], ['deleted', '1']]);
  const closed = signed('closed', off);
  // Another device: nothing goes out, and it does not even need to open it.
  const log = [add(C)];
  const other = cycle({ now: NOW + 9, read: { ...closed, plaintext: null }, log, notes: [note('M', Y)] });
  nothing(other, 'closed');
  assert.deepEqual(other.log, log);
  nothing(cycle({ now: NOW + 9, read: closed, turn: 'off' }), 'closed');
  // On again: the played episode does not come back.
  const on = cycle({ now: NOW + 9, read: closed, turn: 'on', log: [add(A)], notes: [N] });
  assert.deepEqual(inside(on), [e(A), took(N)]);
  assert.deepEqual(outer(on, 'deleted'), []);
  // On with an empty queue still publishes: that event is what the add app looks for.
  const first = cycle({ read: { event: null, plaintext: null }, turn: 'on' });
  assert.equal(first.status, 'publish');
  assert.equal(first.publish.plaintext, '');
  assert.equal(cycle({ now: NOW + 9, read: closed, turn: 'on' }).status, 'publish');
  nothing(cycle({ read: E0, turn: 'on' }), 'idle');
  nothing(cycle({ read: { event: null, plaintext: null }, turn: 'off' }), 'closed');
});

// --- the add app -------------------------------------------------------------

addTest('46. The note one press writes', () => {
  const Q = it('https://h.example/ep?id=1', F.toUpperCase());
  const press = (o) => addNote({ item: Q, app: 'OnlyBoosts', queue: MINE, position: 'next', now: NOW, ...o });
  const w = press();
  assert.equal(w.kind, 8334);
  assert.equal(w.created_at, NOW);
  assert.deepEqual(w.tags, [['alt', 'PC 2.0 Up Next queue note (private)'], ['expiration', String(NOW + 30 * DAY)]], 'nothing else in the open');
  assert.ok(!w.plaintext.includes('?'));
  assert.deepEqual(JSON.parse(w.plaintext), [['action', 'add'], TO, e(it('https://h.example/ep?id=1', F)), ['position', 'next'], ['client', 'OnlyBoosts']]);
  assert.equal(press({ item: it('x', '') }), null, 'no feed guid, no note');
  assert.equal(press({ item: it('', F) }), null);
  // The end: said, or left out.
  const last = JSON.parse(press({ position: 'end' }).plaintext).filter((t) => t[0] === 'position');
  assert.ok(last.length === 0 || (last.length === 1 && last[0][1] === 'end'));
  // To the queue that the listener chose.
  assert.deepEqual(JSON.parse(press({ queue: { pubkey: ME, d: RADIO } }).plaintext)[1], ['a', `32334:${ME}:${RADIO}`]);
});

addTest('47. The button', () => {
  const at = (l, plaintext, item = X) => offer({ event: l?.event ?? null, plaintext, item });
  const E0 = list('E0', [e(A), e(X)]);
  assert.equal(at(null, null), 'hidden', 'no queue on the relays: the sync is off');
  assert.equal(at(list('E0', [], { outer: [['deleted', '1']] }), null), 'hidden', 'a closed queue');
  assert.equal(at(E0, null, it('x', '')), 'hidden');
  assert.equal(at(E0, null), 'add', 'not opened: the queue app sorts it out');
  assert.equal(at(E0, '{}'), 'add');
  assert.equal(at(list('E0', []), ''), 'add', 'an empty queue is a queue');
  assert.equal(at(E0, E0.plaintext, it('x', F.toUpperCase())), 'there');
  assert.equal(at(E0, E0.plaintext, it('x', G)), 'add');
  const full = list('E0', many(50).map((x) => e(x)));
  assert.equal(at(full, full.plaintext), 'full');
  assert.equal(at(full, full.plaintext, it('n3')), 'there');
  const nearly = [...many(49).map((x) => e(x)), took(note('N', Y)), ['x', 'y']];
  assert.equal(at(E0, JSON.stringify(nearly)), 'add', 'a taken tag is no entry');
});

// --- the list again: holes found while the vectors became code ---------------

test('48. No event, where the mark says there is one, is a stale read', () => {
  const log = [add(X)];
  const mark = list('M', [e(A), e(B)]).event;
  const r = cycle({ read: { event: null, plaintext: null }, mark, log });
  nothing(r, 'stale');
  assert.deepEqual(r.log, log);
});

test('49. A change made while the signer works was not sent', () => {
  const E0 = list('E0', [e(A)]);
  const first = cycle({ read: E0, log: [add(X)] });
  const P = signed('P', first);
  const kept = settle({ log: [...first.log, add(Y, { at: NOW + 1 })], mark: E0.event, event: P.event, changes: first.publish.changes, okAt: NOW + 3 });
  const r = cycle({ now: NOW + 40, read: P, ...kept });
  assert.deepEqual(inside(r), [e(A), e(X), e(Y)]);
  assert.equal(r.log.length, 1, 'X is final, Y is not');
});

test('50. An add past 200 entries waits in the log', () => {
  const E0 = list('E0', many(200).map((x) => e(x)));
  const r = cycle({ read: E0, log: [add(X)] });
  nothing(r, 'idle');
  assert.equal(r.log.length, 1, 'refused, not lost');
  const more = cycle({ read: E0, log: [add(X), remove(it('n0'))] });
  assert.equal(inside(more).length, 199);
  assert.equal(more.publish.changes.length, 1, 'the add was not in that event');
  // A list that another writer made longer is carried whole.
  assert.equal(inside(cycle({ read: list('E0', many(230).map((x) => e(x))), log: [remove(it('n0'))] })).length, 229);
});

test('51. One relay is not all of them: a change is not final while a relay is behind', () => {
  const E0 = list('E0', [e(X), e(A)]);
  const P = list('P', [e(A)], { created_at: NOW - 100, previous: [p8(E0.event)] });
  const log = [remove(X, sentIn(P.event))];
  const r = cycle({ read: { ...P, behind: true }, mark: P.event, log });
  nothing(r, 'idle');
  assert.equal(r.log.length, 1, 'not final');
  assert.equal(r.resend.id, P.event.id, 'the relay that is behind gets the signed bytes');
  // A device that reached only the relays that were behind wrote over it: the removal is made again.
  const O = list('O', [e(X), e(A), e(Y)], { created_at: NOW - 40, previous: [p8(E0.event)] });
  assert.deepEqual(inside(cycle({ read: O, mark: P.event, log: r.log })), [e(A), e(Y)]);
  // All of them have it: final, and nothing to send.
  const all = cycle({ read: { ...P, behind: false }, mark: P.event, log });
  assert.deepEqual([all.log, all.resend], [[], null]);
  // A new event goes to every relay anyway; one from the far future is not spread.
  assert.equal(cycle({ read: { ...P, behind: true }, log: [add(C)] }).resend, null);
  assert.equal(cycle({ read: { ...list('F', [e(A)], { created_at: NOW + 3600 }), behind: true } }).resend, null);
  // A closed queue spreads too.
  const closed = list('Z', [], { outer: [['deleted', '1']] });
  assert.equal(cycle({ read: { ...closed, behind: true } }).resend.id, closed.event.id);
});

test('52. Our own next event does not confirm the one before it', () => {
  const E0 = list('E0', [e(A)]);
  const P = list('P', [e(A), e(X)], { created_at: NOW - 6, previous: [p8(E0.event)] });
  const P2 = list('P2', [e(A), e(X), e(Y)], { created_at: NOW - 2, previous: [p8(P.event), p8(E0.event)] });
  const both = { sent: [...sentIn(P.event).sent, ...sentIn(P2.event).sent] };
  const log = [add(X, both), add(Y, sentIn(P2.event))];
  assert.equal(cycle({ read: P2, mark: P2.event, log }).log.length, 2);
  assert.deepEqual(cycle({ now: NOW + 28, read: P2, mark: P2.event, log }).log, []);
  // Another writer that names P has read it.
  const G1 = list('G1', [e(A), e(X)], { created_at: NOW - 1, previous: [p8(P.event), p8(E0.event)] });
  assert.deepEqual(inside(cycle({ read: G1, mark: G1.event, log })), [e(A), e(X), e(Y)]);
  assert.equal(cycle({ read: G1, mark: G1.event, log }).log.length, 1, 'X is final');
});

// --- one queue per app -------------------------------------------------------

run('53. A queue is its kind, its author and its `d`', () => {
  const ours = list('ours', [e(A)], { created_at: 100 }).event;
  const radio = list('radio', [e(B)], { created_at: 200, d: RADIO }).event;
  const old = list('older', [e(C)], { created_at: 50 }).event;
  const strangers = [
    { ...ours, id: ID('another kind'), kind: 32333, created_at: 300 },
    { ...ours, id: ID('another key'), pubkey: OTHER, created_at: 300 },
    { ...ours, id: ID('no d'), tags: ours.tags.slice(1), created_at: 300 },
  ];
  const all = [radio, old, ...strangers, ours];
  assert.equal(newest(all, MINE).id, ours.id, 'a newer event of another queue is no news');
  assert.equal(newest(all, { pubkey: ME, d: RADIO }).id, radio.id);
  assert.equal(newest([radio, ...strangers], MINE), null, 'another app has a queue, this one has none');
});

addTest('54. The queues a listener has', () => {
  const closed = { outer: [['deleted', '1']] };
  const names = (events) => openQueues(events, ME).map((q) => q.d).sort();
  const ours = list('ours', [e(A)], { created_at: 100 }).event;
  const radio = list('radio', [], { created_at: 200, d: RADIO }).event;
  assert.deepEqual(names([]), []);
  assert.deepEqual(names([radio, ours]), [D, RADIO].sort());
  assert.equal(openQueues([radio, list('older', [e(C)], { created_at: 50 }).event, ours], ME).find((q) => q.d === D).event.id, ours.id, 'the newest of each');
  // A closed queue takes no notes, whatever an old copy of it says, and closes no other queue.
  const shut = list('shut', [], { created_at: 300, ...closed }).event;
  assert.deepEqual(names([ours, shut, radio]), [RADIO]);
  // A name of any other form is no queue, and neither is an event of another key or kind.
  const odd = ['', 'Loud', 'two words', 'a:b', 'n'.repeat(41)].map((d, k) => list(`odd ${k}`, [], { d }).event);
  assert.deepEqual(names([...odd, { ...ours, tags: ours.tags.slice(1) }, { ...ours, pubkey: OTHER }, { ...ours, kind: 32333 }]), []);
  assert.deepEqual(names([list('long', [], { d: 'n'.repeat(40) }).event]), ['n'.repeat(40)]);
});

test('55. A note for another queue is not taken', () => {
  const read = list('E0', [e(A)]);
  const others = [
    `32334:${ME}:${RADIO}`, `32334:${OTHER}:${D}`, `10334:${ME}:${D}`, `32334:${ME}:${D.toUpperCase()}`, `32334:${ME}:`, D, '',
  ].map((a) => note(`to ${a}`, X, { to: ['a', a] }));
  const inner = (...tags) => JSON.stringify([['action', 'add'], ...tags, e(X)]);
  const none = note('to none', X, { inner: inner() });
  const two = note('to two', X, { inner: inner(TO, ['a', `32334:${ME}:${RADIO}`]) });
  const r = cycle({ read, notes: [...others, none, two] });
  nothing(r, 'idle');
  assert.deepEqual(r.queue.map((q) => q.itemGuid), ['a']);
  // In a full queue it does not wait either.
  assert.deepEqual(cycle({ read: list('E0', many(50).map((x) => e(x))), notes: others }).waiting, []);
  // Ours in the same cycle goes in. A relay hint behind the address is no part of it.
  const N = note('N', X, { to: [...TO, 'wss://relay.example'] });
  assert.deepEqual(inside(cycle({ read, notes: [...others, N] })), [e(A), e(X, 'OnlyBoosts'), took(N)]);
});

// --- where a note goes, and what plays ---------------------------------------

const next = (label, item, o = {}) => note(label, item, { position: 'next', ...o });
const OB = (item) => e(item, 'OnlyBoosts');
const order = (r) => inside(r).filter((t) => t[0] === 'i').map((t) => t[1].slice('podcast:item:guid:'.length)).join(' ');

test('56. "next" is behind the item that plays, or else at the top', () => {
  const N = next('N', X);
  const E0 = list('E0', [e(A), e(B)]);
  const at = (playing, read = E0) => inside(cycle({ read, notes: [N], playing }));
  assert.deepEqual(at(A), [e(A), OB(X), e(B), took(N)]);
  assert.deepEqual(at(it('a', F.toUpperCase())), [e(A), OB(X), e(B), took(N)], 'the pair, as everywhere');
  assert.deepEqual(at(null), [OB(X), e(A), e(B), took(N)], 'nothing plays here');
  assert.deepEqual(at(B), [OB(X), e(A), e(B), took(N)], 'what plays here is not the first entry');
  assert.deepEqual(at(H), [OB(X), e(A), e(B), took(N)], 'what plays here is not on the queue');
  assert.deepEqual(at(it('a', G)), [OB(X), e(A), e(B), took(N)], 'the same item guid in another feed');
  assert.deepEqual(at(null, list('E0', [])), [OB(X), took(N)]);
  // An entry nobody here can read is not what plays.
  assert.deepEqual(at(A, list('E0', [['x', 'y'], e(A), e(B)])), [['x', 'y'], e(A), OB(X), e(B), took(N)]);
  // "end", said or not, is the bottom, whatever plays.
  for (const position of ['end', undefined]) {
    const M = note('M', X, { position });
    assert.deepEqual(inside(cycle({ read: E0, notes: [M], playing: A })), [e(A), e(B), OB(X), took(M)]);
  }
});

test('57. Two "next" notes: the later press plays first, however they arrive', () => {
  const E0 = list('E0', [e(A), e(B)]);
  const N1 = next('N1', X, { created_at: NOW - 900 });
  const N2 = next('N2', Y, { created_at: NOW - 600 });
  const once = cycle({ read: E0, notes: [N2, N1], playing: A });
  assert.deepEqual(inside(once), [e(A), OB(Y), OB(X), e(B), took(N1), took(N2)]);
  const first = signed('P', cycle({ read: E0, notes: [N1], playing: A }));
  assert.deepEqual(inside(cycle({ now: NOW + 9, read: first, notes: [N1, N2], playing: A })), inside(once), 'one by one is the same');
  assert.equal(order(cycle({ read: E0, notes: [N1, N2] })), 'y x a b', 'at the top too');
});

test('58. "next" in a full queue waits as any note, and pushes nothing off', () => {
  const fifty = many(50);
  const E0 = list('E0', fifty.map((x) => e(x)));
  const N = next('N', X, { created_at: NOW - 900 });
  const r = cycle({ read: E0, notes: [N], playing: fifty[0] });
  nothing(r, 'idle');
  assert.deepEqual(r.waiting, [N.event.id]);
  assert.equal(r.queue.length, 50);
  // The first entry ends, the second starts: there is room, and "next" is behind what plays now.
  const log = [remove(fifty[0]), start({ id: 'go', item: fifty[1], queue: fifty.slice(1), at: NOW - 59 })].filter(Boolean);
  const after = cycle({ read: E0, log, notes: [N], playing: fifty[1] });
  assert.deepEqual(inside(after), [e(fifty[1]), OB(X), ...fifty.slice(2).map((x) => e(x)), took(N)]);
  // 200 entries of any sort.
  const odd = Array.from({ length: 199 }, (_, i) => ['x', String(i)]);
  assert.deepEqual(cycle({ read: list('E0', [e(A), ...odd]), notes: [N], playing: A }).waiting, [N.event.id]);
});

test('59. "next" for an episode that is there moves it', () => {
  const N = next('N', X);
  const kept = ['i', 'podcast:item:guid:x', 'hint', `podcast:guid:${F.toUpperCase()}`, 'Another App', 'more'];
  const E0 = list('E0', [e(A), e(B), e(C), kept]);
  const r = cycle({ read: E0, notes: [N], playing: A });
  assert.deepEqual(inside(r), [e(A), kept, e(B), e(C), took(N)], 'one entry, its bytes as they were');
  assert.deepEqual(inside(cycle({ read: E0, notes: [N] })), [kept, e(A), e(B), e(C), took(N)]);
  // The one that plays stays, and the note is taken.
  assert.deepEqual(inside(cycle({ read: E0, notes: [next('NA', A)], playing: A })), [e(A), e(B), e(C), kept, took(next('NA', A))]);
  // It plays, but another device put an entry above it: it goes to the top.
  assert.equal(order(cycle({ read: E0, notes: [next('NB', B)], playing: B })), 'b a c x');
  // It needs no room.
  const full = cycle({ read: list('E0', [...many(60).map((x) => e(x)), e(X)]), notes: [N], playing: it('n0') });
  assert.deepEqual(full.waiting, []);
  assert.deepEqual(inside(full).slice(0, 3), [e(it('n0')), e(X), e(it('n1'))]);
  assert.equal(inside(full).length, 62);
  // Deleted after the press: it stays off.
  assert.equal(order(cycle({ read: E0, log: [remove(X, { at: NOW - 300 })], notes: [N], playing: A })), 'a b c');
});

test('60. A position this version does not know is the end', () => {
  const E0 = list('E0', [e(A), e(B)]);
  for (const position of ['first', 'Next', 'next ', '', '2']) {
    const N = note('N', X, { position });
    assert.deepEqual(inside(cycle({ read: E0, notes: [N], playing: A })), [e(A), e(B), OB(X), took(N)], JSON.stringify(position));
  }
  const bare = note('bare', X, { inner: JSON.stringify([['action', 'add'], TO, e(X), ['position'], ['client', 'OnlyBoosts']]) });
  assert.deepEqual(inside(cycle({ read: E0, notes: [bare], playing: A })), [e(A), e(B), OB(X), took(bare)]);
});

test('61. The item that starts goes to the top', () => {
  const E0 = list('E0', [e(A), e(B), e(C)]);
  const queue = [A, B, C];
  const go = (item, o = {}) => [start({ id: `s${++n}`, item, queue, at: NOW - 60, ...o })].filter(Boolean);
  assert.equal(order(cycle({ read: E0, log: go(C), playing: C })), 'c a b', 'the rest keeps its order');
  // Not on the queue: it adds nothing and moves nothing.
  assert.deepEqual(go(X), []);
  assert.deepEqual(go(it('a', G)), [], 'the pair, not the item guid');
  nothing(cycle({ read: E0, playing: X }), 'idle');
  // The first entry starts: nothing to say.
  const same = cycle({ read: E0, log: go(A), playing: A });
  nothing(same, 'idle');
  assert.deepEqual(same.log, []);
  // A ended and B went on. A "next" that was pressed before that, and comes in now, is behind B.
  const N = next('N', X);
  const log = [remove(A, { at: NOW - 61 }), ...go(B, { queue: [B, C] })];
  assert.equal(order(cycle({ read: E0, log, notes: [N], playing: B })), 'b x c');
});

test('62. Another device puts an entry above the one that plays here', () => {
  const E0 = list('E0', [e(X), e(A), e(B)]);
  const r = cycle({ read: E0, playing: A });
  nothing(r, 'idle');
  assert.deepEqual(r.queue.map((q) => q.itemGuid), ['a', 'x', 'b'], 'what plays here shows first');
  // So the screen is right, and two devices that play do not take turns for ever.
  const N = next('N', Y);
  const later = cycle({ read: E0, notes: [N], playing: A });
  assert.equal(order(later), 'y x a b');
  assert.deepEqual(later.queue.map((q) => q.itemGuid), ['a', 'y', 'x', 'b']);
  assert.deepEqual(cycle({ read: E0, playing: H }).queue.map((q) => q.itemGuid), ['x', 'a', 'b']);
});

// --- a relay that does not take the kind -------------------------------------

test('63. A relay that refuses the kind is not in the set', () => {
  const P = list('P', [e(A)], { created_at: 200 }).event;
  const old = list('old', [e(B)], { created_at: 100 }).event;
  const says = (relay, events, o = {}) => ({ relay, events, done: true, refuses: false, ...o });
  const no = { refuses: true };
  const at = (...answers) => gather({ answers, ...MINE });
  // It has nothing, and it is not behind: no event goes there again and again, and the change becomes final.
  const r = at(says('one', [P]), says('two', []), says('three', [old]), says('no', [], no));
  assert.equal(r.event.id, P.id);
  assert.equal(r.trusted, true);
  assert.deepEqual([...r.resendTo].sort(), ['three', 'two']);
  assert.deepEqual(at(says('one', [P]), says('no', [], no)).resendTo, []);
  assert.deepEqual(at(says('one', [P]), says('no', [old], no)).resendTo, [], 'nor with an old copy from before');
  // Its "nothing" is no answer: alone it proves no empty queue, and it does not spoil the others' answer.
  assert.equal(at(says('no', [], no)).trusted, false);
  assert.equal(at(says('one', []), says('no', [], no)).trusted, true);
  assert.equal(at(says('one', []), says('no', [], { ...no, done: false })).trusted, true, 'nobody waits for it');
  // The others still count as before.
  assert.equal(at().trusted, false);
  assert.equal(at(says('one', []), says('slow', [], { done: false })).trusted, false);
  assert.deepEqual(at(says('one', [P]), says('slow', [], { done: false })).resendTo, [], 'silence is not an old answer');
  // An event is an event, whoever kept it.
  assert.equal(at(says('one', [old]), says('no', [P], no)).event.id, P.id);
  assert.deepEqual(at(says('one', [old]), says('no', [P], no)).resendTo, ['one']);
  // Another queue on the same relay does not count.
  assert.deepEqual(at(says('one', [P]), says('two', [list('radio', [], { created_at: 300, d: RADIO }).event])).resendTo, ['two']);
});

// --- a change and a note for the same episode, one cycle later ---------------

test('64. A change that is in the event you read is not applied again', () => {
  const E0 = list('E0', [e(X), e(A)]);
  const N = note('N', X, { created_at: NOW - 600 });
  // Removed, then pressed again: the entry of the note stays, also at the read-back.
  const first = cycle({ read: E0, log: [remove(X, { at: NOW - 900 })], notes: [N] });
  const P = signed('P', first);
  assert.deepEqual(inside(first), [e(A), OB(X), took(N)]);
  const kept = settle({ log: first.log, mark: E0.event, event: P.event, changes: first.publish.changes, okAt: NOW });
  const back = cycle({ now: NOW + 2, read: P, ...kept, notes: [N] });
  nothing(back, 'idle');
  assert.equal(back.log.length, 1, 'not final yet');
  assert.deepEqual(cycle({ now: NOW + 30, read: P, ...kept, notes: [N] }).log, []);
  // Overwritten by a writer that saw neither: both are made again, in their order.
  const O = list('O', [e(X), e(A), e(Y)], { created_at: NOW + 1, previous: [p8(E0.event)] });
  assert.deepEqual(inside(cycle({ now: NOW + 9, read: O, ...kept, notes: [N] })), [e(A), e(Y), OB(X), took(N)]);
  // An older move does not push a "next" away again, and a new change on top of P does not either.
  const M = next('M', X);
  const start0 = list('S0', [e(A), e(B), e(Y)]);
  const moved = cycle({ read: start0, log: [move(Y, [A], { at: NOW - 900 })], notes: [M], playing: A });
  const Q = signed('Q', moved);
  assert.equal(order(moved), 'a x y b');
  const after = settle({ log: moved.log, mark: null, event: Q.event, changes: moved.publish.changes, okAt: NOW });
  const more = cycle({ now: NOW + 5, read: Q, ...after, log: [...after.log, add(C, { at: NOW + 4 })], notes: [M], playing: A });
  assert.equal(order(more), 'a x y b c');
  assert.equal(more.publish.changes.length, 2, 'the move is in this event too');
});

test('65. A removal made before a press that another device took', () => {
  const N = note('N', X, { created_at: NOW - 600 });
  const taken = list('T', [e(X), e(A), took(N)]);
  // Offline: removed at 10:00, pressed at 11:00, taken elsewhere, back online now. The press is later.
  const r = cycle({ read: taken, log: [remove(X, { at: NOW - 900 })], notes: [N] });
  nothing(r, 'idle');
  assert.deepEqual(r.log, []);
  assert.deepEqual(inside(cycle({ read: taken, log: [remove(X, { at: NOW - 300 })], notes: [N] })), [e(A), took(N)], 'removed after the press');
  assert.deepEqual(inside(cycle({ read: taken, log: [remove(A, { at: NOW - 900 })], notes: [N] })), [e(X), took(N)], 'another episode');
  // A note that the list has not taken, or that is for another queue, holds nothing back.
  const other = note('N', X, { created_at: NOW - 600, to: ['a', `32334:${ME}:${RADIO}`] });
  assert.deepEqual(inside(cycle({ read: taken, log: [remove(X, { at: NOW - 900 })], notes: [other] })), [e(A), took(N)]);
});
