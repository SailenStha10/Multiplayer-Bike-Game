# Progress: Kathmandu Valley in Chunari Chunari Group Ride

Updated after every piece of work. Newest state first; history at the bottom.

## Now

Waiting for your answers to the questions under "Open questions". Branch `kathmandu-valley`.

## Target

The finish of the clip from yatrakathmandu.com (recorded 2026-12-28), in our own game. Quality is the target: we do not take that site's code, models, artwork, name or screen design. We may use the same openly licensed originals from their own authors, credited in `CREDITS.md`.

What the clip has that we do not:

| In the clip | Ours today |
|---|---|
| The whole city to the horizon | Buildings drawn to 560 m at Medium |
| Snow mountains, layered blue hills, cumulus sky | Bare hills, plain hazy sky |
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
| Building heights: Google Open Buildings 2.5D | Covers Nepal, about 4 m resolution, 1.5 m average error. Only 4.7% of our 342,747 buildings have a mapped height today. Licence version to confirm before use |
| Terrain and map: Tilezen, Sentinel-2, OpenStreetMap | OpenStreetMap already used; Copernicus terrain already used |

## Plan

One stage at a time. Each ends with a ride in the game, screenshots beside the reference from the same spot, frame rate and file size, a list of differences, a commit, and your approval.

| Stage | What | Done when | Status |
|---|---|---|---|
| A | Roads and smoothness | An automated ride along every valley road finds no drops, walls in the road or flickering overlaps; no stutter while streets load | Not started |
| B | Sky, light, mountains | Cloud sky, Himalaya to the north, layered hills, colour and shadows matched to the clip | Not started |
| C | Basantapur to full finish (the quality bar) | Side by side with the clip: paving, brick, plinths, stalls, rickshaws, animals, people, wires, flags | Not started |
| D | Whole-valley skyline | Every building visible from high up, real heights, roof colours, water tanks, rivers, trees; 60 fps at Medium | Not started |
| E | Landmarks, one at a time: Dharahara and Tundikhel, Boudha, Swayambhu, Pashupati, Patan, Bhaktapur | Each approved against photos | Not started |
| F | Kalanki underpass | Both levels rideable, no falling through | Not started |
| G | Streets between: New Road lanes, Tripureshwor to Lalitpur, Ring Road, highways | Each feels distinct and rides cleanly | Not started |
| H | Extras: landmark labels and found cards, opening flight, more sounds | As you choose | Not started |

Must keep working throughout: room codes and group rides, bikes, walking, breaks, repair, day and night, the rest of Nepal.

Limits, stated plainly: ordinary buildings are generated from map outlines, so they look right as a city but are not each house as it really stands. Landmarks are modelled by hand from photos. Heights and carvings stay estimates unless a source gives them.

## Open questions

1. Sketchfab downloads need a free account token. None is set.
2. May we use Google's building-height data? The earlier rule was "no Google models or imagery".
3. Where have you seen glitchy roads?
4. Which extras from the clip do you want?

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
| | Reviewed your clip and reference list; wrote this plan | Done | |

Last measured (2026-12-28): 60 fps at Medium on the development Mac, standing still, day and night; 144 tests pass; `basantapur.glb` 5.8 MB (target 2.5 MB). Not yet measured on a mid-range laptop.

Known gaps at Basantapur: small shrines and the round brick structure before Gaddi Baithak, market stalls, props and flags by the temples, fine carving, crowds. Unverified: heights, three of the four palace towers, which wings are white or brick, which way some temples face (`references/README.md`).
