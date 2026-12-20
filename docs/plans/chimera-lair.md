# The Chimera's lair (Patch 37)

Status: built (Patch 37, December 2026): `src/world/lair-form.js` the land, `src/world/lair.js` what stands on it, `shrine`
in `src/world/structures.js` the altar. Tests: `node tests/run.mjs lair`.

The user, 20 December: the Chimera "has to be on the very south", with "a nice fighting ground", built "to be with the
history and everything". What was found, and what each thing became.

## What the sources say, and what it became

| Found | Where | In the place |
|---|---|---|
| Lion before, serpent behind, a goat in the midst, breathing fire; of divine stock, not of men | Homer, *Iliad* 6.179–182; reared by Amisodaros, 16.328 | The mountain has the beast's shape: going round the ring, the lion's blunt headland (two flames for eyes) on the east, the goat's two horns at the back, the serpent's coils sinking down the west |
| Child of Typhon and Echidna; killed by Pegasus and Bellerophon | Hesiod, *Theogony* 319–325 | The chasm behind, with the great flame in it |
| "One nature with the power of three beasts"; the fire comes from the goat's head; Iobates sent the hero to die of it; it was shot from above, off the winged horse | Apollodorus 2.3.1–2 ([Ogden's texts](https://sites.exeter.ac.uk/ogdens-dragonsdens/wp-json/wp/v2/pages/616), [Perseus](https://cts.perseids.org/read/greekLit/tlg0548/tlg001/perseus-eng2/2.3.1-2.3.2)) | The stone by the spring: "He came from above, and by that road he left"; old idol of three heads at the altar |
| Lions at its peak, goats half way up, serpents at its foot: the mountain *is* the beast | Servius on the *Aeneid* ([Mount Chimaera](https://en.wikipedia.org/wiki/Mount_Chimaera)); Palaephatus 28 has it a mountain with a fiery chasm too, a lion on one road and a serpent on the other | Three stones up the way, in that order: ΦΙΔΙΑ ΣΤΑ ΡΙΖΑ, ΓΙΔΙΑ ΣΤΗ ΜΕΣΗ, ΛΙΟΝΤΑΡΙΑ ΣΤΗΝ ΚΟΡΦΗ |
| A fire near Phaselis in Lycia, on a rock, that never goes out: water makes it burn harder, only earth smothers it | Ctesias, *Indica* 20 ([Livius](https://www.livius.org/articles/mythology/chimaera/)); Pliny, *Natural History* 2 | The offering stone in the sanctuary says so; the flames burn on in the rain |
| The ground round it is green, and the flames scorch nothing | Seneca, *Letters* 79.3 | The burnt rock ends sharply and the pines stand up to its edge. It is not a dead land |
| Yanartaş ("burning stone"), above Çıralı: twenty to fifty flames straight out of cracks in bare rock, methane with about a tenth hydrogen, made in the rock itself (serpentinised ophiolite) and not by anything that lived | Etiope and others 2011, by way of [Frontiers in Microbiology](https://www.frontiersin.org/articles/10.3389/fmicb.2014.00723/full) and [Wikipedia](https://en.wikipedia.org/wiki/Yanarta%C5%9F) | Nine flames on the fighting floor and twenty on the slopes, low, blue at the foot, with no wood under them; green-black serpentine with rust in its seams, a pale crust round each vent |
| Sailors steered by it | the same | The light and the smoke stand over the island's south, seen over the forest |
| Below the flames, the sanctuary of Hephaistos: altars, statue bases with inscriptions, later a church built of them. How much is left, the accounts disagree | [Livius](https://www.livius.org/articles/place/chimaera-sanctuary/) | The terrace under the cleft: a small roofless hall with the smith and his lamps, a smithy with its anvil beside it, bases without statues |
| The horse tamed with a golden bridle, Athena's gift; springs struck from rock by its hoof | Pindar, *Olympian* 13; Pausanias 9.31.3 (Hippokrene) | On the terrace a spring in the shape of a hoof's print, bronze hooves and a wing of a fallen statue, the gilt bridle hung there |
| A lump of lead on the spear, melted by its own breath | Only late: Tzetzes on Lycophron 17, Eustathius, Pseudo-Nonnus ([Bellerophon](https://en.wikipedia.org/wiki/Bellerophon)). Not checked in the texts themselves | A spear tipped with lead at the foot of the scarp, and the stone beside it. The stone also owns that the tale ends otherwise here: "what burns here gives back what it takes" |
| The Arezzo bronze, about 400 BC: the goat's head struck and hanging, an offering to the sky god on its leg | [Chimera of Arezzo](https://en.wikipedia.org/wiki/Chimera_of_Arezzo) | The idol's stance |
| Pebble mosaics of the fight, Olynthos (400–350 BC) and Rhodes (300–270 BC); vases from the 670s BC | [Olynthos](https://www.livius.org/pictures/greece/olynthus/olynthus-mosaic-of-bellerophon/), [Chimera](https://en.wikipedia.org/wiki/Chimera_(mythology)) | A pebble floor in the hall, black and white: horse and rider above, the beast below |

Of our own: the burnt shadows of those who hid behind the old walls, and what they left; the skulls on poles by the way.

## Where it stands

The lair is at (325, 1125), the southernmost place on the island. Its shrine had been at (822, 295), in the eastern hills. The old southern cave stood at (171, 1028), but the
storm wall and the marsh are some 70 m west of it, too near for a ring 70 m wide; the lair is 180 m south-east of that, with the sea
cliffs at its back. The cave is at (-234, -1212), 612 m from Olympos's top, outside its massif and off its path. Both moved
the way the Labyrinth did: everything else is placed as before, with the old places still there, and the two are moved
at the very end of `sites.js`. Nothing else moves. Older saves: `src/game/resettle.js`, layout 13.

## The fighting ground

`game.structures.lair` (also `SITES.chimera.lair`): `{ r: 34, cover: [{ x, z, r, h }], vents: [{ x, z }] }`, in metres in the
world. The floor is level for 34 m round the middle. Six great stones stand 21 to 27 m out, two of them corners of an older
hall, 4.4 to 5 m across and over 4 m tall, with room between any two for a beast 23 m long. Nothing solid stands within 14 m of the middle but the altar,
which breaks when the beast comes. The scarp is the edge; the cleft it was entered by stays open.
