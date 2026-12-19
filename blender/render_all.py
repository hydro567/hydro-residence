import sys, os, json, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
import hydro as H
from bpy_extras.object_utils import world_to_camera_view

Q = os.environ.get('HYDRO_Q', 'final')
CFG = {'preview': dict(hero=(960, 540, 24), mob=(540, 960, 24), pano=(1024, 512, 12), types=['3+1']),
       'final': dict(hero=(2560, 1440, 200), mob=(1080, 1920, 160), pano=(2048, 1024, 28), types=['1+1', '2+1', '3+1', '4+1', '5+1'])}[Q]
OUT = H.OUT
DATA = json.load(open(os.path.join(H.HERE, 'plans.json'), encoding='utf-8'))
T0 = time.time()
def tl(*a): H.log('%.0fs' % (time.time() - T0), *a)

H.clear(); M = H.init_materials()
H.build_tower(M); H.build_env(M, lite=(Q == 'preview'))
sc = bpy.context.scene

def set_world(elev, azim, strength):
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT' and o.data.type == 'SUN': bpy.data.objects.remove(o, do_unlink=True)
    H.world_sky(elev, azim, strength)

# ---------------- kule kahraman görüntüsü
set_world(5.0, 245, .55)
tgt = (0, H.TCY, 52)
hero = H.camera('hero', (38, 150, 9), (0, H.TCY, 47), 30)
mob = H.camera('hero_mob', (30, 160, 8), (0, H.TCY, 48), 22)
proj = {}
for name, cam, (w, h, s) in ((() if os.environ.get('HYDRO_ONLY') == 'pano' else (('hero', hero, CFG['hero']), ('hero_mob', mob, CFG['mob'])))):
    H.render_setup(w, h, s); sc.camera = cam; bpy.context.view_layer.update()
    floors = {}
    for f in range(1, H.NFL + 1):
        z = H.floorZ(f)
        pts = H.squircle(H.TA, H.TB, H.TCY, 72, H.ov_fn, f)
        poly_top = [world_to_camera_view(sc, cam, Vector((x, y, z - .02))) for x, y in pts]
        poly_bot = [world_to_camera_view(sc, cam, Vector((x, y, z + H.FH - .38))) for x, y in pts]
        floors[f] = {'top': [[round(p.x, 4), round(1 - p.y, 4)] for p in poly_top], 'bot': [[round(p.x, 4), round(1 - p.y, 4)] for p in poly_bot]}
    proj[name] = {'w': w, 'h': h, 'floors': floors}
    H.render_to(cam, os.path.join(OUT, name + '.jpg')); tl(name)
if proj: json.dump(proj, open(os.path.join(OUT, 'floors.json'), 'w'))
if os.environ.get('HYDRO_ONLY') == 'hero':
    open(os.path.join(OUT, 'DONE_hero'), 'w').write('ok'); raise SystemExit

# ---------------- daireler: 360° panoramalar
set_world(13, 215, 1.0)
pw, ph, ps = CFG['pano']
manifest = {}
for ti, tip in enumerate(CFG['types']):
    d = DATA[tip]; kat = 27 if d['plan'].get('top') else 14
    skip = [kat] + ([kat + 1] if d['plan'].get('duplex') else [])
    for f, objs in H.TOWER.items():
        for o in objs: o.hide_render = f in skip
    for o in bpy.data.objects:
        if o.name.startswith(('cati', 'tac_')): o.hide_render = bool(d['plan'].get('top'))
    d['plan']['name'] = tip
    apt = H.Apt(d, kat, M).build(d['log'])
    tl('daire kuruldu', tip)
    # odalar (+ balkon)
    rooms = []
    for rm in d['plan']['rooms']:
        n, lv, x0, z0, x1, z1 = rm[:6]
        if not n or (x1 - x0) * (z1 - z0) < 3: continue
        rooms.append([n, lv, x0, z0, x1, z1])
    for b in d['plan']['balcony']:
        rooms.append(['Teras' if len(b) > 4 and b[4] == 'terrace' else 'Balkon', b[0], b[1], -b[3], b[2], 0])
    def spot(r):
        n, lv, x0, z0, x1, z1 = r; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; best = None
        steps = 12
        for i in range(steps + 1):
            for j in range(steps + 1):
                x = x0 + .45 + (x1 - x0 - .9) * i / steps; z = z0 + .45 + (z1 - z0 - .9) * j / steps
                clr = 9
                for q in apt.boxes:
                    if q[0] != lv: continue
                    dx = max(q[1] - x, 0, x - q[3]); dz = max(q[2] - z, 0, z - q[4]); clr = min(clr, math.hypot(dx, dz))
                sc2 = math.hypot(x - cx, z - cz) - 2.0 * min(clr, .6)
                if best is None or sc2 < best[0]: best = (sc2, x, z)
        return best[1], best[2]
    info = []
    for k, r in enumerate(rooms):
        x, z = spot(r); P = apt.P(x, z, 1.5, r[1]); info.append({'name': r[0], 'lv': r[1], 'pos': [round(v, 3) for v in P], 'rect': r[2:], 'img': 'pano/%s_%d.jpg' % (tip.replace('+', '-'), k)})
    # bağlantılar: aynı kotta komşu odalar (geçiş noktası ortak kenarın ortası, kapı varsa kapı)
    def room_at(lv, x, z):
        for k, r in enumerate(rooms):
            if r[1] == lv and r[2] - .01 <= x <= r[4] + .01 and r[3] - .01 <= z <= r[5] + .01: return k
        return None
    links = {}
    ops = []
    for w in d['plan']['walls']:
        for o in w[5]: ops.append((w[0], abs(w[2] - w[4]) < 1e-6, w[2] if abs(w[2] - w[4]) < 1e-6 else w[1], o[0], o[1], o[2]))
    for e in d['plan']['ext']:
        if len(e) > 5 and e[5] == 'facade':
            for sa, sb in e[6]: ops.append((e[0], True, e[2], sa, sb, 'slide'))
    for lv, horiz, c, a, b, ty in ops:
        if ty in ('glass', 'window', 'rail'): continue
        m = (a + b) / 2
        p1 = (m, c - .4) if horiz else (c - .4, m); p2 = (m, c + .4) if horiz else (c + .4, m)
        r1, r2 = room_at(lv, *p1), room_at(lv, *p2)
        if r1 is not None and r2 is not None and r1 != r2:
            P = apt.P(*((m, c) if horiz else (c, m)), 1.3, lv); links[(min(r1, r2), max(r1, r2))] = [round(v, 3) for v in P]
    segs = [(w[0], w[1], w[2], w[3], w[4]) for w in d['plan']['walls']]
    for i in range(len(rooms)):
        for j in range(i + 1, len(rooms)):
            if (i, j) in links: continue
            A, Bq = rooms[i], rooms[j]
            if A[1] != Bq[1]: continue
            for (hz, c) in ((True, None), (False, None)):
                pass
            # ortak kenar
            sh = None
            if abs(A[5] - Bq[3]) < .01 or abs(A[3] - Bq[5]) < .01:
                c = A[5] if abs(A[5] - Bq[3]) < .01 else A[3]; lo, hi = max(A[2], Bq[2]), min(A[4], Bq[4])
                if hi - lo > .8: sh = (True, c, lo, hi)
            if abs(A[4] - Bq[2]) < .01 or abs(A[2] - Bq[4]) < .01:
                c = A[4] if abs(A[4] - Bq[2]) < .01 else A[2]; lo, hi = max(A[3], Bq[3]), min(A[5], Bq[5])
                if hi - lo > .8: sh = (False, c, lo, hi)
            if not sh: continue
            horiz, c, lo, hi = sh; m = (lo + hi) / 2; covered = False
            for (lv, ax, az, bx, bz) in segs:
                if lv != A[1]: continue
                if horiz and abs(az - bz) < 1e-6 and abs(az - c) < .05 and min(ax, bx) - .05 <= m <= max(ax, bx) + .05: covered = True
                if not horiz and abs(ax - bx) < 1e-6 and abs(ax - c) < .05 and min(az, bz) - .05 <= m <= max(az, bz) + .05: covered = True
            if not covered:
                P = apt.P(*((m, c) if horiz else (c, m)), 1.3, A[1]); links[(i, j)] = [round(v, 3) for v in P]
    manifest[tip] = {'kat': kat, 'rooms': info, 'links': [[i, j, p] for (i, j), p in links.items()]}
    json.dump(manifest, open(os.path.join(OUT, 'panos.json'), 'w'), ensure_ascii=False)
    # kalibrasyon işaretleri (yalnız önizlemenin ilk panoraması)
    marks = []
    if Q == 'preview' and ti == 0:
        p0 = Vector(info[0]['pos'])
        for col, dv in (((0, 1, 0), (0, 1, 0)), ((1, 0, 0), (1, 0, 0)), ((0, 0, 1), (0, 0, 1))):
            mk = H.sphere('isaret', .08, H.emission('isaret%s' % str(col), col, 50), *(p0 + Vector(dv) * .6)); marks.append(mk)
    H.render_setup(pw, ph, ps)
    try: sc.view_settings.exposure = .7
    except Exception: pass
    os.makedirs(os.path.join(OUT, 'pano'), exist_ok=True)
    for k, r in enumerate(info):
        cam = H.camera('pano', tuple(r['pos']), None, pano=True)
        H.render_to(cam, os.path.join(OUT, r['img'])); tl('pano', tip, r['name'])
        bpy.data.objects.remove(cam, do_unlink=True)
        if marks:
            for mk in marks: bpy.data.objects.remove(mk, do_unlink=True)
            marks = []
    if Q == 'preview':
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'onizleme.blend'))
    # daireyi kaldır
    for o in list(apt.col.objects): bpy.data.objects.remove(o, do_unlink=True)
    for o in [o for o in bpy.data.objects if o.users_collection and o.users_collection[0] == sc.collection and o.type in ('MESH', 'EMPTY', 'LIGHT') and not o.name.startswith('gunes')]:
        bpy.data.objects.remove(o, do_unlink=True)
tl('bitti')
open(os.path.join(OUT, 'DONE_' + Q), 'w').write('ok')
