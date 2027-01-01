# Progress: Kathmandu Valley in Ghumante Nepal

Updated after every piece of work. Newest state first; history at the bottom.

## Now

**Patan, Swayambhu, Boudhanath and the airport rebuilt, with flights and passengers** (2026-12-31, your request with six pictures): built and pushed at your word. Pictures beside the photos are in `references/compare/<place>/` on this laptop only.

- *Patan Durbar Square* (`patan.py`): every monument on its mapped outline, from Bhimsen to Chyasin Dega, the palace with the Golden Gate and three courts, Manga Hiti one can walk down into. Krishna Mandir stood on Vishwanath's spot before; put right.
- *Swayambhu* (`swayambhu.py`): stupa, both white towers, Harati, monasteries, shrines, three stairways, wooded hill.
- *Boudhanath* (`boudha.py`, `boudha_ring.py`): streaked terraces, prayer-wheel wall, and the ring of about 55 mapped houses with shops, Guru Lhakhang and the main road's gate. The cables round it are gone.
- *Airport* (`airport.py`, `airgate.py`, `airfield.py`): entrance gate, roundabout, offices and tower, lattice roof, departures, arrivals and domestic halls open to walkers, apron, runway.
- *Flights* (`flights.ts`, `Airport.tsx`, `AirportLife.tsx`): 12 visits a game day by five kinds of aircraft in made-up liveries, landing, taxiing, parking, pushed back and taking off by the game clock; buses, steps, tugs, baggage, passengers boarding, queues, families at arrivals, taxis.
- *Size:* patan 4.38 MB, swayambhu 4.20, boudha 3.03 and its ring 5.05, airport's four 6.99. Several are over the 2.5 MB target.
- *Speed,* Windows laptop with Iris Xe, Medium, busy with other work: Swayambhu platform 32 fps, airport apron 25, Patan by the Golden Gate 22, Bhaktapur 20, departures kerb 20, Boudhanath at Guru Lhakhang 11 (with tests running). Below the 60 target there; not measured on the Mac.
- *Checks:* type check and build pass, and all 434 tests, two slow ones with a longer limit on this laptop; `tests/city.test.ts` now allows 800 generated houses to make way, 653 do.
- *Estimates:* most heights, all carving and colours, Swayambhu's small shrines and beasts, Boudhanath's shop kinds and second row of houses, the airport halls, counters and signs, the gate's size (its opening is 12.6 m, wider than the real one, for the game's two lanes), and the whole timetable, airlines and service times.
- *Still different:* fewer people than in the photos, simpler carving and statues, both stupas dim at night, Patan's palace courts closed, no helicopter passengers or catering trucks, far passengers are simple figures.
- *Not checked:* riding through by hand, two players side by side, the aircraft sounds, Low, High and Ultra.

**No blur in the 360° view** (2026-12-31, your request): fixed, not committed. The blur of speed took the bike for part of the street whenever the camera stood more than 4 m off. In 360° there is now none; in the other views it fades while the mouse turns the view, and your own bike always stays sharp (`lens` in `src/state/live.ts`, `Effects.tsx`). Compared before and after at about 60 km/h on Medium in 360° and Far sight.

**Ring bridge at Ekantakuna, red Bagmati Bridge with its gate, Tinkune bridge with roads under it** (2026-12-31, your request with two pictures): built, not committed, waiting for your approval.

- *Ring bridge* (`src/world/valley/skyring.ts`, set out by `scripts/plan-skyring.ts`): the picture is the new lift bridge at Kusunti Height on the Ring Road, some 540 m east of Ekantakuna; one paper calls the place Ekantakuna. The spot was read off overhead photos: just west of the bend, 38 m from the lane on the north. An ellipse of steel truss, 43 by 20 m, on four round columns, two landings, two stairs that can be climbed, two lift towers. The southern service road moved 1.7 m to leave a divider for the columns. People walk over it.
- *Bagmati Bridge:* red walls with arched niches, tall lamps, and at Kupondole an island with red posts, white rails, shrubs and the THANKS pavilion (`thanksgate.ts`).
- *Tinkune to Shantinagar* (`tinkune.ts`, heights in `src/shared/lifts.ts`): after a press photo, concrete beams on round columns, white openwork parapet, black water main. The map has a road under each end; both crossed the bridge on the level before and now dip under it, about 2.9 m clear.
- *Bijulibazar:* the map has one road under the bridges, on the east bank, and it was already built; no other was found, so nothing was added.
- *Speed,* this Mac, Medium, standing / riding: ring 138 / 137 fps, the gate 99 / 93. Final code, with the Mac busy with other work: Tinkune 78 / 77, the gate 82 / 75 (slowest 1% 28 to 30). All 396 tests pass. Ride server 290 MB.
- *Estimates:* the ring's exact size, height, floor, railings and lift cages (it was unfinished in the photos); the gate's place on the island, size and back; every height, span and footpath width at Tinkune, and how deep its lower roads lie.
- *Left out:* the lifts do not run; the arches planned at Tinkune, as no source shows them built; a separate footbridge the map has north of that bridge.
- *Not checked:* two players side by side, a slower laptop, a phone.

**Bagmati Bridge, Bijulibazar's arches, walking, running and jumping** (2026-12-31, your request): built, committed (`56200e5`).

- *Bagmati Bridge* (Thapathali to Kupondole, `src/world/valley/bridges.ts`, lines and heights in `src/shared/lifts.ts`): twin decks 157 and 162 m long on their real lines, about 5 m clear of the river's bed, on concrete piers, with riveted plate girders, X bracing, water pipes under the newer one, footpaths, railings and lamps. The two riverside tracks used to cross it on the level; they now pass under it.
- *Bijulibazar:* two network arches, 50.4 m long and 9.68 m high as published, with crossing hangers, K bracing, footpaths and brackets, on the outer roads; the two older decks lie between. The riverside road dips 4.3 m under all four, as on the map; the Dhobi Khola is deeper and wider there.
- *Movement* (`walkingPose` in `src/game/rider.ts`, `src/physics/walkSim.ts`): heel strike and roll, hips that turn and drop, arms swung from the shoulder (the shoulders used to turn the wrong way); at a run the heel is flung up and the knee drives; a jump gathers, stretches, tucks and lands on bent knees, and at a run lands on the leading foot. Friends and people in the streets move the same way.
- *Speed,* this Mac, Medium, standing / riding: Bijulibazar 97 / 96 fps, the dip 100 / 88, Bagmati Bridge 92 / 89; the slowest 1% while riding fell to 30 at Bijulibazar.
- *Tests:* `tests/bridges.test.ts` (every road over and under them free), `tests/gait.test.ts`. The long ride to Bhaktapur in `tests/world.test.ts` had failed since drifting came in, as its rider braked hard in a bend; it now brakes gently.
- *Estimates:* Bagmati Bridge's spans (six), pier shape, deck height, railings, lamps and colours (sources disagree on five or six spans, and no free photo of it from the side was found); at Bijulibazar the dip's depth, walls, railings, lamps, the hangers' spacing and which roads run under the arches; its decks are a little wider than the real 12 m.
- *Not checked:* two players side by side, a slower laptop, a phone.

**New name and tyre marks** (2026-12-31, your request): built, committed. The game is now called Ghumante Nepal (title and home screens, browser tab, the bike's name sticker, documents). Drifts, elephant turns, burnouts and stoppies leave marks (`src/world/TyreMarks.tsx`), black on tarmac, a faint scrape on earth or snow; they stay about 75 seconds and are gone after two minutes. Saved settings, the hosted server's name and the GitHub address keep the old name on purpose, so nothing is lost. Not checked: two players side by side.

**Mouse lock** (2026-12-31, your request): built, committed. A click on the ride locks the mouse, and moving it turns the view in all four cameras, riding and on foot. Esc frees it; a second Esc opens the menu. Map, phone, shops and menu free the mouse by themselves and take it back when closed. On the move the view swings back behind the bike 1.6 seconds after the mouse rests. "Mouse speed" is in Settings (`src/input/mouse.ts`, `tests/mouse.test.ts`). Checked in Chromium only.

**Drifting** (2026-12-31, your request): built, committed. Turning while braking (Space, S or X) above about 20 km/h slides the back out with opposite lock, smoke and tyre noise; the throttle held with the brake makes it last. The inside boot is held out on the road meanwhile, for friends too. Reversing is now a slow walk (0.7 m/s, was 1.6) in small low steps, without the bobbing. Letting go straightens the bike (`drift` in `src/physics/bikeSim.ts`, `tests/bike.test.ts`, all 18 bikes). The angle and slowing are chosen for feel, not measured. Not checked: two players side by side.

**Entrances, Garden of Dreams, Narayanhiti, Tundikhel, real petrol pumps, sellers, helmets, walking the bike back** (2026-12-31, your request with two screenshots): built, committed, waiting for your approval. The two screenshots could not be opened (macOS had deleted them), so the wall and the things to remove are our best guess.

- *The wall:* the map's own line of the Garden of Dreams' wall was drawn as a second brick wall across its gate. Street walls no longer run along a landmark's own (`beside` in `src/world/valley/dress.ts`). A new test looks at the way into all 35 landmarks; it also found a yard wall before the Federal Parliament, now gone, and Norvic's marker in a back alley, now at its gate.
- *Removed from open places:* water tanks, drums, brick heaps, lone pots and unattended stalls; the leaf lumps on the garden's wall; every tree and stall in the middle of Tundikhel.
- *Garden of Dreams* (`scripts/blender/royal.py`): gate with half columns, keystone, lanterns, urns and a readable name; creepers and bougainvillea; pavilions with panelled doors, fanlights, corner blocks, chequered floors.
- *Narayanhiti:* sloping tiled roofs with brackets, piers, sunshades, sills, balustrades, better lodges, one lawn.
- *Tundikhel* (`parks.py`): pavilion with seats to climb, white lattice wall with gates, running path, cricket strips, goals, flag, lamps, benches.
- *Dasharath Stadium:* a true 400 m track, eight lanes of 1.22 m, with staggered starts, finish line and lane numbers.
- *Homes:* the small houses riders once started from are gone.
- *Petrol pumps:* 81 of the 84 in OpenStreetMap, on average within some 10 m, with new stations and two attendants (`src/world/station.ts`). Not placed, for want of room by the road: Sita (north-west), Jawalakhel, Shree Taleju Bhawani Diesel Service.
- *People:* 18 faces in the streets; three were missing before and one woman stood in for them all. Sellers in open shops and at stalls (`Vendors.tsx`).
- *Minimap:* roads are drawn by where they really run, and small lanes show when near.
- *Reversing:* the rider walks the bike back, boots planted by turns. *Helmets:* new shells, visors, trim and painted stripes.
- *Speed,* this Mac, 1440 x 810 Retina, Medium, frame limit lifted, standing / riding: Narayanhiti 145 / 133 fps, Garden of Dreams 117 / 115, Bagbazar 113 / 97, Tundikhel 130 / 122, stadium 108 / 103, a pump 102 / 96; the slowest 1% while riding fell to 32 to 34 at the pump and in Bagbazar. Measured before the last small wall changes.
- *Files* (target 2.5 MB): Narayanhiti 5.3 MB, twice the target; Tundikhel 2.6, Garden of Dreams 2.55, stadium 1.2. Ride server alone: 286 MB.
- *Estimates:* the look of every petrol station; palace roofs, brackets and lodges; the garden gate's ornaments; Tundikhel's furniture, wall and heights.
- *Not checked:* two players side by side, a slower laptop, a phone.

**TU cricket ground's gate opened** (2026-12-31, your report): the boundary wall ran across the drive 6 m in front of the gate. The gate now stands in the wall, with the wall open there (`CRICKET_GATE` in `scripts/blender/arena.py`). A new test in `tests/models.test.ts` checks the way through the gates of the new places and the three hospitals.

**Eight new places, three better hospitals, better buses and bus parks** (2026-12-31, your request): built, committed, waiting for your approval. Photos beside ours: `references/compare/places/side-by-side.jpg` (photo left, game right); more of ours in `game.jpg` there.

- *New, all on the full map to ride to or spawn at (35 landmarks now):* Dasharath Stadium and the TU cricket ground (`scripts/blender/arena.py`), the Army headquarters and Bhadrakali temple (`army.py`), Narayanhiti Palace and the Garden of Dreams (`royal.py`), Ratna Park and the Kathmandu Fun Park (`funpark.py`).
- *The Fun Park moves* (`src/world/valley/rides.ts`): giant wheel, carousel, Columbus ship, flying chairs, train, dragon coaster, pedal boats, bumper cars. They follow the game clock, so friends should see the same, and run from 8:00 to 19:00.
- *Hospitals* (`scripts/blender/clinic.py`): Teaching, Norvic and Grande have a wall all round, a gate at every mapped lane, the name in Nepali and English over the gate and on the wall, department boards, ambulances, waiting shelters, lamps, benches and planting. Shops and stalls stay out.
- *Buses and micro-buses* (`src/world/vehicles.ts`): route boards in Nepali, made-up company names, sayings on the back, curtains, garland, number plates, roof luggage with ropes, a coach kind. *Yards* (`busparks.ts`): wheel stops with Nepali bay numbers, timetables, luggage, bins, tyres, oil drums, oil stains.
- *Lawns:* every modelled lawn, older places included, now has the valley's grass texture in place of flat green.
- *Found and fixed by testing:* rides missing or far under the ground; walls or steps on lanes at Teaching, the Army headquarters and Narayanhiti; a palace wing across a lane (it now stops short, with a room over the lane); Bhadrakali's and the Fun Park's gates facing the wrong way; the cricket pitch under its grass; an ordinary house before the palace.
- *Speed,* this Mac, 1440 x 810 Retina, Medium, frame limit lifted, standing / riding: gate 97 / 94 fps, stadium 102 / 98, Fun Park 93 / 85, Bhadrakali 98 / 89, Garden of Dreams 83 / 80, Gongabu 73 / 66 (its worst moments about 20); in a later run Narayanhiti 72 / 69, cricket 66 / 65, Army 70 / 71, Teaching 68 / 68, Grande 80 / 80, Lagankhel 67 / 66 (72 before this work). Norvic and Ratna Park were not measured.
- *File sizes* (target 2.5 MB): Teaching 3.9, Army 3.8, Narayanhiti 3.3 are over; Ratna Park 2.2, Garden of Dreams 2.1, Fun Park 1.8, cricket 1.8, Bhadrakali 1.7, Grande 1.5, Norvic 1.3, stadium 1.2.
- *Estimates:* the whole look of the Army headquarters (no outside photo was found; outline from the map, seven storeys and joined blocks from press reports), and that it is the "White House" you mean; where each ride stands and its size; the stadium's gate and roof side; the Teaching Hospital's wall line (the map has none); gate shapes, board places, planting; heights of the smaller buildings; all bus park furniture.
- *Left plain:* about 160 staff buildings at the back of Narayanhiti's grounds stay ordinary houses.
- *Not checked:* two players side by side, a slower laptop, a phone.
- *Tests:* all 357 pass, 20 of them new; one in `tests/street.test.ts` ran past its time limit when three groups ran at once and was run again alone. `npm run build` passes.

**Bhaktapur Durbar Square and Taumadhi** (2026-12-31, your request with two pictures): built and pushed at your word. Pictures and photos beside ours: `references/compare/bhaktapur/side-by-side.jpg` (left the reference, right the game).

- *Pictures and the real place:* your pictures show a tall tiered temple and the stone temple in one square. Really Nyatapola stands in Taumadhi Square, to the southeast. The pictures set the look, the real map the layout, so both squares are built.
- *Durbar Square:* 55-Window Palace, Golden Gate, Lal Baithak, museum, palace courts, King Bhupatindra's column, Taleju bell, Vatsala, Yaksheswor, Chyasilin Mandap, Siddhi Laxmi, Fasidega, Krishna temple, White Gate, rest houses, brick paving, mask and thangka stalls.
- *Taumadhi:* Nyatapola with five steps, five roofs and its pairs of guardians, Bhairavnath, Cafe Nyatapola, slab paving, market.
- *Walking:* the stairs of Nyatapola, Vatsala and Fasidega can be climbed (`tests/bhaktapur.test.ts`).
- *From the map:* outlines, places and angles, and Nyatapola's steps and roofs. Files 3.99 MB (over the 2.5 MB budget) and 1.53 MB.
- *Estimates:* all heights but those of Nyatapola and the Krishna temple; the exact spots of the column, bell, Vatsala and Betal's pavilion; the split of the 55 windows (45 in front, 5 at each end); all carving. Nyatapola's three middle roofs are 7 to 14% narrower than mapped, to match photos. The White Gate stands 3 m east of its mapped point and Siddhi Laxmi 0.3 m north, to keep the lanes open.
- *Speed,* Windows laptop with Intel Iris Xe, 1280 x 720, Medium, old and new in turn three times (middle values): Durbar Square 25 to 22 fps, Taumadhi 28 to 19, east of the square 28 to 20. The old version was already far under 60 there. Shadows, stalls and people were cut back first.
- *Checked:* 295 of 297 tests pass in one run; the other two only ran past their time limits and passed with more time. `npm run build` passes.
- *Still different:* stone yellower and carving simpler, roof cloth redder, few trees, more haze from the air, nights darker than the floodlit square.
- *Seen:* a bike can ride up Fasidega's stairs.
- *Not checked:* two players together there, and a phone.

**One road colour, bus parks, Dharahara's grounds, Nepal Telecom, campus gates and walls, Padma Kanya** (2026-12-31, your request with two screenshots): built, committed, waiting for your approval. Our pictures: `references/compare/busparks/game.jpg`. The real photos looked at are press pictures, so no copy is kept here.

- *Roads:* one dark tarmac everywhere, lanes, New Road Gate, New Road and the campuses' drives included. New Road's ground is fetched before the ride starts; at four stops from the gate towards Basantapur the road had the same shade on arrival as 3.5 seconds later.
- *Bus parks* (12, `src/world/valley/busparks.ts`): Gongabu (terminal, roofed platforms, counters, 418 vehicles), Sundhara (30 micro-buses along the main road), Lagankhel, Bagbazar (Bhaktapur buses), Bhaktapur, Swayambhu, Tinkune, the tourist park near Lainchaur, Balkumari, Chabahil, Jorpati, Kirtipur. A new white micro-bus with luggage on its roof; white coaches among the buses. People wait and sell in the bigger ones.
- *Dharahara* (`scripts/blender/dharahara.py`): gate with ringed drums, two curved pavilions round a fountain, glass cone over the old stump, the Sundhara tap court 3 m down with stairs and spouts, lawns, pines, lamps, benches, ticket counter, museum, forecourt with trees, red walls with railings.
- *Nepal Telecom* (`scripts/blender/telecom.py`): the Sundhara tower and the central office, white with blue bands. In the photographs the central office has brick sides; it is white and blue because you asked.
- *Campuses:* Thapathali, Pulchowk (three gates) and the new Padma Kanya (`scripts/blender/kanya.py`): closed walls, gates where the map has them, names in Nepali and English over the gate and on the wall, department boards, drives bent clear of every building and joined to the road. Shops and stalls no longer appear inside.
- *Found and fixed by testing:* a gate post on Gongabu's lane, grass poking into the tap court, grass between Thapathali's gate and the road, seven piers in the air at Padma Kanya.
- *Checked:* all 337 tests pass, 15 of them new (`tests/busparks.test.ts`), and `npm run build`. A rider was set down at 11 spots in the new places and stood firm at each, the bottom of the tap court included.
- *Speed,* this Mac, 1440 x 810 Retina, Medium, frame limit lifted: gate 80 fps, Sundhara 83, Pulchowk 76, Gongabu 72, Lagankhel 72 (67 before this work).
- *File sizes:* Pulchowk 5.8 MB (target 2.5), Thapathali 2.5, Dharahara 2.35, Padma Kanya 1.5, telecom tower 0.5, central office 0.2.
- *Estimates:* every bay, counter, shed, lamp and board in the bus parks, and Gongabu's terminal front (no plan was found); Padma Kanya's gate, back blocks and heights; the telecom tower's crown; Dharahara's furniture, planting and the size of its pavilions; the depth of the tap court; wall colours.
- *Map against photos:* the map draws the old Dharahara west of the tower, photos show the glass cone in front, to the east. The photos were followed.
- *Left out:* the Old Bus Park at Ratnapark (closed for the View Tower) and Khulamanch (cleared in 2021); the trolley bus station at Tripureshwor. Buses stay parked: none drives in or out.
- *Not checked:* two players side by side, a slower laptop, a phone.

**Shital Niwas again, three hospitals, two campuses, overhead bridges and real birds** (2026-12-31, your request with two photos): built, committed, waiting for your approval. Photos beside ours: `references/compare/campus/side-by-side.jpg` (photo left, game right).

- *Shital Niwas:* rebuilt after your photos (`scripts/blender/shital.py`): open white porch behind six fluted columns, pink doors, pediment with diamond window, arch bands, shutters, lattice screens, blue lantern roofs, garden, fountain, striped gate towers, scalloped wall and name board.
- *New places:* Teaching Hospital, Norvic, Grande, Thapathali Campus, Pulchowk Campus (`scripts/blender/campus.py`), on their OpenStreetMap outlines; the other mapped buildings on each site are there too, plainer. All five are on the full map to ride to or spawn at (20 landmarks now). 77 ordinary houses on these grounds were taken out of the far city.
- *Overhead bridges:* 34, with 84 stairs you can climb, in four kinds: yellow city ones with adverts, sellers and umbrellas (Ratnapark), concrete Ring Road ones, Babarmahal's steel bow, Maitighar's brown mesh. People walk over them.
- *Birds:* pigeons with real wings that walk, peck, burst up one after another, wheel and land; black kites circle overhead. The old file listed most flocks three times; each is drawn once now.
- *Found and fixed by testing:* two entrance porches and one hospital wing stood across mapped lanes (porches now draw back, the wing has an archway); stair fronts could be seen through; hospital letters were wider than their board.
- *Checked:* all 312 tests pass, 6 of them new (`tests/footbridges.test.ts`); two ran past their time limit while the Mac was busy and passed alone. After the last sign fix only the model and bridge tests were run again. `npm run build` passes.
- *Speed,* this Mac, 1440 x 810 Retina, Medium, frame limit lifted, against the last commit at six spots: 64 to 79 fps standing in the calmer runs, no clear difference from before. The Mac was busy with other programs, so small losses would not show.
- *File sizes:* Pulchowk 4.6 MB (target 2.5), Teaching 2.5, Thapathali 2.3, Shital Niwas 1.9, Norvic 0.8, Grande 0.6.
- *Estimates:* every bridge's width, height and colour, and which carry adverts; the line of Babarmahal's bridge; backs, sides, gates and planting of all six places; Grande's floor count and where its tower stands on its base. Norvic has the front from the published picture of its new building.
- *Left out:* the bridge at Shantinagar (being built in September 2026) and one near Koteshwor with no room for its stairs.
- *Not checked:* two players side by side, a slower laptop, a phone.

**Bhat-Bhateni, the malls and the parliament at New Baneshwor** (2026-12-31, your request): built, committed, waiting for your approval. Real photos beside ours: `references/compare/stores/side-by-side.jpg` (photo left, game right).

- *13 Bhat-Bhateni stores:* each on its own OpenStreetMap outline with its own front, sign, canopy and lit shop windows, trolleys, cash machine, guard, and a compound with painted bays, wall, gate and lamps where there is room.
- *5 malls:* Labim, Eyeplex, Civil, City Square, City Centre, each with its own front.
- *Shopping:* cars and motorbikes turn in from the road, park, their drivers walk in and come out with bags, and they leave; others come on foot. It follows from the game clock, so it is meant to look the same to friends. Open 7:15 to 20:00. They wait for a rider in the way.
- *Parliament:* the convention centre beside Min Bhawan as in your photo: white hall, brown tiered roofs, arches, fountain, 44 flags, lawns, gate, official cars. It burned in September 2025 and had not been rebuilt by March 2026; it is drawn as before the fire. The new parliament at Putali Bagaicha stays.
- *Places:* your table's points are rounded, some up to about 1.3 km off (Boudha's is on the stupa), so the mapped outline of each named branch was used. City Square Mall is on the Ring Road at Samakhusi.
- *Old houses on these spots* are gone near and far (28 buildings, `scripts/store-clears.mjs`). All 18 and the parliament are named on the full map when zoomed in.
- *Found and fixed by testing:* canopy columns, gateposts and lamps stood where vehicles drive at six places; parked customers' cars were drawn in too many pieces.
- *Checked:* a bike ridden in at all 18 gates. All 270 tests pass, 10 of them new (`tests/stores.test.ts`); three ran past their time limit when the suite was run in two halves at once, and passed by themselves. `npm run build` passes.
- *Speed,* Windows laptop with Intel Iris Xe, 1280 x 720, Medium, old and new in turn three times: Boudha's door 42 to 36 fps, Tangal 40 to 35, Maharajgunj 47 to 44. The old version was already under 60 there. The store data is 20 KB.
- *Estimates, not surveyed:* every height and floor count the map does not give, compounds, bays, gates, sides and backs; the outlines of Tokha, Civil Mall and City Square; the fronts of Patan, Satdobato, Tokha, City Centre and City Square, for which no usable outside photo was found; the parliament's sizes.
- *Still different from the photos:* Labim is really lower and wider, with a rounded glass roof; Boudha's yard is walled close to the road and its glass is greener; our parliament's roofs are redder and its trees fewer.
- *Not checked:* two players side by side at a store, and a phone.
- *Seen, and older than this work:* after a jump the bike can drop under the ground for a moment before it is put back, and the physics once crashed while the last commit was loading.

**Roads put in order, wall paintings, signals, traffic, calmer trees** (2026-12-31, your request): built, committed, waiting for your approval.

- *Crossings and paint:* all 779 zebra crossings are settled together, so none overlaps another or lies on another road. Middle and edge lines stop at junctions, crossings and other roads; the yellow line round corners and the yellow posts at turns are gone; yellow edge lines only on the main roads.
- *Dividers:* only where both halves run straight side by side, at least 7 m past the corner of a junction and clear of crossings, 16 m or longer, low at their ends.
- *Traffic lights:* 64 posts at the junctions where OpenStreetMap marks signals (`signals.ts`); traffic waits at red.
- *Traffic:* cars, taxis, vans, buses and motorbikes on the valley's main roads, 27 km/h, keeping left and obeying one-ways (`tours.ts`); at most 8, 13 or 18 near you on Low, Medium, High. About three quarters of the length of the main roads has some.
- *Parking:* no loose bikes on footpaths any more; marked bays with a P sign on wide footpaths, mapped car parks, and yards well off the road. No Parking signs and no parked bikes at New Road, Indrachowk, Khichapokhari, Mahabouddha, Bir Hospital, Durbar Marg, Bagbazar, Putalisadak and Naya Baneshwar.
- *Walls:* planned along a whole side of a road, so each is one run of 12 m or more with end posts, long ones with a gate; mapped walls no longer have holes, and pieces under 8 m are left out.
- *Paintings and hoardings* (`art.ts`, `known.ts`): eight wall pictures and four painted advertisements in Nepali on some bare side walls; hoardings for made-up firms at 19 places the press names.
- *Bumpy roads:* 922 stretches, from the map's own grading plus Sankhu Road, Kapan and Jorpati-Sundarijal; felt through the springs, seen as dust, cracks and patches. No holes or speed breakers.
- *Trees:* pointed, veined leaves without shine, darker inside the crown, moving in gusts of wind; petals and shrubs too.
- *Houses:* power lines with joint boxes, spouts, vents, flower boxes, painted foot bands, marigolds over doors. *Cars and bikes:* wipers, tax stickers, reflectors, spare wheels, garlands, engine guards, clocks, helmets on mirrors.
- *Light:* warmer sun all day, thicker warm haze with distance.
- *Checked:* 281 tests pass, 9 of them new (crossings, signals, traffic, dividers, walls, parking, bumps). 60 fps on this Mac at 1440 x 810 Retina: Medium and High near Jawalakhel, Low and Medium at New Road, standing and riding.
- *Estimates:* which walls are painted and with what, where each hoarding stands and what it shows, the reach of each no-parking area, where bays are, signal timing, how hard each road shakes.
- *Not checked:* which hoardings stand today (the city keeps removing them); road repairs since the map and reports; a slower laptop, a phone; two browsers side by side for the traffic.

**Ground, roads, nature, traffic and people over the whole valley** (2026-12-31, your request with pictures 11 and 12): built, committed, waiting for your approval.

- *Houses:* a scan of all 342,435 found about half with 0.5 m or more of ground above their floor somewhere, about 69,700 with 1 m or more. Every ordinary house now stands on a stone or concrete base with steps to its door (`footing.ts`), near and far.
- *Monuments:* about 540 plinths, steps, columns and walls hung over falling ground; they are carried down to it (`scripts/settle.mjs`, also run by every Blender build).
- *Roads:* sharp kinks (over 20 degrees) from 41,710 to 245; street corners, kerbs and footpaths are rounded (`corners.ts`).
- *Footpaths and barriers:* steel barriers only beside drops, water and sharp bends out of town; railings where a footpath runs beside water.
- *Weathering:* rain runs, damp, moss, cracks, peeling, posters and soot on walls; patches, cracks, oil, tyre marks, manholes and fallen leaves on roads (`decals.ts`). Warm haze parts distant roofs.
- *Nature:* street trees taken out of 17 market areas, Bagbazar among them; greener ground where land is green; soft grass in place of the spiky tufts, and in fewer places; cherry, jacaranda and bougainvillea with fallen petals. Bamboo seen from afar had lost its canes, so its leaves floated: fixed.
- *Traffic:* new cars, taxi, van, bus, painted truck and motorbikes with riders, with a plain copy for the distance.
- *Our bikes:* all 18 have cut tyre tread with lettering, a front number plate, seat seams and strap. *Our riders:* straight hems, boots with laces and soles, seams, zips, dust.
- *People:* walkers keep to footpaths where there are any; bags, glasses, topis and kurtas sit properly; standing people move differently from each other.
- *Checked:* 272 tests pass, among them new ones for houses and monuments on the ground, treeless Bagbazar, barriers and distant plants. 60 fps on this Mac at 1440 x 810 Retina: Low and Medium, standing and riding; High 60 standing, 57 to 60 riding, with one pause of 0.27 s near Shital Niwas. Ride server 385 MB with npm, nobody connected.
- *Estimates:* the 17 treeless areas and their edges, where barriers stand, base heights and finish, all stains, posters and road marks, which trees flower where, vehicle colours.
- *Not checked:* a slower laptop, a phone; the old and new versions were not timed in turn.
- *Still weak:* 245 kinks remain; figures in Swayambhu's small shrines; generic Bhaktapur temples; pale far rivers; a tapped "Spawn there" inside a building shows it hollow.

**The whole valley filled in: buildings, roads, squares, water, crossings** (2026-12-31, your request, from your 10 pictures): built, committed, waiting for your approval.

- *Everywhere in the valley:* footpaths with painted kerbs, trees, fences, planted dividers, zebra crossings, lamps, parked bikes and cars, stalls, benches, police umbrellas; parks, fields, woods, pitches and car parks where OpenStreetMap has them (`land.json`). Fronts with columns, pediments, louvred shutters, air conditioners, stains and peeling plaster, some of glass; shops with goods, awnings and hanging signs. Chosen by place: classic fronts in the old cities, glass on main roads, fields and trees outside.
- *Kalanki underpass:* four lanes in one concrete trough with beams, a covered part under the junction, height bars, railings, lamps. *Gwarko flyover:* 576 m, white parapets, middle barrier, panelled walls, open span with piers, oleanders below.
- *Rani Pokhari:* rebuilt with stepped edges, causeway, white temple, corner shrines, railings, forecourt. *Maitighar:* mandala island and flag. *Clock tower:* added; its exact spot is an estimate.
- *Swayambhu:* the hilltop is level and nothing is sunk any more; new stupa with prayer wheels, gilt shrines and flags.
- *Patan, Bhaktapur, Pashupatinath, Boudhanath:* weathered brick and tiles, sellers, stalls, tridents with offering tables, butter lamps, bollards, flags, people. Boudhanath's eyes are half closed.
- *Rivers:* real channels with walled or earth banks, silty water that always falls, bridges with decks, beams, piers and railings that follow the road.
- *Found and fixed by testing:* roads beside rivers and Kalanki had no solid ground in places (holes to 5.5 m); a pond at Bhaktapur kinked a road; street posts stood on some roads; detail had made busy crossings slower.
- *Checked:* 260 tests pass (6 new in `tests/dress.test.ts`; the road test now also covers banks, bridges and both crossings). Ridden: down into Kalanki, and up onto the Gwarko flyover.
- *Speed:* triangles a frame at Medium are 8 to 10% over the last commit in the three places compared, with more shadows at Baneshwor and Patan. Old and new ran at the same rate in turn, but both were held to 30 fps by a nearly empty battery; 60 fps was measured at two places before the last details went in, not since. Ride server with npm 336 MB (445 before).
- *Estimates, not surveyed:* Kalanki's width, depth and beam spacing; Gwarko's slopes and colours; bridge shapes, river depths, all shop fronts and names, what stands on which footpath, Rani Pokhari's heights, everything set out in the squares.
- *Still weak:* figures in Swayambhu's small shrines are crude; far river water looks pale; Bhaktapur's temples are generic; some junctions show a faint patch in the tarmac.

**Ganga Path, the street from the statue to Basantapur** (2026-12-30, your request, from your clip `references/compare/place-reference.mov`): built, committed, waiting for your approval. Side by side: `references/compare/ganga/side-by-side.png` (their game left, ours right).

- *Buildings:* 12 along the street, each with its own design on its real outline: white corner block, white terrace with columns, red brick with cream window gables, plain cream and grey blocks, old brick houses with struts, a yellow house with green shutters.
- *Shops:* rooms set back into the walls, boards in Nepali and English, awnings, shutters, marigolds, malas and clay pots. All drawn by our own code; shop names are invented.
- *Street:* long narrow stone slabs from wall to wall, iron lamps that light at night, power poles with coiled wire, flower stands.
- *Statue:* a roundabout with painted kerbs, marble steps, a pedestal and a bronze figure.
- *Estimates, not surveyed:* building heights, colours, which shop is where, the island's size and the figure's likeness. Heights and styles follow the clip, so some differ from the height survey.
- *Measured on this Mac, 1440 x 810 Retina, riding the street:* 59 fps at Medium and High, 55 at Low. All 254 tests pass (4 new, `tests/ganga.test.ts`).
- *Still different from the clip:* our light is brighter with softer shade, walls are less stained, and there are no dogs, bicycles or bins here yet.

**One home page, valley only, new look** (2026-12-30, your request): built, committed, waiting for your approval.

- *Home:* the rider and bike setup pages are gone. Two riders, a man and a woman, with sharper skin and cloth; picked on the home page beside the bike, whose picker is unchanged. A Garage holds paint, stickers, rims, tyres, exhaust, parts and gears. A room's lobby is on the home page too.
- *Valley only:* places outside the Kathmandu valley show as locked and journeys stay between 15 valley places. A rider who reaches the edge is put back on the road inside. One switch, `VALLEY_ONLY`, opens the rest again.
- *Start:* on the bike at New Road Gate, at once; no homes. On the map any place or tapped spot offers "Ride there" or "Spawn there".
- *R* puts you straight back on the bike, also on foot or after a fall. Without R the fall plays as before.
- *Getting on:* from either side, front or behind, running the last metres; about 2 to 3.5 seconds with the run. The helmet rests on the tank while you are off.
- *Look:* title and loading page, menus, map, search, minimap, buttons and cards redrawn in one plain style.
- *Fixed on the way:* the bike could drop through the ground when a ride started on a busy computer; the ride now waits for the valley's ground.
- *Checked:* 60 fps standing and riding on this Mac at Medium, 1440 x 810 Retina; 11 landmark spawns on solid ground in 0.7 to 1.6 s; two browsers in one room; one browser in the public world; ride server 477 MB just after starting, nobody connected. All 250 tests passed, one of them (the world build) only when run again by itself: it ran past its 5 seconds while other jobs were running.
- *Not checked:* a night in a valley hotel, a passenger's helmet, a real phone, a slower laptop. A friend's helmet on their tank was not seen clearly.

**Joining the public world** (2026-12-30, your request): fixed, pushed and live on the ride server; waiting for your approval. Live test: 6 riders at once, 3 runs on the new version, all joined in under a second and stayed connected. Players pressed "Public world" and nothing happened: the live server was answering 502 or taking 52 seconds, and the menu said nothing. `npm start` used 621 MB, and the free host is understood to allow 512 MB; its logs were not seen, so that cause is likely, not proven. Now about 390 to 480 MB. Joining shows a message, keeps trying and can be cancelled; a full world opens another; closed tabs free their seat after 20 seconds; everyone starts in a line in Kathmandu; rejoining goes straight back to the road; the Riders panel shows the world's number. Checked with 35 simulated riders and two real browsers.

**Title and home screens** (2026-12-30, your request): built and waiting for your approval. A title screen with pictures of Boudhanath, Basantapur and Swayambhunath from the game, loading progress and "Press any key"; a home screen over a live view of your rider and bike above the Kathmandu valley, where you can change bike and turn the camera; the rider, bike and journey screens in the same style. Measured on a Windows laptop with Intel Iris Xe at 1440 x 810: home screen 60 fps at Low, 29 at Medium, 14 at High. Not tried on a real phone.

**Airport and public buildings** (2026-12-29, your request): Tribhuvan International Airport, Singha Durbar, Federal Parliament, Supreme Court and Shital Niwas are built and waiting for your approval. Details under "Airport and public buildings" below.

Stage E: Pashupatinath is approved. Patan Durbar Square is built and waiting for your approval. Next landmark: Bhaktapur Durbar Square.

**On hold** (2026-12-29, your request) while you give another task. To resume: approve or comment on Patan, then start Bhaktapur.

**Graphics pass** (2026-12-29), from the comparison with the reference shots in `references/compare/`. One step at a time, each waiting for your OK:

| Step | What | Status |
|---|---|---|
| 1 | Valley shadows reach farther (Medium 35 to 70 m, High 60 to 100 m), lower sun, a little less fill light, plain blocks cast shade | Approved and committed. 60 fps on this Mac, Medium and High |
| 2 | Haze in the valley: clear for 35 m, then thickening to at most 45%; stands higher than country mist | Approved and committed. 60 fps on this Mac, Medium and High |
| 3 | Brick less orange and hardly glowing by day, limewash walls with grain and rain stains, pink taken out of the paving. Basantapur only (its model and tiles 15_24, 15_25) | Approved and committed. 60 fps on this Mac, Medium and High |
| 4 | Buildings round Basantapur square: shops, signs, awnings, wares, shutters, balconies, window surrounds, painted plaster among the brick | Approved and committed. Then repainted on your word: mostly painted plaster, about one front in five brick. 60 fps riding on this Mac. Which house has which colour or shop is invented |
| 5 | Those fronts less alike: long ones split into narrow houses, carved dark frames, a long carved window floor, varied floor and window sizes, terraces with rooftop rooms and tanks | Approved and committed. 60 fps riding on this Mac |
| 6 | Basantapur's brick ground: irregular stones replaced by laid brick courses with joints, chips and worn bricks, drawn in code | Approved and committed. 60 fps on this Mac |
| 7 | Basantapur's props: canopy umbrellas, draped tables, brass wares, shawls and baskets, bordered cloths laid in rows, slatted benches, nothing laid under benches | Approved and committed. 60 fps on this Mac |
| 8 | The palace's brick ranges, after references/basantapur/basantapur-36.jpg: long lintels and sills, three arched windows together on top, plank doors, small windows below, calmer brick and roofs, no red fringe; eaves closed underneath | Approved and committed. File 5.6 to 6.8 MB. 60 fps at Medium and High on this Mac |
| 9 | Lighter weathered woodwork with carved bands and posts; glossy balloons with strings; lidded litter drums; stone lamp feet; sellers face their goods; palace walls given a back face | Approved and committed. 60 fps on this Mac. Basantapur file 7.2 MB (target 2.5) |
| 10 | The square's people: varied muted clothes (daura suruwal and kurta among them) and heights, cloth sellers seated on stools, small groups talking | Approved and committed |
| 11 | Brick in patches with repairs and rain runs; roof tiles duller, uneven and mossy (Basantapur only, no change to the model file) | Committed and pushed |
| 12 | Palace brick cornices, projecting middle windows and timber top floors (placing and sizes estimated); duller roofs on the houses within 260 m; people stop the bike or step out of its way; skin tones, caps, topis and shawls; palace lit at night (strength estimated). Basantapur model now 8.3 MB | Committed and pushed |

Checked at dawn, noon, dusk and night on the development Mac at 60 fps. With its processor slowed to a quarter (a stand-in only, not a real mid-range laptop) riding gave 34 to 37 fps, the same as before step 12.

Basantapur comes first: the other monuments and buildings get these colours only after the whole Basantapur section is approved.

## Whole-valley pass (from 2026-12-29)

Your request: finish stage E, give every building in the valley the Basantapur finish (matched to each area), and fix bumps, overlapping roads and drawing faults. Reported one stage at a time. Patan is not changed until you have checked it.

| Stage | What | Status |
|---|---|---|
| 1 | Roads and drawing faults: a dip where highways enter (1.14 to 0.55 m), divided roads no longer overlap (50 places, 3.5 km, down to 16, 0.6 km), road surface no longer dips into crests (about 1% of road length down to 0.1% or less), shop awnings clear the camera, a new test rides every valley road | Approved, committed and pushed |
| 2 | Ordinary buildings across the valley: aged brick, streaked paint and concrete, weathered roofs everywhere, brick courses at each floor in the old towns, duller distant tiles. Monuments unchanged. 60 fps at Medium and High on this Mac | Approved, committed and pushed |
| 2b | Valley ground: trodden earth where streets crowd together, brick paving in the old-town cores, grass only in open country | Committed and pushed |
| 3 | Monuments, and Bhaktapur | Not started (after your check of Patan) |

Seen and not yet fixed: pop-in (a wider full-detail range cost 12 fps on a slowed processor at Medium and was mixed at High, so it was not kept); 111 sharp crests; a saw-toothed paving edge and an eating place on the square at Patan.

## Airport and public buildings (2026-12-29)

| Place | What stands there | File |
|---|---|---|
| Tribhuvan International Airport | Brick terminal with its black canopy, offices, control tower, domestic terminal, hangars, aprons, taxiways, 3.35 km runway, six aircraft of no real airline | 0.96 MB, airfield 0.24 MB |
| Singha Durbar | White palace with columns and courtyards, west gate, pools, ring wall | 1.98 MB |
| Federal Parliament, Putali Bagaicha | Domed building and its blocks, shown finished | 2.99 MB (target 2.5) |
| Supreme Court, Ramshah Path | Main building and wall | 0.56 MB |
| Shital Niwas, Maharajgunj | Red palace, gate, street wall, lawns | 1.08 MB |

All five are named on the minimap and full map and can be picked there for directions.

Checked: `npm run build` passes; every test passes, but the setup of `ride.test.ts` needs more than its 10 s on this laptop when other tests run beside it. Ridden by key through the gates of Singha Durbar and Shital Niwas, into the terminal wall (the bike falls, it does not pass through) and down the runway. Looked at by day at Low, Medium and High and by night at Medium.

Measured, standing, 1100 x 650, on a Windows laptop with Intel Iris Xe graphics: Medium 26 to 39 fps at the new places (12 to 15 at High), below the 60 fps target. In one run each with and without every landmark model: gate 34 to 36 against 41 to 42, airport terminal 39 against 44. A plain street gave 19 against 23.

Estimated: windows, columns, colours, gates, the control tower's height. Shital Niwas is not on the map, so its outline (to about 2 m) is from the height survey. Shown whole, as before the fires of September 2025. Unverified details: `references/README.md`. Not tested: a group ride there, and riding past every wall.

`square.test.ts` now takes 3 s instead of over two minutes: it makes the same check once for each spot instead of once for each road.

## Target

The finish of the clip from yatrakathmandu.com (recorded 2026-12-28), in our own game. Quality is the target: we do not take that site's code, models, artwork, name or screen design. We may use the same openly licensed originals from their own authors, credited in `CREDITS.md`.

What the clip has that we do not:

| In the clip | Ours today |
|---|---|
| The whole city to the horizon | Buildings drawn to 560 m at Medium |
| Snow mountains, layered blue hills, cumulus sky | Done in stage B (below) |
| Large varied stone paving, warm brick, crisp shadows | Smaller, flatter textures, orange cast |
| Stalls, umbrellas, rickshaws, cows, pigeons, bins, bollards, flags, wires | Benches, lamps, parked bikes, pigeons, a few people |
| Temples on tall stepped plinths with statues | Temples built, little around them |
| Floating landmark labels with distance, "found" cards with photos | Minimap names only |
| Opening flight over the city | None |

## References checked

| Reference | Result |
|---|---|
| 3D models (`scripts/asset-list.json`) | 38 of 48 checked are downloadable under CC BY or CC BY-SA. 10 are not (singing bowl, Corinthian pedestal, BlendTek character, two cars, 125cc scooter, Parvati, cow, tempo, kettle): find others or make our own |
| Clothing items (Elvaerwyn, Mindfront, punkduck) and backpacks | Not checked. Our riders already have their own clothes |
| Photographs | 59 of 61 found on Wikimedia Commons under CC BY or CC BY-SA |
| Sounds (Freesound and others) | Not checked |
| Motion capture (CMU, 100STYLE), fonts | Not checked; our walking already has its own tests |
| Building heights: Google Open Buildings 2.5D | Covers Nepal, about 4 m resolution, 1.5 m average error. Only 4.7% of our 342,747 buildings have a mapped height today. Licence confirmed on 2026-12-29: CC BY 4.0 or ODbL, our choice; we use CC BY 4.0 |
| Terrain and map: Tilezen, Sentinel-2, OpenStreetMap | OpenStreetMap already used; Copernicus terrain already used |

## Plan

One stage at a time. Each ends with a ride in the game, screenshots beside the reference from the same spot, frame rate and file size, a list of differences, a commit, and your approval.

| Stage | What | Done when | Status |
|---|---|---|---|
| A | Roads and smoothness | An automated ride along every valley road finds no drops, walls in the road or flickering overlaps; no stutter while streets load | Built, not yet approved |
| B | Sky, light, mountains | Cloud sky, Himalaya to the north, layered hills, colour and shadows matched to the clip | Built, not yet approved |
| C | Basantapur to full finish (the quality bar) | Side by side with the clip: paving, brick, plinths, stalls, rickshaws, animals, people, wires, flags | Built, not yet approved |
| D | Whole-valley skyline | Every building visible from high up, real heights, roof colours, water tanks, rivers, trees; 60 fps at Medium | Approved 2026-12-29 |
| E | Landmarks, one at a time: Dharahara and Tundikhel, Boudha, Swayambhu, Pashupati, Patan, Bhaktapur | Each approved against photos | Dharahara and Tundikhel approved; Boudha, Swayambhu and Pashupati approved; Patan built, waiting for approval |
| F | Kalanki underpass | Both levels rideable, no falling through | Not started |
| G | Streets between: New Road lanes, Tripureshwor to Lalitpur, Ring Road, highways | Each feels distinct and rides cleanly | Not started |
| H | Extras: landmark labels and found cards, opening flight, more sounds | As you choose | Not started |

Must keep working throughout: room codes and group rides, bikes, walking, breaks, repair, day and night, the rest of Nepal.

Limits, stated plainly: ordinary buildings are generated from map outlines, so they look right as a city but are not each house as it really stands. Landmarks are modelled by hand from photos. Heights and carvings stay estimates unless a source gives them.

## Decisions (2026-12-28)

- Sketchfab: your token is in `~/.sketchfab-token` (outside the project, never committed). 38 models are downloaded to `data/raw/models/` (`npm run fetch:models`); none is in the game yet.
- Building heights: you approved Google Open Buildings 2.5D (data only). Confirm the licence version before using it, in stage D.
- Road glitches: you see them mostly at intersections and turns.

## Open questions

1. Which extras from the clip do you want: landmark name labels, "found" cards, the opening flight over the city?

## Stage E5: Patan Durbar Square (2026-12-29)

- The square raised piece by piece from the map: temples with their roof tiers, the palace, rest houses, carved windows, struts, finials; Krishna Mandir with its columns, spire and small pavilions; Chyasin Dewal; the Garuda pillar, the great bell, paving, pigeons. 1.92 MB.
- Fixed in the shared builder: textures on upright walls were smeared into streaks. All models were rebuilt.

From the map: footprints, most heights, roof shapes and colours.

Estimated: missing heights, windows, struts, finials, Krishna Mandir's stone and everything above its third storey, the pillar and bell and where they stand.

Still to do: carving, the gilded palace doorway, the fountains, the palace courtyards' detail.

Frame rate on the development Mac: 60 fps at Medium.

## Stage E4: Pashupatinath (2026-12-29)

- The temple with its two gilded roofs, silver doors, struts and finial; the great gilt bull; 31 buildings of the compound and ghats; 23 white shrines in their rows across the river; six small ones; stone ghats and platforms along the Bagmati; two footbridges you can walk; the wooded hill. 1.64 MB.

From the map: all outlines, the temple's size, angle and roof heights, the shrines' positions and heights, the river, the bridges.

Estimated: colours, windows, other roofs, the bull, the steps and platforms.

On purpose: no cremations. The platforms have stacked wood only.

Still to do: carved woodwork, the western part of the religious ground, smoke. No rule stops bikes here.

Frame rate on the development Mac: 60 fps at Medium.

## Stage E3: Swayambhunath (2026-12-29)

- The stupa on its hill: dome, gilt cube with eyes and crests, thirteen rings, parasol, five gilt shrines, prayer flags; the two white tower temples; a two-roofed temple; the great vajra; 90 carved stone shrines; flagstones; the wooded hill; the stairways with treads you can walk on, rails and painted beasts. Seen from across the city.

From the map: the round base, the spire's 26 m, the tower temples, the hilltop outline, the stairway lines, the grounds. The hill is the surveyed ground.

Estimated: the dome, gilt work, colours, shrines, statues, trees. The two-roofed temple's place is assumed.

Added after your review: a stone wall round the summit and low walls beside the stairs (both estimated), a fourth mapped stairway, shrines in three shapes with niches, and a thicker forest (1,500 trees). The walls are solid, so bikes and walkers reach the summit by the stair openings. The file is now 1.98 MB.

Not seen: the back of the hill. The summit's level terraces are not modelled: the paving follows the slope.

Frame rate on the development Mac: 60 fps at Medium.

## Stage E2: Boudhanath (2026-12-29)

- The stupa: three stepped terraces in their real shapes, drum with 108 niches, whitewashed dome with saffron arcs, the gilt harmika with eyes on four sides, thirteen steps, parasol and pinnacle, lines of prayer flags, stairs, elephants, small stupas, the compound wall with curtained prayer-wheel openings and a gate. Pigeons at the gate. Seen from across the city. 0.54 MB.
- The far city no longer draws plain blocks where a monument stands (Dharahara had one too). `npm run blender` rebuilds it.

From the map: the wall's and terraces' outlines, terrace heights (4, 8, 10.5 m).

Estimated: the dome (31 m) and all above it, coming to about 40 m (36 m is often quoted); colours, flags, niches, openings.

Not seen: the north, east and west sides. Stairs, gate and elephants are put on the south by assumption.

Riders may walk or ride in through the gate. You decided on 2026-12-29 that bikes are allowed inside Boudha, so no rule stops them.

Frame rate on the development Mac: 55 to 60 fps at Medium.

## Stage E1: Dharahara and Tundikhel (2026-12-29)

- Dharahara: the rebuilt white tower with its ring mouldings, round windows, railed gallery with flags, dome and gilt spire, on its platform; the old tower's stump and the walls round it; a paved park with trees and lamps. Seen from across the city. 0.37 MB.
- Tundikhel: the army pavilion's five roofs where the map has them, a low white rail round the three grounds, worn paths, trees round the edges, and the Shahid Gate. 1.24 MB.
- Built by `scripts/blender/parks.py`. No road, home, petrol pump or eating place is built over (`tests/models.test.ts`).

From the map: the tower's 15 m foot and 27 m platform, the stump and its walls, the park, the grounds, the pavilion's five outlines, the memorial's circle.

Estimated from photos: every height and colour. The tower is 84 m (sources say 72 to 84 m; 84 fits a 2021 photo against the mapped foot).

Not seen in any photo, so please send one if you can: the old stump, the park's ground and furniture, the line and gates of the fences, where the trees stand, the two curved walls east of the tower, and the ticket office (left out, as I could not place it).

Differences from the photos: the park is plainer than a real one; the pavilion has no people, chairs or railings behind; the field is flatter and duller; the Shahid Gate is simpler, without the small statues' detail.

Frame rate: 46 to 57 fps on a day when the Mac was heavily loaded by another program, the same at a spot with nothing new. Not yet re-measured on a quiet machine.

## Stage D: what was built (2026-12-29)

- Real building heights from Google Open Buildings 2.5D (2023), for 90.5% of 342,747 buildings. Where people have mapped floors by hand (15,327 buildings), 79% agree within one floor. The rest keep a made-up height.
- `npm run city` (`scripts/build-city.mjs`) writes them to `public/world/valley/h/` and packs every building into `city.bin` (3.4 MB). The first run downloads 4.4 GB into `data/raw/openbuildings`.
- Every building is now drawn to the horizon (`src/world/valley/city.ts`): walls with windows, lit at night; roofs with a low wall, stair head and water tank painted on; the valley floor painted with fields, roads and rivers; trees on the hills and between houses, leafy near the rider.
- Clearer air inside the valley, so the hills and snow show over the city.
- Fixed a freeze that was there before this stage: changing graphics quality during a ride crashed the physics within one to four changes (`src/world/retire.tsx`). 72 changes ran clean afterwards.

Frame rate on the development Mac: 60 fps riding and at street level at Medium and High, 60 from the hills. Low: 60. A test camera 70 m up near Basantapur gave 35 to 55, the same with the far city switched off; a bike cannot get there. Not measured on a mid-range laptop.

Differences from the clip: ours is flatter and more even (plain boxes, one roof each), less hazy-grey, with fewer trees in the city, no roof clutter beyond paint, and rivers as flat ribbons with no banks. Hills are painted and planted, not modelled finer.

Not verified: which hills are wooded is worked out from height and slope, not mapped; far building colours are invented; far roofs are a box round each outline, so L-shaped and courtyard buildings look filled in.

## Stage C: what was built (2026-12-29)

| What | How |
|---|---|
| Market: umbrella stalls, curio mats, vegetable sellers, standing vendors | Code (`src/world/valley/square.ts`) |
| Rickshaws, balloon sellers, bins, boards, wooden posts, prayer flags, wires | Code, same file |
| Guardian lions, Kala Bhairava relief, Ganesh, two small shrines, dog, goats, scooters, vegetables | Nine openly licensed models (`npm run props`, credited in `CREDITS.md`) |
| Carved lattice windows in place of black holes | A painted screen on every palace window |
| Warm orange brick, worn stone paving | `models.ts`, `stone.ts` |
| Walkers keep clear of the bike and the stalls | `Valley.tsx` |

Where each stall, animal, statue and post stands is my estimate from the photos, not surveyed. Things are placed only on open flagstones clear of roads and monuments.

Measured (development Mac): 60 fps at Medium and High at six places. `basantapur.glb` 5.6 MB (target 2.5 MB); props 1.6 MB, fetched only near the square. 148 tests pass. Rode four straight runs: no falls through the ground and no invisible walls seen.

Differences from the clip: its temple plinths are taller and redder with more carving; its paving is greyer and more varied; its people are busier (some sit, some carry things); it has a cow and many more pigeons; labels and cards are stage H. Palace walls away from the sun look dark.

Could not use: the rickshaw model (lost its shape when lightened; built in code instead), the sleeping dog (came with a patch of scanned ground), the sack. No openly licensed cow was downloadable.

## Stage B: what was built (2026-12-29)

| What | How |
|---|---|
| Real skyline all round: valley rim, layered ridges, Himalaya | Worked out from Copernicus GLO-90 elevation (`scripts/build-horizon.mjs`, `npm run horizon`), drawn in the sky (`src/world/sky.ts`); 0.7 MB |
| Heaped clouds lit from the sun's side | New cloud pattern in the sky shader |
| Bluer sky and distance, whiter daylight, sharper shadows, less orange | `DaySky.tsx`, `Valley.tsx`, `Effects.tsx` |
| Made-up peaks hidden inside the valley | They remain for the rest of Nepal |

Not true to life, on purpose: the skyline is seen from 1,600 m (about 300 m above the streets), and peaks beyond 30 to 55 km are drawn up to 1.4 times taller. At true size only a sliver of snow shows over the valley rim. Say if you want the true view (two numbers in `build-horizon.mjs`).

Measured: 60 fps at Medium and High at the places tried (development Mac, standing). 147 tests pass. Not measured on a mid-range laptop.

Differences from the clip: our snow range is a thinner band and clouds are flatter and less rounded; hills are smoother, with no houses or trees on them; the sunlit concrete road looks pale. From the streets, buildings hide most of the skyline. Plain far buildings still look pale and flat (stage D).

Not checked: the skyline does not shift as you ride across the valley; it is one view from the middle.

## Stage A: what was fixed

| Fault | Cause | Fix |
|---|---|---|
| Notches and ragged corners at junctions and turns | Road pieces end square | Junctions and sharp bends rounded off (`far.ts`) |
| Dark lines across junctions | Drains painted over crossing roads | Drains stop at any road's edge |
| Flicker where roads overlap | Each piece a slightly different height and shade | Colour and texture follow from the spot |
| Dark gap along road edges | Road 12 cm above the grass | Sloping dusty shoulder |
| Walls in the road (12,534 buildings, 1,125 by over 1 m) | Map outlines reach into roads | Set back as they load; under 2% left out (`setback.ts`) |
| Poles standing on a crossing road | Only the pole's own road was checked | All roads checked |

Measured: 60 fps at Medium at five junctions (standing). Jumping through 1.5 km of new streets: 2,399 frames, median 16.5 ms, 99th percentile 22.4 ms, one over 50 ms. 146 tests pass.

Not done: no automated ride along every road; the checks are on geometry (junction coverage, walls) and five junctions by eye. Not tested riding through by hand. Flyovers and bridges are still flat.

## Done so far

### Before the valley work (on `main`)

Bike handling and 18 bikes, walking, getting on and off, pillion, crashes, room codes and public rooms, chat and voice, journeys, fuel, repair, hotels, day and night, all 77 districts in one open map, the whole Kathmandu valley's roads and buildings from OpenStreetMap, full map and minimap, graphics presets. See `PLAN.md`.

### Valley work

| Date | What | State | Commit |
|---|---|---|---|
| 2026-12-28 | Step 1: plan and pipeline | Approved | `d870c7d` |
| | Step 2: New Road Gate and its 250 m tile | Approved | `47796c2` |
| | Step 3: New Road and Basantapur, textured | Built | `42a753b` |
| | Basantapur placed again from map outlines and geotagged photos (your three photos) | Built, not yet approved | `02df585`, `2758263` |
| | Reviewed your clip and reference list; wrote this plan | Done | `cc228a3` |
| | Stage A: junctions, turns, road edges, walls in roads | Built, not yet approved | |

Last measured (2026-12-28): 60 fps at Medium on the development Mac, standing still, day and night; 144 tests pass; `basantapur.glb` 5.8 MB (target 2.5 MB). Not yet measured on a mid-range laptop.

Known gaps at Basantapur: small shrines and the round brick structure before Gaddi Baithak, market stalls, props and flags by the temples, fine carving, crowds. Unverified: heights, three of the four palace towers, which wings are white or brick, which way some temples face (`references/README.md`).
| 2026-12-29 | Stage B: real skyline, clouds, daylight and shadow colours | Built, not yet approved | |
| 2026-12-29 | Stage C: market, rickshaws, statues, animals, flags, carved windows, brick and stone at Basantapur | Built, not yet approved | c533816 |
| 2026-12-29 | Stage D: real heights, the whole city to the horizon, trees, quality-change freeze fixed | Approved | 4ef254a |
| 2026-12-29 | Stunts: elephant turn (K), burnout (U), bunny hop (N), stoppie turn; wheelie and stoppie now a real balance of torque and gravity | Built, not yet approved | |
| 2026-12-29 | Tribhuvan International Airport, Singha Durbar, Federal Parliament, Supreme Court, Shital Niwas | Built, not yet approved | |

## Houses update (2026-12-29)

Your prompt: Kathmandu houses that look like Kathmandu houses and not boxes. Monuments are on hold meanwhile.

**Where the boxes came from:** `build.ts` raised every map outline straight up as flat walls with one kind of window and a flat lid; `far.ts` did the same farther off.

| Part | What it does now | State |
|---|---|---|
| Photos | 24 openly licensed photos of ordinary houses and roofs in `references/houses/` | Done |
| Plan of each house (`dwelling.ts`) | Seven kinds; floors that stand out, step back or are cut into; balconies, stair room, tanks, tin and tiled roofs; faces the nearest road; same plan near and far | Done, waiting for your OK |
| Facades (`facade.ts`, `pen.ts`) | Windows and doors set into the wall, sunshades, grills, slab edges, concrete frame on bare brick sides, five kinds of railing, yard walls and gates, meters, pipes, lamps | Done, waiting for your OK |
| Roofs | Stair rooms, black, blue and steel tanks, solar heaters and panels, washing, plants, dishes, antennas, tin sheds, rods for the next floor | Done, waiting for your OK |
| Districts | Newer, growing, busy and old-town areas each have their own mix; shops mostly on main and busy streets | Done, waiting for your OK |
| Old towns | Tiled roofs up to a ridge, carved and latticed windows, clean paving edge; Kirtipur, Thimi and Asan added | Done, waiting for your OK |
| Far houses | The same shapes, sixteen different window bays | Done, waiting for your OK |
| Smooth loading | A square is built over several frames | Done, waiting for your OK |

**Mix in six sample districts (2,949 houses, before flats were made likelier):** family 47%, modern 17%, shops below 19%, flats 2%, older 6%, being built 5%, premium 4%. Flats are far under the 10% asked, because the height survey shows few buildings of four floors or more; making more would mean ignoring real heights.

**Measured (development Mac):** 60 fps standing at Medium. Moving through new streets: 60 fps; with the processor slowed four times, average 39 fps (45 before), worst frame 63 ms (93 before).

**Estimated, not surveyed:** which house is which kind, its colours, balconies and roof things; district edges; the edges of old Kirtipur, Thimi and Asan. The photos do not cover each district you named.

**Not done or still weak:** empty plots are bare earth; the farthest city is still plain blocks; big old-town courtyard houses keep a hollow roof; no doors open; not measured on a mid-range laptop.

## Performance update (2026-12-30)

Your prompt: find what causes the lag by measuring, fix it, keep the looks. Approved and pushed (1441514).

**How it was measured:** the game running on the development MacBook Air (M5, no fan), window 1470 x 830 at Retina sharpness, dev server, old code and new code taken in turn, same spots and clock. Earlier "60 fps" figures were taken in a small, unsharp window and hid the lag. The graphics chip's own time could not be read in this browser, so its share was found by shrinking the picture. The laptop slows down as it warms, so compare numbers only within one row.

**What caused the lag**

| Cause | Fix |
|---|---|
| High drew 4.9 million pixels a frame with full surface shading | High now draws a little over half as many (1.5 a point) with the same models, shadows and effects; the old High is the new **Ultra**, never chosen by itself |
| Shaders checked and prepared in mid-ride | Prepared while the ride loads (`specks` in `Valley.tsx`), checks off |
| A finished street square sent to the graphics card in one frame | Sent in pieces while hidden, then swapped with the plain blocks at once (`arrive`) |
| About 9,400 places worked out every frame, 5,100 of them bones of hidden people | Still things are worked out once, hidden people not at all (`src/world/still.ts`) |
| Every traffic vehicle built from nothing and thrown away | Shapes made once, vehicles reused; 15 draws a bike became 2 or 3 (`vehicles.ts`) |
| Each new engine sound worked out again, and several left running | Made once each; only the nearest vehicle has one |
| Stone lion of 15,600 triangles drawn 34 times, twice over | Far versions of eight scanned props (`npm run props`), used past 18 m |
| Loose triangles and large numbers in street shapes | Shared corners, smaller colours and directions (`pack.ts`) |
| Pots, crates, grills and the like drawn 200 m off | Shrink away between 52 and 70 m; cement balusters go simpler past 26 m (`thin.ts`) |
| Weathering pattern worked out for each pixel | Looked up from a small picture, same pattern (`shading.ts`) |

Also fixed: a faint dark line across the picture when its height was an odd number of pixels.

**Before and after**

| Test | Before | After |
|---|---|---|
| High, riding through Gongabu, two turns each | 36.7 and 35.3 fps; slowest 1%: 11 and 10 fps | 59.1 and 55.0 fps; slowest 1%: 26 and 22 fps |
| Same: draw calls, triangles, data sent | 1,251; 3.8 million; 207 MB | 809; 3.0 million; 123 MB |
| High, Basantapur, standing, no frame limit, first turn | 50.7 fps; 5.8 million triangles | 59.4 fps; 4.3 million |
| High, Thamel, standing, no frame limit, first turn | 51.1 fps | 70.2 fps |
| Medium, riding, processor slowed four times | 36.8 fps; slowest 1%: 9 fps | 49.8 fps; slowest 1%: 13 fps |
| Low, riding, processor slowed four times | not measured | 58 fps |
| Ultra (the old High's sharpness), riding, laptop warm | (35 to 37 fps as High) | 37 fps, limited by the graphics chip |
| Memory after a one and a two minute ride | 657 MB after 14 s | 547 MB, then 546 MB: no growth |

**Already there, kept:** view culling, streaming by square, near, plain and far buildings, compressed models and textures, half-size glow, seeds instead of chance. **Left out on purpose:** hiding what stands behind buildings (Apple's chip already skips hidden pixels, and the rest was not among the biggest costs), baked light (the sun moves through a 24-minute day), flat pictures for trees (few trees in the city, already light ones far off), one shared texture sheet (textures repeat along walls).

**Still slow or unknown:** Ultra needs a stronger chip than this laptop; Medium does not reach 60 with the processor slowed four times; far city blocks and trees are about 600 separate pieces; not measured on a real mid-range laptop; friends riding together was tested by the automatic tests, not timed. One unused picture (`field_nor.webp`, 499 KB) is never downloaded, so it was left.

**Tests:** 223 pass in all; the road test was changed to read shared corners, with the same checks.


## Own character: Sailen (2026-12-31; id `aayush`)

The request: use the character made in Blender from the user's photo in the game, with jumping, turning, every activity, riding, and getting on and off the bike.

- *Rider:* a third face on the home page. The game's one set of poses drives him (`people.ts`), so he walks, runs, jumps, sits, eats, rides all 18 bikes, does the stunts, rides pillion, falls and gets on and off like the others. `node scripts/build-hero.mjs` packs him from `~/Documents/GameCharacter/GameCharacter.blend` (57 MB to 2.8 MB); he blinks, and his jaw no longer follows his neck.
- *Clothes:* his own, riding suit, leather and hoodie. T-shirt, puffer and daura do not sit well over his jacket, so they are not offered (`fits`), and the hem follows his longer jacket (`hem`).
- *Turning on the spot (everyone):* the feet step round instead of sliding (`spin` in `walkingPose`, `spinning` in `walkSim.ts`); friends see it too.
- *Greetings (everyone):* namaste joins the palms, thumbs up closes the fist, wave and follow me hold the hand properly (`shape` in `Pose`).
- *Jump* has a button on screen when on foot.
- *Hands and feet (everyone):* empty hands hang relaxed and close to loose fists at a run (`curl` in `Pose`); toes bend when pushing off and the hips come down as far as the legs need, so feet neither sink into the ground nor float.
- *Blender file:* holds the same movements as the game, 24 of them baked from its poses (`scripts/moves.py` and `moves.json` beside the .blend), as well as Idle.

**Tests:** 315 pass, with new ones for turning (`gait.test.ts`) and for the riders (`riders.test.ts`). Played through in the game: ride, brake, get off, turn, walk, jump, namaste, get on. **Not tested:** two players together on screen, and frame rate; he has several times the triangles of the other riders. The hosted server must be updated before friends see him: the old one shows Dawa instead.


## Lahure 350 (2027-01-01; id `classic350`)

The request: put the Blender bike in the game in place of the Classic 350, and name it Lahure 350.

- *Model:* `node scripts/build-lahure.mjs` packs it to `public/bikes/lahure350.glb` (2 MB, 133,000 triangles; lighter copies take over at 13 m and 42 m). The id stays `classic350`, so saved choices and friends' games still work.
- *Moves:* steering, fork, swinging arm and springs, wheels, side stand, needle, small screen, direction pod, mirrors, lamps.
- *Garage:* paint, rims, tyres, pipes, box and decals fit it; a chosen pipe replaces its own, a chosen decal replaces the tank name.
- *Second seat* is always fitted; the passenger has their own seat height and pegs (`behind` in `bikeMesh.ts`).
- *Rider view:* the meters are life-size, so the speed figures stay on screen for this bike.

Second round, the same day:

- *Heavier:* body, tank, tyres, forks and mudguards are 13% wider, the tank deeper (`BULK` in the Blender `build.py`).
- *Hands (every rider and bike):* fingers now wrap the grip, along the way the bar points, fitted to each rider's palm (`people.ts`).
- *Home page:* both wheels are set on the drawn road, which slopes there (`Showroom.tsx`).
- *Lamps (every bike):* glows belong to the lamps, so they turn with the handlebar (`signals.ts`). The extra lights light up with the headlamp.
- *Garage (every bike):* bar-end mirrors replace the ordinary ones and work (`mirrors.ts`); stickers follow the tank (`sticker.ts`); a detailed top box (`topbox.ts`).
- *Rider view (every bike):* lower and closer, less wide, with the horizon, bars and meters all in the picture.

**Tests:** 436 pass.

## Baap 150 (2027-01-01; id `baap150`)

The request: make the Hero Splendor in the photo, and name it Baap 150. The game had no Splendor, so it is a new, 19th bike.

- *Model:* built by `~/Documents/BikeModels/Baap150/scripts/build.py` to the photo's outlines; packed by `node scripts/build-bikes.mjs baap150` (1.7 MB, 116,000 triangles). No Hero or Splendor marks: GHUMANTE on the tank, Baap 150 on the side panels.
- *Code:* `lahure.ts` became `modelled.ts`, `build-lahure.mjs` became `build-bikes.mjs`; both modelled bikes share them.
- *Meters:* speedometer to 120, a fuel hand that follows the tank, and a small window for odometer and gear, or the next turn.
- *Travel:* the fork stops at 75 mm and the rear at 50 mm, where the tyre would meet the bodywork.
- *Hop test:* it now counts the rise during the step before the speed is read, which the lightest bike showed up.
