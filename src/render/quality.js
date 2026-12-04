// The graphics preset the game started with (settings.js keeps the choice). Ultra, for high-end PCs, draws the world
// much further out: the mist, the grass, the trees' bands, the shadows' reach and the like are built into shaders and
// layouts as the game loads, so they are read once, here, before anything else is built, and switching to or from
// Ultra takes a reload for them (the rest of a preset switches at once: settings.js applyGraphics).
// ?gfx=ultra (or low, medium, high) in the address picks a preset for this visit only, without storing it (tests,
// screenshots). Nothing here may touch three.js or the DOM beyond the address and storage: reach.js imports it.
// (only a preset's own name counts, in the address or in storage: anything else is High)
export const SETTINGS_KEY = 'argonisos.settings.v1', PRESET_NAMES = ['low', 'medium', 'high', 'ultra'];
const named = (q) => (PRESET_NAMES.includes(q) ? q : null);
// the preset the player chose, as stored (settings.js keeps it so, whatever ?gfx= this visit was opened with)
export const STORED_GFX = (() => { try { return named(JSON.parse(globalThis.localStorage?.getItem(SETTINGS_KEY) || '{}').graphics) || 'high'; } catch { return 'high'; } })();
export const VISIT_GFX = (() => { try { return named(new URLSearchParams(globalThis.location?.search || '').get('gfx')); } catch { return null; } })();
export const BOOT_GFX = VISIT_GFX || STORED_GFX;
export const ULTRA = BOOT_GFX === 'ultra';
