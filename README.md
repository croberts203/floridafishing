# Fish Bite Forecast — fishforecast.net

Fishing bite forecast for anywhere in the US (built from a Jacksonville, FL original): species-by-species bite scores, tides (NOAA Mayport harmonics), sun/moon/solunar, live NWS small craft advisory and seas, a spot picker, Florida regulations, fly-fishing mode and an on-device catch log.

Static site for GitHub Pages. `CNAME` holds the custom domain.

## Editing the app (read this first — people and AI sessions alike)

**`index.html`, `sw.js`, `manifest.webmanifest`, the icons and `supabase/functions/bite-alerts/core.js` are generated. Don't edit them directly.**
Make changes in `src/`, then:

```
node src/build.js     # rebuilds index.html etc. in the repo root
node src/test.js      # checks the build matches src/, the page parses, and the forecast engine works
```

`src/pages.js` also builds the search pages (`times/<place>/`, `solunar/`) and `sitemap.xml`. To add a place, add a line to `PLACES` there; never edit those pages by hand.

Commit `src/` together with the regenerated files. GitHub runs `node src/test.js` on every push (Actions → "Check site");
a red ✗ means a generated file was edited by hand or something broke. Before pushing, pull first — another session may have pushed.

- `src/app.js` core UI · `src/engine.js` bite model · `src/species*.js` species · `src/regs.js` Florida rules · `src/natl.js` nationwide data (tides, weather, marine, live gauges)
- `src/app_web.js`, `src/features.js`, `src/features2.js`, `src/features3.js` website features · `src/art.js` illustrations · `src/style.css`, `src/template.html`
- `supabase/functions/*` edge functions (deploy separately); `supabase/README.md` lists tables and functions.

- Marine forecast: fetched live from api.weather.gov (NWS Jacksonville CWF, zones AMZ452/AMZ472).
- Tides: computed in the page; times usually within ~15 min of NOAA, heights ~0.5 ft. Not for navigation.
- Regulations: Florida and state summaries re-checked 2026-12-28 against the agency pages (Louisiana 2026-11-23). Florida rules follow the FWC region the spot is in (`FL_REGIONS`, `FL_REGIONAL` in `src/regs.js`). For an announced change add `next: { from: "YYYY-MM-DD", ...new values }` to a rule; it switches on by itself.
- Florida season pages (`florida/`): built by `src/season_pages.js` from `src/regs.js`. Red snapper and gag dates are in `FL_DATED`; when FWC announces a season, add its dates there and update the red snapper and gag wording in `season_pages.js`. Past the last known date the pages say "Check FWC". `FL_PAGES` links a fish in the app to its page.
- Text and links under the forecast on the home page (what Google reads there): `src/about.html`. Shown on the Forecast tab only.
- Tide charts (`tides/`): built by `src/tide_pages.js` from `src/tide_places.json`; the tide times load live from NOAA through the `noaa-tides` function. To add a place, add it to `PLACES` in `src/tide_places.build.mjs`, run that script (its first lines say how), then `node src/build.js`.
- Share picture: `src/webassets/share.png` (1200x630).
- Harvest status: always show it with `harvestTag(regStatus(...))`. A fish with no rule on file, or a rule marked `verify`, says "Check first". Never show Open for it.
- Catch log: saved in each phone's browser (localStorage).
