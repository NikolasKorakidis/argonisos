// How big the interface is drawn: everything in the stylesheets is in rem, and the root's font size (ui.css, html) follows
// the window: 14 px at 1920 × 1080, in step with it above that, and never under 12 px down to 1366 × 768. What is laid
// out from code (the health bar's length, the maps' marks) asks here: UI.k is 1 when the root is 16 px, the size those lengths were drawn at.
export const UI = { k: 1 };
const read = () => { UI.k = (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16; };
read(); addEventListener('resize', read);
