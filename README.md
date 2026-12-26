![Nomad: study your way across the map](docs/banner.png)

# Nomad

A free study timer that drives you across the country. Pick a city, focus, and move down the real road to it. Arrive and the city turns gold on your map.

- **Drive:** 20,556 US cities on a black-and-white terrain map. Drive times come from real routes, so highways go faster than side streets.
- **Pomodoro:** focus blocks are driving, breaks are rest stops. Timers survive a locked phone or a closed app.
- **Subjects:** up to 3 per session, with time split evenly.
- **Friends:** usernames, a weekly leaderboard, and a profile card you can flip.
- **App blocking:** through Apple Screen Time, once Apple approves it.
- Works offline and without an account.

## Run

    npm install
    npm run typecheck && npm test   # logic
    npm run test:db                 # schema and privacy rules, on a throwaway Postgres 16
    npm run test:e2e                # whole app in Chromium; screenshots land in dist/shots
    npm run test:live               # two throwaway accounts on your real Supabase project
    npx expo start --web

Setup and release: [SETUP.md](SETUP.md). Listing text: [store/app-store.md](store/app-store.md).

## Layout

| Path | What |
|---|---|
| `src/core` | Pure logic: reachability, routes, timer, stats |
| `src/lib` | Local-first store, sync queue, auth, routing, app blocking |
| `src/ui`, `src/app` | Design system, map, screens |
| `supabase` | Schema, row security, cached routing function |

## Credits

Map data © OpenStreetMap contributors. Tiles: OpenFreeMap, OpenMapTiles. Terrain: Mapzen terrain tiles on AWS Open Data. Routes: OSRM. Cities: GeoNames (CC BY 4.0). State lines: US Census Bureau. Heading font off iOS: Nunito (OFL).
