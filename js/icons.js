// icons.js - small SVG icons drawn inline (no image files needed).
// icon('leaf') returns the <svg> as a string that we put inside our HTML.
const ICON_PATHS = {
  home: '<path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v10h13V10M9.5 20v-6h5v6" />',
  fridge: '<rect x="6" y="2.5" width="12" height="19" rx="2" /><path d="M6 10h12M9 6v2M9 13v3" />',
  sparkles: '<path d="m12 3 1.2 3.8L17 8l-3.8 1.2L12 13l-1.2-3.8L7 8l3.8-1.2L12 3Z" /><path d="m5 14 .8 2.2L8 17l-2.2.8L5 20l-.8-2.2L2 17l2.2-.8L5 14Zm14-1 .7 1.8 1.8.7-1.8.7L19 18l-.7-1.8-1.8-.7 1.8-.7L19 13Z" />',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" />',
  chart: '<path d="M4 20V10m6 10V4m6 16v-7m5 7H2" />',
  medal: '<circle cx="12" cy="14" r="6" /><path d="m8 9-3-7h5l2 5 2-5h5l-3 7m-4 2v6m-3-3h6" />',
  info: '<circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10v.2" />',
  moon: '<path d="M20 15.2A8.5 8.5 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2Z" />',
  sun: '<circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />',
  plus: '<path d="M12 5v14M5 12h14" />',
  check: '<path d="m5 12 4 4L19 6" />',
  trash: '<path d="M4 7h16m-10-3h4m-8 3 1 14h10l1-14M10 11v6m4-6v6" />',
  arrow: '<path d="M19 12H5m6-6-6 6 6 6" />',
  leaf: '<path d="M20 4C11 4 5 8 5 15c0 2 1 4 3 5 7-2 11-7 12-16Z" /><path d="M4 21c3-5 7-8 12-11" />',
  clock: '<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />',
  wallet: '<path d="M3 7h16a2 2 0 0 1 2 2v10H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12v4" /><path d="M16 12h5v4h-5a2 2 0 1 1 0-4Z" />',
  scale: '<path d="M12 3v18M5 6h14M7 6l-4 8h8L7 6Zm10 0-4 8h8l-4-8ZM8 21h8" />',
  close: '<path d="m6 6 12 12M18 6 6 18" />',
  phone: '<path d="M7 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3l-4-2-2 2c-4-1.5-6.5-4-8-8l2-2-2-4Z" />',
  send: '<path d="m22 2-7 20-4-9-9-4 20-7Z" /><path d="M22 2 11 13" />',
  chevron: '<path d="m9 18 6-6-6-6" />',
  utensils: '<path d="M7 3v7m-3-7v5a3 3 0 0 0 6 0V3M7 11v10m8-18v18m0-18c4 2 5 8 0 10" />',
  globe: '<circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />',
  menu: '<path d="M4 7h16M4 12h16M4 17h16" />',
};

function icon(name, size = 20, extraClass = '') {
  // arrows flip left/right in Arabic (CSS class dir-flip)
  const flip = name === 'arrow' || name === 'chevron' ? ' dir-flip' : '';
  return `<svg aria-hidden="true" class="${extraClass}${flip}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name]}</svg>`;
}
