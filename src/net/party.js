// Who you are playing with, for the menus and the HUD: the one thing they need to know of the network (net/room.js does the
// rest). PARTY is read as it is; onParty(fn) calls fn whenever any of it but a player's health or place has changed.
//   state: 'off' playing alone · 'opening' a room being made or joined · 'on' · 'lost' the line dropped, trying again by itself
//   · 'refused' it can't be joined, why says it in the player's own words
//   code: the room's (six letters and digits, shown as ABC-123) · link: what to send a friend · max: how many may play
//   players: [{ id, me, name, colour (a CSS colour, theirs in every list, over their head and on the map), look (the hero's,
//   for a portrait), hp, maxHp, dead, place (the land they are in, by its name), ping (ms) }], you first
export const PARTY = { state: 'off', code: '', link: '', why: '', max: 4, players: [], name: '' };
const heard = new Set();
export function onParty(fn) { heard.add(fn); return () => heard.delete(fn); }
export function tellParty() { for (const fn of heard) fn(PARTY); }
// What the menus ask for; net/room.js puts its own functions here once it is in (install). Each returns a promise:
//   open(): your world opened to friends; join(code): into a friend's (from the title screen only: it starts the game);
//   leave(): back to playing alone; rename(name): what the others call you (1 to 16 letters, kept on this computer);
//   peek(code): { ok, players: [{ name, colour }], day, why } without going in, for the screen that asks "join them?"
export const DOES = { open: async () => {}, join: async () => {}, leave: async () => {}, rename: async () => {}, peek: async () => ({ ok: false, players: [], why: 'Playing together is not ready yet' }) };
