// Every icon is inline SVG so it looks the same on any screen.
const I = (d, extra = '') => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" ${extra}>${d}</svg>`;
const L = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const ICON = {
  pin: I('<path d="M12 21q-7-7-7-12a7 7 0 0 1 14 0q0 5-7 12z"/><circle cx="12" cy="9" r="2.4"/>', L),
  star: I('<path d="M12 2.5l2.9 6.3 6.9.7-5.2 4.600 1.500 6.800L12 17.400l-6.100 3.500 1.500-6.800L2.200 9.500l6.900-.7z" fill="currentColor"/>'),
  back: I('<path d="M15 5l-7 7 7 7"/>', L), close: I('<path d="M6 6l12 12M18 6L6 18"/>', L),
  help: I('<path d="M9 9a3 3 0 1 1 4.4 2.7c-1 .5-1.4 1-1.4 2.3M12 18v.1"/>', L), log: I('<path d="M5 6h14M5 12h14M5 18h9"/>', L),
  flag: I('<path d="M6 21V4h11l-2 4 2 4H6"/>', L), cards: I('<rect x="4" y="6" width="10" height="14" rx="2"/><path d="M9 3h9a2 2 0 0 1 2 2v11"/>', L),
mana: I('<path d="M12 1.5l7 10.500-7 10.500-7-10.500zM12 6l-3.800 6 3.800 6z" fill="currentColor" fill-rule="evenodd"/>'),
  move: I('<path d="M4 12h15M13 6l6 6-6 6"/>', L), act: I('<path d="M13 2L5 13.500h5.500L10 22l9-12.500h-6z" fill="currentColor"/>'), eye: I('<path d="M2 12q10-13 20 0-10 13-20 0z"/><circle cx="12" cy="12" r="3.200"/>', L), team: I('<circle cx="12" cy="7" r="3.500"/><path d="M5 20q0-7 7-7t7 7"/>', L),
  bolt: I('<path d="M13 2L5 13.5h5.5L10 22l9-12.5h-6z" fill="currentColor"/>'), edit: I('<path d="M4 20l1-5L16 4l4 4L9 19z"/>', L), trash: I('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', L), plus: I('<path d="M12 5v14M5 12h14"/>', L),
};
// Lostbelt emblems are drawn in black, so they're inverted to show on a dark location
const DARK = new Set(['russia', 'gotter', 'sin', 'yuga', 'atlantis', 'olympus', 'avalon']);
// drawn symbols for locations that have no emblem or picture yet
const STAGE_ART = {
  id: '<path d="M10 60V24Q10 4 32 4t22 20v36h-7V24Q47 11 32 11T17 24v36zM22 60V18h5v42zM37 60V18h5v42zM30 60V14h4v46z"/>',
  archetype: '<path d="M4 38h56q-4 18-14 20H18Q8 56 4 38zM30 6h5v28h-5zM38 10q14 6 16 24H38zM27 12v22H10q4-16 17-22z"/>',
  ogawa: '<path d="M18 4h28v56H18zM23 10v6h7v-6zM34 10v6h7v-6zM23 21v6h7v-6zM34 21v6h7v-6zM23 32v6h7v-6zM34 32v6h7v-6zM23 43v6h7v-6zM34 43v6h7v-6z" fill-rule="evenodd"/>',
  honnouji: '<path d="M32 2q4 14 13 22t4 24q-7 12-17 12t-17-12q-6-13 5-24 2 7 7 7 0-17 5-29zM32 34q-8 8-6 14t6 6 6-6-6-14z" fill-rule="evenodd"/>',
  kumano: '<path d="M6 34h52q0 22-26 22T6 34zM20 6q-7 6 0 12t0 12M32 4q-7 7 0 13t0 13M44 6q-7 6 0 12t0 12" stroke="#fff" stroke-width="3"/>',
  csejte: '<path d="M6 60V28h4V14l6-10 6 10v14h6V20l4-8 4 8v8h6V14l6-10 6 10v14h4v32H38V48q0-6-6-6t-6 6v12z"/>',
  tunguska: '<path d="M14 26a7 9 0 1 0-.1 0zM26 18a7 10 0 1 0-.1 0zM40 18a7 10 0 1 0-.1 0zM52 26a7 9 0 1 0-.1 0zM32 28q14 4 16 20 0 12-16 8-16 4-16-8 2-16 16-20z"/>',
  luluhawa: '<path d="M34 24q-4 18 2 36h-8q-6-20 0-36Q14 20 6 32 6 16 24 18 14 8 6 12 18 0 30 14 40 0 54 10q-10-2-16 8 18-2 20 14-8-12-24-8z"/>',
  papermoon: '<path d="M40 4a29 29 0 1 0 20 40A25 25 0 0 1 40 4z"/><path d="M47 14l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
  trinity: '<path d="M32 4l26 46H6zM32 18L18 43h28z" fill-rule="evenodd"/><circle cx="32" cy="35" r="5"/><path d="M4 56h56v5H4z"/>',
};
