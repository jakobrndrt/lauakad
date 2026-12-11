# Lauakad logo (R1 clay L): python art/logo.py renders R1.png etc. into /tmp/logo/. Needs pip install bpy pillow.
import sys, math
sys.path.insert(0,'/tmp/lauakad/art')
from kit import *
import bmesh
OUT='/tmp/logo/'
CORAL='#ff6b57'; SUN='#ffb84d'; PINK='#f06aa8'; CREAM='#fff3e2'; INK='#4d3b24'

def sphere(r,h,loc,bevel=0):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,segments=64,ring_count=32,location=loc)
    o=bpy.context.object; return finish(o,h,0)

def lathe(profile,h,loc=(0,0,0)):
    bm=bmesh.new(); n=64; rings=[]
    for r,z in profile:
        rings.append([bm.verts.new((r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z)) for i in range(n)])
    for a,b in zip(rings,rings[1:]):
        for i in range(n): bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new('l',me); bpy.context.collection.objects.link(o)
    for p in o.data.polygons: p.use_smooth=True
    o.location=loc
    return finish(o,h,0)

def shoot(name, el=22, az=0, tilt=None):
    piv=turntable(); piv.rotation_euler.z=math.radians(az)
    bpy.context.view_layer.update()
    camera(points(), el, margin=0.06)
    render(OUT+name+'.png')


import sys
sys.path.insert(0,'/tmp/lauakad/art')
def meeple_up(h,scale=0.46):
    m=meeple(h,depth=0.62); m.rotation_euler=(math.radians(90),0,0); m.scale=(scale,)*3; return m
def shoot2(name,el=14,az=-16,layers=None):
    piv=turntable(); piv.rotation_euler.z=math.radians(az); bpy.context.view_layer.update()
    camera(points(), el, margin=0.07)
    # soft ground shadow
    bpy.ops.mesh.primitive_plane_add(size=40,location=(0,0,0)); g=bpy.context.object; g.is_shadow_catcher=True
    render(OUT+name+'.png')
    if layers:
        for lname,(hide,) in layers.items():
            for o in hide: o.hide_render=True
            g.hide_render=False
            render(OUT+name+'_'+lname+'.png')
            for o in hide: o.hide_render=False
def Lbase(barc=SUN,footc=CORAL,bar_ang=0,foot_ang=0):
    bar=cube(1.1,1.1,2.0,barc,bevel=0.3,seg=10); bar.location=(-0.55,0,2.1); bar.rotation_euler.z=math.radians(bar_ang)
    foot=cube(2.2,1.1,1.1,footc,bevel=0.3,seg=10); foot.location=(0,0,0.55); foot.rotation_euler.z=math.radians(foot_ang)
    return bar,foot
# R1 balanced + layered for animation
scene(1024,128)
bar,foot=Lbase(); ball=sphere(0.55,PINK,(0.58,0,1.1+0.55))
shoot2('R1',layers={'base':([ball],),'ball':([bar,foot],)})
# R2 staggered blocks, leaning ball
scene(1024,128)
bar,foot=Lbase(bar_ang=-5,foot_ang=7); foot.location=(0.05,-0.12,0.55); bar.location=(-0.6,0.05,2.1)
sphere(0.6,PINK,(0.7,-0.1,1.1+0.6))
shoot2('R2',az=-20)
# R3 meeple on the foot
scene(1024,128)
bar,foot=Lbase(footc=PINK); meeple_up(CORAL).location=(0.62,0,1.1+0.5)
shoot2('R3')
# R4 die foot
scene(1024,128)
bar=cube(1.1,1.1,3.1,SUN,bevel=0.3,seg=10); bar.location=(-0.55,0,1.55)
die=cube(1.1,1.1,1.1,CORAL,bevel=0.3,seg=10); die.location=(0.55,0,0.55)
for u,v in ((-0.27,-0.27),(0.27,0.27)):
    s1=sphere(0.13,CREAM,(0.55+u,-0.55,0.55+v)); s1.scale=(1,.3,1)
for u,v in ((-0.27,-0.27),(0.27,0.27),(-0.27,0.27),(0.27,-0.27)):
    s2=sphere(0.13,CREAM,(0.55+u,v,1.1)); s2.scale=(1,1,.3)
shoot2('R4',az=-22)
