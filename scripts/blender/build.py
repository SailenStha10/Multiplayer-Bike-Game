# Builds one area's tile and landmark as .glb files.
#   blender -b -P scripts/blender/build.py -- <area> <output folder>
# Run it through `npm run blender -- <area>`, which also compresses them and writes the manifest.
import importlib, json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common, gate, tile
# A live Blender keeps modules between runs.
for module in (common, gate, tile):
    importlib.reload(module)
from common import AREAS, DATA, GATE, Map, export, tile_rect


def main(area, out):
    world = Map()
    osm = json.load(open(f'{DATA}/{area}.json'))
    i, j = AREAS[area]['tile']
    rect = tile_rect(i, j)
    lods, solid, houses = tile.tile(rect, osm, world)
    export(f'{out}/tiles/{i}_{j}.glb', {**{f'lod{k}': b for k, b in enumerate(lods)}, 'collision': solid})
    builds = {f'lod{k}': gate.gate(k, world.ground, *GATE) for k in (0, 1, 2)}
    builds['collision'] = gate.gate_collision(world.ground, *GATE)
    export(f'{out}/landmarks/{area}.glb', builds)
    print(f'BUILT {area}: {houses} buildings; tile triangles {[b.triangles() for b in lods]}, gate {[builds[f"lod{k}"].triangles() for k in (0, 1, 2)]}')


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    main(args[0], args[1])
