// The breaks of queue.mutations.mjs: a name, then one or more [text in
// reference/queue.mjs, what it becomes]. The order is the order of the table.

export const MUTATIONS = [
  ['Leave d out of the list', ["[['d', d], ['alt', LIST_ALT],", "[['alt', LIST_ALT],"]],
  ['Carry the old d too', ["new Set(['d', 'alt',", "new Set(['alt',"]],
  ['Read the newest event of any queue', [' && ownerOf(e) === d)', ')']],
  ['Read a queue of any key', [' && e.pubkey === pubkey && ownerOf', ' && ownerOf']],
  ['Read a queue of any kind', ['e.kind === LIST_KIND && ', '']],
  ['Offer a closed queue', ['event && !isClosed(event));', 'event);']],
  ['Offer a queue under any name', ['return isName(d) ? d : null;', 'return d ?? null;']],
  ['Refuse a name of 40 characters', ['{1,40}$/', '{1,39}$/']],
];
