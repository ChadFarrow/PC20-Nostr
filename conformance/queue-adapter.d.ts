/**
 * The contract `queue.test.mjs` drives, for the Up Next queue (pc20-queue.md).
 * Two roles, and an app usually has one of them:
 *
 *   'queue'  an app that writes its own list, kind 32334: newest, gather, plan,
 *            start, mayPublish, settle
 *   'add'    an app that only sends add notes, kind 8334: newest, openQueues, addNote, offer
 *
 * Export `roles = ['add']` (or `['queue']`) to run only that role's vectors.
 * An adapter that says nothing is tested in both: silence never skips a check.
 *
 * Every function is pure. Your shim checks signatures, decrypts and encrypts;
 * the suite needs no relay, no signer, no clock and no network. Times are unix
 * seconds. These are types for reading: the suite is plain ESM.
 */

export const roles: Array<'queue' | 'add'> | undefined;

/**
 * The `d` of your own queue, for a queue app. The suite plays your app under
 * this name; without it, `boostmebitch`.
 */
export const d: string | undefined;

/** Which queue: with the kind, its address `32334:<pubkey>:<d>`. */
export interface Queue {
  pubkey: string;
  d: string;
}

/** A signed event. Its signature is checked before it gets here. */
export interface NostrEvent {
  id: string;
  kind: number;
  pubkey: string;
  created_at: number;
  tags: string[][];
  content: string;
}

/** An episode or a song: the pair is its identity. */
export interface Item {
  feedGuid: string;
  itemGuid: string;
}

/** One change the listener made on this device. */
export interface Change {
  /** Any string that is unique in the log. */
  id: string;
  op: 'add' | 'remove' | 'move';
  item: Item;
  /** For a move: up to three entries that were above it, nearest first. */
  after?: Item[];
  /** When the listener made it, by this device's clock. */
  at: number;
  /** Each event it went out in that a relay accepted. Absent or empty: unsent. */
  sent?: Array<{ id: string; created_at: number; okAt: number }>;
}

/** What the relays returned. `plaintext` is null when `event` did not decrypt, and "" for an empty `content`. */
export interface Read {
  /** The newest event of this queue, by kind, pubkey and `d`, or null when the relays have none. */
  event: NostrEvent | null;
  plaintext: string | null;
  /** True when a relay that answered this read returned an older event, or none: `resendTo` of `gather` is not empty. Absent: false. */
  behind?: boolean;
}

/** What one relay said to the read. Leave out a relay that you could not reach. */
export interface Answer {
  relay: string;
  events: NostrEvent[];
  /** It said that this was all (EOSE). False: silent, or closed for a reason that passes. */
  done: boolean;
  /** It is one that refuses this kind. See "A relay that refuses" in the spec. */
  refuses: boolean;
}

export interface Note {
  event: NostrEvent;
  /**
   * Null when it did not decrypt, or when you did not open it because the list names
   * it already. Open that one too when the log has a `remove` from before its date.
   */
  plaintext: string | null;
  /** When this device first opened it. Null, or absent: never before now. */
  openedAt?: number | null;
}

export interface PlanInput {
  now: number;
  /** The listener. */
  pubkey: string;
  /** The queue this app owns. */
  d: string;
  /** Null means the read is not trusted. It never means "empty". */
  read: Read | null;
  /** The newest event of this queue that this device has read, or had accepted. */
  mark: NostrEvent | null;
  /** Since when every read has been stale; null when the last one was not. */
  staleSince: number | null;
  /** In the order the listener made the changes. */
  log: Change[];
  /** In any order, repeats included. */
  notes: Note[];
  /** The item in this device's player, playing or paused, on the queue or not. Null for none. */
  playing: Item | null;
  /** The listener just pressed the switch; null in every other cycle. */
  turn: 'on' | 'off' | null;
}

export interface Plan {
  /** Why there is or is not a publish. */
  status: 'publish' | 'idle' | 'untrusted' | 'stale' | 'unopened' | 'closed' | 'ahead' | 'too-big';
  /** What to encrypt, sign and send; null for nothing. An empty `plaintext` is an empty `content`. */
  publish: null | {
    kind: 32334;
    created_at: number;
    tags: string[][];
    plaintext: string;
    /** The ids of the changes in it. Give them to `settle`. */
    changes: string[];
  };
  /** An event to send again, its own signed bytes: the mark, or the event just read. */
  resend: NostrEvent | null;
  /** The log after steps 4 and 5. Unchanged when the cycle stopped before them. */
  log: Change[];
  /** What to show, the item that plays here first; null when the cycle stopped and the screen stays as it is. */
  queue: null | Array<Item & { via: string | null }>;
  /** Refuse an add by the listener. */
  full: boolean;
  /** Ids of the add notes that wait for room, oldest first. */
  waiting: string[];
}

/** The newest event of one queue, by NIP-01's order. Events of other queues may be among them. Vectors 13, 53. */
export function newest(events: NostrEvent[], queue: Queue): NostrEvent | null;

/** The listener's queues that take notes, in any order. Vector 54. */
export function openQueues(events: NostrEvent[], pubkey: string): Array<{ d: string; event: NostrEvent }>;

/** Steps 1 to 7 of the cycle. Most vectors. */
export function plan(input: PlanInput): Plan;

/**
 * Step 1: the newest event of the queue, whether the read is trusted, and the
 * relays that are behind, to send that event to again. Vector 63.
 */
export function gather(input: { answers: Answer[] } & Queue): { event: NostrEvent | null; trusted: boolean; resendTo: string[] };

/**
 * The change to log when an entry starts to play, by a press or because the one
 * before it ended. `queue` is what the screen shows. Null when the item is not on
 * it. Vector 61.
 */
export function start(input: { id: string; item: Item; queue: Item[]; at: number }): Change | null;

/** Step 8, after the signer. `latest` is the newest event of this queue seen since `read`. Vector 24. */
export function mayPublish(input: { read: NostrEvent | null; latest: NostrEvent | null }): boolean;

/** Step 9. `okAt` is null when no relay you read answered OK true. Vectors 23, 26, 29, 49. */
export function settle(input: {
  log: Change[];
  mark: NostrEvent | null;
  event: NostrEvent;
  changes: string[];
  okAt: number | null;
}): { log: Change[]; mark: NostrEvent | null };

/** The event one press writes, before encryption; null when a guid is not known. Vector 46. */
export function addNote(input: { item: Item; app: string; queue: Queue; position: 'end' | 'next'; now: number }): null | {
  kind: 8334;
  created_at: number;
  tags: string[][];
  plaintext: string;
};

/**
 * What to show for one episode and one queue. `event` is the newest event of that
 * queue, `plaintext` null when you did not open it. Vector 47.
 */
export function offer(input: { event: NostrEvent | null; plaintext: string | null; item: Item }): 'hidden' | 'add' | 'there' | 'full';
