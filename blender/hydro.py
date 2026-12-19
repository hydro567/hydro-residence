# Hydro Residence — Blender sahne kütüphanesi (Blender 5.x, Cycles)
# Koordinatlar: X doğu, Y deniz (+Y), Z yukarı. Daire planı (three.js x,z) -> X = x - W/2, Y = -z
import bpy, bmesh, math, random, json, os
from mathutils import Vector, Matrix, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)
RNG = random.Random(7)
FH = 3.3                      # kat yüksekliği
FLOOR1 = 7.0                  # 1. katın döşeme kotu (lobi çift yükseklik)
NFL = 27
TA, TB = 19.0, 14.5           # kule cam hattı yarı eksenleri (squircle)
TCY = -14.5                   # kule merkezi Y (ön cam hattı Y=0)
def floorZ(f): return FLOOR1 + (f - 1) * FH

# ------------------------------------------------------------------ yardımcılar
def log(*a):
    print("[hydro]", *a, flush=True)

def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for c in list(bpy.data.collections): bpy.data.collections.remove(c)
    for blk in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras, bpy.data.curves):
        for x in list(blk):
            try: blk.remove(x)
            except Exception: pass

def coll(name, parent=None):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    p = parent or bpy.context.scene.collection
    if c.name not in [x.name for x in p.children]: p.children.link(c)
    return c

_CUR = [None]
def use(c): _CUR[0] = c
def link(o):
    (_CUR[0] or bpy.context.scene.collection).objects.link(o); return o

def mesh_obj(name, bm, mat=None, smooth=False):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    if mat: me.materials.append(mat)
    return link(o)

def set_in(node, name, val):
    s = node.inputs.get(name)
    if s is not None:
        try: s.default_value = val
        except Exception: pass

# ------------------------------------------------------------------ malzemeler
MATS = {}
def mat_new(name):
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    nt = m.node_tree
    bs = nt.nodes.get("Principled BSDF")
    return m, nt, bs

def pbr(name, color=(.8, .8, .8), rough=.5, metal=0., coat=0., trans=0., ior=1.45, emit=None, estr=0., alpha=1., sheen=0., sss=0., thin=False, spec=.5):
    if name in MATS: return MATS[name]
    m, nt, bs = mat_new(name)
    set_in(bs, "Base Color", (*color, 1)); set_in(bs, "Roughness", rough); set_in(bs, "Metallic", metal)
    set_in(bs, "Coat Weight", coat); set_in(bs, "Transmission Weight", trans); set_in(bs, "IOR", ior)
    set_in(bs, "Sheen Weight", sheen); set_in(bs, "Subsurface Weight", sss); set_in(bs, "Specular IOR Level", spec)
    if thin: set_in(bs, "Thin Wall", True)
    if emit: set_in(bs, "Emission Color", (*emit, 1)); set_in(bs, "Emission Strength", estr)
    if alpha < 1: set_in(bs, "Alpha", alpha)
    MATS[name] = m; return m

def _tex_coord(nt):
    tc = nt.nodes.new("ShaderNodeTexCoord"); return tc

def wood(name, c1, c2, rough=.4, scale=1.0, planks=True, coat=.25):
    """Parke / ahşap: tahta dizisi (brick) + damar (wave/noise)."""
    if name in MATS: return MATS[name]
    m, nt, bs = mat_new(name); N, L = nt.nodes, nt.links
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping")
    L.new(tc.outputs["Object"], mp.inputs["Vector"])
    set_in(mp, "Scale", (scale, scale, scale))
    wave = N.new("ShaderNodeTexWave"); wave.wave_type = 'BANDS'
    try: wave.bands_direction = 'X'
    except Exception: pass
    set_in(wave, "Scale", 6.0); set_in(wave, "Distortion", 7.0); set_in(wave, "Detail", 4.0); set_in(wave, "Detail Scale", 1.5)
    noise = N.new("ShaderNodeTexNoise"); set_in(noise, "Scale", 40.0); set_in(noise, "Detail", 6.0)
    ramp = N.new("ShaderNodeValToRGB"); ramp.color_ramp.elements[0].color = (*c2, 1); ramp.color_ramp.elements[1].color = (*c1, 1)
    mix = N.new("ShaderNodeMix"); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
    if planks:
        mp2 = N.new("ShaderNodeMapping"); L.new(tc.outputs["Object"], mp2.inputs["Vector"])
        brick = N.new("ShaderNodeTexBrick"); set_in(brick, "Scale", 1.0)
        set_in(brick, "Brick Width", 1.6); set_in(brick, "Row Height", .19); set_in(brick, "Mortar Size", .003)
        set_in(brick, "Color1", (1, 1, 1, 1)); set_in(brick, "Color2", (.78, .74, .7, 1)); set_in(brick, "Mortar", (.25, .2, .17, 1))
        brick.offset = .37; brick.squash = 1.0
        L.new(mp2.outputs["Vector"], brick.inputs["Vector"])
        L.new(mp.outputs["Vector"], wave.inputs["Vector"])
        L.new(wave.outputs["Fac"], ramp.inputs["Fac"])
        set_in(mix, "Factor", 1.0)
        L.new(ramp.outputs["Color"], mix.inputs[6]); L.new(brick.outputs["Color"], mix.inputs[7])
        L.new(mix.outputs[2], bs.inputs["Base Color"])
        bump = N.new("ShaderNodeBump"); set_in(bump, "Strength", .25); set_in(bump, "Distance", .002)
        L.new(brick.outputs["Fac"], bump.inputs["Height"]); L.new(bump.outputs["Normal"], bs.inputs["Normal"])
    else:
        L.new(mp.outputs["Vector"], wave.inputs["Vector"]); L.new(wave.outputs["Fac"], ramp.inputs["Fac"])
        L.new(ramp.outputs["Color"], bs.inputs["Base Color"])
    r2 = N.new("ShaderNodeMapRange"); set_in(r2, "To Min", rough - .08); set_in(r2, "To Max", rough + .1)
    L.new(noise.outputs["Fac"], r2.inputs["Value"]); L.new(r2.outputs["Result"], bs.inputs["Roughness"])
    set_in(bs, "Coat Weight", coat); set_in(bs, "Coat Roughness", .15)
    MATS[name] = m; return m

def stone(name, base, vein, rough=.15, scale=.6, vein_amt=.35, tiles=None):
    """Mermer / traverten: dalga + gürültü damar, isteğe bağlı derz."""
    if name in MATS: return MATS[name]
    m, nt, bs = mat_new(name); N, L = nt.nodes, nt.links
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); set_in(mp, "Scale", (scale, scale, scale))
    L.new(tc.outputs["Object"], mp.inputs["Vector"])
    noise = N.new("ShaderNodeTexNoise"); set_in(noise, "Scale", 2.0); set_in(noise, "Detail", 10.0); set_in(noise, "Distortion", 1.5)
    wave = N.new("ShaderNodeTexWave"); set_in(wave, "Scale", 1.5); set_in(wave, "Distortion", 14.0); set_in(wave, "Detail", 8.0)
    L.new(mp.outputs["Vector"], noise.inputs["Vector"]); L.new(noise.outputs["Color"], wave.inputs["Vector"])
    ramp = N.new("ShaderNodeValToRGB"); e = ramp.color_ramp.elements
    e[0].position = .0; e[0].color = (*vein, 1); e[1].position = vein_amt * .25; e[1].color = (*base, 1)
    L.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    col = ramp.outputs["Color"]
    if tiles:
        brick = N.new("ShaderNodeTexBrick"); set_in(brick, "Scale", 1.0)
        set_in(brick, "Brick Width", tiles[0]); set_in(brick, "Row Height", tiles[1]); set_in(brick, "Mortar Size", .0025)
        set_in(brick, "Color1", (1, 1, 1, 1)); set_in(brick, "Color2", (.96, .95, .93, 1)); set_in(brick, "Mortar", (.55, .52, .48, 1)); brick.offset = 0.0
        L.new(tc.outputs["Object"], brick.inputs["Vector"])
        mix = N.new("ShaderNodeMix"); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; set_in(mix, "Factor", 1.0)
        L.new(col, mix.inputs[6]); L.new(brick.outputs["Color"], mix.inputs[7]); col = mix.outputs[2]
    L.new(col, bs.inputs["Base Color"])
    set_in(bs, "Roughness", rough); set_in(bs, "Coat Weight", .15 if rough < .3 else 0)
    MATS[name] = m; return m

def fabric(name, color, rough=.85, scale=180., sheen=.6):
    if name in MATS: return MATS[name]
    m, nt, bs = mat_new(name); N, L = nt.nodes, nt.links
    tc = N.new("ShaderNodeTexCoord")
    n1 = N.new("ShaderNodeTexNoise"); set_in(n1, "Scale", scale); set_in(n1, "Detail", 2.0)
    L.new(tc.outputs["Object"], n1.inputs["Vector"])
    mr = N.new("ShaderNodeMapRange"); set_in(mr, "To Min", .9); set_in(mr, "To Max", 1.05); L.new(n1.outputs["Fac"], mr.inputs["Value"])
    mix = N.new("ShaderNodeMix"); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; set_in(mix, "Factor", 1.0)
    set_in(mix, "A", (*color, 1)); mix.inputs[6].default_value = (*color, 1)
    L.new(mr.outputs["Result"], mix.inputs[7])
    L.new(mix.outputs[2], bs.inputs["Base Color"])
    bump = N.new("ShaderNodeBump"); set_in(bump, "Strength", .15); set_in(bump, "Distance", .001)
    L.new(n1.outputs["Fac"], bump.inputs["Height"]); L.new(bump.outputs["Normal"], bs.inputs["Normal"])
    set_in(bs, "Roughness", rough); set_in(bs, "Sheen Weight", sheen); set_in(bs, "Sheen Tint", (1, 1, 1, 1))
    set_in(bs, "Specular IOR Level", .3)
    MATS[name] = m; return m

def paint(name, color, rough=.82, bump=.04):
    if name in MATS: return MATS[name]
    m, nt, bs = mat_new(name); N, L = nt.nodes, nt.links
    tc = N.new("ShaderNodeTexCoord"); n = N.new("ShaderNodeTexNoise"); set_in(n, "Scale", 90.0); set_in(n, "Detail", 6.0)
    L.new(tc.outputs["Object"], n.inputs["Vector"])
    b = N.new("ShaderNodeBump"); set_in(b, "Strength", bump); set_in(b, "Distance", .0005)
    L.new(n.outputs["Fac"], b.inputs["Height"]); L.new(b.outputs["Normal"], bs.inputs["Normal"])
    set_in(bs, "Base Color", (*color, 1)); set_in(bs, "Roughness", rough); set_in(bs, "Specular IOR Level", .35)
    MATS[name] = m; return m

def emission(name, color, strength):
    if name in MATS: return MATS[name]
    m, nt, bs = mat_new(name)
    set_in(bs, "Base Color", (*color, 1)); set_in(bs, "Emission Color", (*color, 1)); set_in(bs, "Emission Strength", strength)
    MATS[name] = m; return m

def water(name="su", deep=(.02, .12, .16), scale=.04, strength=.25):
    if name in MATS: return MATS[name]
    m, nt, bs = mat_new(name); N, L = nt.nodes, nt.links
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); set_in(mp, "Scale", (scale, scale * 2.5, scale))
    L.new(tc.outputs["Object"], mp.inputs["Vector"])
    n = N.new("ShaderNodeTexNoise"); set_in(n, "Scale", 6.0); set_in(n, "Detail", 12.0); set_in(n, "Roughness", .62)
    L.new(mp.outputs["Vector"], n.inputs["Vector"])
    b = N.new("ShaderNodeBump"); set_in(b, "Strength", strength); set_in(b, "Distance", .5)
    L.new(n.outputs["Fac"], b.inputs["Height"]); L.new(b.outputs["Normal"], bs.inputs["Normal"])
    set_in(bs, "Base Color", (*deep, 1)); set_in(bs, "Roughness", .03); set_in(bs, "IOR", 1.33); set_in(bs, "Specular IOR Level", .5)
    MATS[name] = m; return m

def windows_mat(name, lit=.35, seed=1.0, wall=(.86, .83, .78)):
    """Uzak binalar: yatay cam bantları + dikey bölmeler, bir kısmı sıcak ışıklı."""
    if name in MATS: return MATS[name]
    m, nt, bs = mat_new(name); N, L = nt.nodes, nt.links
    tc = N.new("ShaderNodeTexCoord"); sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sep.inputs[0])
    fz = N.new("ShaderNodeMath"); fz.operation = 'MULTIPLY'; fz.inputs[1].default_value = 1 / 3.3; L.new(sep.outputs[2], fz.inputs[0])
    fr = N.new("ShaderNodeMath"); fr.operation = 'FRACT'; L.new(fz.outputs[0], fr.inputs[0])
    band = N.new("ShaderNodeMath"); band.operation = 'GREATER_THAN'; band.inputs[1].default_value = .32; L.new(fr.outputs[0], band.inputs[0])
    fl = N.new("ShaderNodeMath"); fl.operation = 'FLOOR'; L.new(fz.outputs[0], fl.inputs[0])
    sx = N.new("ShaderNodeMath"); sx.operation = 'ADD'; L.new(sep.outputs[0], sx.inputs[0]); L.new(sep.outputs[1], sx.inputs[1])
    cx = N.new("ShaderNodeMath"); cx.operation = 'MULTIPLY'; cx.inputs[1].default_value = 1 / 4.0; L.new(sx.outputs[0], cx.inputs[0])
    cf = N.new("ShaderNodeMath"); cf.operation = 'FLOOR'; L.new(cx.outputs[0], cf.inputs[0])
    comb = N.new("ShaderNodeCombineXYZ"); L.new(cf.outputs[0], comb.inputs[0]); L.new(fl.outputs[0], comb.inputs[1]); comb.inputs[2].default_value = seed
    wn = N.new("ShaderNodeTexWhiteNoise"); wn.noise_dimensions = '3D'; L.new(comb.outputs[0], wn.inputs["Vector"])
    gt = N.new("ShaderNodeMath"); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 1 - lit; L.new(wn.outputs["Value"], gt.inputs[0])
    on = N.new("ShaderNodeMath"); on.operation = 'MULTIPLY'; L.new(gt.outputs[0], on.inputs[0]); L.new(band.outputs[0], on.inputs[1])
    mixc = N.new("ShaderNodeMix"); mixc.data_type = 'RGBA'; L.new(band.outputs[0], mixc.inputs[0])
    mixc.inputs[6].default_value = (*[c * .78 for c in wall], 1); mixc.inputs[7].default_value = (.3, .33, .37, 1)
    L.new(mixc.outputs[2], bs.inputs["Base Color"])
    mixr = N.new("ShaderNodeMix"); mixr.data_type = 'FLOAT'; L.new(band.outputs[0], mixr.inputs[0])
    mixr.inputs[2].default_value = .8; mixr.inputs[3].default_value = .06; L.new(mixr.outputs[0], bs.inputs["Roughness"])
    set_in(bs, "Emission Color", (1.0, .7, .4, 1))
    es = N.new("ShaderNodeMath"); es.operation = 'MULTIPLY'; es.inputs[1].default_value = 1.4; L.new(on.outputs[0], es.inputs[0])
    L.new(es.outputs[0], bs.inputs["Emission Strength"])
    MATS[name] = m; return m

def init_materials():
    M = {}
    M['wall'] = paint('duvar', (.88, .86, .82))
    M['ceil'] = paint('tavan', (.92, .91, .89), .9, .02)
    M['parke'] = wood('parke', (.62, .42, .26), (.44, .28, .16), .42, 1.0, True, .3)
    M['trav'] = stone('traverten', (.84, .78, .68), (.72, .64, .52), .45, .35, .7, tiles=(1.2, .6))
    M['mermer'] = stone('mermer', (.93, .92, .9), (.55, .55, .56), .12, .45, .5, tiles=(1.2, 1.2))
    M['marble'] = stone('mermer_tezgah', (.95, .94, .92), (.5, .5, .52), .1, .6, .45)
    M['walnut'] = wood('ceviz', (.36, .22, .13), (.2, .11, .06), .38, 2.0, False, .2)
    M['oak'] = wood('mese', (.72, .54, .36), (.52, .36, .22), .45, 2.0, False, .1)
    M['oakLight'] = wood('acik_mese', (.82, .66, .47), (.66, .5, .34), .5, 2.0, False, .05)
    M['deck'] = wood('deck', (.55, .38, .24), (.38, .25, .15), .65, 1.0, True, 0)
    M['brass'] = pbr('pirinc', (.95, .74, .42), .22, 1.0)
    M['black'] = pbr('siyah_metal', (.025, .025, .025), .35, .8)
    M['steel'] = pbr('celik', (.82, .82, .82), .2, 1.0)
    M['chrome'] = pbr('krom', (.95, .95, .95), .05, 1.0)
    M['ceramic'] = pbr('seramik', (.95, .94, .92), .08, 0, coat=.6)
    M['glass'] = pbr('cam', (1, 1, 1), 0.0, 0, trans=1.0, ior=1.45, thin=True)
    M['glassRail'] = pbr('korkuluk_cam', (.9, .97, .97), 0.02, 0, trans=1.0, ior=1.45, thin=True)
    M['mirror'] = pbr('ayna', (.95, .95, .95), .0, 1.0)
    M['tv'] = pbr('tv', (.01, .01, .012), .08, .2, coat=1.0)
    M['bulb'] = emission('ampul', (1.0, .82, .6), 25.0)
    M['led'] = emission('led', (1.0, .8, .55), 8.0)
    M['shade'] = pbr('abajur', (.96, .93, .86), .8, trans=.35, sss=.2, thin=True)
    M['leaf'] = pbr('yaprak', (.13, .26, .09), .45, sss=.25)
    M['olive'] = pbr('zeytin_yaprak', (.32, .38, .26), .5, sss=.2)
    M['bark'] = pbr('kabuk', (.25, .19, .14), .9)
    M['soil'] = pbr('toprak', (.12, .09, .07), 1.0)
    M['potWhite'] = pbr('saksi_beyaz', (.92, .9, .86), .35)
    M['terra'] = pbr('terakota', (.62, .36, .24), .75)
    M['concrete'] = stone('beton', (.66, .64, .6), (.6, .58, .55), .85, .8, .9)
    M['slab'] = paint('doseme', (.92, .91, .88), .6, .02)
    M['white'] = paint('boyali_beyaz', (.93, .92, .9), .35, .01)
    M['frame'] = pbr('dograma', (.08, .08, .085), .4, .6)
    M['book'] = pbr('kitap', (.6, .55, .48), .7)
    M['water'] = water('havuz_suyu', (.05, .35, .42), .3, .05)
    M['poolTile'] = pbr('havuz_karo', (.6, .82, .85), .2)
    for k, c in {'cream': (.86, .82, .74), 'linen': (.82, .78, .7), 'sand': (.74, .64, .5), 'stone': (.62, .58, .52),
                 'taupe': (.5, .44, .38), 'rust': (.58, .28, .16), 'navy': (.1, .14, .24), 'sage': (.48, .54, .44),
                 'white': (.92, .9, .87), 'mustard': (.78, .58, .2), 'blush': (.86, .64, .6), 'mint': (.62, .78, .7),
                 'sky': (.58, .72, .86), 'charcoal': (.16, .16, .17)}.items():
        M['f_' + k] = fabric('kumas_' + k, c)
    M['stars'] = fabric('kumas_yildiz', (.58, .68, .84), .8, 60)
    M['pastel'] = [pbr('pastel%d' % i, c, .6) for i, c in enumerate([(.95, .7, .65), (.62, .82, .74), (.98, .86, .55), (.62, .74, .9), (.82, .7, .9)])]
    M['art'] = [art_mat(i) for i in range(6)]
    M['rug'] = rug_mat('hali', (.8, .75, .67), (.72, .66, .58))
    M['kidRug'] = rug_mat('cocuk_hali', (.9, .7, .6), (.62, .8, .86), rings=True)
    return M

def art_mat(i):
    """Soyut tablo: yumuşak renk alanları."""
    name = 'tablo%d' % i
    if name in MATS: return MATS[name]
    m, nt, bs = mat_new(name); N, L = nt.nodes, nt.links
    pal = [[(.85, .55, .35), (.95, .88, .78), (.3, .25, .2)], [(.42, .5, .44), (.92, .88, .8), (.75, .45, .3)],
           [(.2, .28, .4), (.9, .85, .75), (.85, .65, .4)], [(.88, .8, .7), (.6, .35, .25), (.95, .93, .9)],
           [(.55, .6, .5), (.95, .9, .82), (.2, .2, .22)], [(.9, .6, .5), (.96, .92, .85), (.5, .55, .62)]][i % 6]
    tc = N.new("ShaderNodeTexCoord"); n = N.new("ShaderNodeTexNoise"); set_in(n, "Scale", 1.2 + i * .3); set_in(n, "Detail", 1.0)
    set_in(n, "Distortion", 2.0); L.new(tc.outputs["UV"], n.inputs["Vector"])
    ramp = N.new("ShaderNodeValToRGB"); cr = ramp.color_ramp; cr.interpolation = 'CONSTANT'
    cr.elements[0].color = (*pal[1], 1); cr.elements[1].position = .55; cr.elements[1].color = (*pal[0], 1)
    e = cr.elements.new(.72); e.color = (*pal[2], 1)
    L.new(n.outputs["Fac"], ramp.inputs["Fac"]); L.new(ramp.outputs["Color"], bs.inputs["Base Color"])
    set_in(bs, "Roughness", .85); MATS[name] = m; return m

def rug_mat(name, c1, c2, rings=False):
    if name in MATS: return MATS[name]
    m, nt, bs = mat_new(name); N, L = nt.nodes, nt.links
    tc = N.new("ShaderNodeTexCoord")
    if rings:
        t = N.new("ShaderNodeTexGradient"); t.gradient_type = 'SPHERICAL'; L.new(tc.outputs["Object"], t.inputs["Vector"])
        m2 = N.new("ShaderNodeMath"); m2.operation = 'FRACT'; mu = N.new("ShaderNodeMath"); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 5
        L.new(t.outputs["Fac"], mu.inputs[0]); L.new(mu.outputs[0], m2.inputs[0]); fac = m2.outputs[0]
    else:
        t = N.new("ShaderNodeTexWave"); set_in(t, "Scale", 3.0); set_in(t, "Distortion", 4.0); L.new(tc.outputs["Object"], t.inputs["Vector"]); fac = t.outputs["Fac"]
    ramp = N.new("ShaderNodeValToRGB"); ramp.color_ramp.elements[0].color = (*c1, 1); ramp.color_ramp.elements[1].color = (*c2, 1)
    ramp.color_ramp.elements[0].position = .45; ramp.color_ramp.elements[1].position = .55
    L.new(fac, ramp.inputs["Fac"])
    n = N.new("ShaderNodeTexNoise"); set_in(n, "Scale", 400.0); L.new(tc.outputs["Object"], n.inputs["Vector"])
    b = N.new("ShaderNodeBump"); set_in(b, "Strength", .5); set_in(b, "Distance", .002); L.new(n.outputs["Fac"], b.inputs["Height"]); L.new(b.outputs["Normal"], bs.inputs["Normal"])
    L.new(ramp.outputs["Color"], bs.inputs["Base Color"]); set_in(bs, "Roughness", 1.0); set_in(bs, "Sheen Weight", .8)
    MATS[name] = m; return m

# ------------------------------------------------------------------ geometri temel taşları
def box(name, w, d, h, mat, x=0, y=0, z=0, bevel=0., parent=None, segs=3, soft=False, rot=(0, 0, 0)):
    """Merkezi (x,y) tabanı z olan kutu; bevel ile pahlı, soft ile kabarık minder."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * w, v.co.y * d, v.co.z * h + h / 2))
    o = mesh_obj(name, bm, mat, smooth=soft or bevel > 0)
    o.location = (x, y, z); o.rotation_euler = rot
    if bevel > 0:
        md = o.modifiers.new("bevel", 'BEVEL'); md.width = min(bevel, w / 2.05, d / 2.05, h / 2.05); md.segments = segs
        md.limit_method = 'NONE'
        try: md.harden_normals = False
        except Exception: pass
    if soft:
        sd = o.modifiers.new("soft", 'SUBSURF'); sd.levels = 1; sd.render_levels = 2
    if parent: o.parent = parent
    return o

def cushion(name, w, d, h, mat, x=0, y=0, z=0, parent=None, rot=(0, 0, 0), puff=.45):
    """Kabarık minder/yastık: kutu + yuvarlak pah + yumuşatma, ortası şişkin."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=6, use_grid_fill=True)
    for v in bm.verts:
        u, vv, t = v.co.x * 2, v.co.y * 2, v.co.z * 2          # -1..1
        e = max(abs(u), abs(vv))
        t2 = t * (1 - puff * e ** 2.4)                         # kenarlara doğru incelir
        c = abs(u * vv); s = 1 - .06 * c * c
        v.co = Vector((u * s * w / 2, vv * s * d / 2, t2 * h / 2 + h / 2))
    o = mesh_obj(name, bm, mat, smooth=True); o.location = (x, y, z); o.rotation_euler = rot
    sd = o.modifiers.new("soft", 'SUBSURF'); sd.levels = 1; sd.render_levels = 2
    if parent: o.parent = parent
    return o

def cyl(name, r1, r2, h, mat, x=0, y=0, z=0, seg=32, parent=None, rot=(0, 0, 0), smooth=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h)
    for v in bm.verts: v.co.z += h / 2
    o = mesh_obj(name, bm, mat, smooth=smooth); o.location = (x, y, z); o.rotation_euler = rot
    if smooth:
        try:
            md = o.modifiers.new("ws", 'WEIGHTED_NORMAL')
        except Exception: pass
        for p in o.data.polygons:
            if abs(p.normal.z) > .9: p.use_smooth = False
    if parent: o.parent = parent
    return o

def sphere(name, r, mat, x=0, y=0, z=0, parent=None, scale=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=r)
    o = mesh_obj(name, bm, mat, smooth=True); o.location = (x, y, z); o.scale = scale
    if parent: o.parent = parent
    return o

def rod(name, a, b, r, mat, parent=None, seg=8):
    a, b = Vector(a), Vector(b); d = b - a; L = d.length
    o = cyl(name, r, r, L, mat, seg=seg, smooth=True)
    o.location = a
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    if parent: o.parent = parent
    return o

def empty(name, x, y, z, rz=0, parent=None):
    e = bpy.data.objects.new(name, None); e.location = (x, y, z); e.rotation_euler = (0, 0, rz); link(e)
    if parent: e.parent = parent
    return e

def leaf_mesh(name, leaves, mat, parent=None):
    """leaves: [(merkez Vector, yön Vector, normal Vector, uzunluk, genişlik)] -> tek mesh yaprak kümesi."""
    bm = bmesh.new()
    for c, fw, nrm, L, W in leaves:
        fw = fw.normalized(); side = fw.cross(nrm).normalized(); up = side.cross(fw).normalized()
        pts = []
        prof = [(0, 0), (.18, .32), (.45, .48), (.75, .38), (1, 0), (.75, -.38), (.45, -.48), (.18, -.32)]
        for t, s in prof:
            bend = -.12 * (t ** 2) * L
            p = c + fw * (t * L) + side * (s * W) + up * (bend + abs(s) * W * .25)
            pts.append(bm.verts.new(p))
        cen = bm.verts.new(c + fw * (.45 * L) + up * (-.02 * L))
        for i in range(len(pts)):
            bm.faces.new((cen, pts[i], pts[(i + 1) % len(pts)]))
    o = mesh_obj(name, bm, mat, smooth=True)
    if parent: o.parent = parent
    return o

# ------------------------------------------------------------------ mobilyalar (yerel: genişlik X, derinlik Y, ön +Y)
def legs(g, n, w, d, h, r, mat, inset=.06):
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(n + 'ayak', r, r * .8, h, mat, sx * (w / 2 - inset), sy * (d / 2 - inset), 0, 12, parent=g)

def sofa(g, M, w=2.6, d=.95, mat=None, acc=None):
    mat = mat or M['f_cream']; acc = acc or [M['f_rust'], M['f_stone']]
    box('kaide', w - .1, d - .12, .08, M['black'], 0, 0, 0, .01, g)
    box('govde', w, d, .22, mat, 0, 0, .08, .04, g)
    box('sirt', w, .18, .42, mat, 0, -d / 2 + .09, .3, .06, g)
    for s in (-1, 1): box('kol', .18, d, .38, mat, s * (w / 2 - .09), 0, .3, .07, g)
    n = 3 if w > 2.3 else 2; cw = (w - .36) / n
    for i in range(n):
        x = -w / 2 + .18 + cw * (i + .5)
        cushion('oturak', cw - .01, d - .32, .17, mat, x, .08, .3, g, puff=.35)
        cushion('sirtminder', cw - .02, .2, .5, mat, x, -d / 2 + .3, .45, g, rot=(math.radians(12), 0, 0), puff=.4)
    cushion('yastik', .46, .14, .44, acc[0], -w / 2 + .46, -d / 2 + .46, .46, g, rot=(math.radians(16), 0, math.radians(14)))
    cushion('yastik', .42, .13, .4, acc[1], -w / 2 + .82, -d / 2 + .45, .46, g, rot=(math.radians(15), 0, math.radians(-6)))
    cushion('yastik', .44, .14, .42, acc[1], w / 2 - .5, -d / 2 + .46, .46, g, rot=(math.radians(16), 0, math.radians(-12)))
    box('battaniye', .22, .6, .025, M['f_sand'], w / 2 - .09, .02, .68, .01, g)
    box('battaniye2', .02, .6, .34, M['f_sand'], w / 2 + .005, .02, .34, .01, g)

def lsofa(g, M, w, dl, mat):
    s = empty('kanepe', 0, -(dl / 2 - .475), 0, 0, g); sofa(s, M, w, .95, mat)
    cl = dl - .95; cx = -w / 2 + .475; cy = .475
    box('sezlong', .95, cl, .22, mat, cx, cy, .08, .04, g)
    box('sezlong_kaide', .85, cl - .1, .08, M['black'], cx, cy, 0, .01, g)
    cushion('sezlong_minder', .77, cl, .17, mat, cx + .09, cy, .3, g, puff=.35)
    box('kol', .18, cl, .38, mat, -w / 2 + .09, cy, .3, .07, g)

def armchair(g, M, mat):
    box('govde', .8, .8, .26, mat, 0, 0, .16, .06, g)
    cushion('oturak', .6, .58, .16, mat, 0, .05, .4, g, puff=.35)
    cushion('sirt', .66, .2, .48, mat, 0, -.28, .48, g, rot=(math.radians(12), 0, 0), puff=.4)
    for s in (-1, 1): box('kol', .13, .8, .3, mat, s * .33, 0, .38, .06, g)
    cushion('yastik', .4, .12, .32, M['f_linen'], 0, -.15, .56, g, rot=(math.radians(18), 0, 0))
    legs(g, 'b', .7, .7, .16, .018, M['walnut'])

def coffee_table(g, M, w, d, outdoor=False):
    box('ust', w, d, .05, M['oak'] if outdoor else M['trav'], 0, 0, .37, .02, g)
    box('govde', w * .7, d * .6, .37, M['oak'] if outdoor else M['walnut'], 0, 0, 0, .012, g)
    if not outdoor:
        box('kitap1', .32, .23, .035, M['f_navy'], -w * .22, 0, .42, .004, g)
        box('kitap2', .28, .2, .03, M['f_sand'], -w * .22, 0, .455, .004, g, rot=(0, 0, .15))
        cyl('vazo', .07, .05, .2, M['ceramic'], w * .25, 0, .42, 24, g)
        box('tepsi', .32, .2, .02, M['walnut'], w * .02, -d * .15, .42, .006, g)

def round_table(g, M, r=.5, h=.4):
    cyl('ust', r, r, .04, M['marble'], 0, 0, h - .04, 48, g)
    cyl('ayak', r * .3, r * .48, h - .04, M['brass'], 0, 0, 0, 32, g)

def tv_unit(g, M, w):
    box('dolap', w, .45, .4, M['walnut'], 0, 0, .14, .01, g)
    for i in range(1, 4): box('derz', .006, .01, .36, M['black'], -w / 2 + w * i / 4, .226, .16, 0, g)
    box('tv', 1.65, .035, .95, M['tv'], 0, -.2, .95, .006, g)
    box('tvcerceve', 1.67, .02, .965, M['black'], 0, -.215, .943, .004, g)
    cyl('vazo', .07, .09, .3, M['ceramic'], w * .33, 0, .54, 24, g)
    box('kase', .5, .22, .08, M['ceramic'], -w * .3, 0, .54, .03, g)

def bookshelf(g, M, w, h):
    box('arka', w, .03, h, M['walnut'], 0, -.165, 0, 0, g)
    for s in (-1, 1): box('yan', .035, .36, h, M['walnut'], s * (w / 2 - .018), 0, 0, 0, g)
    n = 5
    cols = [M['f_navy'], M['f_rust'], M['f_sand'], M['f_sage'], M['f_stone'], M['f_cream'], M['book']]
    for i in range(n + 1): box('raf', w, .36, .028, M['walnut'], 0, 0, .04 + i * (h - .1) / n, 0, g)
    for i in range(n):
        x = -w / 2 + .08; z = .068 + i * (h - .1) / n
        while x < w / 2 - .25:
            if RNG.random() < .2:
                x += .12 + RNG.random() * .15
                if RNG.random() < .5: cyl('obje', .05, .06, .18, M['ceramic'], x, 0, z, 16, g)
                x += .14; continue
            bw = .025 + RNG.random() * .03; bh = .2 + RNG.random() * .12
            box('kitap', bw, .2, bh, cols[RNG.randrange(len(cols))], x, -.03, z, .002, g); x += bw + .003

def floor_lamp(g, M):
    cyl('taban', .16, .18, .04, M['marble'], 0, 0, 0, 32, g)
    cyl('dikme', .012, .012, 1.62, M['brass'], 0, 0, .04, 8, g)
    pts = [(math.sin(t) * .55 - .0, 0, 1.66 + math.cos(t) * .0 + math.sin(t) * .0) for t in []]
    for i in range(10):
        a0, a1 = math.pi * i / 10, math.pi * (i + 1) / 10
        rod('kol', (.55 - .55 * math.cos(a0), 0, 1.66 + .55 * math.sin(a0) * .6), (.55 - .55 * math.cos(a1), 0, 1.66 + .55 * math.sin(a1) * .6), .012, M['brass'], g)
    sh = cyl('sapka', .22, .07, .2, M['shade'], 1.1, 0, 1.45, 32, g)
    sphere('ampul', .05, M['bulb'], 1.1, 0, 1.5, g)

def pot(g, M, r, h, mat):
    cyl('saksi', r, r * .78, h, mat, 0, 0, 0, 32, g, rot=(math.pi, 0, 0)) if False else None
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=r * .78, radius2=r, depth=h)
    for v in bm.verts: v.co.z += h / 2
    o = mesh_obj('saksi', bm, mat, smooth=True); o.parent = g
    md = o.modifiers.new('b', 'BEVEL'); md.width = .01; md.segments = 2
    cyl('toprak', r * .95, r * .95, .02, M['soil'], 0, 0, h - .04, 24, g)

def plant(g, M, h=1.6, mat=None):
    ph = .42; pot(g, M, .22, ph, mat or M['potWhite'])
    rod('govde', (0, 0, ph), (0.02, 0, h * .8), .02, M['bark'], g)
    leaves = []; n = int(34 + h * 14)
    for i in range(n):
        t = .25 + .75 * i / n; z = ph + (h - ph) * t; a = i * 2.39; r = .05 + .22 * math.sin(t * math.pi) * (.6 + RNG.random() * .5)
        c = Vector((math.cos(a) * r, math.sin(a) * r, z))
        fw = Vector((math.cos(a), math.sin(a), .35 + RNG.random() * .5))
        L = .2 + RNG.random() * .1
        leaves.append((c, fw, Vector((0, 0, 1)), L, L * .42))
    leaf_mesh('yapraklar', leaves, M['leaf'], g)

def tree(g, M, h=3.0, outdoor=False):
    if outdoor: box('saksi', .8, .8, .55, M['concrete'], 0, 0, 0, .03, g)
    else: pot(g, M, .38, .55, M['terra'])
    p = Vector((0, 0, .5)); pts = [p.copy()]
    for i in range(5):
        p = p + Vector(((RNG.random() - .5) * .14, (RNG.random() - .5) * .14, h * .12)); pts.append(p.copy())
    for i in range(len(pts) - 1): rod('govde', pts[i], pts[i + 1], .055 - i * .006, M['bark'], g)
    leaves = []
    for k in range(5):
        cc = pts[-1] + Vector(((RNG.random() - .5) * .7, (RNG.random() - .5) * .7, (RNG.random() - .2) * h * .3))
        rod('dal', pts[-2], cc, .02, M['bark'], g)
        for i in range(70):
            a = RNG.random() * 6.28; r = RNG.random() * .35
            c = cc + Vector((math.cos(a) * r, math.sin(a) * r, (RNG.random() - .5) * .45))
            fw = Vector((math.cos(a), math.sin(a), RNG.random() - .3))
            leaves.append((c, fw, Vector((0, 0, 1)), .1 + RNG.random() * .05, .025))
    leaf_mesh('yapraklar', leaves, M['olive'], g)

def kitchen_run(g, M, ln):
    fr = .9; L = ln - fr; x0 = -ln / 2
    box('alt_dolap', L, .6, .78, M['walnut'], x0 + L / 2, -.01, .1, .004, g)
    box('baza', L, .54, .1, M['black'], x0 + L / 2, -.04, 0, 0, g)
    box('tezgah', L + .02, .66, .04, M['marble'], x0 + L / 2, 0, .88, .006, g)
    nd = max(2, round(L / .6))
    for i in range(1, nd): box('derz', .004, .01, .74, M['black'], x0 + L * i / nd, .301, .12, 0, g)
    for i in range(nd): box('kulp', .16, .02, .012, M['brass'], x0 + L * (i + .5) / nd, .31, .8, .004, g)
    box('arka', L, .02, .62, M['marble'], x0 + L / 2, -.32, .92, 0, g)
    box('ust_dolap', L, .36, .66, M['walnut'], x0 + L / 2, -.15, 1.57, .004, g)
    for i in range(1, nd): box('derz', .004, .01, .62, M['black'], x0 + L * i / nd, .031, 1.59, 0, g)
    box('led', L - .02, .3, .01, M['led'], x0 + L / 2, -.14, 1.555, 0, g)
    sx, cx = x0 + L * .28, x0 + L * .72
    box('eviye', .6, .42, .02, M['steel'], sx, .02, .905, .004, g)
    box('eviye_ic', .54, .36, .05, M['black'], sx, .02, .87, 0, g)
    rod('batarya', (sx, -.2, .92), (sx, -.2, 1.22), .015, M['brass'], g)
    rod('batarya2', (sx, -.2, 1.22), (sx, -.02, 1.17), .013, M['brass'], g)
    box('ocak', .78, .52, .008, M['tv'], cx, .02, .92, .003, g)
    for ox, oy in ((-.18, .12), (.18, .12), (-.18, -.1), (.18, -.1)):
        cyl('halka', .075, .075, .002, M['steel'], cx + ox, .02 + oy, .928, 32, g)
    box('firin', .6, .01, .5, M['tv'], cx, .305, .25, .004, g)
    box('firin_kulp', .5, .02, .015, M['steel'], cx, .32, .72, .004, g)
    box('tahta', .42, .28, .02, M['oak'], x0 + L * .5, -.12, .9, .01, g)
    box('kahve_mak', .2, .26, .32, M['black'], x0 + L * .9, -.12, .9, .02, g)
    cyl('kavanoz', .06, .05, .2, M['ceramic'], x0 + L * .06, -.18, .9, 20, g)
    box('buzdolabi', fr, .66, 2.4, M['walnut'], ln / 2 - fr / 2, 0, 0, .004, g)
    box('derz', .005, .01, 2.3, M['black'], ln / 2 - fr / 2, .331, .05, 0, g)
    for s in (-1, 1): box('kulp', .015, .025, .9, M['brass'], ln / 2 - fr / 2 + s * .04, .345, .7, .004, g)

def stool(g, M, x, y):
    s = empty('tabure', x, y, 0, 0, g)
    cyl('oturak', .19, .17, .06, M['f_sand'], 0, 0, .67, 24, s)
    cyl('ayak', .015, .015, .67, M['brass'], 0, 0, 0, 8, s)
    cyl('taban', .18, .2, .02, M['brass'], 0, 0, 0, 24, s)

def island(g, M, w, d, n=3):
    box('ada', w - .1, d - .1, .86, M['walnut'], 0, 0, 0, .004, g)
    box('ust', w + .02, d + .02, .05, M['marble'], 0, 0, .86, .01, g)
    for s in (-1, 1): box('yan', .05, d + .02, .9, M['marble'], s * (w / 2 - .015), 0, 0, .005, g)
    for i in range(n): stool(g, M, -w / 2 + w * (i + .5) / n, d / 2 + .38)
    cyl('kase', .14, .1, .1, M['ceramic'], w * .3, -.1, .91, 32, g)
    cols = [(.95, .69, .2), (.85, .33, .18), (.62, .74, .35), (.95, .69, .2)]
    for i in range(4): sphere('meyve', .04, pbr('meyve%d' % i, cols[i], .45), w * .3 + math.cos(i * 1.6) * .05, -.1 + math.sin(i * 1.6) * .05, 1.0 + (.04 if i == 3 else 0), g)

def chair(g, M, x, y, rz, mat):
    c = empty('sandalye', x, y, 0, rz, g)
    cushion('oturak', .46, .46, .07, mat, 0, 0, .45, c, puff=.25)
    cushion('sirt', .44, .06, .42, mat, 0, -.21, .52, c, rot=(math.radians(8), 0, 0), puff=.25)
    for sx in (-1, 1):
        for sy in (-1, 1): rod('ayak', (sx * .19, sy * .19, 0), (sx * .2, sy * .2, .46), .014, M['walnut'], c)

def dining(g, M, w, d, n, outdoor=False):
    box('ust', w, d, .045, M['oak'] if outdoor else M['walnut'], 0, 0, .73, .02, g)
    for s in (-1, 1): box('ayak', .07, d * .7, .72, M['black'] if outdoor else M['walnut'], s * (w / 2 - .25), 0, 0, .01, g)
    per = min(n, 6) // 2
    for i in range(per):
        x = -w / 2 + w * (i + .5) / per
        chair(g, M, x, d / 2 + .3, math.pi, M['f_white'] if outdoor else M['f_sand'])
        chair(g, M, x, -d / 2 - .3, 0, M['f_white'] if outdoor else M['f_sand'])
    if n >= 8:
        for s in (-1, 1): chair(g, M, s * (w / 2 + .32), 0, -s * math.pi / 2, M['f_taupe'])
    if not outdoor:
        box('runner', w * .5, .32, .004, M['f_linen'], 0, 0, .775, .001, g)
        cyl('vazo', .1, .07, .26, M['ceramic'], 0, 0, .78, 24, g)
        e = empty('dal', 0, 0, .9, 0, g); lv = []
        for i in range(16):
            a = i * 2.4; lv.append((Vector((math.cos(a) * .03, math.sin(a) * .03, .05 + i * .01)), Vector((math.cos(a), math.sin(a), 1.2)), Vector((0, 0, 1)), .12, .03))
        leaf_mesh('yaprak', lv, M['olive'], e)
        for s in (-1, 1):
            cyl('mumluk', .035, .04, .08, M['brass'], s * w * .3, 0, .775, 16, g); cyl('mum', .012, .012, .2, M['white'], s * w * .3, 0, .855, 12, g)

def bed(g, M, w=1.6, ln=2.1, duvet=None, throw=None):
    duvet = duvet or M['f_linen']; throw = throw or M['f_sand']
    yc = .06  # yatak merkezi ön tarafa kaymış (başlık arkada, -Y)
    box('baza', w + .12, ln + .04, .3, M['f_taupe'], 0, yc, .05, .03, g)
    cushion('yatak', w, ln - .06, .24, M['f_white'], 0, yc, .33, g, puff=.12)
    dl = ln * .74; dy = yc + ln / 2 - dl / 2 + .02
    cushion('nevresim', w + .16, dl, .1, duvet, 0, dy, .52, g, puff=.25)
    for s in (-1, 1): box('sarkan', .03, dl - .04, .32, duvet, s * (w / 2 + .075), dy, .26, .012, g)
    box('sarkan_on', w + .14, .03, .32, duvet, 0, dy + dl / 2 - .01, .26, .012, g)
    cushion('ortu', w + .2, .5, .04, throw, 0, yc + ln / 2 - .38, .6, g, puff=.2)
    np = 2 if w > 1.3 else 1
    for i in range(np):
        x = 0 if np == 1 else (i - .5) * (w / 2 + .02)
        pw = .78 if np == 1 else w / 2 - .08
        cushion('yastik_dik', pw, .17, .6, M['f_stone'], x, yc - ln / 2 + .2, .5, g, rot=(math.radians(14), 0, 0), puff=.55)
        cushion('yastik', pw - .04, .48, .16, M['f_white'], x, yc - ln / 2 + .5, .55, g, rot=(math.radians(-18), 0, 0), puff=.55)
    cushion('kirlent', .46, .14, .3, throw, 0, yc - ln / 2 + .72, .58, g, rot=(math.radians(30), 0, 0), puff=.5)
    hw = w + .7; nc = round(hw / .15)
    box('baslik', hw, .06, 1.3, M['walnut'], 0, -ln / 2 - .02, .05, .01, g)
    for i in range(nc): cushion('kapitone', hw / nc - .01, .08, 1.18, M['f_stone'], -hw / 2 + hw * (i + .5) / nc, -ln / 2 + .03, .12, g, puff=.3)
    for s in (-1, 1):
        x = s * (w / 2 + .27)
        box('komodin', .45, .4, .38, M['walnut'], x, -ln / 2 + .24, .13, .01, g)
        box('cekmece', .41, .01, .004, M['black'], x, -ln / 2 + .441, .36, 0, g)
        cyl('abajur_ayak', .065, .085, .26, M['ceramic'], x, -ln / 2 + .26, .51, 24, g)
        cyl('abajur', .19, .15, .22, M['shade'], x, -ln / 2 + .26, .77, 32, g)
        sphere('ampul', .035, M['bulb'], x, -ln / 2 + .26, .86, g)
        box('kitap', .16, .22, .03, M['book'], x + s * .08, -ln / 2 + .2, .51, .004, g)

def bench(g, M, w):
    cushion('minder', w, .45, .14, M['f_sand'], 0, 0, .3, g, puff=.25)
    for s in (-1, 1): box('ayak', .05, .4, .3, M['walnut'], s * (w / 2 - .08), 0, 0, .008, g)

def wardrobe(g, M, w):
    box('dolap', w, .62, 2.5, M['walnut'], 0, 0, 0, .004, g)
    n = max(2, round(w / .6))
    for i in range(1, n): box('derz', .004, .01, 2.42, M['black'], -w / 2 + w * i / n, .311, .04, 0, g)
    for i in range(n):
        x = -w / 2 + w * (i + .5) / n + (1 if i % 2 == 0 else -1) * (w / n / 2 - .06)
        box('kulp', .014, .025, .5, M['brass'], x, .325, .9, .004, g)

def desk(g, M, w, chair_mat):
    box('ust', w, .6, .035, M['walnut'], 0, 0, .73, .008, g)
    box('cekmece', w * .45, .5, .14, M['walnut'], w * .27, 0, .59, .006, g)
    for s in (-1, 1): box('ayak', .035, .55, .73, M['walnut'], s * (w / 2 - .02), 0, 0, .004, g)
    cyl('lamba_taban', .07, .09, .02, M['brass'], -w * .36, -.14, .765, 24, g)
    rod('lamba', (-w * .36, -.14, .78), (-w * .36, -.1, 1.15), .008, M['brass'], g)
    cyl('lamba_sapka', .1, .13, .14, M['shade'], -w * .36, -.1, 1.1, 24, g)
    box('laptop', .34, .23, .015, M['steel'], 0, .02, .765, .005, g, rot=(0, 0, .1))
    box('defter', .2, .27, .03, M['f_rust'], w * .3, -.1, .765, .004, g)
    chair(g, M, 0, .55, math.pi, chair_mat)

def console(g, M, w):
    box('ust', w, .36, .04, M['walnut'], 0, 0, .8, .01, g)
    for s in (-1, 1): box('ayak', .04, .3, .8, M['brass'], s * (w / 2 - .04), 0, 0, .005, g)
    cyl('vazo', .08, .05, .34, M['ceramic'], w * .25, 0, .84, 24, g)
    e = empty('dal', w * .25, 0, 1.15, 0, g); lv = []
    for i in range(14):
        a = i * 2.4; lv.append((Vector((math.cos(a) * .02, math.sin(a) * .02, i * .015)), Vector((math.cos(a), math.sin(a), 1.4)), Vector((0, 0, 1)), .14, .035))
    leaf_mesh('yaprak', lv, M['olive'], e)
    box('kase', .26, .2, .05, M['f_sand'], -w * .2, 0, .84, .008, g)

def vanity(g, M, w):
    box('dolap', w, .5, .42, M['walnut'], 0, 0, .41, .008, g)
    box('ust', w + .02, .52, .04, M['marble'], 0, 0, .83, .006, g)
    n = 2 if w > 1.5 else 1
    for i in range(n):
        x = 0 if n == 1 else (i - .5) * w * .5
        cyl('lavabo', .2, .14, .13, M['ceramic'], x, .02, .87, 40, g)
        cyl('lavabo_ic', .17, .12, .012, pbr('lavabo_ic', (.86, .85, .82), .2), x, .02, .99, 40, g)
        rod('batarya', (x, -.2, .87), (x, -.2, 1.1), .012, M['brass'], g)
        rod('batarya2', (x, -.2, 1.1), (x, -.08, 1.08), .011, M['brass'], g)
        mw = min(.8, w / n - .15)
        cyl('ayna', mw / 2, mw / 2, .02, M['mirror'], x, -.235, 1.62, 64, g, rot=(math.pi / 2, 0, 0))
        bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=False, segments=64, radius=mw / 2 + .012)
        o = mesh_obj('ayna_cerceve', bm, M['brass']); o.location = (x, -.22, 1.62); o.rotation_euler = (math.pi / 2, 0, 0); o.parent = g
        sk = o.modifiers.new('k', 'SKIN') if False else None
        md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = .02
    box('havlu', .2, .12, .1, M['f_white'], -w / 2 + .18, -.1, .85, .02, g)
    cyl('sabunluk', .035, .035, .16, M['ceramic'], w / 2 - .12, -.12, .85, 16, g)

def bathtub(g, M):
    o = box('kuvet', 1.75, .82, .58, M['ceramic'], 0, 0, 0, .2, g, segs=5)
    inner = box('kuvet_ic', 1.55, .62, .6, M['ceramic'], 0, 0, .1, .18, None, segs=4); inner.hide_render = True; inner.hide_viewport = True
    bo = o.modifiers.new('oyuk', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = inner
    try: bo.solver = 'EXACT'
    except Exception: pass
    o.modifiers.move(len(o.modifiers) - 1, 0)
    box('su', 1.5, .58, .02, M['water'], 0, 0, .44, .1, g)
    rod('batarya', (-.95, 0, 0), (-.95, 0, .95), .015, M['brass'], g)
    rod('batarya2', (-.95, 0, .95), (-.8, 0, .95), .013, M['brass'], g)
    box('havlu', .5, .22, .02, M['f_white'], .3, -.24, .58, .01, g)

def shower(g, M, w, d):
    box('tekne', w, d, .04, M['trav'], 0, 0, 0, .005, g)
    box('cam', w * .62, .01, 2.0, M['glass'], w * .19, d / 2 - .02, .05, 0, g)
    for x in (-w * .12, w / 2 - .01): box('profil', .02, .03, 2.0, M['brass'], x, d / 2 - .02, .05, .004, g)
    box('ust_profil', w * .62, .03, .025, M['brass'], w * .19, d / 2 - .02, 2.04, .004, g)
    rod('kol', (0, -d / 2 + .02, 2.15), (0, -d / 2 + .35, 2.15), .012, M['brass'], g)
    cyl('basik', .13, .13, .015, M['brass'], 0, -d / 2 + .36, 2.12, 32, g)
    box('panel', .35, .006, .7, M['trav'], 0, -d / 2 + .006, .75, 0, g)
    box('gider', .1, .1, .006, M['steel'], 0, 0, .04, .002, g)

def toilet(g, M):
    box('govde', .38, .52, .3, M['ceramic'], 0, .02, .27, .14, g)
    cyl('ayak', .13, .16, .27, M['ceramic'], 0, .04, 0, 32, g)
    box('kapak', .36, .48, .04, M['ceramic'], 0, .03, .57, .1, g)
    box('rezervuar', .36, .17, .42, M['ceramic'], 0, -.19, .59, .05, g)
    cyl('dugme', .025, .025, .012, M['brass'], 0, -.19, 1.01, 16, g)

def bistro(g, M):
    cyl('ust', .36, .36, .03, M['marble'], 0, 0, .72, 40, g); cyl('ayak', .025, .025, .72, M['black'], 0, 0, 0, 8, g); cyl('taban', .22, .24, .02, M['black'], 0, 0, 0, 24, g)
    for s in (-1, 1): chair(g, M, s * .62, 0, s * math.pi / 2, M['f_white'])

def lounger(g, M):
    box('govde', .68, 1.95, .06, M['oak'], 0, 0, .27, .01, g)
    cushion('minder', .64, 1.3, .08, M['f_white'], 0, .3, .33, g, puff=.25)
    cushion('sirt', .64, .65, .08, M['f_white'], 0, -.62, .4, g, rot=(math.radians(-45), 0, 0), puff=.25)
    for sy in (-1, 1):
        for sx in (-1, 1): box('ayak', .04, .04, .28, M['oak'], sx * .3, sy * .88, 0, 0, g)
    box('havlu', .55, .4, .02, M['f_mustard'], 0, .6, .41, .008, g)

def outdoor_sofa(g, M, w):
    box('govde', w, .9, .32, M['oak'], 0, 0, .04, .02, g)
    cushion('minder', w - .1, .7, .16, M['f_white'], 0, .05, .36, g, puff=.3)
    cushion('sirt', w - .1, .18, .44, M['f_white'], 0, -.34, .45, g, rot=(math.radians(10), 0, 0), puff=.35)
    for s in (-1, 1): box('kol', .08, .9, .3, M['oak'], s * (w / 2 - .04), 0, .36, .01, g)
    cushion('yastik', .42, .12, .38, M['f_navy'], -w / 2 + .5, -.2, .5, g, rot=(math.radians(16), 0, .2))
    cushion('yastik', .4, .12, .36, M['f_mustard'], w / 2 - .5, -.2, .5, g, rot=(math.radians(16), 0, -.2))

def planter(g, M, w, big=False):
    box('saksilik', w, .5, .55, M['concrete'], 0, 0, 0, .02, g)
    box('toprak', w - .06, .44, .02, M['soil'], 0, 0, .53, 0, g)
    lv = []
    for i in range(70 if big else 45):
        c = Vector(((RNG.random() - .5) * (w - .2), (RNG.random() - .5) * .3, .54))
        fw = Vector(((RNG.random() - .5) * .5, (RNG.random() - .5) * .5, 1))
        lv.append((c, fw, Vector((1, 0, 0)), .5 + RNG.random() * (.6 if big else .3), .025))
    leaf_mesh('cimen', lv, pbr('cim', (.3, .4, .18), .5, sss=.2), g)

def kid_bed(g, M, w=1.0, ln=2.0):
    box('baza', w + .12, ln + .06, .18, M['oakLight'], 0, 0, .05, .02, g)
    cushion('yatak', w, ln - .04, .2, M['f_white'], 0, 0, .23, g, puff=.12)
    cushion('nevresim', w + .1, ln * .7, .08, M['stars'], 0, ln * .15, .41, g, puff=.25)
    for s in (-1, 1): box('sarkan', .025, ln * .7, .24, M['stars'], s * (w / 2 + .05), ln * .15, .2, .01, g)
    cushion('yastik', w * .68, .42, .15, M['f_white'], 0, -ln / 2 + .3, .45, g, rot=(math.radians(-18), 0, 0), puff=.55)
    hh, rh = 1.55, .55
    for y in (-ln / 2 - .05, ln / 2 + .05):
        for s in (-1, 1): box('dikme', .045, .045, hh, M['oakLight'], s * (w / 2 + .06), y, 0, .008, g)
        for s in (-1, 1): rod('cati', (s * (w / 2 + .06), y, hh), (0, y, hh + rh), .025, M['oakLight'], g)
    rod('mahya', (0, -ln / 2 - .05, hh + rh), (0, ln / 2 + .05, hh + rh), .025, M['oakLight'], g)
    for s in (-1, 1): rod('kiris', (s * (w / 2 + .06), -ln / 2 - .05, hh), (s * (w / 2 + .06), ln / 2 + .05, hh), .022, M['oakLight'], g)
    bear = pbr('ayi', (.72, .52, .28), .9, sheen=.8)
    sphere('ayi', .09, bear, w * .25, -ln / 2 + .55, .53, g); sphere('ayi_bas', .065, bear, w * .25, -ln / 2 + .55, .66, g)
    for s in (-1, 1): sphere('kulak', .025, bear, w * .25 + s * .05, -ln / 2 + .55, .72, g)

def toy_shelf(g, M, w):
    box('arka', w, .02, .62, M['oakLight'], 0, -.16, 0, 0, g)
    for z in (0, .29, .6): box('raf', w, .34, .025, M['oakLight'], 0, 0, z, .004, g)
    n = max(2, round(w / .4))
    for i in range(n + 1): box('bolme', .025, .34, .62, M['oakLight'], -w / 2 + .0125 + (w - .025) * i / n, 0, 0, .004, g)
    P = M['pastel']
    for i in range(n):
        for k in range(2): box('kutu', w / n - .05, .28, .24, P[(i + k * 2) % len(P)], -w / 2 + w * (i + .5) / n, .02, .03 + k * .29, .02, g)
    for i in range(6): box('kitap', .03, .16, .2 + RNG.random() * .06, P[i % 5], -w / 2 + .1 + i * .04, .05, .625, 0, g)
    sphere('top', .09, P[2], w / 2 - .18, 0, .715, g)
    box('kup', .14, .14, .14, P[1], w * .1, 0, .625, .02, g)

def teepee(g, M):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=6, radius1=.55, radius2=.02, depth=1.6)
    for v in bm.verts: v.co.z += .8
    o = mesh_obj('cadir', bm, M['f_linen']); o.parent = g
    md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = .008
    for i in range(6):
        a = i / 6 * 6.28 + .5
        rod('cubuk', (math.cos(a) * .55, math.sin(a) * .55, 0), (-math.cos(a) * .1, -math.sin(a) * .1, 1.9), .014, M['oakLight'], g)
    cyl('minder', .4, .4, .05, M['f_blush'], 0, 0, 0, 32, g)
    cushion('yastik', .35, .1, .3, M['f_mint'], .1, -.05, .1, g, rot=(math.radians(50), 0, 0))

def kid_desk(g, M, w=1.0):
    box('ust', w, .55, .03, M['white'], 0, 0, .6, .01, g)
    for s in (-1, 1): box('ayak', .03, .5, .6, M['oakLight'], s * (w / 2 - .03), 0, 0, .004, g)
    box('defter', .3, .22, .02, M['pastel'][0], -w * .2, 0, .63, .004, g)
    for i in range(4): cyl('kalem', .006, .006, .14, M['pastel'][i], w * .25 + i * .02, -.1, .63, 6, g)
    c = empty('sandalye', 0, .45, 0, math.pi, g)
    box('oturak', .36, .36, .05, M['white'], 0, 0, .34, .02, c); box('sirt', .34, .04, .26, M['pastel'][3], 0, -.16, .42, .02, c)
    for sx in (-1, 1):
        for sy in (-1, 1): cyl('ayak', .012, .012, .34, M['oakLight'], sx * .14, sy * .14, 0, 8, c)

def wall_shelf(g, M, w):
    for z in (1.3, 1.7):
        box('raf', w, .2, .025, M['oakLight'], 0, 0, z, .004, g)
        x = -w / 2 + .06
        while x < w / 2 - .1:
            bw = .025 + RNG.random() * .025; bh = .16 + RNG.random() * .08
            box('kitap', bw, .15, bh, M['pastel'][RNG.randrange(5)], x, 0, z + .025, 0, g); x += bw + .005
            if RNG.random() < .2: x += .15

BUILDERS = {
    'koltuk': lambda g, M, fp: sofa(g, M, fp[0], fp[1]),
    'L koltuk': lambda g, M, fp: lsofa(g, M, fp[0], fp[1], M['f_cream']),
    'berjer': lambda g, M, fp: armchair(g, M, RNG.choice([M['f_navy'], M['f_sage'], M['f_taupe'], M['f_rust']])),
    'sehpa': lambda g, M, fp: coffee_table(g, M, fp[0], fp[1]),
    'yuvarlak sehpa': lambda g, M, fp: round_table(g, M, fp[0] / 2),
    'TV ünitesi': lambda g, M, fp: tv_unit(g, M, fp[0]),
    'kitaplık': lambda g, M, fp: bookshelf(g, M, fp[0], 2.4),
    'lambader': lambda g, M, fp: floor_lamp(g, M),
    'bitki': lambda g, M, fp: plant(g, M, 1.6),
    'ağaç': lambda g, M, fp: tree(g, M, 3.0),
    'mutfak tezgâhı': lambda g, M, fp: kitchen_run(g, M, fp[0]),
    'mutfak adası': lambda g, M, fp: island(g, M, fp[0], fp[1]),
    'yemek masası': lambda g, M, fp: dining(g, M, fp[0] - .7, fp[1] - 1.1, 8 if fp[0] > 3.2 else 6 if fp[0] > 2.3 else 4),
    'yatak': lambda g, M, fp: bed(g, M, fp[0] - 1.0, fp[1] - .12),
    'puf': lambda g, M, fp: bench(g, M, fp[0]),
    'gardırop': lambda g, M, fp: wardrobe(g, M, fp[0]),
    'çalışma masası': lambda g, M, fp: desk(g, M, fp[0], M['f_navy']),
    'konsol': lambda g, M, fp: console(g, M, fp[0]),
    'lavabo': lambda g, M, fp: vanity(g, M, fp[0]),
    'küvet': lambda g, M, fp: bathtub(g, M),
    'duş': lambda g, M, fp: shower(g, M, fp[0], fp[1]),
    'klozet': lambda g, M, fp: toilet(g, M),
    'bistro masa': lambda g, M, fp: bistro(g, M),
    'şezlong': lambda g, M, fp: lounger(g, M),
    'dış mekân koltuğu': lambda g, M, fp: outdoor_sofa(g, M, fp[0]),
    'saksılık': lambda g, M, fp: planter(g, M, fp[0]),
    'çocuk yatağı': lambda g, M, fp: kid_bed(g, M, fp[0] - .2, fp[1] - .2),
    'oyuncak rafı': lambda g, M, fp: toy_shelf(g, M, fp[0]),
    'çadır': lambda g, M, fp: teepee(g, M),
    'çocuk masası': lambda g, M, fp: kid_desk(g, M, fp[0]),
    'duvar rafı': lambda g, M, fp: wall_shelf(g, M, fp[0]),
}

# ------------------------------------------------------------------ daire mimarisi (plan -> Blender)
class Apt:
    def __init__(self, data, kat, M):
        self.d = data; self.p = data['plan']; self.M = M
        self.W, self.D, self.H = self.p['W'], self.p['D'], self.p['H']
        self.LH = data['LH']; self.kat = kat; self.base = floorZ(kat)
        self.duplex = bool(self.p.get('duplex')); self.top = bool(self.p.get('top'))
        self.boxes = []          # mobilya ayak izleri (plan koordinatı): (lv, x0, z0, x1, z1)
        self.col = coll('daire_' + data['plan'].get('name', 'x'))
    def P(self, x, z, y=0., lv=0):
        return (x - self.W / 2, -z, self.base + lv * self.LH + y)
    # duvar parçası
    def wallbox(self, lv, horiz, c, a, b, y0, y1, t, mat=None, skirt=True):
        if b - a < 1e-3 or y1 - y0 < 1e-3: return
        mat = mat or self.M['wall']
        if horiz:
            X, Y, Z = self.P((a + b) / 2, c, y0, lv); o = box('duvar', b - a, t, y1 - y0, mat, X, Y, Z)
            if y0 == 0 and skirt: box('supurgelik', b - a, t + .024, .09, self.M['white'], X, Y, Z + .001)
        else:
            X, Y, Z = self.P(c, (a + b) / 2, y0, lv); o = box('duvar', t, b - a, y1 - y0, mat, X, Y, Z)
            if y0 == 0 and skirt: box('supurgelik', t + .024, b - a, .09, self.M['white'], X, Y, Z + .001)
        return o
    def framebox(self, lv, horiz, c, a, b, y0, y1, t, mat):
        return self.wallbox(lv, horiz, c, a, b, y0, y1, t, mat, skirt=False)
    def glass(self, lv, horiz, c, a, b, y0, y1, mullions=True):
        self.framebox(lv, horiz, c, a, b, y0, y1, .02, self.M['glass'])
        if mullions:
            n = max(1, round((b - a) / 1.5))
            for i in range(n + 1):
                t = a + (b - a) * i / n; self.framebox(lv, horiz, c, t - .025, t + .025, y0, y1, .06, self.M['frame'])
            self.framebox(lv, horiz, c, a, b, y0, y0 + .04, .07, self.M['frame']); self.framebox(lv, horiz, c, a, b, y1 - .04, y1, .07, self.M['frame'])
    def build_wall(self, lv, ax, az, bx, bz, ops, t, hgt, slides=None):
        horiz = abs(az - bz) < 1e-6; c = az if horiz else ax
        a0, b0 = (min(ax, bx), max(ax, bx)) if horiz else (min(az, bz), max(az, bz))
        lst = [{'a': o[0], 'b': o[1], 'type': o[2]} for o in ops]
        if slides is not None:
            lst = []; p = a0
            for sa, sb in slides:
                if sa > p: lst.append({'a': p, 'b': sa, 'type': 'glass'})
                lst.append({'a': sa, 'b': sb, 'type': 'slide'}); p = sb
            if p < b0: lst.append({'a': p, 'b': b0, 'type': 'glass'})
        lst.sort(key=lambda o: o['a'])
        ext = t > .2; p = a0 - (t / 2 if ext else 0); end = b0 + (t / 2 if ext else 0)
        for o in lst:
            if o['a'] > p: self.wallbox(lv, horiz, c, p, o['a'], 0, hgt, t)
            ty = o['type']
            if ty == 'door':
                self.wallbox(lv, horiz, c, o['a'], o['b'], 2.2, hgt, t, skirt=False); self.doors.append((lv, horiz, c, o['a'], o['b'], t))
            elif ty == 'pass': self.wallbox(lv, horiz, c, o['a'], o['b'], 2.6, hgt, t, skirt=False)
            elif ty == 'entry':
                self.wallbox(lv, horiz, c, o['a'], o['b'], 2.4, hgt, t, skirt=False)
                self.framebox(lv, horiz, c, o['a'], o['b'], 0, 2.4, .07, self.M['walnut'])
            elif ty == 'glass': self.glass(lv, horiz, c, o['a'], o['b'], 0, hgt)
            elif ty == 'window':
                self.wallbox(lv, horiz, c, o['a'], o['b'], 0, .9, t); self.wallbox(lv, horiz, c, o['a'], o['b'], 2.6, hgt, t, skirt=False)
                self.glass(lv, horiz, c, o['a'], o['b'], .9, 2.6)
            elif ty == 'slide':
                top = min(hgt, 2.8)
                if hgt > top: self.glass(lv, horiz, c, o['a'], o['b'], top, hgt, False)
                self.framebox(lv, horiz, c, o['a'], o['b'], top - .06, top, .1, self.M['frame'])
                self.framebox(lv, horiz, c, o['a'], o['b'], 0, .015, .1, self.M['frame'])
                w = min(1.4, (o['b'] - o['a']) / 2)
                self.framebox(lv, horiz, c + .06 * (1 if horiz else -1) * 0 - .06, o['a'], o['a'] + w, .015, top - .06, .02, self.M['glass'])
                for e in (o['a'], o['a'] + w): self.framebox(lv, horiz, c - .06, e - .025, e + .025, .015, top - .06, .05, self.M['frame'])
            elif ty == 'rail': self.rail(lv, horiz, c, o['a'], o['b'])
            p = max(p, o['b'])
        if end > p: self.wallbox(lv, horiz, c, p, end, 0, hgt, t)
    def rail(self, lv, horiz, c, a, b, y=0.):
        self.framebox(lv, horiz, c, a, b, y + .09, y + 1.05, .02, self.M['glassRail'])
        self.framebox(lv, horiz, c, a, b, y + 1.05, y + 1.1, .06, self.M['brass'])
        self.framebox(lv, horiz, c, a, b, y, y + .09, .08, self.M['frame'])
        n = max(1, round((b - a) / 1.5))
        for i in range(n + 1):
            t = a + (b - a) * i / n; self.framebox(lv, horiz, c, t - .02, t + .02, y + .09, y + 1.05, .05, self.M['frame'])
    # kapı kasası, pervaz ve açık kanat
    def dress_doors(self):
        for (lv, horiz, c, a, b, t) in self.doors:
            jt, cw, ct = .03, .07, .016
            self.framebox(lv, horiz, c, a, a + jt, 0, 2.2, t + .006, self.M['oakLight'])
            self.framebox(lv, horiz, c, b - jt, b, 0, 2.2, t + .006, self.M['oakLight'])
            self.framebox(lv, horiz, c, a, b, 2.2 - jt, 2.2, t + .006, self.M['oakLight'])
            for sd in (-1, 1):
                cc = c + sd * (t / 2 + ct / 2)
                self.framebox(lv, horiz, cc, a - cw, a + .004, 0, 2.2 + cw, ct, self.M['white'])
                self.framebox(lv, horiz, cc, b - .004, b + cw, 0, 2.2 + cw, ct, self.M['white'])
                self.framebox(lv, horiz, cc, a - cw, b + cw, 2.2, 2.2 + cw, ct, self.M['white'])
            self.leaf(lv, horiz, c, a, b, t)
    def hits(self, lv, r):
        for q in self.boxes:
            if q[0] == lv and min(q[3], r[2]) - max(q[1], r[0]) > 0 and min(q[4], r[3]) - max(q[2], r[1]) > 0: return True
        for (wl, ax, az, bx, bz, th) in self.segs:
            if wl != lv: continue
            if min(max(ax, bx) + th, r[2]) - max(min(ax, bx) - th, r[0]) > .004 and min(max(az, bz) + th, r[3]) - max(min(az, bz) - th, r[1]) > .004: return True
        return False
    def leaf(self, lv, horiz, c, a, b, t):
        L = b - a - .065; lt = .04
        for hinge, hs in ((a + .035, 1), (b - .035, -1)):
            for sd in (1, -1):
                off = c + sd * (t / 2 + .005); f0, f1 = off, off + sd * L
                p0, p1 = hinge + hs * .005, hinge + hs * (lt + .005)
                lo, hi = min(f0, f1) + .02, max(f0, f1) - .02
                r = (min(p0, p1), lo, max(p0, p1), hi) if horiz else (lo, min(p0, p1), hi, max(p0, p1))
                if self.hits(lv, r): continue
                hc = hinge + hs * (lt / 2 + .005)
                g = empty('kapi', *(self.P(hc, off, 0, lv) if horiz else self.P(off, hc, 0, lv)))
                # yerel +Y kanat boyunca (plan -z yönüne göre çevir)
                if horiz: g.rotation_euler = (0, 0, 0 if sd < 0 else math.pi)
                else: g.rotation_euler = (0, 0, -math.pi / 2 if sd > 0 else math.pi / 2)
                box('kanat', lt, L, 2.165, self.M['white'], 0, L / 2, 0, .004, g)
                for fx in (-1, 1):
                    box('panel', .006, L - .22, 1.0, self.M['white'], fx * (lt / 2 + .003), L / 2, .92, .002, g)
                    box('panel', .006, L - .22, .72, self.M['white'], fx * (lt / 2 + .003), L / 2, .16, .002, g)
                    rod('kol', (fx * (lt / 2 + .005), L - .08, 1.02), (fx * (lt / 2 + .06), L - .08, 1.02), .01, self.M['brass'], g)
                    box('kol2', .014, .13, .014, self.M['brass'], fx * (lt / 2 + .06), L - .14, 1.013, .005, g)
                return
    def floors_ceilings(self):
        M = self.M; lights = []
        fmat = {'parke': M['parke'], 'trav': M['trav'], 'mermer': M['mermer']}
        for rm in self.p['rooms']:
            n, lv, x0, z0, x1, z1, fl = rm[:7]; noCeil = len(rm) > 7 and rm[7]
            X, Y, Z = self.P((x0 + x1) / 2, (z0 + z1) / 2, 0, lv)
            box('zemin', x1 - x0, z1 - z0, .01, fmat.get(fl, M['parke']), X, Y, Z - .008)
            if lv == 1: box('doseme', x1 - x0, z1 - z0, .28, M['slab'], X, Y, Z - .29)
            if self.duplex and lv == 0 and n == 'Salon':
                self.ceil(0, 0, 7.2, 6, self.LH + self.H, 0, lights); self.ceil(7.2, 0, 8.4, 6, self.H, 0, lights)
            elif not noCeil: self.ceil(x0, z0, x1, z1, self.H, lv, lights)
        return lights
    def ceil(self, x0, z0, x1, z1, h, lv, lights):
        X, Y, Z = self.P((x0 + x1) / 2, (z0 + z1) / 2, h, lv)
        box('tavan', x1 - x0, z1 - z0, .02, self.M['ceil'], X, Y, Z)
        sx = x0 + .8
        while sx < x1 - .4:
            sz = z0 + .8
            while sz < z1 - .4:
                X2, Y2, Z2 = self.P(sx, sz, h - .004, lv)
                cyl('spot', .045, .045, .004, self.M['bulb'], X2, Y2, Z2, 16)
                lights.append((X2, Y2, Z2 - .02)); sz += 1.6
            sx += 1.6
    def build(self, furnish_log):
        use(self.col); M = self.M; p = self.p; self.doors = []; self.segs = []
        # mobilya ayak izleri (kapı kanadı yerleşimi için)
        for e in furnish_log:
            if e['fn'] != 'place': continue
            it, x, z = e['args'][0], e['args'][1], e['args'][2]
            r = e['args'][3] if len(e['args']) > 3 else 0; lv = e['args'][4] if len(e['args']) > 4 else 0
            fp = it.get('fp') or [.5, .5]; q = int(round((r or 0) / 90)) % 2
            w, d = (fp[1], fp[0]) if q else (fp[0], fp[1])
            if abs((r or 0) % 90) > 1: w = d = max(fp) * .9
            self.boxes.append((lv, x - w / 2, z - d / 2, x + w / 2, z + d / 2))
        for w in p['walls']:
            lv, ax, az, bx, bz = w[:5]; self.segs.append((lv, ax, az, bx, bz, .07))
        for e in p['ext']:
            lv, ax, az, bx, bz = e[:5]; self.segs.append((lv, ax, az, bx, bz, .125))
        lights = self.floors_ceilings()
        for w in p['walls']: self.build_wall(w[0], w[1], w[2], w[3], w[4], w[5], .14, self.H)
        for e in p['ext']:
            if len(e) > 5 and e[5] == 'facade': self.build_wall(e[0], e[1], e[2], e[3], e[4], [], .25, e[7] if len(e) > 7 else self.H, e[6])
            else: self.build_wall(e[0], e[1], e[2], e[3], e[4], e[5], .25, e[6] if len(e) > 6 else self.H)
        if p.get('stairs'): self.stairs()
        # döşeme altı ve tavan üstü (kule döşemesiyle çakışmasın diye ince)
        topY = (self.LH if self.duplex else 0) + self.H
        X, Y, Z = self.P(self.W / 2, self.D / 2, topY + .02); box('tavan_ustu', self.W + .5, self.D + .5, .3, M['slab'], X, Y, Z)
        # balkonlar
        for b in p['balcony']:
            lv, x0, x1, dep = b[:4]
            X, Y, Z = self.P((x0 + x1) / 2, -dep / 2, -.3, lv); box('balkon', x1 - x0, dep, .305, M['deck'], X, Y, Z)
            X, Y, Z = self.P((x0 + x1) / 2, -dep - .06, -.34, lv); box('balkon_kenar', x1 - x0 + .1, .12, .34, M['slab'], X, Y, Z)
            for (ax, az, bx, bz) in ((x0, -dep, x1, -dep), (x0, -dep, x0, 0), (x1, -dep, x1, 0)):
                horiz = az == bz; a, bb, c = (ax, bx, az) if horiz else (az, bz, ax)
                self.rail(lv, horiz, c, min(a, bb), max(a, bb))
        if not self.top:
            bx0 = min(b[1] for b in p['balcony']); bx1 = max(b[2] for b in p['balcony']); dep = max(b[3] for b in p['balcony'])
            X, Y, Z = self.P((bx0 + bx1) / 2, -dep / 2, ((2 if self.duplex else 1) * self.LH) - .3)
            box('ust_balkon', bx1 - bx0 + .2, dep + .1, .3, M['slab'], X, Y, Z)
        if p.get('pool'):
            x0, z0, x1, z1 = p['pool']
            X, Y, Z = self.P((x0 + x1) / 2, (z0 + z1) / 2, -.6); box('havuz', x1 - x0, z1 - z0, .6, M['poolTile'], X, Y, Z)
            box('havuz_su', x1 - x0 - .04, z1 - z0 - .04, .02, M['water'], X, Y, Z + .56)
            for (ax, az, bx, bz) in ((x0, z0, x1, z0), (x1, z0, x1, z1), (x0, z1, x1, z1), (x0, z0, x0, z1)):
                horiz = az == bz; a, bb, c = (ax, bx, az) if horiz else (az, bz, ax)
                self.framebox(0, horiz, c, min(a, bb) - .15, max(a, bb) + .15, 0, .06, .3, M['trav'])
        self.dress_doors()
        # mobilyalar ve süsler
        for e in furnish_log:
            try: self.furnish(e)
            except Exception as ex: log('süs hatası', e.get('fn'), ex)
        # tavan spotları: aşağı bakan spot ışıklar
        for (X, Y, Z) in lights:
            L = bpy.data.lights.new('spot', 'SPOT'); L.energy = 18; L.spot_size = math.radians(110); L.spot_blend = .9
            L.color = (1.0, .85, .68); L.shadow_soft_size = .04
            o = bpy.data.objects.new('spot', L); o.location = (X, Y, Z); link(o)
        return self
    def stairs(self):
        s = self.p['stairs']; n = 16; run = (s['zBot'] - s['zTop']) / n; rise = self.LH / n; M = self.M
        for i in range(n):
            z = s['zBot'] - run * (i + .5); y = rise * (i + 1)
            X, Y, Z = self.P((s['x0'] + s['x1']) / 2, z, y - .05); box('basamak', s['x1'] - s['x0'] - .04, run + .02, .05, M['oak'], X, Y, Z, .005)
        for x in (s['x0'] + .02, s['x1'] - .02):
            a = self.P(x, s['zBot'], 1.0); b = self.P(x, s['zTop'], self.LH + 1.0)
            rod('kupeste', a, b, .02, M['brass'])
            a2 = self.P(x, s['zBot'], .2); b2 = self.P(x, s['zTop'], self.LH + .2)
            k = rod('kiris', a2, b2, .05, M['walnut'])
    def furnish(self, e):
        fn, a = e['fn'], e['args']; M = self.M
        if fn == 'place':
            it, x, z = a[0], a[1], a[2]; r = a[3] if len(a) > 3 and a[3] is not None else 0; lv = a[4] if len(a) > 4 and a[4] is not None else 0
            kind = it.get('kind'); fp = it.get('fp') or [.5, .5]
            X, Y, Z = self.P(x, z, 0, lv); g = empty(kind or 'esya', X, Y, Z, math.radians(r))
            f = BUILDERS.get(kind)
            if f:
                try: f(g, M, fp)
                except Exception as ex: log('mobilya hatası', kind, ex)
        elif fn == 'rug':
            x, z, w, d = a[:4]; lv = a[4] if len(a) > 4 else 0
            X, Y, Z = self.P(x, z, 0, lv); box('hali', w, d, .012, M['rug'], X, Y, Z + .002, .01)
        elif fn == 'kidRug':
            x, z, rr = a[:3]; lv = a[3] if len(a) > 3 else 0
            X, Y, Z = self.P(x, z, 0, lv); cyl('hali', rr, rr, .012, M['kidRug'], X, Y, Z + .002, 64)
        elif fn == 'art':
            x, y, z, w, h, r = a[:6]; lv = a[6] if len(a) > 6 else 0
            X, Y, Z = self.P(x, z, y, lv); g = empty('tablo', X, Y, Z, math.radians(r))
            box('cerceve', w + .08, .04, h + .08, M['walnut'], 0, 0, -(h + .08) / 2, .005, g)
            bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=.5); _norm(bm)
            for v in bm.verts: v.co = Vector((v.co.x * w * 2 / 2 * 1, 0, v.co.y * h))
            uv = bm.loops.layers.uv.new()
            for f2 in bm.faces:
                for l in f2.loops: l[uv].uv = (l.vert.co.x / w + .5, l.vert.co.z / h + .5)
            o = mesh_obj('tuval', bm, RNG.choice(M['art'])); o.location = (0, .021, 0); o.parent = g
        elif fn == 'pendants':
            pts, y = a[0], a[1]; big = a[2] if len(a) > 2 else False; lv = a[3] if len(a) > 3 and a[3] is not None else 0
            for (x, z) in pts:
                X, Y, Z = self.P(x, z, y, lv)
                rod('kablo', (X, Y, Z), (X, Y, self.P(0, 0, self.H, lv)[2]), .004, M['black'])
                bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=40, radius1=(.24 if big else .16), radius2=.03, depth=(.26 if big else .22))
                o = mesh_obj('avize', bm, M['brass'], True); o.location = (X, Y, Z); o.modifiers.new('s', 'SOLIDIFY').thickness = .004
                sphere('ampul', .05, M['bulb'], X, Y, Z - .08)
                L = bpy.data.lights.new('sarkit', 'POINT'); L.energy = 25; L.color = (1, .78, .55); L.shadow_soft_size = .05
                lo = bpy.data.objects.new('sarkit', L); lo.location = (X, Y, Z - .12); link(lo)
        elif fn == 'chandelier':
            x, z, y, top = a[:4]; X, Y, Z = self.P(x, z, y, 0)
            bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=False, segments=64, radius=.7)
            o = mesh_obj('avize', bm, M['brass']); o.location = (X, Y, Z); o.modifiers.new('s', 'SKIN') if False else None
            for i in range(12):
                aa = i / 12 * 6.283; sphere('ampul', .045, M['bulb'], X + math.cos(aa) * .7, Y + math.sin(aa) * .7, Z - .03)
            rod('halka', (X - .7, Y, Z), (X + .7, Y, Z), .001, M['brass'])
            L = bpy.data.lights.new('avize', 'POINT'); L.energy = 120; L.color = (1, .8, .6); L.shadow_soft_size = .5
            lo = bpy.data.objects.new('avize', L); lo.location = (X, Y, Z - .2); link(lo)
            rod('askı', (X, Y, Z), (X, Y, self.P(0, 0, top, 0)[2]), .006, M['brass'])
            tor = bpy.data.objects.new('tor', bpy.data.meshes.new('tor')); link(tor)
            bm = bmesh.new(); 
            for rr, zz in ((.7, 0), (.45, .3)):
                ring = []
                for i in range(64):
                    aa = i / 64 * 6.283; ring.append(bm.verts.new((math.cos(aa) * rr, math.sin(aa) * rr, zz)))
                for i in range(64): bm.edges.new((ring[i], ring[(i + 1) % 64]))
            bm.to_mesh(tor.data); bm.free(); tor.location = (X, Y, Z)
            sk = tor.modifiers.new('skin', 'SKIN')
            for v in tor.data.skin_vertices[0].data: v.radius = (.015, .015)
            tor.data.materials.append(M['brass'])
        elif fn == 'curtains':
            lv, x0, x1 = a[:3]; h = a[3] if len(a) > 3 and a[3] else self.H
            for x in (x0, x1):
                bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=40, y_segments=2, size=.5); _norm(bm)
                for v in bm.verts:
                    u = v.co.x; v.co = Vector((u * .55, math.sin(u * .55 * 34) * .035, (v.co.y + .5) * (h - .05)))
                o = mesh_obj('perde', bm, pbr('tul', (.97, .95, .9), .9, trans=.6, sss=.3, thin=True), True)
                X, Y, Z = self.P(x, .22, 0, lv); o.location = (X, Y, Z)
        elif fn == 'wallPanel':
            lv, ax, az, bx, bz, h = a[:6]; horiz = abs(az - bz) < 1e-6
            X, Y, Z = self.P((ax + bx) / 2, (az + bz) / 2, 0, lv)
            box('panel', (bx - ax) if horiz else .02, .02 if horiz else (bz - az), h, M['marble'], X, Y, Z)
        elif fn == 'pergola':
            x0, z0, x1, z1 = a[:4]; hh = 2.7
            for x in (x0, x1):
                for z in (z0, z1): X, Y, Z = self.P(x, z); box('direk', .14, .14, hh, M['oak'], X, Y, Z, .01)
            for z in (z0, z1): X, Y, Z = self.P((x0 + x1) / 2, z, hh - .18); box('kiris', x1 - x0 + .2, .1, .18, M['oak'], X, Y, Z, .01)
            x = x0
            while x <= x1:
                X, Y, Z = self.P(x, (z0 + z1) / 2, hh); box('latta', .05, abs(z1 - z0), .12, M['oak'], X, Y, Z); x += .32

# ------------------------------------------------------------------ kule ve çevre
def squircle(a, b, cy, n=96, ov=None, f=0):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n; c, s = math.cos(t), math.sin(t)
        o = ov(t, f) if ov else 0
        x = (a + o) * math.copysign(abs(c) ** .5, c); y = cy + (b + o) * math.copysign(abs(s) ** .5, s)
        pts.append((x, y))
    return pts

def ov_fn(t, f):
    return 2.4 + .95 * math.sin(2 * t + .55 * f) * (.65 + .35 * math.sin(.23 * f))

def prism(name, pts, z0, z1, mat, bevel=0.):
    bm = bmesh.new(); vs = [bm.verts.new((x, y, z0)) for x, y in pts]
    face = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[face])
    for v in [e for e in ex['geom'] if isinstance(e, bmesh.types.BMVert)]: v.co.z = z1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = mesh_obj(name, bm, mat)
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 3; md.limit_method = 'ANGLE'
    return o

def band(name, pts, z0, z1, mat):
    bm = bmesh.new(); lo = [bm.verts.new((x, y, z0)) for x, y in pts]; hi = [bm.verts.new((x, y, z1)) for x, y in pts]
    n = len(pts)
    for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
    return mesh_obj(name, bm, mat)

def mullions(name, pts, z0, z1, mat, every=2):
    bm = bmesh.new()
    for i in range(0, len(pts), every):
        x, y = pts[i]; r = bmesh.ops.create_cube(bm, size=1.0)
        for v in r['verts']: v.co = Vector((x + v.co.x * .08, y + v.co.y * .08, z0 + (v.co.z + .5) * (z1 - z0)))
    return mesh_obj(name, bm, mat)

TOWER = {}
def build_tower(M, skip=()):
    c = coll('kule'); use(c)
    glass = pbr('kule_cami', (.16, .19, .22), .04, .35, spec=.8)
    inside = windows_mat('kule_ic', .7, wall=(.5, .44, .38))
    TOWER.clear()
    for f in range(1, NFL + 1):
        z = floorZ(f); objs = []
        slab_pts = squircle(TA, TB, TCY, 120, ov_fn, f)
        objs.append(prism('doseme_%d' % f, slab_pts, z - .36, z - .02, M['slab'], .05))
        g = squircle(TA, TB, TCY, 120)
        objs.append(band('cam_%d' % f, g, z, z + FH - .36, glass))
        objs.append(band('ic_%d' % f, squircle(TA - 1.2, TB - 1.2, TCY, 60), z, z + FH - .36, inside))
        objs.append(mullions('dikme_%d' % f, g, z, z + FH - .36, M['frame'], 3))
        rp = squircle(TA, TB, TCY, 120, lambda t, ff: ov_fn(t, ff) - .08, f)
        objs.append(band('korkuluk_%d' % f, rp, z, z + 1.05, M['glassRail']))
        objs.append(band('kupeste_%d' % f, rp, z + 1.05, z + 1.1, M['white']))
        TOWER[f] = objs
    zt = floorZ(NFL + 1)
    prism('cati', squircle(TA + 2.2, TB + 2.2, TCY, 120), zt - .36, zt, M['slab'], .05)
    for i, (s, h) in enumerate(((.82, 3.4), (.6, 3.0))):
        z0 = zt + i * 3.4
        band('tac_cam', squircle(TA * s, TB * s, TCY, 96), z0, z0 + h, glass)
        prism('tac_ust', squircle(TA * s + 1, TB * s + 1, TCY, 96), z0 + h, z0 + h + .4, M['slab'], .05)
    # lobi ve podyum
    band('lobi', squircle(TA, TB, TCY, 120), 1.2, FLOOR1 - .36, pbr('lobi_cam', (.4, .3, .2), .1, .3, emit=(1, .75, .5), estr=1.5))
    prism('podyum', squircle(TA + 12, TB + 10, TCY + 4, 120), 0, 1.2, M['trav'])
    for f in skip:
        for o in TOWER.get(f, []): o.hide_render = True; o.hide_viewport = True
    return c

def _norm(bm):
    xs = [v.co.x for v in bm.verts]; ys = [v.co.y for v in bm.verts]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    for v in bm.verts: v.co.x = (v.co.x - x0) / (x1 - x0) - .5; v.co.y = (v.co.y - y0) / (y1 - y0) - .5

def build_env(M, lite=False):
    c = coll('cevre'); use(c)
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1.0); _norm(bm)
    for v in bm.verts: v.co.x *= 12000; v.co.y = v.co.y * 12000 + 5980
    sea = mesh_obj('deniz', bm, water('deniz', (.01, .06, .09), .012, .35))
    land = pbr('kara', (.24, .26, .16), .95)
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=60, y_segments=30, size=1.0); _norm(bm)
    for v in bm.verts:
        x = v.co.x * 9000; y = -40 - (v.co.y + .5) * 6000
        d = -40 - y; z = .8 + min(d, 2000) * .012 + max(0, d - 1500) * .08 * (.6 + .4 * math.sin(x * .002 + 1) * math.cos(y * .0015))
        v.co = Vector((x, y, z))
    mesh_obj('kara', bm, land, True)
    box('kumsal', 9000, 40, .4, pbr('kum', (.78, .68, .52), .9), 0, -25, 0)
    box('sahil_yolu', 9000, 14, .5, pbr('asfalt', (.12, .12, .13), .9), 0, -52, .4)
    # şehir: tek mesh içinde birçok bina, birkaç malzeme
    mats = [windows_mat('bina%d' % i, .08 + .04 * i, wall=w) for i, w in enumerate([(.86, .82, .76), (.7, .68, .66), (.9, .88, .84)])]
    bms = [bmesh.new() for _ in mats]; R2 = random.Random(3)
    def addb(k, x, y, w, d, h):
        r = bmesh.ops.create_cube(bms[k], size=1.0)
        for v in r['verts']: v.co = Vector((x + v.co.x * w, y + v.co.y * d, (v.co.z + .5) * h))
    N = 350 if lite else 900
    for i in range(N):
        x = (R2.random() - .5) * 3200; y = -70 - R2.random() ** 1.3 * 1800
        if abs(x) < 70 and y > -140: continue
        dist = math.hypot(x + 250, y + 450); core = math.exp(-(dist / 380) ** 2)
        h = 8 + R2.random() * 30 + core * (40 + R2.random() * 120)
        w = 14 + R2.random() * 26; d = 14 + R2.random() * 26
        addb(R2.randrange(len(mats)), x, y, w, d, h)
    for k, (b, m) in enumerate(zip(bms, mats)): mesh_obj('sehir%d' % k, b, m)
    # sahildeki komşu kuleler
    for x, dy, a, b, nf in ((-95, 60, 14, 11, 30), (-180, 45, 16, 12, 24), (-300, 80, 13, 11, 34), (110, 55, 15, 11, 26), (200, 45, 16, 12, 32), (330, 80, 14, 12, 22)):
        y0 = -dy
        for f in range(nf):
            z = 3 + f * 3.3
            prism('komsu', squircle(a + 1.6, b + 1.6, y0, 48), z - .3, z, M['slab'])
            band('komsu_cam', squircle(a, b, y0, 48), z, z + 3.0, mats[f % 3] if f % 4 == 0 else pbr('komsu_cam', (.06, .07, .09), .05, .5))
    # uzak dağlar
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=120, y_segments=8, size=1.0); _norm(bm)
    for v in bm.verts:
        x = v.co.x * 12000; t = v.co.y + .5; y = -2600 - t * 1500
        h = (220 + 160 * math.sin(x * .0011) + 90 * math.sin(x * .0037 + 2)) * (t ** .7)
        v.co = Vector((x, y, h))
    mesh_obj('daglar', bm, pbr('dag', (.22, .22, .2), .95), True)
    # tekneler
    for i in range(14):
        x = (R2.random() - .5) * 2400; y = 200 + R2.random() * 2200
        o = box('tekne', 3.2 + R2.random() * 3, 12 + R2.random() * 8, 1.6, M['white'], x, y, 0, .5); o.rotation_euler = (0, 0, R2.random() * 6.28)
    return c

def world_sky(elev=4., azim=200., strength=.35):
    sc = bpy.context.scene; w = bpy.data.worlds.new('gok'); sc.world = w
    try: w.use_nodes = True
    except Exception: pass
    nt = w.node_tree; N = nt.nodes; L = nt.links
    bg = N.get('Background') or N.new('ShaderNodeBackground'); out = N.get('World Output') or N.new('ShaderNodeOutputWorld')
    sky = N.new('ShaderNodeTexSky'); ok = False
    for t in ('MULTIPLE_SCATTERING', 'NISHITA', 'SINGLE_SCATTERING'):
        try: sky.sky_type = t; ok = True; break
        except Exception: pass
    for k, v in (('sun_elevation', math.radians(elev)), ('sun_rotation', math.radians(azim)), ('altitude', 30.0), ('air_density', 1.0), ('dust_density', 2.2), ('ozone_density', 1.0), ('sun_size', math.radians(1.2)), ('sun_intensity', .6)):
        try: setattr(sky, k, v)
        except Exception: pass
    L.new(sky.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = strength
    L.new(bg.outputs[0], out.inputs[0])
    # güneş lambası
    sd = bpy.data.lights.new('gunes', 'SUN'); sd.energy = 2.5 if elev < 8 else 4.0; sd.angle = math.radians(1.0)
    sd.color = (1.0, .62, .38) if elev < 8 else (1.0, .82, .62)
    so = bpy.data.objects.new('gunes', sd); bpy.context.scene.collection.objects.link(so)
    so.rotation_euler = (math.radians(90 - elev), 0, math.radians(azim + 90))
    return ok

def render_setup(w, h, samples, pano=False):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
        for d in pr.devices: d.use = d.type == 'OPTIX'
        sc.cycles.device = 'GPU'
    except Exception as e: log('gpu', e)
    sc.cycles.samples = samples; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .02
    sc.cycles.use_denoising = True
    try: sc.cycles.denoiser = 'OPTIX'
    except Exception: pass
    sc.cycles.max_bounces = 8; sc.cycles.transparent_max_bounces = 12; sc.cycles.transmission_bounces = 8
    sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
    try: sc.cycles.blur_glossy = 1.0
    except Exception: pass
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 88
    for vt in ('AgX', 'Filmic'):
        try: sc.view_settings.view_transform = vt; break
        except Exception: pass
    for lk in ('AgX - Medium High Contrast', 'Medium High Contrast', 'None'):
        try: sc.view_settings.look = lk; break
        except Exception: pass

def camera(name, loc, target, lens=35., pano=False):
    cd = bpy.data.cameras.new(name); o = bpy.data.objects.new(name, cd); bpy.context.scene.collection.objects.link(o)
    o.location = loc
    if pano:
        cd.type = 'PANO'
        for obj in (cd, getattr(cd, 'cycles', None)):
            if obj is None: continue
            try: obj.panorama_type = 'EQUIRECTANGULAR'
            except Exception: pass
        o.rotation_euler = (math.pi / 2, 0, 0)       # +Y yönüne bakar (deniz)
    else:
        cd.lens = lens; cd.clip_start = .05; cd.clip_end = 20000
        d = Vector(target) - Vector(loc); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cd.clip_start = .05; cd.clip_end = 20000
    return o

def render_to(cam, path):
    sc = bpy.context.scene; sc.camera = cam; sc.render.filepath = path
    bpy.ops.render.render(write_still=True); log('render', path)
