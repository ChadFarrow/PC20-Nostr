/**
 * The contract `playlists.test.mjs` drives: a reader of kind 32333
 * (pc20-playlists.md). Five pure functions. A feed reaches `trust` as data,
 * so the suite needs no relay, no signer, no clock and no network.
 *
 * These are types for reading. The suite is plain ESM and does not typecheck
 * them; if your app is TypeScript, export the five functions from a `.mjs` shim.
 */

/** A signed event, or the parts of one a reader looks at. The signature is checked before this. */
export interface NostrEvent {
  kind: number;
  pubkey: string;
  created_at: number;
  id: string;
  tags: string[][];
  content: string;
}

export interface Song {
  feedGuid: string;
  itemGuid: string;
}

export interface Classified {
  /** Exactly one, in this order: tombstone, pointer, songs; anything else is refused. */
  form: 'tombstone' | 'pointer' | 'songs' | 'refused';
  /** `32333:<pubkey>:<d>`, or null when the event has no `d`. */
  address: string | null;
  title: string;
  /** In tag order, each pair once. Always empty for a pointer, even when it carries song tags. */
  songs: Song[];
  /** A pointer's `r`. */
  feedUrl: string | null;
  /** A pointer's `i` GUID as the event spells it, without the `podcast:guid:` prefix. */
  feedGuid: string | null;
}

/** Vectors 1, 2, 3, 9, 11. */
export function classify(event: NostrEvent): Classified;

/** The newest version of each address among `events`, in any order. Vector 4. */
export function newest(events: NostrEvent[]): NostrEvent[];

/**
 * True when `event` (the newest version of its address) is a tombstone, or a
 * kind 5 in `kind5s` from its author names its address and is at least as new.
 * Vector 3.
 */
export function isDeleted(event: NostrEvent, kind5s: NostrEvent[]): boolean;

/** What a fetch of the pointer's `r` returned; null when it never answered. */
export type FeedResponse = { status: number; body: string } | null;

/**
 * A pointer checked against its feed. 'deleted' is a 410 only. A non-pointer
 * is 'refused'. Vectors 1, 3, 5, 6, 7, 8, 10, 12.
 */
export function trust(event: NostrEvent, response: FeedResponse): 'trusted' | 'refused' | 'unreadable' | 'deleted';

/**
 * The pointers among `events` whose `i` GUID is `guid`, in any case. With `knownFeedUrl`,
 * only those whose `r` is that URL. Vectors 8, 9, 10.
 */
export function forGuid(events: NostrEvent[], guid: string, knownFeedUrl?: string | null): NostrEvent[];
