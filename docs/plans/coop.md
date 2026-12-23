# Playing together

**Status: proposal, 23 December 2026. Nothing is built. Three decisions are open (at the end).**

## In short

- Up to **four players** at first, on a base that can carry **eight**.
- A friend joins **by a link or a short code**. No account, nothing to install.
- Valheim's way underneath: each player's own computer runs their hero and the creatures nearest them, and **a small
  server passes the messages on and keeps the world**, so the world is still there when whoever began it goes to bed.
- Built in five steps, each one playable, the game for one player working the whole time.

## Why it suits this game

**Every computer already builds the same island.** Heights, trees, stones and places come from hashes of position, not from
a download. Checked on 23 December: the generator was run in Chrome's JavaScript engine and in Safari's over 400 cells
spread across the island (42,439 plants, 3,463 pickups, the heights and the sites) and the results were identical. So
players only tell each other what has *changed*: this tree is felled, that wall is built. Firefox is still to be checked.

**The save is already a list of changes**, which is just what a newcomer needs to be sent on joining.

**The hero is a self-contained body.** `Hero` in `src/player/hero.js` can be made more than once.

What does not suit it: the code takes for granted that there is one player. Creatures hunt `g.player`, bosses watch
`g.player`, a menu stops the world. That is the real work, more than the network is.

## How players are joined: three ways

| | A server that passes messages on (recommended) | One player's browser is the host | A full game server |
|---|---|---|---|
| Who runs the world | Each area, by the player nearest it | The host | The server |
| The host leaves, or switches tab | Nothing happens; another takes over their creatures | The world stops: browsers halt a hidden tab's game | Nothing happens |
| Play while the first player is away | Yes | No | Yes |
| Trouble connecting | Little: an ordinary web connection | Roughly one pair in five needs a relay server anyway | Little |
| Cheating | Possible; it is friends only | Possible | Hard |
| Work | Medium | Medium | Very large: the whole game rewritten to run without a screen |

A switched tab alone rules out the second. The third is for games between strangers.

### What the server would cost

A room on Cloudflare's Durable Objects, by their published prices (page dated 11 December 2026), with every player sending
15 messages a second, twenty of which are billed as one request:

| | Four players | Eight players |
|---|---|---|
| Requests in an hour of play | 10,800 | 21,600 |
| Hours in a day on the free plan (100,000 requests) | about 9 | about 4½ |
| Hours in a month on the paid plan ($5, 1 million requests) | about 92 | about 46 |
| Each million requests after that | $0.15 | $0.15 |

These are hours of all rooms together. Until step 5 none of it is needed: the room runs inside our own dev server.

## Who decides what

The rule: **what you feel is decided on your own computer, what you share by one owner.**

| | Decided by | So that |
|---|---|---|
| Your movement, dodge, block, parry | You | Nothing you do ever waits for the network |
| Whether a blow lands on you | You, from the creature's wind-up as you see it | A parry that looked right is right |
| A creature: where it goes, whom it hunts, its health | The player nearest it, handed over as people move | No area is run twice, or by nobody |
| A boss | One player for the whole fight, another if they leave | Its moves never change hands half way |
| Felled trees, picked-up stones, buildings, chests | The server, first to ask wins | Nothing is doubled; one player at a time in a chest |
| Time of day, weather | The server | One sky for all |

## What must change in the rules of play

- **Menus don't stop the world.** The pause screen stays, the world goes on, as in Valheim.
- **Slow motion** as a boss lands is for playing alone; with company only the camera and the light stay.
- **Night passes** only when everyone is in bed.
- **The save splits in two**: your hero (look, pack, skills) goes with you; the world (buildings, trees, bosses beaten) stays
  in the room. Today's save becomes one of each, and the game for one player reads just as it did.
- **Creatures grow stronger with company.** Players report Valheim gives about 30% more health and 4% more damage for each
  extra player within 100 m, up to five. A good place to begin; ours must be tried with the bot.
- **Everyone at a boss's death** has its power. The spoils lie on the ground for all.
- **A grave** opens only to its owner.
- **What follows you in the Labyrinth** follows each player alone. The others don't hear yours.

## Four or eight?

The messages are the same for either, so the base carries eight from the first day. What differs is everything round it:

- **Drawing is not the limit.** Seven more heroes were put into the running game on 23 December, walking about in view: some
  60 more draws on 350, half a millisecond of script, and no change in the time a frame takes at the same resolution (an
  M4 Mac, 1080p, High; bare heroes, without armour or fire).
- **The bosses.** Eight round a Minotaur is a crowd: he would need new moves against groups, not just more health.
- **Testing.** Four windows fit on one computer; eight need eight people.

So: four in the menu, eight in the code, raised once four plays well.

## The steps

| | What is built | What you can do at the end |
|---|---|---|
| **0. Make room** | `g.player` becomes "the nearest player" wherever a creature, a boss or a site asks; the save split in two; nothing new to see | Play exactly as before: every suite passes unchanged |
| **1. See each other** | The room in our dev server; heroes sent and drawn, with their look, gear, blows and names | Two windows, two heroes, running about one island |
| **2. Share the island** | Trees, pickups, building, chests, doors, fires, sky, beds | Build a house together |
| **3. Fight together** | Creatures owned and handed over, blows, arrows, death and graves, strength by company | Hunt, and defend the house |
| **4. The bosses** | One owner to a fight, whom it turns on, the Labyrinth's fall and the end seen by all | Beat the Minotaur and the Chimera together |
| **5. Let friends in** | The server online, link and code, coming back after a lost connection, "your friend has another version" | Send the tester a link |

Step 0 is the dullest and the most important: done well, the rest is adding; skipped, every later step breaks the game for one.
Step 4 is the hardest: the two fights lean on the single player more than anything else in the code.

From step 1 on, a suite opens two games side by side and checks that both tell the same story.

## What could go wrong

- **Something keeps assuming one player** and we find it late. Step 0 looks for all of them first.
- **Distance.** The room stands near whoever opens it. Friends across an ocean see each other's creatures a fifth of a second
  late or so; their own hero never.
- **Different patches.** Two versions of the island must not meet: the room refuses, and says to refresh.
- **The models** come from our own site as now, so nothing new is handed out.

## Left out on purpose

Fighting each other, voice (a call does it better), strangers' rooms and a list of servers. None is made harder by leaving
it until later.

## Decisions

1. **The server that passes messages on**, not a player as host. (Recommended.)
2. **Four players to begin with**, eight in the code. (Recommended.)
3. **The world stays open** when the one who began it is away. (Recommended; the other choice is that it closes behind them.)

## Sources

- [Cloudflare: Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- How Valheim does it: [ownership by the nearest client](https://thunderstore.io/c/valheim/p/DeathMonger/SpreadTheLoad/), [a look at its back end](https://edgegap.com/blog/valheim-multiplayer-game-backend-deep-dive)
- Valheim's strength by company, as players report it: [Steam discussion](https://steamcommunity.com/app/892970/discussions/0/4038104984928186622), [GameVer](https://gamever.io/knowledge-base/stars-and-the-hidden-group-penalty-how-valheim-scales-enemies)
- How often two browsers can't reach each other directly: [an annex comparing the estimates](https://sover-docs.pages.dev/annex-webrtc-p2p-direct-connection-rates-mobile-home-nat)
