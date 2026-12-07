const PATHS = {
  bal: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M16 10l4.5-1.5M14.5 14.5l2.5 4M9.5 14.5L7 18.5M8 10L3.5 8.5"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/>',
  hart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z"/>',
  handdruk: '<path d="M2 11l4-4 4 2 3-2 5 1 4 3"/><path d="M6 7v7l5 4a2 2 0 0 0 2.6-.2l4.4-4.3"/><path d="M10 13l2 1.6M12.5 11l3 2.6"/>',
  handen: '<circle cx="8" cy="7" r="2.5"/><circle cx="16" cy="7" r="2.5"/><path d="M3.5 20v-3.5A4.5 4.5 0 0 1 8 12h0a4.5 4.5 0 0 1 4 2.4A4.5 4.5 0 0 1 16 12h0a4.5 4.5 0 0 1 4.5 4.5V20"/>',
  rookvrij: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8M6.5 13h8M16.5 13h1"/>',
  schild: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  social: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
  ehbo: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M12 10.5v6M9 13.5h6"/>',
  auto: '<path d="M4 16v-4l2-5h12l2 5v4z"/><path d="M4 16v2.5M20 16v2.5M4 12h16"/><circle cx="7.5" cy="14" r=".8" fill="currentColor"/><circle cx="16.5" cy="14" r=".8" fill="currentColor"/>',
  bus: '<rect x="4" y="3" width="16" height="15" rx="2.5"/><path d="M4 11h16M8 18v2.5M16 18v2.5"/><circle cx="8" cy="14.5" r=".8" fill="currentColor"/><circle cx="16" cy="14.5" r=".8" fill="currentColor"/>',
  parkeren: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M10 17V7h3.2a3 3 0 0 1 0 6H10"/>',
  slot: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.5"/>',
  lid: '<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20a6.5 6.5 0 0 1 11.6-4M18 13v7M14.5 16.5h7"/>',
  gezin: '<circle cx="7" cy="6.5" r="2.3"/><circle cx="17" cy="6.5" r="2.3"/><circle cx="12" cy="12" r="1.8"/><path d="M3.5 20v-4a3.5 3.5 0 0 1 7 0M13.5 16a3.5 3.5 0 0 1 7 0v4M9.5 20v-1.5a2.5 2.5 0 0 1 5 0V20"/>',
  euro: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.2A4.5 4.5 0 0 0 8.5 12a4.5 4.5 0 0 0 7 3.8M7 10.8h6M7 13.2h6"/>',
  laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M2.5 19h19l-2-4h-15z"/>',
  shirt: '<path d="M8 3.5 3 6l1.8 4.2L7 9.3V20.5h10V9.3l2.2.9L21 6l-5-2.5a4 4 0 0 1-8 0z"/>',
  kaart: '<rect x="7.5" y="3.5" width="9" height="13" rx="1.5" transform="rotate(12 12 10)"/><path d="M6 21h12"/>',
};

export function icon(name) {
  const path = PATHS[name] ?? PATHS.info;
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
}
