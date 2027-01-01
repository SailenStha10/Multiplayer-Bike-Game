# Ghumante Nepal

Browser-based 3D multiplayer motorcycle travel adventure set in Nepal. Relaxed adventure and friendship, not racing. Phases and status are in `PLAN.md`.

## Working rules

- Build one phase at a time. After each, explain how to run and test it, then wait for approval.
- For now only the Kathmandu valley is open (`VALLEY_ONLY` in `src/shared/destinations.ts`, the user's wish, 2026-12-30): places outside are shown locked, journeys stay inside, and a rider at the edge is put back. The lines below about the rest of Nepal hold again when it is switched off.
- Two maps: one open world of all Nepal (`src/shared/nepal.ts`; ride anywhere, no locked places, directions only guide) and the real-terrain 2 km Kagbeni stretch. Ask before building more real terrain or streets.
- On the open map Kathmandu, Lalitpur and Bhaktapur are the whole real valley from OpenStreetMap at life size, on its real hills (`src/shared/valley.ts`, drawn by `src/world/valley/`); the rest of Nepal stays shrunk and is pushed outward round it. The user asked for this in place of the made-up towns.
- Review and adapt existing code; do not rewrite from scratch.
- No database until logins or saved trips are needed. Solo settings go in `localStorage`.

## Decisions

- Handling is realistic but relaxed and easy, for every bike.
- Players choose their own bike; the roster is 19 bikes.
- The game is for friends only, so real bike model names are used.
- Art direction is realistic (the user's reference: yatra.teachroster.com, for quality only; never copy its assets).
- Riders default to lifelike Rocketbox people (`src/game/people.ts`); the other outfits use the code-built rider (`src/game/rider.ts`). Both follow the same `Pose`.
- Each bike has its own instruments in `src/game/dash.ts`. The Lahure 350 (id still `classic350`) and the Baap 150 (`baap150`) are Blender models with their own live meters, in `src/game/modelled.ts`: one `SPECS` row per bike holds what the file cannot say, including where garage extras go. `node scripts/build-bikes.mjs lahure350|baap150` packs them from `~/Documents/BikeModels`. Their code-built versions are only the fallback if a model cannot load.
- A rider keeps the same face and body in every outfit (`src/game/outfits.ts`).
- Sound effects are synthesised in `src/audio/`; no beeping bird or alert tones. Spoken Nepali is recorded clips in `public/voice/`, made by `scripts/voice-lines.py` (edit the lines there), with subtitles.
- People speak only when the player presses E next to them, with talk that fits who they are (`src/audio/dialogue.ts`). No wind sound; surroundings stay very quiet; bike, surroundings and voices each have a volume slider.
- Low, Medium, High and Ultra must look clearly different (`src/config/quality.ts`). Ultra (every Retina pixel, the old High) is never the default. High and Ultra are never lowered automatically; Low and Medium may drop resolution a little (`src/world/Adaptive.tsx`). Effects that need depth (ambient occlusion, haze, sun shafts, motion blur) are one pass in `src/world/Effects.tsx`; keep Medium at 60 fps and avoid multisampling, which halved High.
- Traffic stays light and slower than any bike, and follows from the game clock so friends see the same vehicles. In the valley it drives closed tours (`src/world/valley/tours.ts`), waits at red lights (`signals.ts`, the 49 marks in OpenStreetMap) and then catches up with the clock.
- Road surfaces and furniture differ by place (`src/world/roadside.ts`); flyovers and tunnels are set in `src/shared/nepal.ts`.
- Open-map rides are journeys (`src/shared/journey.ts`): start on the bike at New Road Gate (`START`; nobody has a home), plan in the phone group chat (P), gather, ride checkpoint to checkpoint, sleep, then ride back or further. The server owns it in a group; the browser runs the same rules solo.
- Each journey has at least three checkpoints where the road allows: towns or highway service areas, with food and petrol. The group moves on only when every connected rider has arrived on their bike.
- Falls damage the bike; petrol pumps repair it.
- Journeys are planned between the valley's 35 landmarks (`src/shared/landmarks.ts`), or ten places across Nepal when that is open (`src/shared/destinations.ts`). On the full map (M) any place or tapped spot offers "Ride there" or "Spawn there" (`src/ui/FullMap.tsx`). A ride or jump waits for the valley's solid ground (`valleyFloor` in `src/state/live.ts`).
- Snow lies above `SNOW_ALT` (`src/shared/nepal.ts`); the Thorong La road (`src/shared/pass.ts`) is added so riders can reach it.
- Each of the ten places has a big hotel; a night ends for a group only when every rider has checked in.
- Hard knocks throw the rider and whoever sits behind (`src/game/crash.ts`): both lie, get up through hands and knees and walk back; the rider lifts the bike. Friends see it from the pose's last number (`tests/crash.test.ts`). R skips all of it: from anywhere but the pillion seat it puts the rider on the bike at once.
- Climbing on and off behind someone is in `src/game/pillion.ts` (modes 9 and 10); the bike is held still meanwhile.
- Walking feet must not slide, and walk, run and jump must stay smooth (`walkingPose` in `src/game/rider.ts`, `tests/gait.test.ts`); friends' jumps are worked out again from their height in `Remotes.tsx`.
- Riders get on and off from either side and quickly (`hopOn`, `hopOff`), running to the bike from any direction; the helmet rests on the tank meanwhile (`tankHelmet` in `src/game/avatar.ts`).
- Getting on, getting off and sitting are worked out from a clock in `src/game/moves.ts`, so friends see the same; planted feet stay put and legs never stretch (`tests/moves.test.ts`).
- Room codes are six digits. `npm run play` serves the built game and rooms on one port.
- The title screen (`src/ui/Title.tsx`) shows pictures taken in the game (`public/title/`) and moves by CSS alone, so it stays smooth while the map loads. The home screen (`src/ui/Home.tsx`) lies over a live scene, the player's own rider and bike on a hill road (`src/world/Showroom.tsx`, `SCENE`); its fixed light comes from `holdClock`. Everything before the ride is on that one page: rider, bike, Garage (`src/ui/Garage.tsx`), settings and a room's lobby (`src/ui/Lobby.tsx`); there are no setup pages. Their look is in `src/ui/home.css`.
- Menus, map and buttons are minimal: dark ink panels, white text, marigold for the one main action (`src/ui/styles.css`).
- Every control is also a button on screen (`src/ui/ControlBar.tsx`, and the prompts). The written controls help is shown only before the ride and in the menu.
- Riders: three to choose from (`RIDERS` in `src/config/characters.ts`), each with a choice of clothes and colour: Dawa, Aasha, and Sailen (id `aayush`), the user's own character made in Blender (`scripts/build-hero.mjs`). He is offered only the clothes that sit well over his jacket (`fits`). Each ride has a player-chosen budget in rupees for food and petrol.
- The handlebar has ignition, auto or manual gears, indicators, headlight, wheelie, stoppie and gestures (`src/state/controls.ts`).
- Stunts are worked out from torque and gravity in `src/physics/bikeSim.ts` (`balance`, `pivot`): wheelie (B), stoppie and stoppie turn (V), elephant turn (K), burnout (U), bunny hop (N). The rider balances by themselves while the key is held; only a boost throws a wheelie over. Friends see the spinning wheel and smoke from a flag in the pose (`src/world/TyreSmoke.tsx`).
- Braking in a bend above about 20 km/h drifts (`drifting` in `bikeSim.ts`, the user asked, 2026-12-31); braking in a straight line must still stop the bike hard.
- The game was called Chunari Chunari Group Ride until 2026-12-31. Browser storage keys and the service in `render.yaml` keep `chunari`: renaming them would lose saved progress and the server's address.
- Sliding tyres leave marks (`src/world/TyreMarks.tsx`), driven by the pose's `spin` and `nose` flags so friends' marks show too.
- Mouse lock is in `src/input/mouse.ts`: click locks, Esc frees, and any new overlay with buttons must count in `free` there or its buttons cannot be reached. The view's turn (`look` in `live.ts`) is added after the camera is worked out.
- Ground lies `SUNK` (8 cm) under roads and plots, footpaths ramp down where they end, and junctions have tarmac under them, so there are no pits. No speed breakers or potholes: the user had them removed. Roads that are bumpy in reality are rough instead (the user asked, 2026-12-31): `rough.ts` says which, `bump` in `bikeSim.ts` is felt through the springs, never built into the ground.
- Water levels follow from the land in `src/shared/nepal.ts`: always downhill, under every bridge, inside its own banks (`shore`, `tests/world.test.ts`). It drags, carries and splashes (`bikeSim.ts`, `walkSim.ts`, `src/world/Splash.tsx`).
- Motion blur never shows in the 360° view or while the mouse turns the view, and never on the player's own bike (`lens.blur`, `lens.bike` in `live.ts`; the user asked, 2026-12-31).
- First person is an action camera: wide lens, bent in `Effects.tsx`, with a near plane that leaves out the rider's own chest. Mirrors face the rider's eye.
- Road rules and furniture follow from the map (`src/shared/street.ts`); there are no speed limits or fines (the user had them removed).
- Besides invite-only rooms there is one kind of public room (`open: true`, up to 30), with groups, invites and no host. The user asked for it, so strangers can meet there although rider and bike names were chosen for friends.
- The public world: a full one (30) makes the matchmaker open another; everyone sets off from New Road Gate; a dropped seat is held 20 seconds, and a refreshed tab takes its own back (`tests/multiplayer.test.ts`).
- The hosted ride server must stay well under 512 MB (it was 621 MB, over the free plan): `npm start` bundles it, caps the heap and keeps Node's nursery small. Measure all its processes after changing the world data. Joining waits for a sleeping server, with a message and Cancel (`connect` in `src/net/client.ts`).
- Pillion, bike sharing and seat swaps are decided by the server (`src/shared/seats.ts`). Voice chat is WebRTC between browsers, off until switched on, with STUN only.
- XP, coins, unlocks, badges, challenges, story and trial times stay in the browser (`src/state/progress.ts`). Leaderboards live in server memory and reset when it restarts.

## Kathmandu Valley blueprint (from 2026-12-26)

The user's goal: the valley follows the real layout like a blueprint and looks as close to real life as possible. Keep what works: room codes, bikes, walking, breaks, repair, day and night. Review and adapt, do not rewrite. Where this section disagrees with an older line below, this section wins.

**Track every piece of work in `progress.md`** (the user asked, 2026-12-28). Its plan (stages A to H, set by the user's yatrakathmandu.com clip as the quality target) replaces the step table below.

The guide is `Kathmandu Valley Game Sources and Build Guide.md` (sources, style, licences, Kalanki analysis). The plan below (2026-12-28) replaces the 2026-12-26 one.

### How each step ends

Test in the game; show screenshots beside the reference photos from the same angles; report frame rate and file size; list the differences and what could not be verified; commit to Git; **wait for approval**. Never invent a detail silently: estimates are marked in the script and listed for the user.

### Plan

| Step | What | Status |
|---|---|---|
| 1 | This plan and checklist | Approved |
| 2 | One 250 m tile at New Road Gate: the gate, about 200 m of road, everything round it | Approved |
| 3 | New Road and Basantapur | Waiting for approval |
| 4 | Dharahara and Tundikhel | |
| 5 | Kalanki underpass (and the Gwarko flyover) | Waiting for approval |
| 6 | Swayambhu, Pashupatinath, Boudhanath | |
| 7 | Patan Durbar Square, then Bhaktapur Durbar Square | |
| 8 | Connecting roads: New Road lanes, Tripureshwor to Lalitpur, Ring Road, highways | |

The earlier work (valley terrain, major roads, minimap, locality names) is built and stays; it was never separately approved.

### Pipeline (set up in step 2)

- **Coordinates.** One system, the game's own: metres from the valley middle (`LAT`, `LON` in `scripts/build-valley.mjs`), x east, z south, heights from `valley.ground`. In Blender x is east, y north, z up, which glTF export turns into the game's axes. Scripts and game share one module for it.
- **Data.** OpenStreetMap from the Geofabrik Nepal extract (replacing the Overpass download) and Copernicus GLO-30. Built outputs are committed, so the server and every player agree.
- **Blender.** Scripts in `scripts/blender/`, run headless (`npm run blender`) so any area rebuilds without a live session. The live connection is only for looking.
- **Output.** `public/models/valley/tiles/<i>_<j>.glb` (250 m, anchored at the valley's north-west corner) and one `.glb` per landmark, meshopt-compressed with WebP textures, three levels of detail.
- **Game.** Tiles load and unload round the rider. A built tile or landmark footprint replaces the generated buildings there; elsewhere they stay. Simple separate collision meshes. Falls back to the generated street if a file is missing.
- **Budgets.** Tile target 1.5 MB, landmark up to 2.5 MB (Basantapur, with the whole palace, is over, at 8.3 MB; the user likes how it looks and decided on 2026-12-29 not to trim it), 60 fps at Medium.
- **Patan, Swayambhu, Boudhanath and the airport (2026-12-31).** Each has its map data cut by a script of its own: `make-patan.py`, `make-swayambhu.py`, `make-boudha.py`, `make-airport.py`, into `scripts/blender/data/`. Rebuild one with `node scripts/build-area.mjs --only <names>` (on Windows with `PYTHONUTF8=1`); each run takes houses out of `city.bin` for good, so after moving an outline start from a clean copy of it.
  - *Patan:* `patan.py`. Manga Hiti and the fountain are dug in `pads.json`; Manga Hiti's pad is deeper than the floor one sees because the ground is drawn in 4 m steps, and the brick round it has its own collision.
  - *Swayambhu:* `swayambhu.py`. Its large `clears` ring keeps generated houses and trees off the hill, and its own come through `lists`. `Build.soften()` after `bake` gives round shading.
  - *Boudhanath:* `boudha` is the stupa, `boudha-n`, `-e`, `-s`, `-w` the ring (`boudha_ring.py`); its painted signs are drawn by `src/world/valley/boudhaart.ts`.
  - *Airport:* four landmarks, `airport`, `airport-domestic`, `airport-gate` and `airfield`, from `airport.py`, `airgate.py` and `airfield.py` with shared parts in `airparts.py`. No aircraft in the models. Flights follow the game clock (`flights.ts`, routes and timetable written by `scripts/make-flights.ts` into `flights.json`), drawn by `Airport.tsx`; ground vehicles and passengers are `airport-life.ts` and `AirportLife.tsx`. Doors, kerbs and rails they use are in `airport-places.json`: change it when the buildings change.
- **Built so far.** `npm run blender` rebuilds everything: tiles `15_24`, `15_25`, `16_25`, `17_25` (ground, road, footpaths, furniture) and the landmarks New Road Gate, Basantapur (`scripts/blender/temples.py`), Dharahara and Tundikhel (`scripts/blender/parks.py`), Boudhanath (`scripts/blender/boudha.py`), Swayambhunath (`scripts/blender/swayambhu.py`), Pashupatinath (`scripts/blender/pashupati.py`), Patan Durbar Square (`scripts/blender/patan.py`, raised from the map's building pieces), Bhaktapur Durbar Square and Taumadhi with Nyatapola (`scripts/blender/bhaktapur.py`; outlines cut by `scripts/make-bhaktapur.py`), the airport (`scripts/blender/airport.py`), Singha Durbar, the Federal Parliament and the Supreme Court (`scripts/blender/civic.py`), Shital Niwas (`scripts/blender/shital.py`, after two photos from the user), and the Teaching, Norvic and Grande hospitals with Thapathali and Pulchowk Campus (`scripts/blender/campus.py`). `npm run blender -- --only <names>` rebuilds just those named (public buildings, airport, `swayambhu`, `boudha`, `patan`, `bhaktapur`, `taumadhi`, `tiles`); `BLENDER_PYTHON` can point at a Python with the `bpy` package instead of Blender. After adding a landmark run `node scripts/clear-city.mjs`. The far city leaves a modelled monument's `clears` bare. A `tall` landmark is drawn from across the city.
- **Placing landmarks.** Take each outline and its angle from the map (`SHAPES` in `scripts/extract-osm.py`), never an upright box, and check which way it faces against geotagged photos before modelling. The user caught a wrong layout from photos: compare from the same viewpoints before reporting.
- **Who draws what.** Ordinary buildings stay with the game's street generator (`src/world/valley/build.ts`), so they have the same textures, carved windows, signs and clutter as Thamel; along New Road it paints them cream with green frames and leaves off wires. Blender makes monuments and ground. The user found flat-coloured Blender buildings cartoonish: give new models the game's textured materials.
- **Ordinary houses** (2026-12-29) are designed once each in `src/world/valley/dwelling.ts` (kind, floors, balconies, roof), then drawn close up by `facade.ts` and plainly by `far.ts` from that same plan, so change shapes only there. Never raise an outline straight up as a box (`tests/houses.test.ts`). Old-town houses and those round Basantapur are still in `build.ts`. Real survey heights are kept.
- **Speed** (2026-12-30, measurements in `progress.md`): measure at a real window size and Retina sharpness, old and new in turn. Things that never move go through `still()`, street people through `passerBy()`, street shapes through `pack()`, repeated small parts through `thin()`; vehicles come from `takeVehicle` or `parkedVehicle`, whose shapes are shared, so never dispose of them. New street materials must be drawn once while loading (`specks`).
- **Models.** Files carry shapes, colours and material names; `src/world/valley/models.ts` gives the look, adds collision, and places trees, parked bikes and pigeons from the manifest. Never let the compressor merge materials, and keep node names `lod0..2` and `collision` (`tests/models.test.ts`, which also checks no monument blocks a road).
- **Ganga Path** (2026-12-30, after the user's clip): each building between the statue and Basantapur has a design in `src/world/valley/ganga.ts`, which also sets out lamps, poles and flowers; its shop pictures, boards and paving are painted in `shopart.ts`. The statue's island is in `scripts/blender/tile.py`, its figure in `statue.ts`; keep `STATUE` the same in both. `npm run blender -- --only tiles` rebuilds just the ground.
- **Square life.** Stalls, rickshaws, flags and the like are set out by `src/world/valley/square.ts`, for Basantapur by hand and for the other squares (`COURTS` in `models.ts`) wherever its collision leaves room; Blender only records where the lions and the Bhairava stand.
- **Beside the roads** (2026-12-31, from the user's 10 pictures: no empty spaces, fitting the location). `dress.ts` plans footpaths, trees, dividers, stalls and parked vehicles from the road, the houses and the mapped land (`land.ts`, `land.json`); `drawdress.ts` draws them. Nothing solid may stand on a carriageway (`tests/dress.test.ts`). Anything detailed and repeated needs a far shape (`coarse.ts`): parked vehicles alone once cost a third of the frame.
- **Nothing sunk, nothing floating** (2026-12-31, the user's wish): `scripts/settle.mjs` carries the hanging feet of monuments down to the ground and runs in every landmark build (`tests/models.test.ts`, `tests/houses.test.ts`, `tests/plants.test.ts`).
- **Smooth roads** (2026-12-31): `rounded()` and `ease()` in `src/shared/valley.ts` round the map's kinks, `corners.ts` the kerbs at junctions. Walkers follow the footpaths `dress.ts` lays.
- **Order on the roads** (2026-12-31, the user's wish): zebra crossings are settled all at once (`zebras.ts`), paint stops where another road's tarmac or a crossing lies, dividers stand only on straight twin stretches away from junctions (`dividable` in `dress.ts`), walls are whole runs with posts and never stubs. Vehicles are parked only in marked bays, car parks and yards; `known.ts` holds the no-parking streets, hoardings and painted quarters. Pictures and advertisements are the game's own (`art.ts`): made-up firms, no real artist's mural. Tests: `tests/city.streets.test.ts`, `tests/dress.test.ts`.
- **Leaves** are matt (`matt`) and sway (`windy` in `shading.ts`); plants need vertex colours.
- **Planting and wear** (2026-12-31): no street trees in `TREELESS` (`dress.ts`), no spiky tufts, green ground only where land is green. Barriers only beside drops, water and sharp bends (`guard`), never on every road. Stains and road marks are one sheet in `decals.ts`. Traffic has a plain far copy (`Vehicle.detail`).
- **Dug and raised ground** is in `src/shared/works.ts` (river channels, Kalanki, Gwarko, bridge spans) and `src/shared/pads.ts` (levelled ground and ponds, made by `scripts/make-pools.py`). `valley.ground` stays the street's level. The ground's 4 m collision grid sags beside a dig, so roads there have solid strips (`verges`); `tests/ride.test.ts` rides every road over what really carries a bike.
- **Fronts and shops**: `dress` in `dwelling.ts` picks plain, classic or glass; `facade.ts` and `shops.ts` draw them. Rani Pokhari, Maitighar and the clock tower are in `places.ts`.
- **Stores and malls** (2026-12-31): sites, outlines, bays and driveways come from `scripts/make-stores.py` (writes `src/world/valley/stores.json`; never edit that by hand). `stores.ts` draws them, `icc.ts` the convention centre (the parliament beside Min Bhawan), `cladding.ts` their glass and signs. Customers are pure functions of the clock in `shopping.ts`, drawn by `Shoppers.tsx`; no post may stand where they drive (`tests/stores.test.ts`). After moving a site run `node scripts/clear-city.mjs`.
- **Hospitals and campuses** (2026-12-31): outlines from `scripts/extract-campus.py`; porches draw back from drives by themselves, a lane under a wing gets an archway (`lanes`), other mapped buildings on the site are built plainly (`minors`). Sills and frames near the ground must be `paint`, or `settle.mjs` carries them down to it. Pulchowk is 4.6 MB, over the 2.5 MB target.
- **Bus parks** (2026-12-31): yards from OpenStreetMap (`scripts/blender/data/busparks.json`, cut by `extract-campus.py`), layouts from `scripts/make-busparks.py` (12 s; writes `src/world/valley/busparks.json`, never edit by hand), drawn by `busparks.ts`. Nothing may stand on a lane (`tests/busparks.test.ts`). The `microbus` vehicle is parked only. After moving a hall run `node scripts/clear-city.mjs`.
- **Walled campuses** (2026-12-31): the manifest's `campus` rings keep shops, stalls and street furniture out (`campus` in `models.ts`, `dress.ts`, `build.ts`). `compound` closes the wall and `routed` bends drives round buildings (`campus.py`); Padma Kanya is in `kanya.py`, Nepal Telecom in `telecom.py` (white and blue, the user's wish), Dharahara's grounds in `dharahara.py`. The tap court is dug by the hand-set pad `sundhara` in `pads.json`.
- **One tarmac** (2026-12-31, the user's wish): every road has the look of `roadLook` in `far.ts`, New Road's Blender ground too; its tiles load from 900 m and before the ride starts.
- **Overhead bridges** (2026-12-31): `scripts/plan-footbridges.ts` (about 80 s) sets OpenStreetMap's decks and stairs on the game's roads and writes `src/world/valley/footbridges.json` (never edit by hand); run it again after changing roads, houses or `CLEAR`, `WIDE`. `footbridges.ts` draws four kinds; people cross them (`crossingOf`). Every stair must be climbable and nothing solid may stand on a road (`tests/footbridges.test.ts`).
- **Places of 2026-12-31**: outlines from `scripts/extract-places.py` (`data/places.json`), shared tools in `scripts/blender/ground.py`, models in `arena.py`, `army.py`, `royal.py`, `funpark.py`; what closes and furnishes the hospitals is `clinic.py`. The Fun Park's rides move in `src/world/valley/rides.ts` from the clock; `rides.json` places them for Blender and game both, and `coaster` in `funpark.py` and `track` in `rides.ts` are the same sum (`tests/rides.test.ts`). `valley.ground` includes `valley.y`; heights in `pads.json` do not. Flat paint on a lawn must be `marking`, or the grass covers it. Lettering on buses comes from `draw-signs.mjs --buses` (`src/world/busart.json`); company names are made up. Bus park clutter is `clutter` in `busparks.ts`.
- **Ways in** (2026-12-31): nothing of the street may stand before a landmark (`beside` in `dress.ts`); `tests/dress.test.ts` checks all 35. `OPEN_GROUNDS` in `known.ts` keeps Tundikhel bare. The stadium's track is a true 400 m oval (`oval` in `arena.py`).
- **Petrol pumps** (2026-12-31): the real ones from OpenStreetMap: `scripts/extract-fuel.py`, then `node scripts/make-pumps.mjs` (`valley.pumps` in `nepal.json`). `src/world/station.ts` draws them; avoid orange there, the baked material turns it into brick (`tests/pumps.test.ts`).
- **Sellers and faces** (2026-12-31): open shops and stalls push `sellers`, drawn by `Vendors.tsx` for the nearest only. A face used in the streets must be in `CHARACTERS`, or Aasha silently stands in.
- **Reversing** is walked by foot (`paddling` in `rider.ts`); planted boots must not slide (`tests/moves.test.ts`). Keep it slow (`WALK_BACK`); in a drift the inside boot is out on the road (`slide`).
- **Bagmati Bridge and Bijulibazar** (2026-12-31): `src/shared/lifts.ts` sets the raised decks, the dipped road and the arches on OpenStreetMap's lines (`valley.lifts`); `src/world/valley/bridges.ts` draws them. Nothing solid may stand on a road over or under them (`tests/bridges.test.ts`, `tests/ride.test.ts`). `tinkune.ts` is the bridge to Shantinagar, with a riverside road dipping under each end; `thanksgate.ts` the red gate at Kupondole.
- **Ring bridge** at Kusunti by Ekantakuna (2026-12-31): `skyring.ts`, set on the roads by `npx tsx scripts/plan-skyring.ts` (writes `skyring.json`, never edit by hand); run it again after changing the Ring Road there.
- **Birds** (2026-12-31, the user found the old ones cartoonish): `src/world/valley/birds.ts`, one shape a kind with folded and spread wings, moved by the graphics card; pigeons where the manifest has `flocks`, kites overhead. No bird sounds.
- **Photos.** `references/<place>/`, looked at only, never used as textures or shipped. Each one used is credited in `CREDITS.md` with author and licence.
- **Multiplayer.** Models are static scenery and `public/world/nepal.json` stays the only thing the server reads. `npm test` and `npm run build` pass at every step.

### Risks

- Temple compounds: the bike stops outside and the rider walks in.
- Kalanki needs a hole in the ground: the valley ground, its colliders and the terrain must be cut, and both levels tested for falling through (a physics test that rides every path). Its width, depth, height and beam spacing are unknown.
- Map data gives almost no building heights, so ordinary buildings are estimates from photos.
- Few photos exist of New Road Gate and New Road.

### Checklist

`[x]` exists, `[~]` partly, `[ ]` not started. Update as steps are approved.

Keep working
- [x] Six-digit room codes and group rides
- [x] Bikes
- [x] Walking
- [x] Breaks (food, chiya, hotels)
- [x] Repair at petrol pumps
- [x] Day and night

Landmarks (all mandatory; for each: footprint, height, tiers, colours, materials, courtyards, steps, paths, surrounding buildings)
- [~] Basantapur (footprints from the map; heights, roofs and carvings estimated)
- [~] New Road Gate (plan from the map; heights and carvings estimated)
- [~] Dharahara (rebuilt tower and its grounds; foot, platform and court from the map, the rest estimated)
- [~] Swayambhu Stupa, on its hill with its three stairways (outlines, stairs and shrines from the map; heights, the chaityas' and beasts' places and the stupa's turn estimated; `tests/swayambhu.test.ts` climbs it)
- [~] Pashupatinath, with the Bagmati, bridges and ghats (outlines and roof heights from the map; the rest estimated; no cremations)
- [~] Boudhanath with its ring of houses, shops and monasteries (outlines from the map; heights, floors, colours, shop kinds and which photo shows which house estimated; `tests/boudha.test.ts`)
- [~] Tundikhel (grounds and pavilion from the map; fences and trees estimated)
- [~] Patan Durbar Square, monument by monument (outlines from the map; most heights, roof widths, carving and Bhaidega's roofs estimated; the palace courts cannot be entered; `tests/patan.test.ts`)
- [~] Bhaktapur Durbar Square and Taumadhi (outlines, angles and Nyatapola's steps and roofs from the map; other heights, carving, the king's column, bell and Vatsala's spot estimated from photos; walkers can climb the stairs, `tests/bhaktapur.test.ts`)
- [~] Teaching Hospital, Norvic, Grande, Thapathali Campus, Pulchowk Campus (outlines from the map, heights from the survey, fronts from photos; sides, backs, gates estimated)
- [~] Padma Kanya Campus, Nepal Telecom's two buildings, 12 bus parks (outlines from the map; layouts, heights and gates mostly estimated)
- [~] Ring bridge at Kusunti, Bagmati Bridge's red walls and THANKS gate, Tinkune bridge with both lower roads (lines from the map, looks from photos; sizes and heights estimated)
- [~] 34 overhead pedestrian bridges, all climbable (lines and stairs from the map; widths, heights, colours estimated)
- [~] Tribhuvan airport: entrance gate, roundabout, terminals open to walkers, airfield, flights and passengers (outlines, stands and taxiways from the map; halls, counters, timetable and airlines made up; `tests/airport.test.ts`, `tests/flights.test.ts`)
- [~] Singha Durbar, Federal Parliament, Supreme Court, Shital Niwas (outlines from the map, Shital Niwas from the height survey; fronts from photos, the rest estimated)
- [~] Dasharath Stadium, TU cricket ground, Army headquarters, Bhadrakali, Narayanhiti, Garden of Dreams, Ratna Park, Fun Park (outlines from the map, fronts from photos; the Army's look estimated)
- [~] Kalanki underpass: both levels, ramps, walls, junction, service roads, lights, all rideable (`tests/ride.test.ts`); width, depth and beams estimated
- [~] Gwarko flyover (published lengths and deck width; slopes and colours estimated)
- [~] Rani Pokhari, Maitighar and the clock tower (outlines from the map; heights and the tower's spot estimated)
- [~] 13 Bhat-Bhateni stores, five malls and the convention centre at New Baneshwor (outlines from the map; heights, compounds and some fronts estimated)
- [ ] Bikes stop outside temple compounds and players walk in (not at Boudhanath: riders may ride in, the user decided on 2026-12-29)

Roads and environment
- [x] OpenStreetMap and open elevation data
- [ ] Tunnel and bridge heights checked
- [~] Major roads: route, width, lane lines, one-ways, slopes, brick or dirt surface (yes, where the map says); proper junctions, dividers, flyovers, bridges (no)
- [ ] New Road's narrow lanes, the highways and the Tripureshwor to Lalitpur road each feel distinct
- [~] Building heights and colours (mostly invented), shopfronts, Nepali signs, poles, wires
- [~] Walls, trees and parked vehicles in the city (yes); dust (no)
- [~] Rivers in channels with banks, beds and bridges (depths and bridge shapes estimated); hills (yes, thinly wooded)

Minimap and names
- [x] Shows only major roads, rivers, major towns and landmarks (plus your route, friends, home and journey stops)
- [x] No small localities on the minimap or full map
- [x] The locality's name shows briefly in small text on entering it

Accuracy
- [ ] Landmarks built in Blender from map data and the photos in `references/`
- [ ] No Google models or other games' assets (standing rule; Google's Open Buildings height data is allowed, approved 2026-12-28)
- [~] Sources and licences in `CREDITS.md`
- [ ] Unverified details listed for the user with a photo request, never guessed silently (`references/README.md`)

Performance
- [x] Tile streaming
- [~] Levels of detail (buildings yes, landmarks to come)
- [x] Instancing
- [x] Compressed `.glb` for valley models
- [~] 250 m tiles with detail levels and simple collision (one tile)
- [~] Saved Blender scripts that rebuild any area (New Road Gate to Basantapur)
- [x] Low, Medium, High and Ultra
- [~] 60 fps at Medium on a mid-range laptop (60 on the development Mac, standing and riding; not yet measured on a mid-range laptop)

- The valley's skyline (hills and Himalaya) is a picture drawn in the sky, made by `npm run horizon` from Copernicus GLO-90; the far peaks are deliberately drawn taller (`STRETCH`).
- The whole valley is drawn to the horizon (`src/world/valley/city.ts`) from `public/world/valley/city.bin`, with floors per building in `valley/h/`; both come from `npm run city` (Google Open Buildings heights, CC BY 4.0), which `npm run valley` also runs. Near and far buildings share `tones.ts`, so they must change together.
- Colliders that are done with go through `retire()` (`src/world/retire.tsx`): removing a whole world's at once crashed Rapier.
- Valley ground: `scripts/build-valley.mjs` cleans the survey of roofs and trees, caps the slope where roads run (8% main, 12% lanes) and stores a 30 m grid in `nepal.json`. `valley.ground(x, z)` is the one height everything uses; roads and rivers are draped on it. Each house stands level on a base that hides the slope, with steps to its door (`src/world/valley/footing.ts`); near and far houses both use it.
- Reference photos come from Wikimedia Commons (`scripts/fetch-references.mjs`, sources in `references/SOURCES.md`); they are looked at, never shipped.

## Stack

Vite, React, TypeScript, React Three Fiber, drei, Rapier, Zustand. Colyseus 0.18 server in `server/`.

## Art and data

- PBR textures, HDR sky lighting, fog and shadows. Terrain from Copernicus GLO-30, roads, rivers and buildings from OpenStreetMap.
- Roads are smoothed and graded separately from the terrain, then the terrain is carved to meet them.
- Meshes ship as meshopt-compressed glTF, textures as WebP.
- Third-party assets must allow this use and be listed in `CREDITS.md`. Poly Haven assets are CC0; Sketchfab bike models are Creative Commons and need author credit.
- Journey generation must stay deterministic: the server and every player build the same road from two ids.
- Never edit `public/world` or `public/assets/tex` by hand: change `scripts/` and run `npm run world`.
- Bike names and stats live only in `src/config/bikes.ts`.
- The open world must stay deterministic: the server and every player build it from `public/world/nepal.json` alone (its `valley` key comes from `scripts/build-valley.mjs`). No `Math.random` in `src/shared/`.
- Rivers, lakes and the border in `src/shared/geography.ts` are hand-placed approximations.
- A full day passes in 24 minutes; the host sets the start time. Fuel use comes from each bike's `mileage`.
- In a group ride the server decides who has arrived. At the destination a card offers riding on or a night in the hotel: on a journey any rider may choose once all are there and nobody is asleep; in the Kagbeni valley only the host sets the next place and friends suggest one. A night moves the whole room's clock to 6:30.
- Nepal drives on the left. Temperatures (phase 6) use researched, cited monthly averages.

## Commands

- `npm run dev`: game on http://localhost:5273 plus ride server on 2567
- `npm run dev:lan`: same, reachable by friends on the same network
- `npm run play`: build and serve everything on port 8080, printing the Wi-Fi address for friends
- `npm start`: ride server alone, for hosting (`render.yaml`); a Vercel build finds it through `VITE_SERVER_URL`
- `npm test`: handling, road and 10-rider multiplayer tests
- `npm run build`: type-check and production build
- `npm run props`: make the light props in `public/models/props/` from the downloaded models
- `npm run horizon`: rebuild the skyline seen in the valley's sky
- `npm run people`: rebuild `public/people/*.glb` (needs Blender)
- `npm run valley`: download the Kathmandu valley from OpenStreetMap and rebuild `public/world/valley/` and the valley roads
- `npm run city`: heights for every valley building and the far city (first run downloads 4.4 GB)
- `uv run --with osmium python3 scripts/extract-streets.py`: which valley roads are bumpy (`public/world/valley/streets.json`), about 3 minutes
- `uv run --with osmium python3 scripts/extract-campus.py`: cut the hospitals, campuses, bus parks and overhead bridges out of the map data, about 4 minutes
- `npx tsx scripts/plan-footbridges.ts`: set the overhead bridges on the game's roads
- `npm run blender`: rebuild the Blender tiles and landmarks (`-- --extract` cuts the map data again, downloading the 400 MB Geofabrik extract if missing)
- `npm run models`: convert the user's downloaded models in `models-inbox/` into `public/models/`
- `npm run world`: download source data and rebuild terrain, roads, assets and the national road network
- `SKETCHFAB_TOKEN=… npm run fetch:bikes`: install the models in `scripts/sketchfab-bikes.json`

## Layout

- `src/config/`: bikes, surfaces, graphics presets, districts
- `src/physics/`: bike and walking simulation, plain TypeScript
- `src/shared/`: protocol, missions, road network and open-world generation, used by browser and server
- `src/world/`: map queries, chunk streaming, regional architecture, water, sky, materials
- `src/audio/`, `src/game/`, `src/ui/`, `src/net/`, `src/input/`, `src/state/`
