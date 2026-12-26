# Chunari Chunari Group Ride: Plan

A relaxed 3D group motorcycle journey across Nepal, in the browser. Friendship and travel, not racing.

## Phases

Each phase ends with run and test instructions, then waits for approval.

| # | Phase | Done when | Status |
|---|---|---|---|
| 1 | Good handling, bike choice | Keyboard and gamepad riding | Built, awaiting your test |
| 2 | Room codes, lobby, synced riders, chat, horn, missions, menu, minimap | 10 simulated riders in one room | Built, with six-digit codes and Wi-Fi play (`npm run play`). Emotes and shared map markers still to do |
| 3 | Real terrain (first stretch: 2 km at Kagbeni, semi-realistic) | Measured and approved before extending; then Pokhara to Beni | Kagbeni built. Elsewhere is a generated open world with regional town styles, rivers and turn-by-turn directions |
| 4 | Walking and breaks | Dismount, walk, chai, Thakali lunch, photos | Walking, running, jumping, getting on and off, sitting down to eat, restaurants, chiya stalls, overnight hotels and the arrival choices of group rides built. Photos to do |
| 5 | Damage, fuel, repair | Server-owned damage and fuel; friends help repair | Fuel, petrol pumps and budget built (kept per player, not yet server-owned). Damage from falls and repair at pumps built (also per player) |
| 6 | Zones, climate, day/night | Zones blend; cited temperatures; synced time and weather | Day/night, synced clock and high-altitude snow built. Other weather and temperatures to do |
| 7 | Garage polish | Sketchfab models installed and checked, handling tuned from play | Importer ready, needs a Sketchfab token |
| 8 | Remaining routes and district selector | One route at a time | All 77 districts joined by road in one open world; journeys are planned between ten places |
| 9 | Sound, performance, deployment | 60 fps on a mid-range laptop; deployed | |

## Key decisions

- **Bike physics:** a Rapier rigid body with two ray-cast wheels and our own tyre forces. Lean is derived from speed and turn rate. This is stable and tunable; a true two-wheel balance simulation is neither.
- **Physics code is plain TypeScript** (no React), so handling can be tested headlessly.
- **Networking (phase 2):** each client simulates its own bike and the server checks and relays it. The server owns the room, route and missions; time, weather, damage and fuel join it in later phases.
- **World (phase 3 onward):** a build script turns OSM and elevation data into compact JSON road segments. Distances are compressed. The game never calls map services while running.

## Added 2026-12-25: online play, riding controls, road life, customising, progression

Built at the user's request in one pass. Speed limits and fines were later removed, and the controls became on-screen buttons. Public world, groups, pillion, bike sharing, voice chat; handlebar controls and stunts; lights, police, signs, works, strays, jams; bike parts; story, deliveries, trials, challenges, badges, leaderboards.


## Added 2026-12-26: real valley streets and better graphics

- The whole Kathmandu valley (Kathmandu, Lalitpur, Bhaktapur) at life size from OpenStreetMap, inside the open map.
- Full map: drag, zoom, search any place and be shown the way.
- Graphics: golden hour, soft shadows, ambient occlusion, haze and sun shafts, motion blur, light through leaves and skin, mirror water on lakes and ponds.
- Brick and concrete buildings, shop fronts, Nepali signboards, wires, clutter and people; tiled eaves and pagoda temples in the two squares.
- Ribbed grips, levers, buttons, cables and cupped mirrors on every bike; hands wrap the grips.
- Medium holds 60 fps there on the development Mac; High runs at 26 to 39.
