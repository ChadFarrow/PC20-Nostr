// Reference reader for kind 32333 (pc20-playlists.md).
//
// AUTHORED, NOT EXTRACTED. No app runs this file. It exists so the vectors in
// ../playlists.test.mjs have something to run against, and so a stranger can
// read one complete reader. Pure: no relay, no signer, no clock, no network.
// A feed reaches it as data ({status, body}), fetched by the caller.

export const KIND = 32333;

const SHOW = 'podcast:guid:';
const ITEM = 'podcast:item:guid:';
const NPUB_PURPOSES = new Set(['npub', 'nostr']);

const first = (tags, name) => {
  const t = tags.find((x) => Array.isArray(x) && x[0] === name);
  return t && typeof t[1] === 'string' ? t[1] : undefined;
};

/**
 * The song one `i` tag names, or null. Two orders, told apart by position 1:
 *   feed-first  ["i", "podcast:guid:F", "podcast:item:guid:X"]
 *   item-first  ["i", "podcast:item:guid:X", <URL hint>, "podcast:guid:F"]
 */
function song(tag) {
  if (tag[0] !== 'i' || typeof tag[1] !== 'string') return null;
  const [feed, item] = tag[1].startsWith(ITEM) ? [tag[3], tag[1]] : [tag[1], tag[2]];
  if (typeof feed !== 'string' || typeof item !== 'string') return null;
  if (!feed.startsWith(SHOW) || !item.startsWith(ITEM)) return null;
  const feedGuid = feed.slice(SHOW.length);
  const itemGuid = item.slice(ITEM.length);
  return feedGuid && itemGuid ? { feedGuid, itemGuid } : null;
}

/** Two playlist GUIDs, compared without regard to case. An absent one equals nothing. */
function sameGuid(a, b) {
  return Boolean(a) && Boolean(b) && a.toLowerCase() === b.toLowerCase();
}

function isHttps(u) {
  try { return new URL(u).protocol === 'https:'; } catch { return false; }
}

/**
 * One event, classified. Order matters: tombstone, then pointer, then songs.
 * Every event is exactly one form.
 */
export function classify(ev) {
  const out = { form: 'refused', address: null, title: '', songs: [], feedUrl: null, feedGuid: null };
  if (!ev || ev.kind !== KIND || !Array.isArray(ev.tags) || typeof ev.pubkey !== 'string') return out;
  const d = first(ev.tags, 'd');
  if (!d) return out;
  out.address = `${KIND}:${ev.pubkey}:${d}`;
  if (ev.tags.some((t) => t[0] === 'deleted' && t[1] === '1')) return { ...out, form: 'tombstone' };
  const title = (first(ev.tags, 'title') ?? '').trim();
  if (!title) return out;
  out.title = title;
  const r = first(ev.tags, 'r');
  if (r !== undefined) {
    if (!isHttps(r)) return out;
    const g = ev.tags.find((t) => t[0] === 'i' && t.length === 2 && typeof t[1] === 'string' && t[1].startsWith(SHOW));
    return { ...out, form: 'pointer', feedUrl: r, feedGuid: g ? g[1].slice(SHOW.length) : null };
  }
  const seen = new Set();
  for (const t of ev.tags) {
    const s = song(t);
    if (!s) continue;
    const k = `${s.feedGuid}\n${s.itemGuid}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.songs.push(s);
  }
  return out.songs.length ? { ...out, form: 'songs' } : out;
}

/** NIP-01: the higher created_at; on a tie, the lowest id. */
function newer(a, b) {
  if (!b) return true;
  if (a.created_at !== b.created_at) return a.created_at > b.created_at;
  return a.id < b.id;
}

/** The newest version of each address, in no set order. */
export function newest(events) {
  const by = new Map();
  for (const e of events) {
    const { address } = classify(e);
    if (!address) continue;
    if (newer(e, by.get(address))) by.set(address, e);
  }
  return [...by.values()];
}

/** True when the newest version is a tombstone, or a kind 5 from its author covers it. */
export function isDeleted(ev, kind5s = []) {
  const c = classify(ev);
  if (c.form === 'tombstone') return true;
  if (!c.address) return false;
  return kind5s.some((k) => k && k.kind === 5 && k.pubkey === ev.pubkey && k.created_at >= ev.created_at
    && Array.isArray(k.tags) && k.tags.some((t) => t[0] === 'a' && t[1] === c.address));
}

// --- the feed side -----------------------------------------------------------

/**
 * The feed with every `<` a real one: a comment is dropped, and a CDATA section
 * becomes the escaped text it stands for. Without this, a tag that a description
 * only writes about reads as a tag, and a `</podcast:liveItem>` inside a live
 * item's text ends it early and hands its `<podcast:txt>` to the channel.
 */
function markupOnly(xml) {
  return xml.replace(/<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[([\s\S]*?)(?:\]\]>|$)/g, (_, cdata = '') =>
    cdata.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
}

/**
 * The channel header: everything before the first <item>, with every liveItem cut
 * out. A live item that never closes takes the rest with it.
 */
function channelSlice(xml) {
  const plain = markupOnly(xml);
  const i = plain.search(/<item[\s>]/);
  const head = i === -1 ? plain : plain.slice(0, i);
  return head.replace(/<podcast:liveItem[\s\S]*?(?:<\/podcast:liveItem>|$)/g, '');
}

const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();

function attr(open, name) {
  const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`).exec(open);
  return m ? (m[2] ?? m[3]) : null;
}

function text(head, tag) {
  const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(head);
  return m ? decode(m[1]) : null;
}

// bech32 (BIP-173), enough to read an npub.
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
/** The hex pubkey of an npub, or null if it does not check. */
export function npubToHex(npub) {
  if (typeof npub !== 'string') return null;
  const s = npub.trim();
  if (s !== s.toLowerCase() || !s.startsWith('npub1')) return null;
  const data = [];
  for (const c of s.slice(5)) { const v = CHARSET.indexOf(c); if (v === -1) return null; data.push(v); }
  if (data.length < 6) return null;
  const hrp = 'npub';
  const exp = [...[...hrp].map((c) => c.charCodeAt(0) >> 5), 0, ...[...hrp].map((c) => c.charCodeAt(0) & 31)];
  if (polymod([...exp, ...data]) !== 1) return null;
  let acc = 0, bits = 0; const bytes = [];
  for (const v of data.slice(0, -6)) {
    acc = (acc << 5) | v; bits += 5;
    while (bits >= 8) { bits -= 8; bytes.push((acc >> bits) & 0xff); }
  }
  if (bytes.length !== 32) return null;
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** What a reader takes from a feed's channel: the keys it names, its guid, its medium. */
export function feedFacts(xml) {
  const head = channelSlice(xml);
  const keys = [];
  for (const m of head.matchAll(/<podcast:txt(\s[^>]*)?>([\s\S]*?)<\/podcast:txt>/g)) {
    const purpose = attr(m[1] ?? '', 'purpose');
    if (!purpose || !NPUB_PURPOSES.has(purpose.toLowerCase())) continue;
    const hex = npubToHex(decode(m[2]));
    if (hex && !keys.includes(hex)) keys.push(hex);
  }
  return { keys, guid: text(head, 'podcast:guid'), medium: text(head, 'podcast:medium') };
}

/**
 * Trust one pointer against the feed its `r` names.
 * `response` is {status, body}, or null when the fetch never answered.
 * Returns 'trusted' | 'refused' | 'unreadable' | 'deleted'.
 */
export function trust(ev, response) {
  const c = classify(ev);
  if (c.form !== 'pointer') return 'refused';
  if (!response || typeof response.status !== 'number') return 'unreadable';
  if (response.status === 410) return 'deleted';
  if (response.status !== 200 || typeof response.body !== 'string' || !/<rss[\s>]/.test(response.body)) return 'unreadable';
  const f = feedFacts(response.body);
  if (!f.keys.includes(ev.pubkey)) return 'refused';
  if (!sameGuid(f.guid, c.feedGuid)) return 'refused';
  if (f.medium !== 'musicL') return 'refused';
  return 'trusted';
}

/**
 * The pointers among `events` that name playlist GUID `guid`, in any case. A songs event
 * that holds a song of feed `guid` is not one. With `knownFeedUrl`, only a
 * pointer whose `r` is that URL.
 */
export function forGuid(events, guid, knownFeedUrl = null) {
  return events.filter((e) => {
    const c = classify(e);
    if (c.form !== 'pointer' || !sameGuid(c.feedGuid, guid)) return false;
    return knownFeedUrl === null || c.feedUrl === knownFeedUrl;
  });
}
