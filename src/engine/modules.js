// The modules shown in the dock (Story first: the guided overview): id, label, colour token, purpose and icon.
export const MODULES = [
  { id: 'story',    name: 'Story', brand: 'Start here', color: 'var(--accent)', purpose: 'The seven problems of Vespera and how the OS solves each one',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5z"/><path d="M4 19a2 2 0 0 1 2-2h13M9 7h6M9 11h4"/></svg>' },
  { id: 'nation',   name: 'Overview', brand: 'National overview',   color: 'var(--accent)', purpose: 'Archipelago-wide health matrix & live event log',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>' },
  { id: 'layers',   name: 'Resilience', brand: 'Resilience layers', color: 'var(--hub)', purpose: 'Seven ways VESPERA OS survives an unreliable internet — demo each one',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/><path d="M3 17l9 5 9-5"/></svg>' },
  { id: 'tideline', name: 'Network', brand: 'Tideline', color: 'var(--tide)',   purpose: 'Delay-tolerant radio & ferry-mule data backbone',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 17l5-5 4 4 7-9"/><circle cx="20" cy="7" r="2"/></svg>' },
  { id: 'sunbank',  name: 'Energy', brand: 'Sunbank',  color: 'var(--sun)',    purpose: 'Tri-zone solar microgrids & priority load-shedding',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3"/></svg>' },
  { id: 'aqua',     name: 'Water', brand: 'Aqua',     color: 'var(--water)',  purpose: 'Reservoirs, desalination plants & water tankers',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3s6 7.2 6 11a6 6 0 1 1-12 0c0-3.8 6-11 6-11z"/></svg>' },
  { id: 'brine',    name: 'Money', brand: 'Brine',    color: 'var(--salt)',   purpose: 'Salt-backed offline currency & nonce settlement',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12 2 21 7 21 17 12 22 3 17 3 7 12 2"/><path d="M12 22V12M21 7l-9 5-9-5"/></svg>' },
  { id: 'pass',     name: 'Identity', brand: 'Harbor Pass', color: 'var(--ok)',  purpose: 'Offline ECDSA P-256 national ID & selective disclosure',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M14 10h4M14 14h4"/></svg>' },
  { id: 'hubs',     name: 'Islands', brand: 'Island Hubs',     color: 'var(--hub)',    purpose: 'Independent island hubs & intelligent rerouting around damage',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M7.5 6h9M6.3 8.2l4.4 7.6M17.7 8.2l-4.4 7.6"/></svg>' },
  { id: 'sentinel', name: 'Safety', brand: 'Monsoon Sentinel', color: 'var(--alert)',  purpose: 'Storm tracking, sea-lane risk & 4-step rescue ladder',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l8 4v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V7l8-4z"/></svg>' }
];
