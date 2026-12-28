# Kathmandu Valley Game: Sources and Build Guide

Prepared for Chunari Chunari Group Ride, 28 December 2026

## Recommendation

Use **Claude Code and Blender together**. Claude Code writes the scripts, runs Blender and adds the results to the game. Blender builds the 3D models. You review screenshots and approve each step.

These links give reference photos and map data, **not finished 3D models**. An exact copy of every house isn’t achievable from them. Aim for accurate landmarks and main roads, with realistic generated buildings elsewhere.

## Monument references

| Place | District | Reference link | Watch for |
| --- | --- | --- | --- |
| Basantapur / Kathmandu Durbar Square | Kathmandu | [Commons photos](https://c.enwp.org/wiki/Category:Durbar_Square,_Kathmandu) | Older photos predate post-2015 rebuilding |
| New Road Gate | Kathmandu | [Commons photos](https://commons.wikimedia.org/wiki/Category:New_Road_Gate,_Kathmandu) | Only a few photos |
| New Road | Kathmandu | [Commons photos](https://commons.wikimedia.org/wiki/Category:New_Road,_Kathmandu) | Limited street coverage |
| Dharahara | Kathmandu | [Commons photos](https://commons.wikimedia.org/wiki/Category:Dharahara) | Mixes the old tower and the new one; use the new one |
| Swayambhunath | Kathmandu | [Commons photos](https://commons.wikimedia.org/wiki/Category:Swayambhunath) | Include the hill and stairway |
| Pashupatinath | Kathmandu | [Commons category](https://commons.wikimedia.org/wiki/Category:Pashupatinath_Temple,_Kathmandu) | Include the Bagmati and ghats |
| Boudhanath | Kathmandu | [Commons photos](https://commons.wikimedia.org/wiki/Category:Views_of_Boudhanath) | Include surrounding buildings |
| Tundikhel | Kathmandu | [Commons photos](https://commons.wikimedia.org/wiki/Category:Tundikhel) | Some photos are historical |
| Patan Durbar Square | Lalitpur | [Commons photos](https://commons.wikimedia.org/wiki/Category:Patan_Durbar_Square) | Has temple and detail subfolders |
| Bhaktapur Durbar Square | Bhaktapur | [Commons photos](https://commons.wikimedia.org/wiki/Category:Views_of_Bhaktapur_Durbar_Square) | Check photo dates |
| Changu Narayan | Bhaktapur | [Wikipedia article](https://en.wikipedia.org/wiki/Changu_Narayan) | Extra heritage site |
| Kalanki underpass and Ring Road | Kathmandu | [Ring Road article](<https://en.wikipedia.org/wiki/Ring_Road_(Kathmandu)>) | No dedicated photo folder found; check Mapillary |

This covers the main sites, not every monument in the valley. Ask Claude Code to list the others from OpenStreetMap’s historic and place-of-worship tags.

## Maps, streets and textures

| Need | Source |
| --- | --- |
| Roads and building outlines | [Geofabrik Nepal download](https://download.geofabrik.de/asia/nepal.html) |
| Terrain heights | [Copernicus Data Space](https://dataspace.copernicus.eu/) |
| Street-level views | [Mapillary](https://www.mapillary.com/) and [KartaView](https://kartaview.org/) |
| Textures and skies | [Poly Haven](https://polyhaven.com/) and [ambientCG](https://ambientcg.com/) |
| Newar style background | [Newar architecture](https://en.wikipedia.org/wiki/Newar_architecture) |
| 3D software | [Blender](https://www.blender.org/download/) |

## Building and road style

These are starting points. Check each against photos of the actual street.

- **Old cores:** red brick, dark carved wooden windows, tiled sloping roofs, narrow lanes, courtyards and stone or brick paving.
- **Modern areas:** concrete frames 3 to 6 floors high, mixed paint colours, shutters, balconies, rooftop water tanks and large signboards.
- **Main roads:** asphalt with patches, worn markings, dividers, footpaths, dust, poles and tangled wires.
- **Lanes:** little or no footpath, shopfronts at the road edge, parked motorcycles.

## Licences

- Commons licences differ per image. Record the author, licence and link for each one used.
- OpenStreetMap needs the credit “© OpenStreetMap contributors”.
- Follow each other source’s terms, and don’t copy Google models or imagery.

## Prompt for Claude Code

```
Read this document. Start with New Road Gate and 200 m of road only.
Download openly licensed reference photos into /references/newroad and record
each source in CREDITS.md. Check the dates. List missing views and do not
invent details silently. Build it with Blender scripts, export .glb, add it to
the game, and show screenshots beside the reference photos with frame rate and
file size. Wait for my approval before the next place.
```

## Kalanki underpass analysis

Based on three photos supplied by the game’s creator. The [video](https://www.youtube.com/watch?v=XaAK7mucaa0) (7:20 to 8:30) has **not** been viewed or analysed. Add screenshots from it to fill the gaps.

### Layout (from the top view)

- Two main roads cross in an X shape. One passes underneath; the other crosses at ground level.
- The underpass road has an open ribbed section on each side of the junction, with a solid covered part under the junction itself.
- Surface roads run beside the trench, and zebra crossings mark the junction.

### Inside the underpass

- Dark asphalt with a double solid white centre line and dashed lane lines, two lanes each way.
- Tall pale grey concrete walls, divided by evenly spaced vertical ribs.
- Thick concrete beams span the road, with open sky between them.
- A darker box-shaped covered section at the far end.

### Above and around

- Grey-tan retaining walls, metal railings and short posts along the trench edges.
- Footpaths, bare dusty verges, utility poles, tangled wires and a green road sign.
- Buildings of about 4 to 6 floors with balconies, large signboards and flat or blue metal roofs.
- A large leafy tree on one side, and a dense town rising to green hills behind.
- Motorcycles, buses, small trucks and many pedestrians.

### Still unknown

- Exact width, depth, height, length and beam spacing. Take the route from OpenStreetMap and estimate the rest, marked as estimates.
- Lighting at night, current signs, wall stains and recent changes. The photos may not show today’s condition.

Use these photos as visual reference only. Don’t use them as textures or publish them without permission.
