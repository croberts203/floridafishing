// Florida recreational regulations. REGS holds statewide rules, with Northeast Florida values where a rule is regional;
// FL_REGIONAL below replaces those by FWC management region / coast. Checked against each FWC species page on 2026-12-28.
// closed: [[startMonth, startDay, endMonth, endDay]] (1-based, inclusive). Always confirm at MyFWC.com before keeping fish.
const REGS_CHECKED = '2026-12-28' /* bonefish, permit, gray snapper, black sea bass, striped bass: 2026-12-29 */;
const REGS = {
  snook: { size: '28–32" total length (slot)', bag: '1 per person', season: 'Closed Dec 15 – Jan 31 and Jun 1 – Aug 31', closed: [[12, 15, 1, 31], [6, 1, 8, 31]], notes: 'Hook and line only. A snook permit is required along with your saltwater license.', url: 'https://myfwc.com/fishing/saltwater/recreational/snook/' },
  redfish: { size: '18–27" total length (slot)', bag: '1 per person, 4 per vessel', season: 'Open year-round', notes: 'Northeast management region. Hook-and-line only; no gigging, spearing or snatching.', url: 'https://myfwc.com/fishing/saltwater/recreational/red-drum/' },
  trout: { size: '15–19" total length (slot)', bag: '3 per person', season: 'Open year-round', notes: 'Northeast region rules in effect since Apr 1, 2026 — no over-slot fish allowed in this region.', url: 'https://myfwc.com/fishing/saltwater/recreational/spotted-seatrout/' },
  flounder: { size: '14" total length minimum', bag: '5 per person', season: 'Closed Oct 15 – Nov 30', closed: [[10, 15, 11, 30]], notes: 'Applies in state and federal waters off Florida (all flounder species).', url: 'https://myfwc.com/fishing/saltwater/recreational/flounder/' },
  blackdrum: { size: '14–24" total length (slot)', bag: '5 per person, may include one over 24"', season: 'Open year-round', notes: 'Snatching prohibited.', url: 'https://myfwc.com/fishing/saltwater/recreational/black-drum/' },
  sheepshead: { size: '12" total length minimum', bag: '8 per person; 50 per vessel in March & April', season: 'Open year-round', notes: 'State rules extend into federal waters.', url: 'https://myfwc.com/fishing/saltwater/recreational/sheepshead/' },
  pompano: { size: '11" fork length minimum', bag: '6 per person', season: 'Open year-round', notes: 'Hook and line, cast net, and beach or haul seine only.', url: 'https://myfwc.com/fishing/saltwater/recreational/permit/' },
  whiting: { size: 'None', bag: 'Not individually regulated — up to 100 lb per person with a recreational license', season: 'Open year-round', notes: 'Southern kingfish is not individually regulated in Florida state waters.', url: 'https://myfwc.com/fishing/saltwater/recreational/' },
  bluefish: { size: '12" fork length minimum', bag: '3 per person', season: 'Open year-round', notes: 'Atlantic state waters, Nassau through Miami-Dade.', url: 'https://myfwc.com/fishing/saltwater/recreational/bluefish/' },
  cobia: { size: '36" fork length minimum', bag: '1 per person or 2 per vessel, whichever is less', season: 'Open year-round', notes: 'Gulf and Atlantic state waters.', url: 'https://myfwc.com/fishing/saltwater/recreational/cobia/' },
  tarpon: { checked: '2026-12-29', size: '—', bag: 'Catch and release only (one tarpon tag per person per year, only when pursuing a state or world record)', season: 'Catch and release, open year-round', noKeep: true, notes: 'Tarpon over 40" (fork length) must stay in the water. Hook and line only.', url: 'https://myfwc.com/fishing/saltwater/recreational/tarpon/' },
  spanish: { size: '12" fork length minimum', bag: '15 per person', season: 'Open year-round', notes: '', url: 'https://myfwc.com/fishing/saltwater/recreational/spanish-mackerel/' },
  king: { size: '24" fork length minimum', bag: '2 per person', season: 'Open year-round', notes: 'Atlantic state waters. Hook and line or spearing only.', url: 'https://myfwc.com/fishing/saltwater/recreational/king-mackerel/' },
  tripletail: { size: '18" total length minimum', bag: '2 per person', season: 'Open year-round', notes: 'Hook and line only; no snatch hooks.', url: 'https://myfwc.com/fishing/saltwater/recreational/tripletail/' },
  mahi: { size: '20" fork length minimum (Atlantic)', bag: '5 per person, 30 per private vessel (Atlantic)', season: 'Open year-round', notes: '', url: 'https://myfwc.com/fishing/saltwater/recreational/dolphinfish/' },
  bonefish: { checked: '2026-12-29', size: '—', bag: 'Catch and release only', season: 'Catch and release only, all year', noKeep: true, notes: '', url: 'https://myfwc.com/fishing/saltwater/recreational/bonefish/' },
  permit: { checked: '2026-12-29', size: '11–22" fork length (slot)', bag: '2 per person; may include 1 over 22", no more than 2 over 22" per vessel', season: 'Open year-round', notes: 'Outside the Special Permit Zone. Inside it (south of Cape Florida on the Atlantic side, Biscayne Bay south of Rickenbacker Causeway, the Keys, and south of Cape Sable on the Gulf side) the limits are stricter and the season closes Apr 1 – Jul 31.', url: 'https://myfwc.com/fishing/saltwater/recreational/permit/' },
  mangrove: { checked: '2026-12-29', size: '10" total length minimum (state waters)', bag: '5 per person, within the 10-fish snapper total (state waters)', season: 'Open year-round', notes: 'Federal waters: 12" minimum, 10 per person within the snapper total. Biscayne National Park has its own rules.', url: 'https://myfwc.com/fishing/saltwater/recreational/snappers/' },
  seabass: { checked: '2026-12-29', size: '13" total length minimum (Atlantic)', bag: '7 per person (Atlantic)', season: 'No closed season listed by FWC', notes: 'Hook and line or spear only. A dehooking tool and non-stainless hooks are required, and non-offset circle hooks north of 28° N.', url: 'https://myfwc.com/fishing/saltwater/recreational/black-sea-bass/' },
  striperfw: { checked: '2026-12-29', size: 'No minimum in most waters; only 6 may be 24" or longer', bag: '20 per day (striped, white and hybrid bass combined)', season: 'Open year-round', notes: 'Stricter limits: Suwannee River and waters north and west of it, 3 per day, 18" minimum. Lower Ochlockonee River, 3 per day, only 1 may be 24" or longer.', url: 'https://myfwc.com/fishing/freshwater/regulations/general/' },
  jack: { size: 'None', bag: 'Unregulated species', season: 'Open year-round', notes: '', url: 'https://myfwc.com/fishing/saltwater/recreational/' },
  reef: { size: 'Varies by species', bag: 'Varies — snapper/grouper aggregates', season: 'Several species have closed or very short seasons (red snapper and gag dates are linked below)', notes: 'Too many species and changes to list here — check FWC/federal rules before every trip.', url: 'https://myfwc.com/fishing/saltwater/recreational/', verify: true },
  bass: { size: 'No minimum; only 1 may be 16" or longer', bag: '5 black bass per day', season: 'Open year-round', notes: 'Some lakes and Fish Management Areas have special rules.', url: 'https://myfwc.com/fishing/freshwater/regulations/general/' },
  bream: { size: 'None', bag: '50 panfish per day (combined: bluegill, redear, warmouth, stumpknocker, etc.)', season: 'Open year-round', notes: '', url: 'https://myfwc.com/fishing/freshwater/regulations/general/' },
  redear: { size: 'None', bag: '50 panfish per day (combined)', season: 'Open year-round', notes: '', url: 'https://myfwc.com/fishing/freshwater/regulations/general/' },
  'panfish-other': { size: 'None', bag: '50 panfish per day (combined)', season: 'Open year-round', notes: '', url: 'https://myfwc.com/fishing/freshwater/regulations/general/' },
  crappie: { size: 'None statewide', bag: '25 per day', season: 'Open year-round', notes: 'Some waters have special size limits.', url: 'https://myfwc.com/fishing/freshwater/regulations/general/' },
  shad: { size: 'None', bag: '10 per day (American, hickory, Alabama shad & blueback herring combined)', season: 'Open year-round', notes: 'Hook and line only.', url: 'https://myfwc.com/fishing/freshwater/regulations/general/' },
  catfish: { size: 'None statewide', bag: 'Nongame fish — no statewide bag limit in fresh water', season: 'Open year-round', notes: 'Special rules on some Fish Management Areas; verify.', url: 'https://myfwc.com/fishing/freshwater/regulations/general/', verify: true },
};
// Reef fish whose seasons FWC sets by date each year (snappers, groupers and news pages read 2026-12-29). windows: open dates, inclusive.
// closedThrough: known closed up to that day. After the last known date the pages say "Check FWC", never Open: add new dates here when FWC announces them.
const FL_DATED = {
  redsnapper: { checked: '2026-12-29', url: 'https://myfwc.com/fishing/saltwater/recreational/snappers/',
    gulf: { size: '16" total length minimum', bag: '2 per person, within the 10-fish snapper total', season: 'Open daily through Jan 4, 2027. FWC has not listed later dates', windows: [['2026-12-01', '2027-01-04']] },
    atl: { size: 'No minimum', bag: '1 per person, on declared trips only', season: 'Open Dec 1 – 31, 2026, for anglers who declare the trip with FWC first', windows: [['2026-12-01', '2026-12-31']] } },
  gag: { checked: '2026-12-29', url: 'https://myfwc.com/fishing/saltwater/recreational/groupers/',
    gulf: { size: '24" total length minimum', bag: '2 per person, within the 4-fish grouper total', season: 'Closed until Sep 1, 2027', closedThrough: '2027-08-31' },
    atl: { size: '24" total length minimum', bag: '1 gag or black grouper per person, 2 per vessel, within the 3-fish grouper and tilefish total', season: 'Open May 1 – Aug 1', closed: [[8, 2, 4, 30]] } },
};
// Gray snapper in federal waters (REGS.mangrove holds the state-water rule)
const FL_MANGROVE_FED = { size: '12" total length minimum (federal waters)', bag: '10 per person, within the 10-fish snapper total (federal waters)' };
// Pages under /florida/ (built by season_pages.js) for a fish in the app
const FL_PAGES = { snook: [['snook-season', 'Snook season by region']], redfish: [['redfish-season', 'Redfish limits by region']], trout: [['seatrout-season', 'Seatrout limits by region']], flounder: [['flounder-season', 'Flounder season dates']], mangrove: [['mangrove-snapper', 'State and federal limits']], sheepshead: [['sheepshead', 'Sheepshead limits']], blackdrum: [['black-drum', 'Black drum limits']], pompano: [['pompano', 'Pompano limits']], tarpon: [['tarpon-season', 'Tarpon rules']], reef: [['red-snapper-season', 'Red snapper season'], ['gag-grouper-season', 'Gag grouper season']] };
// FWC saltwater management regions (red drum, spotted seatrout and snook pages, read 2026-12-28).
const FL_REGIONS = {
  ne: { name: 'Northeast', span: 'Georgia border to New Smyrna Beach (Lytle Ave / South Causeway), plus the St. Johns River', coast: 'atl' },
  irl: { name: 'Indian River Lagoon', span: 'New Smyrna Beach (Lytle Ave / South Causeway) to the Martin–Palm Beach county line', coast: 'atl' },
  se: { name: 'Southeast', span: 'Martin–Palm Beach county line to the Miami-Dade–Monroe line', coast: 'atl' },
  sw: { name: 'Southwest', span: 'near Vanderbilt Beach Rd (Collier) around the Florida Keys to the Monroe–Miami-Dade line', coast: 'gulf' },
  ch: { name: 'Charlotte Harbor', span: 'near the Venice airport to near Vanderbilt Beach Rd (Collier)', coast: 'gulf' },
  sb: { name: 'Sarasota Bay', span: 'State Road 64 (Manatee) to near the Venice airport', coast: 'gulf' },
  tb: { name: 'Tampa Bay', span: 'Fred Howard Park (Pinellas–Pasco line) to State Road 64 (Manatee)', coast: 'gulf' },
  bb: { name: 'Big Bend', span: 'near Alligator Point (Franklin) to Fred Howard Park (Pinellas–Pasco line)', coast: 'gulf' },
  pan: { name: 'Panhandle', span: 'Alabama border to near Alligator Point (Franklin)', coast: 'gulf' },
};
const inFLBox = sp => !!sp && sp.lat != null && sp.lat > 24 && sp.lng > -87.52 && sp.lng < -79 && (sp.lat < 30.55 || (sp.lat < 30.71 && sp.lng > -82.1));
// Which region a saltwater spot is in. `near` names the next region when the spot is within about 5 miles of the line.
function flRegion(sp) {
  if (!sp || sp.lat == null || sp.water === 'fresh') return null;
  const { lat, lng } = sp, N = .075;
  const atl = lat >= 28 ? lng > -82.15 : lat >= 26 ? lng > -81.2 : lat >= 25.35 ? lng > -80.87 : false;
  const pick = (list) => { // [[id, southern edge], ...] north to south
    for (let i = 0; i < list.length; i++) if (lat >= list[i][1] || i === list.length - 1) {
      const near = i && list[i - 1][1] - lat < N ? list[i - 1][0] : lat - list[i][1] < N && list[i + 1] ? list[i + 1][0] : null;
      return { id: list[i][0], near };
    }
  };
  if (atl) {
    if (lat >= 28 && lng < -81.05) return { id: 'ne', near: null }; // St. Johns River
    return pick([['ne', 29.0293], ['irl', 26.97], ['se', 25.35], ['sw', -90]]);
  }
  if (lat < 25.35 && lng > -80.87) return { id: 'sw', near: lat > 25.15 ? 'se' : null };
  const W = -84.3467; // 84°20.8' W, near Alligator Point
  if (lat > 28.6 && lng < -83.9) {
    const och = lat > 29.94 && lng > -84.55; // Ochlockonee Bay and River count as Big Bend
    const west = lng < W && !och;
    return { id: west ? 'pan' : 'bb', near: Math.abs(lng - W) < N || (och && lng < W) ? (west ? 'bb' : 'pan') : null };
  }
  return pick([['bb', 28.1558], ['tb', 27.4986], ['sb', 27.0788], ['ch', 26.2538], ['sw', -90]]);
}
// Special Permit Zone (permit fish), from the FWC permit page: south of 25°40' N on the Atlantic side, Biscayne Bay south of
// Rickenbacker Causeway, Florida Bay and the Keys, and south of 25°09' N west of Cape Sable.
function inPermitZone(sp) {
  const { lat, lng } = sp;
  if (lng <= -81.1) return lat < 25.15;
  return lat < 25.667 || (lat < 25.745 && lng < -80.165 && lng > -80.35);
}
const FL_REGIONAL = {
  permit: (rg, sp) => !inPermitZone(sp) ? {} : { size: '22" fork length minimum', bag: '1 per person, 2 per vessel', season: 'Closed Apr 1 – Jul 31', closed: [[4, 1, 7, 31]], notes: 'Special Permit Zone: south of Cape Florida on the Atlantic side, Biscayne Bay south of Rickenbacker Causeway, the Keys, and south of Cape Sable on the Gulf side.' },
  seabass: (rg, sp) => FL_REGIONS[rg].coast !== 'gulf' || (rg === 'sw' && sp.lat < 25.4) ? {} : { size: '10" total length minimum (Gulf state waters)', bag: '100 lb per person (Gulf state waters)', notes: 'Hook and line or spear only. Non-stainless, non-offset circle hooks and a dehooking tool are required.' },
  redfish: rg => rg === 'irl'
    ? { size: 'None may be kept', bag: 'Catch and release only', season: 'No harvest in the Indian River Lagoon region', noKeep: true, notes: 'Applies from New Smyrna Beach to the Martin–Palm Beach county line.' }
    : { bag: ['ne', 'bb', 'pan'].includes(rg) ? '1 per person, 4 per vessel' : '1 per person, 2 per vessel', notes: 'Hook and line or cast net only.' },
  trout: rg => ({
    bag: rg === 'bb' ? '5 per person' : rg === 'irl' ? '2 per person' : '3 per person',
    ...(rg === 'pan' ? { season: 'Closed in February', closed: [[2, 1, 2, 29]] } : rg === 'irl' ? { season: 'Closed Nov 1 – Dec 31', closed: [[11, 1, 12, 31]] } : {}),
    notes: ['ne', 'irl'].includes(rg) ? 'No fish over 19" may be kept in this region.' : 'One fish over 19" per vessel (or per person from shore) is allowed and counts in the bag.',
  }),
  snook: rg => {
    if (['ne', 'irl', 'se'].includes(rg)) return { size: '28–32" total length (slot)', season: 'Closed Dec 15 – Jan 31 and Jun 1 – Aug 31', closed: [[12, 15, 1, 31], [6, 1, 8, 31]] };
    return ['ch', 'sw'].includes(rg)
      ? { size: '28–33" total length (slot)', season: 'Closed Dec 1 – end of Feb and May 1 – Sep 30', closed: [[12, 1, 2, 29], [5, 1, 9, 30]] }
      : { size: '28–33" total length (slot)', season: 'Closed Dec 1 – end of Feb and May 1 – Aug 31', closed: [[12, 1, 2, 29], [5, 1, 8, 31]] };
  },
  bluefish: rg => FL_REGIONS[rg].coast === 'gulf' ? { bag: '10 per person', notes: 'Gulf waters, including Monroe County.' } : {},
  king: rg => FL_REGIONS[rg].coast === 'gulf' ? { bag: '3 per person', notes: 'Gulf state waters and all of Monroe County. Hook and line or spearing only.' } : {},
  mahi: (rg, sp) => FL_REGIONS[rg].coast !== 'gulf' ? {} : rg === 'sw' && sp.lng > -82 && sp.lat < 25.4
    ? { notes: 'Atlantic side limits shown. On the Gulf side: no minimum size, 10 per person or 60 per vessel.' }
    : { size: 'No minimum (Gulf state waters)', bag: '10 per person or 60 per vessel, whichever is less' },
};
const FL_BY_REGION_ONLY = ['redfish', 'trout', 'snook'];
// The Florida rule for a species at a spot, on a date
function flRule(id, sp) {
  const base = REGS[id]; if (!base) return null;
  const rg = flRegion(sp), f = rg && FL_REGIONAL[id];
  return f ? { ...base, ...f(rg.id, sp) } : base;
}
// A rule can carry next: { from: 'YYYY-MM-DD', ...new values }. From that date the new values replace the old ones by themselves.
const ymdOf = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function ruleOn(r, t) {
  if (!r || !r.next || ymdOf(t) < r.next.from) return r;
  const { next, ...old } = r, { from, ...nu } = next;
  return { ...old, ...nu };
}
function closedUntil(ranges, t) {
  const d = new Date(t), md = (d.getMonth() + 1) * 100 + d.getDate();
  for (const [sm, sd, em, ed] of ranges || []) {
    const a = sm * 100 + sd, b = em * 100 + ed;
    if (a <= b ? (md >= a && md <= b) : (md >= a || md <= b)) return em === 2 && ed >= 28 ? 'the end of February' : `${['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][em]} ${ed}`;
  }
  return null;
}
// { open: true, known: false } means the app has no rule for this fish here: never show that as open, say to check first.
// verify: true means the rule is only a pointer (many species, or set by proclamation). Use harvestTag() to show a status.
// { open } or { open: false, until } — until is null when there is no reopening date (catch and release, or season not announced)
function regStatus(id, t, sp) {
  const where = sp || spot(), web = typeof WEB_BUILD !== 'undefined', st = web ? rulesState(where) : 'FL';
  if (web && st !== 'FL') {
    const se = st && !['fresh', 'greatlakes'].includes(where.water) && SE_REGS[st], r = se && ruleOn(se.sp[id], t);
    if (!r) return { open: true, known: false };
    if (r.noKeep) return { open: false, until: null };
    const until = seClosed(r, t, where); return until ? { open: false, until } : { open: true, verify: !!r.verify };
  }
  const r = ruleOn(flRule(id, where), t); if (!r) return { open: true, known: false };
  if (r.noKeep) return { open: false, until: null };
  const until = closedUntil(r.closed, t);
  return until ? { open: false, until } : { open: true, verify: !!r.verify };
}
// The one-word status shown beside a fish. Green OPEN only when there is a confirmed rule and the season is open.
function harvestLabel(st) { return !st.open ? (st.until ? 'CLOSED' : 'RELEASE ONLY') : st.known === false || st.verify ? 'CHECK FIRST' : 'OPEN'; }
function harvestTag(st) {
  const l = harvestLabel(st);
  return l === 'CHECK FIRST' ? '<span class="tag">Check first</span>' : l === 'OPEN' ? '<span class="score s4" style="font-size:12px">OPEN</span>' : `<span class="score" style="background:var(--bad);color:#fff;font-size:12px">${l}</span>`;
}
function regJurisdiction(spot) {
  if (spot.water === 'fresh') return 'Florida freshwater rules (statewide)';
  if (spot.water === 'offshore') return 'Federal waters (beyond 3 nm in the Atlantic) — FWC rules shown where they extend; federal rules may be stricter';
  const rg = flRegion(spot); if (!rg) return 'Florida state waters';
  const R = FL_REGIONS[rg.id];
  return `Florida state waters, FWC ${R.name} region: ${R.span}`;
}
