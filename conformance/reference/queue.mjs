// Reference for the Up Next queue (pc20-queue.md): one list per
// queue app, kind 32334 with the app's name in `d`, and the add note, kind 8334.
//
// AUTHORED, NOT EXTRACTED. No app runs this file. It exists so the vectors in
// ../queue.test.mjs have something to run against, and so a stranger can read
// one complete cycle. Pure: no relay, no signer, no clock, no network.
//
// The caller decrypts and encrypts. An event reaches this file beside its
// plaintext, and a plan leaves it as a plaintext to encrypt and tags to sign.

export const LIST_KIND = 32334;
export const NOTE_KIND = 8334;

const SHOW = 'podcast:guid:';
const ITEM = 'podcast:item:guid:';
const LIST_ALT = 'PC 2.0 Up Next queue (private)';
const NOTE_ALT = 'PC 2.0 Up Next queue note (private)';

const DAY = 86_400;
const NOTE_LIFE = 30 * DAY;   // a note this old is never taken
const TAKEN_LIFE = 31 * DAY;  // a taken tag goes this long after its note
const AHEAD = 600;            // how far ahead of our clock an event may be
const STANDS = 30;            // seconds after the OK before our own event confirms
const CHAIN = 10;             // values in `previous`
const CHAIN_AGE = 600;        // a full chain this much newer confirms by default
const STALE_FOR = 60;         // stale reads for this long: send the mark again
const FULL = 50;              // item entries; nobody adds one by hand or by note past it
const MAX_ENTRIES = 200;      // every entry, unreadable ones included
const MAX_TAKEN = 300;
const MAX_BYTES = 60_000;     // UTF-8 bytes of plaintext
const MAX_NAME = 40;          // characters of an app name

// --- bytes -------------------------------------------------------------------

/** The plaintext of a tag array. No literal `?`: some NIP-55 signers cut there. */
function encode(tags) {
  return JSON.stringify(tags).replace(/\?/g, '\\u003f');
}
const bytes = (s) => new TextEncoder().encode(s).length;

/** The tag array a plaintext holds, or null when it is not an array of string arrays. */
function decode(plaintext) {
  if (plaintext === '') return [];
  if (typeof plaintext !== 'string') return null;
  let v;
  try { v = JSON.parse(plaintext); } catch { return null; }
  const good = Array.isArray(v) && v.every((t) => Array.isArray(t) && t.every((x) => typeof x === 'string'));
  return good ? v : null;
}

/** The pair an item entry names, or null for anything else. */
function pairOf(tag) {
  if (tag[0] !== 'i' || tag.length < 4) return null;
  if (!tag[1].startsWith(ITEM) || !tag[3].startsWith(SHOW)) return null;
  const itemGuid = tag[1].slice(ITEM.length);
  const feedGuid = tag[3].slice(SHOW.length);
  return itemGuid && feedGuid ? { feedGuid, itemGuid } : null;
}

const known = (item) => Boolean(item && item.feedGuid && item.itemGuid);
/** Feed guids match in any letter case, item guids byte for byte. */
const keyOf = (item) => `${item.feedGuid.toLowerCase()}\n${item.itemGuid}`;

/** A new entry: the hint empty, the feed guid lower case, the app's name only when there is one. */
function entryTag(item, via = null) {
  const tag = ['i', ITEM + item.itemGuid, '', SHOW + item.feedGuid.toLowerCase()];
  return via ? [...tag, via] : tag;
}

function appName(value) {
  const s = typeof value === 'string' ? value.trim() : '';
  return s && [...s].length <= MAX_NAME ? s : null;
}

/**
 * The list a plaintext holds: `entries` in play order, unreadable ones in
 * their places with a null key, and the `taken` tags. Null when it did not open.
 */
function parseList(plaintext) {
  const tags = decode(plaintext);
  if (!tags) return null;
  const entries = [];
  const taken = [];
  for (const tag of tags) {
    if (tag[0] === 'taken' && /^[0-9a-f]{16}$/.test(tag[1] ?? '') && /^[0-9]{1,12}$/.test(tag[2] ?? '')) {
      taken.push({ tag, id: tag[1], at: Number(tag[2]) });
    } else {
      const pair = pairOf(tag);
      entries.push({ tag, key: pair && keyOf(pair) });
    }
  }
  return { entries, taken };
}

/** Item entries, a pair that is there twice counted once. */
const itemCount = (list) => new Set(list.entries.flatMap((e) => e.key ?? [])).size;
const hasTag = (event, name, value) => event.tags.some((t) => t[0] === name && t[1] === value);
const isClosed = (event) => hasTag(event, 'deleted', '1');
const isName = (d) => typeof d === 'string' && /^[a-z0-9-]{1,40}$/.test(d);

/** The app a queue belongs to: the value of its first `d` tag. Null when that is no name. */
function ownerOf(event) {
  const d = event.tags.find((t) => t[0] === 'd')?.[1];
  return isName(d) ? d : null;
}

// --- which event is newer ----------------------------------------------------

/** NIP-01: the later created_at; on a tie, the lower id. */
function newer(a, b) {
  if (a.created_at !== b.created_at) return a.created_at > b.created_at;
  return a.id < b.id;
}

/**
 * One queue among the events every relay returned, in any order: the newest
 * with this kind, this author and this `d`. Null for none.
 */
export function newest(events, { pubkey, d }) {
  return events
    .filter((e) => e.kind === LIST_KIND && e.pubkey === pubkey && ownerOf(e) === d)
    .reduce((best, e) => (!best || newer(e, best) ? e : best), null);
}

/** The queues of one listener that take notes: the newest event of each `d`, the closed ones left out. */
export function openQueues(events, pubkey) {
  const names = new Set(events.map(ownerOf).filter(Boolean));
  return [...names].sort()
    .map((d) => ({ d, event: newest(events, { pubkey, d }) }))
    .filter(({ event }) => event && !isClosed(event));
}

/**
 * Step 8, after the signer returned: may the signed event still go out?
 * `read` is the event the cycle was built on, `latest` the newest one seen since.
 */
export function mayPublish({ read, latest }) {
  if (!latest) return true;
  return read ? !newer(latest, read) : false;
}

/**
 * Step 1, from what each relay said. A relay that does not take the kind is not
 * in the set: its "nothing" is no answer, and it is never behind. An event that
 * it returns is still an event.
 */
export function gather({ answers, pubkey, d }) {
  const mine = (a) => newest(a.events, { pubkey, d });
  const event = newest(answers.flatMap((a) => a.events), { pubkey, d });
  const set = answers.filter((a) => !a.refuses);
  return {
    event,
    trusted: event !== null || (set.length > 0 && set.every((a) => a.done)),
    resendTo: event ? set.filter((a) => a.done && (!mine(a) || newer(event, mine(a)))).map((a) => a.relay) : [],
  };
}

// --- notes -------------------------------------------------------------------

const addressOf = ({ pubkey, d }) => `${LIST_KIND}:${pubkey}:${d}`;

/** What an add note asks of this queue, or null when this version does nothing with it. */
function readNote(plaintext, address) {
  const tags = plaintext === null ? null : decode(plaintext);
  if (!tags || !tags.length) return null;
  const [name, word] = tags[0];
  if (name !== 'action' || word !== 'add') return null;
  const to = tags.filter((t) => t[0] === 'a');
  if (to.length !== 1 || to[0][1] !== address) return null;
  const items = tags.filter((t) => t[0] === 'i');
  const pair = items.length === 1 ? pairOf(items[0]) : null;
  if (!pair) return null;
  // Any other position, or none, is the end: a word never loses the episode.
  const next = tags.find((t) => t[0] === 'position')?.[1] === 'next';
  return { item: pair, op: next ? 'next' : 'add', via: appName(tags.find((t) => t[0] === 'client')?.[1]) };
}

function expired(event, now) {
  if (now - event.created_at >= NOTE_LIFE) return true;
  const e = event.tags.find((t) => t[0] === 'expiration')?.[1];
  return /^[0-9]+$/.test(e ?? '') && Number(e) <= now;
}

/**
 * When a note was pressed, among the listener's own changes: at its date, but
 * never after the moment this device could first show it.
 */
const pressedAt = ({ event, openedAt = null }) => (openedAt === null ? event.created_at : Math.min(event.created_at, openedAt));

/** The notes this list may take: ours, for this queue, in date, not taken yet, and readable. Oldest first. */
function candidates({ notes, list, pubkey, d, now }) {
  const takenIds = new Set(list.taken.map((t) => t.id));
  const seen = new Set();
  const out = [];
  for (const note of notes) {
    const { event, plaintext } = note;
    if (event.kind !== NOTE_KIND || event.pubkey !== pubkey || seen.has(event.id)) continue;
    seen.add(event.id);
    if (takenIds.has(event.id.slice(0, 16))) continue;
    if (event.created_at > now + AHEAD || expired(event, now)) continue;
    const add = readNote(plaintext, addressOf({ pubkey, d }));
    if (!add) continue;
    out.push({ ...add, id: event.id, created_at: event.created_at, at: pressedAt(note) });
  }
  return out.sort((a, b) => a.created_at - b.created_at || (a.id < b.id ? -1 : 1));
}

/** Was this removal made before a press for the same episode that the list has taken? Then the press stands. */
function isOutdone(change, { notes, list, pubkey, d }) {
  return change.op === 'remove' && notes.some((n) => {
    if (n.event.kind !== NOTE_KIND || n.event.pubkey !== pubkey) return false;
    if (!list.taken.some((t) => t.id === n.event.id.slice(0, 16)) || change.at >= pressedAt(n)) return false;
    const add = readNote(n.plaintext, addressOf({ pubkey, d }));
    return add !== null && keyOf(add.item) === keyOf(change.item);
  });
}

// --- the replay --------------------------------------------------------------

/**
 * One change on one list. Returns true when the list changed, null when it had
 * no room. `next` is a note's: `playing` is the key of the item that plays here.
 */
function apply(entries, change, playing) {
  if (!known(change.item)) return null;
  const key = keyOf(change.item);
  const from = entries.findIndex((e) => e.key === key);
  if (change.op === 'add') {
    if (from !== -1) return false;
    if (entries.length >= MAX_ENTRIES) return null;
    entries.push({ tag: entryTag(change.item, change.via), key });
    return true;
  }
  if (change.op === 'next') {
    // Under the first entry when that one is playing, else at the top. An entry
    // that is there moves, whole; the one that plays stays where it is.
    const head = entries.findIndex((e) => e.key);
    const under = head !== -1 && entries[head].key === playing;
    if (under && from === head) return false;
    if (from === -1 && entries.length >= MAX_ENTRIES) return null;
    const entry = from === -1 ? { tag: entryTag(change.item, change.via), key } : entries.splice(from, 1)[0];
    const to = under ? head + 1 : 0;
    entries.splice(to, 0, entry);
    return to !== from;
  }
  if (from === -1) return false;
  if (change.op === 'remove') {
    for (let i = entries.length - 1; i >= 0; i--) if (entries[i].key === key) entries.splice(i, 1);
    return true;
  }
  const [entry] = entries.splice(from, 1);
  let to = 0;
  for (const a of change.after ?? []) {
    const i = entries.findIndex((e) => e.key === keyOf(a));
    if (i !== -1) { to = i + 1; break; }
  }
  entries.splice(to, 0, entry);
  return to !== from;
}

/**
 * The log and the notes, applied to what was read. The log keeps its own order;
 * each note goes in before the first change made at or after the note's time.
 * The changes in `done` keep their place in that order and do nothing.
 */
function replay(list, log, done, notes, playing) {
  const entries = [...list.entries];
  const taken = [...list.taken];
  const did = new Map();
  const slot = (n) => { const i = log.findIndex((c) => c.at >= n.at); return i === -1 ? log.length : i; };
  for (let i = 0; i <= log.length; i++) {
    for (const n of notes) {
      if (slot(n) !== i) continue;
      did.set(n, apply(entries, n, playing));
      const id = n.id.slice(0, 16);
      taken.push({ tag: ['taken', id, String(n.created_at)], id, at: n.created_at });
    }
    if (i < log.length) did.set(log[i], done.has(log[i]) ? false : apply(entries, log[i], playing));
  }
  return { entries, taken, did };
}

const inDate = (now) => (t) => now - t.at < TAKEN_LIFE;
const toTags = (list, now) => [...list.entries.map((e) => e.tag), ...list.taken.filter(inDate(now)).map((t) => t.tag)];

/** Splits the notes into those this list takes now and those that wait for room. */
function admit(list, log, done, notes, playing, now) {
  const takes = [];
  const waiting = [];
  let base = replay(list, log, done, takes, playing);
  for (const n of notes) {
    const next = replay(list, log, done, [...takes, n], playing);
    const grows = next.entries.length > base.entries.length;
    const room = !(grows && itemCount(base) >= FULL)
      && [...takes, n].every((t) => next.did.get(t) !== null)
      && next.taken.filter(inDate(now)).length <= MAX_TAKEN
      && bytes(encode(toTags(next, now))) <= MAX_BYTES;
    if (room) { takes.push(n); base = next; } else waiting.push(n.id);
  }
  return { result: base, takes, waiting };
}

// --- the cycle ---------------------------------------------------------------

/** Step 4: is this change final, by the event just read? */
function isFinal(change, { event, behind = false }, now) {
  if (!event) return false;
  const chain = event.tags.find((t) => t[0] === 'previous')?.slice(1) ?? [];
  const sent = change.sent ?? [];
  // Our own event proves nothing until it has stood, on every relay that answered,
  // also when it names an earlier one of ours.
  const own = sent.find((p) => p.id === event.id);
  if (own) return !behind && now - own.okAt >= STANDS;
  return sent.some((p) => {
    if (chain.includes(p.id.slice(0, 8))) return true;
    return chain.length >= CHAIN && event.created_at - p.created_at >= CHAIN_AGE;
  });
}

function outerTags(d, event, closed) {
  const chain = event ? [event.id.slice(0, 8), ...(event.tags.find((t) => t[0] === 'previous')?.slice(1) ?? [])] : [];
  const head = [['d', d], ['alt', LIST_ALT], ...(chain.length ? [['previous', ...chain.slice(0, CHAIN)]] : [])];
  if (closed) return [...head, ['deleted', '1']];
  const ours = new Set(['d', 'alt', 'previous', 'deleted']);
  return [...head, ...(event?.tags.filter((t) => !ours.has(t[0])) ?? [])];
}

/** Steps 1 to 7 of one cycle in the queue app: decided, not signed and not sent. */
export function plan({ now, pubkey, d, read, mark = null, staleSince = null, log = [], notes = [], playing = null, turn = null }) {
  const stop = (status, resend = null) => ({ status, publish: null, resend, log, queue: null, full: false, waiting: [] });

  // 1. A read you do not trust.
  if (!read) return stop('untrusted');
  const { event } = read;

  // 2. A read older than the mark, or one that found nothing where a mark says there is something.
  if (mark && (!event || newer(mark, event))) {
    return stop('stale', staleSince !== null && now - staleSince >= STALE_FOR ? mark : null);
  }

  // A relay answered with an older event, or none: it gets the newest one's own bytes.
  const heal = event && read.behind && event.created_at <= now + AHEAD ? event : null;

  // A closed queue: only the listener's own switch opens it again.
  if (event && isClosed(event) && turn !== 'on') return stop('closed', heal);
  if (!event && turn === 'off') return stop('closed');

  // 3. Open it.
  const list = event ? parseList(read.plaintext) : { entries: [], taken: [] };
  if (!list) return stop('unopened', heal);

  // 4. Drop what is final.
  const pending = turn === 'off' ? [] : log.filter((c) => !isFinal(c, read, now));

  // 5. Replay the log and the notes, but no change that is in this event already,
  // and no removal that a later press has undone.
  const applied = new Set(pending.filter((c) => c.sent?.some((p) => p.id === event?.id) || isOutdone(c, { notes, list, pubkey, d })));
  const nowPlaying = known(playing) ? keyOf(playing) : null;
  const { result, takes, waiting } = turn === 'off'
    ? { result: { entries: [], taken: list.taken, did: new Map() }, takes: [], waiting: [] }
    : admit(list, pending, applied, candidates({ notes, list, pubkey, d, now }), nowPlaying, now);
  const kept = pending.filter((c) => c.sent?.length || result.did.get(c) !== false);

  const seen = new Set();
  const queue = [];
  for (const e of result.entries) {
    if (!e.key || seen.has(e.key)) continue;
    seen.add(e.key);
    // What plays here shows first, wherever another device has put it.
    queue[e.key === nowPlaying ? 'unshift' : 'push']({ ...pairOf(e.tag), via: appName(e.tag[4]) });
  }
  const done = (status, publish = null) => ({
    status, publish, resend: publish ? null : heal, log: kept, queue, full: queue.length >= FULL, waiting,
  });

  // 6. Only when the list changed. An old taken tag that may go is no reason.
  const same = encode(result.entries.map((e) => e.tag)) === encode(list.entries.map((e) => e.tag));
  const mustSay = turn === 'off' || (turn === 'on' && (!event || isClosed(event)));
  if (same && !takes.length && !mustSay) return done('idle');

  // 7. What to sign.
  if (event && event.created_at > now + AHEAD) return done('ahead');
  const tags = toTags(result, now);
  const plaintext = tags.length ? encode(tags) : '';
  if (bytes(plaintext) > MAX_BYTES) return done('too-big');
  return done('publish', {
    kind: LIST_KIND,
    created_at: Math.max(now, event ? event.created_at + 1 : 0),
    tags: outerTags(d, event, turn === 'off'),
    plaintext,
    changes: kept.filter((c) => result.did.get(c) !== null).map((c) => c.id),
  });
}

/**
 * The change for a press of play, or for going on to an entry: it moves to the
 * top. Also when it is there already, so that a "next" note pressed before it
 * lands behind it. Null for an item that is not on the queue: that adds nothing.
 */
export function start({ id, item, queue, at }) {
  if (!known(item) || !queue.some((q) => keyOf(q) === keyOf(item))) return null;
  return { id, op: 'move', item, after: [], at };
}

/**
 * Step 9: what the device keeps after a publish. `okAt` is when a relay you
 * read answered OK true, or null when none did. Only the changes that were in
 * the event count as sent in it, not one the listener made while the signer worked.
 */
export function settle({ log, mark, event, changes, okAt }) {
  if (okAt === null) return { log, mark };
  const sent = { id: event.id, created_at: event.created_at, okAt };
  return {
    log: log.map((c) => (changes.includes(c.id) ? { ...c, sent: [...(c.sent ?? []), sent] } : c)),
    mark: !mark || newer(event, mark) ? event : mark,
  };
}

// --- the add app -------------------------------------------------------------

/**
 * The note one press writes, to one queue: a template to encrypt, sign and send.
 * Null when a guid is not known or the queue has no name.
 */
export function addNote({ item, app, queue, position = 'end', now }) {
  if (!known(item) || !isName(queue.d)) return null;
  const name = appName(app);
  return {
    kind: NOTE_KIND,
    created_at: now,
    tags: [['alt', NOTE_ALT], ['expiration', String(now + NOTE_LIFE)]],
    plaintext: encode([['action', 'add'], ['a', addressOf(queue)], entryTag(item), ['position', position], ...(name ? [['client', name]] : [])]),
  };
}

/**
 * What the add app shows for one episode and one queue. `event` is the newest
 * event of that queue, or null; `plaintext` is null when the app did not open it.
 */
export function offer({ event, plaintext = null, item }) {
  if (!event || isClosed(event) || !known(item)) return 'hidden';
  const list = plaintext === null ? null : parseList(plaintext);
  if (!list) return 'add';
  if (list.entries.some((e) => e.key === keyOf(item))) return 'there';
  return itemCount(list) >= FULL ? 'full' : 'add';
}
