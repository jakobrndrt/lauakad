"""Building blocks for the game pictures: matte grainy material, pieces, lights and camera."""
import bpy, bmesh, math
from mathutils import Vector

def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    return [x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c]+[1]

MATS={}
def mat(h, rough=0.62, coat=0.0):
    """matte clay with a fine sandy grain"""
    k=(h,rough,coat)
    if k in MATS: return MATS[k]
    m=bpy.data.materials.new(str(h)); m.use_nodes=True
    nt=m.node_tree; N=nt.nodes.new; L=nt.links.new
    b=nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value=rough
    b.inputs['Coat Weight'].default_value=coat
    b.inputs['Specular IOR Level'].default_value=0.32
    tc=N('ShaderNodeTexCoord')
    pair=h if isinstance(h,tuple) else (h,h)
    dot=N('ShaderNodeVectorMath'); dot.operation='DOT_PRODUCT'; L(tc.outputs['Generated'],dot.inputs[0]); dot.inputs[1].default_value=(0.55,0.55,0.25)
    ramp=N('ShaderNodeValToRGB'); e=ramp.color_ramp.elements
    e[0].position=0.2; e[0].color=lin(pair[0]); e[1].position=0.95; e[1].color=lin(pair[1])
    L(dot.outputs['Value'],ramp.inputs['Fac'])
    # speckle: tiny lighter and darker grains
    sp=N('ShaderNodeTexNoise'); sp.inputs['Scale'].default_value=38; sp.inputs['Detail'].default_value=1.0; L(tc.outputs['Object'],sp.inputs['Vector'])
    mr=N('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=0.36; mr.inputs['From Max'].default_value=0.64
    mr.inputs['To Min'].default_value=0.87; mr.inputs['To Max'].default_value=1.09; L(sp.outputs['Fac'],mr.inputs['Value'])
    mul=N('ShaderNodeVectorMath'); mul.operation='SCALE'; L(ramp.outputs['Color'],mul.inputs[0]); L(mr.outputs['Result'],mul.inputs['Scale'])
    L(mul.outputs['Vector'],b.inputs['Base Color'])
    bump=N('ShaderNodeBump'); bump.inputs['Strength'].default_value=0.55; bump.inputs['Distance'].default_value=0.018
    L(sp.outputs['Fac'],bump.inputs['Height']); L(bump.outputs['Normal'],b.inputs['Normal'])
    MATS[k]=m
    return m

def finish(o, h, bevel, seg=6, smooth=True, **kw):
    o.data.materials.clear(); o.data.materials.append(mat(h,**kw))
    if bevel:
        m=o.modifiers.new('b','BEVEL'); m.width=bevel; m.segments=seg; m.limit_method='ANGLE'; m.angle_limit=math.radians(30)
        m.harden_normals=False
    if smooth:
        for p in o.data.polygons: p.use_smooth=True
        if bevel:
            w=o.modifiers.new('w','WEIGHTED_NORMAL'); w.keep_sharp=True
    return o

def prism(pts, depth, h, bevel=0.08, name='p', **kw):
    """extrude an XY outline along Z, centred"""
    bm=bmesh.new()
    vs=[bm.verts.new((x,y,-depth/2)) for x,y in pts]
    f=bm.faces.new(vs)
    r=bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)], vec=(0,0,depth))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    return finish(o,h,bevel,**kw)

def ngon(n, r, phase=0): return [(r*math.cos(phase+2*math.pi*i/n), r*math.sin(phase+2*math.pi*i/n)) for i in range(n)]

def group(objs, loc=(0,0,0), rot=(0,0,0), scale=1):
    e=bpy.data.objects.new('g',None); bpy.context.collection.objects.link(e)
    for o in objs: o.parent=e
    e.location=loc; e.rotation_euler=[math.radians(a) for a in rot]; e.scale=(scale,)*3
    return e

def place(o, loc=(0,0,0), rot=(0,0,0)):
    o.location=loc; o.rotation_euler=[math.radians(a) for a in rot]; return o

# ---- pieces (all lie in XY, Z is "up out of the board") ----
def meeple(h, depth=0.62):
    right=[(0.0,1.12),(0.17,1.09),(0.31,0.96),(0.34,0.78),(0.29,0.62),(0.24,0.53),(0.50,0.45),(0.86,0.30),(1.00,0.14),(0.98,-0.04),(0.84,-0.12),(0.48,-0.12),
           (0.52,-0.34),(0.70,-0.66),(0.83,-0.92),(0.78,-1.04),(0.64,-1.08),(0.34,-1.08),(0.22,-1.00),(0.10,-0.74),(0.0,-0.62)]
    pts=right+[(-x,y) for x,y in reversed(right[1:-1])]
    return prism(pts, depth, h, bevel=0.13)

def house(wall, roof, w=1.2, d=1.0, hh=0.75, rh=0.62):
    a=w/2
    base=prism([(-a,0),(a,0),(a,hh),(0,hh+rh*0.92),(-a,hh)], d, wall, bevel=0.07)
    t=0.2; o=0.17
    top=hh+rh+0.04
    r=prism([(-a-o,hh-0.07),(0,top),(a+o,hh-0.07),(a+o-0.04,hh+t),(0,top+t+0.03),(-a-o+0.04,hh+t)], d+0.2, roof, bevel=0.06)
    return [base,r]

def cube(sx,sy,sz,h,bevel=0.1,**kw):
    return prism([(-sx/2,-sy/2),(sx/2,-sy/2),(sx/2,sy/2),(-sx/2,sy/2)], sz, h, bevel=bevel, **kw)

def disc(r,depth,h,bevel=0.07,**kw): return prism(ngon(72,r), depth, h, bevel=bevel, **kw)

def token(h, ring, r=1.0, d=0.34):
    a=disc(r,d,h,bevel=0.1)
    b=disc(r*0.66,0.1,ring,bevel=0.045); b.location=(0,0,d/2)
    c=disc(r*0.44,0.1,h,bevel=0.045); c.location=(0,0,d/2+0.045)
    return [a,b,c]

def gem(h, r=0.8):
    n=8
    bm=bmesh.new()
    def ring(rad,z,ph): return [bm.verts.new((rad*math.cos(ph+2*math.pi*i/n), rad*math.sin(ph+2*math.pi*i/n), z)) for i in range(n)]
    table=ring(r*0.56,r*0.42,0); mid=ring(r*0.84,r*0.26,math.pi/n); girdle=ring(r,r*0.04,0); low=ring(r,-r*0.06,0)
    tip=bm.verts.new((0,0,-r*0.98))
    bm.faces.new(table)
    for i in range(n):
        j=(i+1)%n
        bm.faces.new((table[i],mid[i],table[j]))          # star
        bm.faces.new((table[i],girdle[i],mid[i]))         # kite halves
        bm.faces.new((table[j],mid[i],girdle[j]))
        bm.faces.new((girdle[i],girdle[j],mid[i]))
        bm.faces.new((girdle[i],low[i],low[j],girdle[j]))
        bm.faces.new((low[i],tip,low[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me=bpy.data.meshes.new('gem'); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new('gem',me); bpy.context.collection.objects.link(o)
    return finish(o,h,0.035,seg=2,smooth=False,rough=0.55,coat=0.0)

def ribbon(pts, width, h, depth=0.1, bevel=0.04):
    """flat road following a polyline"""
    L=[];R=[]
    for i,p in enumerate(pts):
        a=Vector(pts[max(i-1,0)]); b=Vector(pts[min(i+1,len(pts)-1)])
        t=(b-a).normalized(); n=Vector((-t.y,t.x))*width/2
        L.append(tuple(Vector(p)+n)); R.append(tuple(Vector(p)-n))
    return prism(R+L[::-1], depth, h, bevel=bevel)

def scene(res=1024, samples=96):
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear()
    s=bpy.context.scene
    s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.device='CPU'
    s.render.film_transparent=True
    s.render.resolution_x=s.render.resolution_y=res
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='Standard'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True
    bg=w.node_tree.nodes['Background']; bg.inputs['Color'].default_value=(0.9,0.92,1.0,1); bg.inputs['Strength'].default_value=0.42
    def area(loc,power,size,color):
        l=bpy.data.lights.new('a','AREA'); l.energy=power; l.size=size; l.color=color
        o=bpy.data.objects.new('a',l); bpy.context.collection.objects.link(o); o.location=loc
        o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    area((-5,-4,8),650,4,(1.0,0.95,0.88))   # warm key
    area((7,-1,3),220,5,(0.82,0.88,1.0))    # cool fill
    area((2,7,3),380,3,(1.0,0.78,0.88))     # pink rim
    return s

def turntable():
    """parent everything at top level to one pivot"""
    s=bpy.context.scene
    tops=[o for o in s.collection.all_objects if o.parent is None and o.type in ('MESH','EMPTY')]
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); xs=[]; ys=[]
    for o in s.collection.all_objects:
        if o.type=='MESH':
            for c in o.bound_box: p=o.matrix_world@Vector(c); xs.append(p.x); ys.append(p.y)
    cx=(min(xs)+max(xs))/2; cy=(min(ys)+max(ys))/2
    piv=bpy.data.objects.new('pivot',None); s.collection.objects.link(piv); piv.location=(cx,cy,0)
    bpy.context.view_layer.update()
    for o in tops:
        mw=o.matrix_world.copy(); o.parent=piv; o.matrix_parent_inverse=piv.matrix_world.inverted()
    return piv

def points():
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); pts=[]
    for o in bpy.context.scene.collection.all_objects:
        if o.type!='MESH': continue
        ev=o.evaluated_get(dg); me=ev.to_mesh()
        pts+=[o.matrix_world@v.co for v in me.vertices]; ev.to_mesh_clear()
    return pts

def camera(pts, el_deg, margin=0.05):
    s=bpy.context.scene
    cam=bpy.data.cameras.new('c'); cam.lens=120
    c=bpy.data.objects.new('c',cam); s.collection.objects.link(c); s.camera=c
    el=math.radians(el_deg)
    rot=(-Vector((0,-math.cos(el),math.sin(el)))).to_track_quat('-Z','Y'); c.rotation_euler=rot.to_euler()
    inv=rot.to_matrix().inverted(); P=[inv@p for p in pts]
    k=18/cam.lens*(1-2*margin)
    def span(a): return max(p[a]+k*p.z for p in P), min(p[a]-k*p.z for p in P)
    (ax,bx),(ay,by)=span(0),span(1)
    c.location=rot.to_matrix()@Vector(((ax+bx)/2,(ay+by)/2,max((ax-bx)/(2*k),(ay-by)/(2*k))))

def render(path):
    bpy.context.scene.render.filepath=path
    bpy.ops.render.render(write_still=True)
