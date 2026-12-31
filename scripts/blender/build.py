# Builds every tile and landmark as .glb files, and meta.json saying where they belong.
#   blender -b -P scripts/blender/build.py -- <output folder>
# Run it through `npm run blender`, which also compresses them and writes the manifest.
import importlib, json, os, sys
import bpy  # first: outside Blender itself, its other modules exist only after this

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import airfield, airgate, airparts, airport, arena, army, bhaktapur, boudha, boudha_ring, campus, civic, common, dharahara, facade, funpark, gate, ground, kanya, parks, pashupati, patan, royal, shital, swayambhu, telecom, temples, tile
# A live Blender keeps modules between runs.
for module in (common, gate, parks, facade, temples, ground, shital, civic, campus, kanya, telecom, arena, army, funpark, royal, dharahara, airparts, airport, airfield, airgate, boudha, swayambhu, pashupati, patan, temples, tile, bhaktapur, boudha_ring):
    importlib.reload(module)
from common import DATA, GATE, TILES, Build, Map, export, tile_rect

AIRPORT = {name: module for module in (airport, airfield, airgate) for name, *_ in module.SITES}
CAMPUSES = {'thapathali': campus, 'pulchowk': campus, 'padmakanya': kanya, 'teaching': campus, 'norvic': campus, 'grande': campus}
PLACES = {'stadium': arena, 'cricket': arena, 'army': army, 'bhadrakali': army, 'narayanhiti': royal, 'dreams': royal, 'ratnapark': funpark, 'funpark': funpark}
CAMPUSES.update(PLACES)
# Where pigeons gather: x, z in local metres, radius, how many (placed from the 2024 photos, roughly)
FLOCKS = [[-5668, -1606, 6, 70], [-5728, -1592, 7, 60], [-5802, -1537, 5, 40]]


def box(x0, z0, x1, z1):
    return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]


def public_buildings(world, meta, landmark, only=None):
    """The airport and the government's buildings; each entry says which trees and flocks it brings."""
    made = [(name, make, rect, civic.clears(name)) for name, make, rect in civic.SITES] + [(name, make, rect, module.clears(name)) for module in (airport, airfield, airgate) for name, make, rect in module.SITES] + [(name, make, rect, campus.clears(name)) for module in (campus, kanya, telecom) for name, make, rect in module.SITES] + [(name, make, rect, module.clears(name)) for module in (arena, army, funpark, royal) for name, make, rect in module.SITES]
    for name, make, rect, clears in made:
        if only and name not in only:
            continue
        solid, lists = Build(), {'trees': [], 'shrubs': []}
        lods = [make(k, world.ground, solid, None, world, lists) for k in (0, 1, 2)]
        if name != 'airfield':
            lods[0].subdivide(5)
            lods[0].bake(world.ground, rays=8)
        landmark(name, lods, solid, rect, clears)
        meta['landmarks'][-1].update(tall=True, brings=lists, grounds=AIRPORT[name].grounds(name) if name in AIRPORT else PLACES[name].grounds(name) if name in PLACES else campus.grounds(name) if name in campus.BUILDINGS else civic.grounds(name))
        # A walled campus is a world of its own: no street clutter inside, only trees and grass, and
        # nothing at all on its drives.
        if name in CAMPUSES:
            meta['landmarks'][-1].update(campus=PLACES[name].grounds(name) if name in PLACES else campus.grounds(name), clears=clears + CAMPUSES[name].drives(name))
        # Nor do they stand on the airport's forecourt.
        if name in AIRPORT and AIRPORT[name].yards(name):
            meta['landmarks'][-1].update(campus=AIRPORT[name].yards(name))
        for key, items in lists.items():
            meta[key] += items


def dharahara_park(world, data, meta, landmark):
    solid, lists = Build(), {'trees': [], 'shrubs': []}
    lods = [dharahara.dharahara(k, world.ground, solid, data, world, lists) for k in (0, 1, 2)]
    lods[0].subdivide(3.5)
    lods[0].bake(world.ground, rays=8)
    landmark('dharahara', lods, solid, dharahara.RECT, dharahara.clears(data))
    # It is seen from all over the city, so it is drawn from far off (`tall`).
    meta['landmarks'][-1].update(tall=True, brings=lists, grounds=dharahara.clears(data), sweep=dharahara.RECT)
    for key, items in lists.items():
        meta[key] += items


def tundikhel_ground(world, data, meta, landmark):
    solid, lists = Build(), {'trees': []}
    lods = [parks.tundikhel(k, world.ground, solid, data, world, lists) for k in (0, 1, 2)]
    lods[0].subdivide(3.5)
    lods[0].bake(world.ground, rays=8)
    landmark('tundikhel', lods, solid, [-5070, -1750, -4780, -1040], [data['shapes'][str(k)] for k in parks.STANDS] + [data['grounds'][str(parks.MEMORIAL)]])
    meta['landmarks'][-1].update(brings=lists, sweep=[-5070, -1750, -4780, -1040])
    meta['trees'] += lists['trees']


def swayambhu_hill(world, data, meta, landmark):
    solid, lists = Build(), {'flocks': [], 'trees': [], 'shrubs': [], 'lions': []}
    lods = [swayambhu.swayambhu(k, world.ground, solid, data, world, lists) for k in (0, 1, 2)]
    lods[0].subdivide(3.5)
    lods[0].bake(world.ground, rays=8)
    for lod in lods:
        lod.soften(('render', 'stone', 'metal'))
        lod.soften(('paint', 'gilt'), 75)
    landmark('swayambhu', lods, solid, [-7420, -2870, -7060, -2690], swayambhu.clears(data))
    # Its wood reaches past its own square: what stood there before goes when it is built again.
    meta['landmarks'][-1].update(tall=True, lions=lists.pop('lions'), brings=lists, sweep=[-7640, -2980, -7060, -2540])
    for key, items in lists.items():
        meta[key] = meta[key] + items


def boudha_stupa(world, data, meta, landmark, only=None):
    """The stupa within its wall, and the ring of houses round it in four quarters."""
    if not only or 'boudha' in only:
        solid, lists = Build(), {'flocks': [], 'shrubs': []}
        lods = [boudha.boudha(k, world.ground, solid, data, lists) for k in (0, 1, 2)]
        lods[0].subdivide(6)
        lods[0].bake(world.ground, rays=8, floor=0.62)
        ring = data['grounds'][str(56688296)]
        path = boudha_ring.path_ring(boudha.outlines())
        landmark('boudha', lods, solid, [-352, -3536, -238, -3424], [ring])
        # No street poles or wires round the ring.
        meta['landmarks'][-1].update(tall=True, brings=lists, grounds=[boudha_ring.reach_ring(boudha.outlines())])
        meta['paved'] += [ring, path]
        for key, items in lists.items():
            meta[key] = meta[key] + items
    for name in boudha_ring.QUARTERS:
        if only and name not in only:
            continue
        solid, lists = Build(), {'flocks': []}
        lods = [boudha_ring.quarter(name, k, world.ground, solid, data, world, lists) for k in (0, 1, 2)]
        lods[0].subdivide(6)
        lods[0].bake(world.ground, rays=8, floor=0.55)
        landmark(name, lods, solid, boudha_ring.rect(name), boudha_ring.clears(name))
        meta['landmarks'][-1].update(tall=True, brings=lists)
        meta['flocks'] = meta['flocks'] + lists['flocks']


def patan_square(world, data, meta, landmark):
    solid, lists = Build(), {'flocks': [], 'trees': [], 'lions': []}
    lods = [patan.patan(k, world.ground, solid, data, world, lists) for k in (0, 1, 2)]
    lods[0].subdivide(6)
    lods[0].bake(world.ground, rays=8, floor=0.58)
    landmark('patan', lods, solid, [-3994, 1766, -3880, 1928], patan.clears(data))
    lions = lists.pop('lions')
    meta['landmarks'][-1].update(tall=True, brings=lists, lions=lions)
    meta['paved'].append(patan.PAVED)
    for key, items in lists.items():
        meta[key] = meta[key] + items


def bhaktapur_squares(world, meta, landmark, only=None):
    """Durbar Square, and Taumadhi with Nyatapola a little way southeast; each carries its own lions."""
    data = bhaktapur.outlines()
    for name, make, rect, paved in (('bhaktapur', bhaktapur.durbar, [6140, 1912, 6352, 2016], bhaktapur.DURBAR), ('taumadhi', bhaktapur.taumadhi, [6308, 2036, 6368, 2112], bhaktapur.TAUMADHI)):
        if only and name not in only:
            continue
        solid, lists = Build(), {'flocks': [], 'trees': [], 'lions': []}
        lods = [make(k, world.ground, solid, data, world, lists) for k in (0, 1, 2)]
        lods[0].subdivide(6)
        lods[0].bake(world.ground, rays=8, floor=0.58)
        landmark(name, lods, solid, rect, bhaktapur.clears(name))
        lions = lists.pop('lions')
        meta['landmarks'][-1].update(tall=True, brings=lists, lions=lions)
        meta['paved'].append(paved)
        for key, items in lists.items():
            meta[key] = meta[key] + items


def main(out, only=None):
    world = Map()
    data = json.load(open(f'{DATA}/central.json'))
    meta = {'tiles': [], 'landmarks': [], 'newRoad': data['newRoad'], 'paved': [data['square'], tile.PAVED, tile.GANGA], 'trees': [], 'shrubs': [], 'bikes': [], 'flocks': FLOCKS}
    just = 'tiles' in only if only else True
    for i, j in TILES if just else []:
        rect = tile_rect(i, j)
        lods, solid, lists = tile.tile(rect, data, world)
        name = f'tiles/{i}_{j}.glb'
        export(f'{out}/{name}', {**{f'lod{k}': b for k, b in enumerate(lods)}, 'collision': solid})
        meta['tiles'].append({'file': name, 'rect': rect})
        for key, items in lists.items():
            meta[key] += items
        print(f'BUILT {name}: triangles {[b.triangles() for b in lods]}')

    def landmark(name, lods, solid, rect, clears):
        export(f'{out}/landmarks/{name}.glb', {**{f'lod{k}': b for k, b in enumerate(lods)}, 'collision': solid})
        meta['landmarks'].append({'file': f'landmarks/{name}.glb', 'rect': rect, 'clears': clears})
        print(f'BUILT {name}: triangles {[b.triangles() for b in lods]}')

    if only:
        if only != ['tiles']:
            public_buildings(world, meta, landmark, only)
            if 'swayambhu' in only:
                swayambhu_hill(world, data, meta, landmark)
            if 'tundikhel' in only:
                tundikhel_ground(world, data, meta, landmark)
            if any(name.startswith('boudha') for name in only):
                boudha_stupa(world, data, meta, landmark, only)
            if 'dharahara' in only:
                dharahara_park(world, data, meta, landmark)
            if 'patan' in only:
                patan_square(world, data, meta, landmark)
            if 'bhaktapur' in only or 'taumadhi' in only:
                bhaktapur_squares(world, meta, landmark, only)
            # Only the ground these landmarks pave themselves.
            meta['paved'] = meta['paved'][3:]
        json.dump(meta, open(f'{out}/meta.json', 'w'))
        return

    lods = [gate.gate(k, world.ground, *GATE) for k in (0, 1, 2)]
    lods[0].subdivide(0.7)
    lods[0].bake(world.ground)
    landmark('new-road-gate', lods, gate.gate_collision(world.ground, *GATE), [GATE[0] - 6, GATE[1] - 5, GATE[0] + 4, GATE[1] + 18],
             [box(GATE[0] - 6, GATE[1] - 5, GATE[0] + 4, GATE[1] + 18), box(*tile.TEMPLE_GROUND)])

    solid = Build()
    lods = [temples.square(k, world.ground, solid, data['shapes']) for k in (0, 1, 2)]
    lods[0].subdivide(2.6)
    lods[0].bake(world.ground, rays=10)
    lods[1].bake(world.ground, rays=6)
    landmark('basantapur', lods, solid, [-5860, -1710, -5570, -1490], temples.footprints(data['shapes']))

    dharahara_park(world, data, meta, landmark)
    tundikhel_ground(world, data, meta, landmark)
    meta['paved'].append(data['grounds'][str(parks.PARK)])

    boudha_stupa(world, data, meta, landmark)
    swayambhu_hill(world, data, meta, landmark)

    solid, lists = Build(), {'flocks': [], 'trees': []}
    lods = [pashupati.pashupati(k, world.ground, solid, data, world, lists) for k in (0, 1, 2)]
    lods[0].subdivide(3.5)
    lods[0].bake(world.ground, rays=8)
    landmark('pashupati', lods, solid, [-1800, -2380, -1420, -2030], pashupati.clears(data))
    meta['landmarks'][-1]['tall'] = True
    meta['paved'].append(pashupati.compound(data))
    meta['flocks'] = meta['flocks'] + lists['flocks']
    meta['trees'] += lists['trees']

    patan_square(world, data, meta, landmark)
    bhaktapur_squares(world, meta, landmark)

    public_buildings(world, meta, landmark)
    meta['lions'] = list(temples.LIONS.values())
    meta['statues'] = temples.STATUES
    json.dump(meta, open(f'{out}/meta.json', 'w'))


if __name__ == '__main__':
    given = sys.argv[sys.argv.index('--') + 1:]
    main(given[0], given[1].split(',') if len(given) > 1 else None)
    if not bpy.app.binary_path:
        # Everything is written. As a Python package on Windows, Blender crashes on its way out.
        sys.stdout.flush()
        os._exit(0)
