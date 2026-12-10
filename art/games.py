"""One recipe per game. To add a game: write a function that places a few pieces, add it to GAMES,
run render.py and add the name to ART_SLUGS in src/lib/gameIcons.ts."""
import math, os, random
from pathlib import Path
from kit import *

CREAM='#f3e9d8'
HUES={ 'blue':(('#33539f','#4a74c4'),('#7f9bd4','#a3bbe6'),'#27386b'),
       'coral':(('#c4523c','#dd7257'),('#e89a7f','#f2b79f'),'#7d3226'),
       'green':(('#23735f','#3c9478'),('#7fb89f','#a6d2bc'),'#164a3e'),
       'amber':(('#d99a2b','#ecb84a'),('#f2cd80','#f8dea4'),'#8a5a14')}
def palette(hue):
    """one hue in three strengths, cream, and one warm accent"""
    main,soft,deep=HUES[hue]
    acc=HUES['amber'] if hue!='amber' else HUES['blue']
    return dict(main=main,soft=soft,deep=deep,pop=acc[0],cream=CREAM)

def standing(objs, loc, yaw=0, lean=0, scale=1):
    inner=group(objs, rot=(90,0,0))
    return group([inner], loc=loc, rot=(0,lean,yaw), scale=scale)

def tree(x,y,z,s,col):
    for i,(rad,hh) in enumerate([(0.58,0.62),(0.45,0.55),(0.31,0.5)]):
        bpy.ops.mesh.primitive_cone_add(vertices=48,radius1=rad*s,radius2=0.04,depth=hh*s)
        c=bpy.context.object; c.location=(x,y,z+(0.31+i*0.38)*s); finish(c,col,0.07)

def carcassonne(P):
    tile=cube(3.0,3.0,0.5,P['soft'],bevel=0.18)
    city=prism([(-1.38,-0.15),(-0.75,-0.02),(-0.2,0.35),(0.12,0.85),(0.2,1.38),(-1.38,1.38)],0.22,P['cream'],bevel=0.08); city.location.z=0.3
    road=ribbon([(1.46,-0.1),(0.9,-0.12),(0.45,-0.05),(0.15,-0.4),(-0.05,-0.9),(-0.1,-1.46)],0.46,P['cream'],depth=0.12); road.location.z=0.27
    walls=[]
    for x,y,s in [(-0.98,0.9,1.0),(-0.2,0.98,0.72)]:
        tw=disc(0.3*s,0.8*s,P['cream'],bevel=0.06); tw.location=(x,y,0.35+0.4*s)
        bpy.ops.mesh.primitive_cone_add(vertices=48,radius1=0.43*s,radius2=0.03,depth=0.55*s)
        c=bpy.context.object; c.location=(x,y,0.35+0.8*s+0.27*s); finish(c,P['pop'],0.07)
        walls+=[tw,c]
    group([tile,city,road]+walls, loc=(0,0,-0.25), rot=(0,0,22))
    standing([meeple(P['main'])],(0.72,-0.45,1.12),yaw=-22,lean=8,scale=0.98)

def catan(P):
    r=1.28; w=r*math.sqrt(3)/2
    for col,loc in [(P['soft'],(-w-0.03,-0.2,0)),(P['main'],(w+0.03,-0.2,0)),(P['deep'],(0,-0.2+r*1.5+0.04,0))]:
        o=prism(ngon(6,r,math.pi/6),0.46,col,bevel=0.14); o.location=loc
    standing(house(P['cream'],P['pop'],w=1.15,d=0.95,hh=0.72,rh=0.55),(-0.62,-0.45,0.22),yaw=28,scale=1.02)
    tree(0.35,1.65,0.2,1.12,P['cream']); tree(-0.55,2.0,0.2,0.85,P['cream'])
    die=cube(0.8,0.8,0.8,P['cream'],bevel=0.17); pips=[]
    def face(axis,sign,spots):
        for u,v in spots:
            p=disc(0.088,0.05,P['deep'],bevel=0.02)
            if axis=='z': p.location=(u,v,0.4*sign)
            if axis=='y': p.location=(u,0.4*sign,v); p.rotation_euler=(math.radians(90),0,0)
            if axis=='x': p.location=(0.4*sign,u,v); p.rotation_euler=(0,math.radians(90),0)
            pips.append(p)
    a=0.2
    face('z',1,[(-a,-a),(0,0),(a,a)]); face('y',-1,[(-a,a),(a,a),(-a,-a),(a,-a),(0,0)]); face('x',-1,[(-a,0),(a,0)])
    face('x',1,[(-a,-a),(a,a),(a,-a),(-a,a)]); face('y',1,[(0,0)])
    group([die]+pips, loc=(1.35,-0.55,0.66), rot=(0,0,32))

# card numbers use Poppins Bold (free font); point LAUAKAD_FONT at the file if it lives elsewhere
FONT=os.environ.get('LAUAKAD_FONT','/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf')
HUES.update({
 'plum':(('#a8407a','#c75c93'),('#de93b8','#ecb6d0'),'#662449'),
 'violet':(('#5c4aa8','#7a66c4'),('#a595d8','#c2b6e8'),'#382a73'),
 'teal':(('#197a8c','#3099a8'),('#7cc0c8','#a5d7db'),'#0f4a57'),
 'moss':(('#5b7f2e','#789c44'),('#a9c477','#c4d99a'),'#37501a'),
 'brick':(('#a8452f','#c25c42'),('#d99277','#e8b39c'),'#66281a'),
 'sky':(('#3a78b8','#5596d0'),('#92c0e6','#b8d8f2'),'#214a7a'),
})

# ---- more pieces ----
def rrect(w,h,r,n=10,cy=0):
    pts=[]
    for cx,cyy,a0 in [(w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)]:
        for i in range(n+1):
            a=math.radians(a0+90*i/n); pts.append((cx+r*math.cos(a), cyy+cy+r*math.sin(a)))
    return pts

def slab(w,h,d,col,r=0.2,bevel=0.05,loc=(0,0,0)):
    o=prism(rrect(w,h,r),d,col,bevel=min(bevel,d*0.35)); o.location=loc; return o

def flat(pts,d,col,loc=(0,0,0),bevel=0.03,rot=0):
    o=prism(pts,d,col,bevel=bevel); o.location=loc; o.rotation_euler.z=math.radians(rot); return o

def text(s,size,col,loc,d=0.08,rot=0):
    cu=bpy.data.curves.new('t','FONT'); cu.body=s; cu.size=size; cu.align_x='CENTER'; cu.align_y='CENTER'
    cu.font=bpy.data.fonts.load(FONT, check_existing=True); cu.extrude=d/2; cu.bevel_depth=0.012; cu.bevel_resolution=2
    tmp=bpy.data.objects.new('t',cu); bpy.context.collection.objects.link(tmp)
    me=bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    o=bpy.data.objects.new('tm',me); bpy.context.collection.objects.link(o)
    o.data.materials.clear(); o.data.materials.append(mat(col))
    o.location=loc; o.rotation_euler.z=math.radians(rot); return o

def heart(r):
    pts=[]
    for i in range(48):
        t=2*math.pi*i/48
        pts.append((r*(16*math.sin(t)**3)/16, r*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))/16))
    return pts

def star(n,r1,r2,ph=math.pi/2): return [((r1 if i%2==0 else r2)*math.cos(ph+math.pi*i/n),(r1 if i%2==0 else r2)*math.sin(ph+math.pi*i/n)) for i in range(2*n)]

def smooth(o):
    for p in o.data.polygons: p.use_smooth=True
    return o

def ball(r,col,loc,sc=(1,1,1),rot=(0,0,0)):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=5,radius=r)
    me=bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new('s',me); bpy.context.collection.objects.link(o)
    me.materials.append(mat(col)); smooth(o)
    o.location=loc; o.scale=sc; o.rotation_euler=[math.radians(a) for a in rot]; return o

def cone(r1,r2,h,col,loc,rot=(0,0,0),bevel=0.05,v=48):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=v,radius1=r1,radius2=r2,depth=h)
    me=bpy.data.meshes.new('c'); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new('c',me); bpy.context.collection.objects.link(o)
    finish(o,col,bevel); o.location=loc; o.rotation_euler=[math.radians(a) for a in rot]; return o

def coin(col,inner,loc,r=0.55,d=0.2,rot=(0,0,0)):
    a=disc(r,d,col,bevel=0.06); b=disc(r*0.6,0.08,inner,bevel=0.03); b.location=(0,0,d/2)
    return group([a,b],loc=loc,rot=rot)

def card(face, art, w=1.6, h=2.3, d=0.14, border=None):
    """a card lying in XY with its bottom edge at y=0; art() returns objects placed on its face"""
    objs=[slab(w,h,d,border or face,r=0.24,loc=(0,h/2,0))]
    if border: objs.append(slab(w-0.24,h-0.24,0.06,face,r=0.16,bevel=0.02,loc=(0,h/2,d/2)))
    top=d/2+(0.05 if border else 0.02)
    objs+=art(h/2, top)
    return objs

def fan(cards, loc, spread=15, yaw=10, scale=1, lean=-6, shift=0.9):
    """upright fan of cards, first card at the back"""
    gs=[]; n=len(cards)
    for i,objs in enumerate(cards):
        ang=spread*((n-1)/2-i)
        g=group(objs, loc=(-(ang/spread)*shift, 0, i*0.34), rot=(0,0,ang)); gs.append(g)
    inner=group(gs, rot=(90+lean,0,0))
    return group([inner], loc=loc, rot=(0,0,yaw), scale=scale)

def base(col, r=2.0, d=0.34, loc=(0,0,0)):
    o=disc(r,d,col,bevel=0.14); o.location=(loc[0],loc[1],loc[2]); return o

# ---- games ----
def wonders(P):
    c=P['cream']
    for i,(w,col) in enumerate([(3.0,P['soft']),(2.7,c)]):
        o=cube(w,w*0.7,0.22,col,bevel=0.07); o.location=(0,0.25,i*0.22)
    for x in [-0.9,-0.3,0.3,0.9]:
        for y in [-0.45,0.8]:
            col_=disc(0.17,1.2,c,bevel=0.03); col_.location=(x,y,1.05)
            cap=cube(0.44,0.44,0.14,c,bevel=0.04); cap.location=(x,y,1.68)
    o=cube(2.55,1.8,0.26,P['soft'],bevel=0.07); o.location=(0,0.18,1.86)
    standing([prism([(-1.35,0),(1.35,0),(0,0.72)],1.8,P['main'],bevel=0.08)],(0,0.18,1.99))
    standing([disc(0.5,0.2,P['pop'],bevel=0.06), text('7',0.78,P['cream'],(0,0,0.14),d=0.1)],(1.35,-1.1,0.5),yaw=14,lean=9)
    coin(P['pop'],c,(-1.4,-0.95,0.0)); coin(P['pop'],c,(-1.33,-0.98,0.21),rot=(0,0,12)); coin(P['pop'],c,(-0.72,-1.3,0.0),r=0.45)

def azul(P):
    c=P['cream']
    def tile(x,y,z,col,motif,rz=0):
        t=slab(1.3,1.3,0.38,col,r=0.16,bevel=0.08)
        m=[]
        top=0.2
        if motif=='flower':
            for k in range(4): m.append(ball(0.27,c if col!=c else P['main'],(0.25*math.cos(math.pi*k/2+math.pi/4),0.25*math.sin(math.pi*k/2+math.pi/4),top-0.02),sc=(1,1,0.28)))
            m.append(ball(0.15,P['pop'],(0,0,top+0.05),sc=(1,1,0.5)))
        if motif=='diamond':
            m.append(flat(star(4,0.52,0.2),0.1,c,loc=(0,0,top))); m.append(flat(ngon(4,0.18),0.08,P['pop'],loc=(0,0,top+0.07)))
        if motif=='rings':
            for r,cl,z_ in [(0.46,c,0),(0.31,P['main'],0.05),(0.15,c,0.1)]:
                o=disc(r,0.08,cl,bevel=0.03); o.location=(0,0,top+z_); m.append(o)
        if motif=='star':
            m.append(flat(star(8,0.5,0.28),0.1,P['main'] if col==c else c,loc=(0,0,top))); o=disc(0.15,0.1,P['pop'],bevel=0.03); o.location=(0,0,top+0.07); m.append(o)
        return group([t]+m, loc=(x,y,z), rot=(0,0,rz))
    tile(-0.7,0.7,0,P['main'],'flower'); tile(-0.7,-0.7,0,P['pop'],'rings'); tile(0.7,-0.7,0,P['soft'],'diamond')
    g=tile(0.78,0.72,0.8,c,'star'); g.rotation_euler=[math.radians(a) for a in (16,-14,14)]   # being laid into the gap

def dos(P):
    c=P['cream']
    def two(face,ink):
        return card(face, lambda cy,z: [text('2',1.2,ink,(-0.18,cy,z+0.04),d=0.12), text('2',0.52,ink,(-0.4,cy+0.72,z))], border=c)
    def dots(face):
        return card(face, lambda cy,z: [coin(c,P['pop'],(-0.38,cy+0.38,z),r=0.3,d=0.08), coin(c,P['pop'],(-0.38,cy-0.38,z),r=0.3,d=0.08)], border=c)
    fan([dots(P['soft']), two(P['pop'],P['deep']), two(P['main'],c)], (0,0,0))

def uno(P):
    c=P['cream']
    def wheel(cy,z):
        o=[]
        for i,col in enumerate([P['main'],P['pop'],P['soft'],P['deep']]):
            pts=[(0,0)]+[(0.56*math.cos(math.radians(90*i+a*9)),0.56*math.sin(math.radians(90*i+a*9))) for a in range(11)]
            o.append(flat(pts,0.12,col,loc=(0,cy,z+0.02),bevel=0.025))
        return o
    left=card(P['soft'], lambda cy,z: [flat(ngon(3,0.4,math.pi/2),0.1,c,loc=(-0.38,cy,z+0.02))], border=c)
    mid=card(P['main'], lambda cy,z: [text('+4',0.7,c,(-0.28,cy,z+0.04),d=0.12)], border=c)
    front=card(P['deep'], lambda cy,z: wheel(cy,z), border=c)
    fan([left,mid,front], (0,0,0))

def rummy(P):
    c=P['cream']
    def num(n,ink,suit):
        def art(cy,z):
            o=[text(n,0.8,ink,(-0.4,cy+0.62,z),d=0.1)]
            s=heart(0.36) if suit=='h' else ngon(4,0.42,math.pi/2) if suit=='d' else ngon(6,0.36,math.pi/2)
            o.append(flat(s,0.1,ink,loc=(-0.26,cy-0.3,z+0.02)))
            return o
        return card(c,art)
    fan([num('7',P['main'],'h'), num('8',P['deep'],'h'), num('9',P['main'],'h')], (0,0,0))
    for x,y,col in [(1.5,-0.9,P['pop']),(-1.55,-0.8,P['main'])]:
        o=cube(1.0,0.62,0.34,col,bevel=0.1); o.location=(x,y,0.0); o.rotation_euler.z=math.radians(18 if x>0 else -22)

def monopoly(P):
    c=P['cream']
    def prop(band):
        def art(cy,z):
            o=[flat(rrect(1.36,0.5,0.1),0.08,band,loc=(0,cy+0.74,z))]
            for i in range(3): o.append(flat(rrect(1.0-0.14*i,0.15,0.07),0.06,P['soft'],loc=(0,cy+0.16-0.34*i,z-0.01),bevel=0.02))
            return o
        return card(c,art)
    fan([prop(P['pop']), prop(P['deep']), prop(P['main'])], (-0.1,0.45,0))
    standing(house(c,P['main'],w=0.95,d=0.8,hh=0.58,rh=0.46),(1.25,-0.75,-0.1),yaw=-26)
    for i in range(3): coin(P['pop'],c,(-1.25,-0.85,0.05+i*0.21),r=0.55,rot=(0,0,i*9))

def trains(P):
    c=P['cream']
    def wheel(x,y,z,r=0.34):
        a=disc(r,0.2,P['deep'],bevel=0.06); b=disc(r*0.42,0.1,c,bevel=0.03); b.location=(0,0,0.11 )
        g=group([a,b], loc=(x,y,z), rot=(90,0,0)); return g
    # engine
    ch=cube(2.1,1.0,0.3,P['deep'],bevel=0.08); ch.location=(0.55,0,0.5)
    boiler=disc(0.5,1.35,P['main'],bevel=0.08); boiler.location=(0.9,0,1.12); boiler.rotation_euler.y=math.radians(90)
    nose=disc(0.36,0.16,c,bevel=0.05); nose.location=(1.62,0,1.12); nose.rotation_euler.y=math.radians(90)
    cab=cube(0.85,1.05,1.35,P['main'],bevel=0.1); cab.location=(-0.12,0,1.32)
    roof=cube(1.1,1.25,0.24,P['pop'],bevel=0.1); roof.location=(-0.12,0,2.1)
    win=cube(0.46,0.08,0.46,c,bevel=0.05); win.location=(-0.12,-0.54,1.55)
    cone(0.2,0.33,0.6,P['pop'],(1.2,0,1.85)); ball(0.22,P['soft'],(0.62,0,1.62),sc=(1,1,0.8))
    for x in [-0.15,0.7,1.35]:
        for y in [-0.58,0.58]: wheel(x,y,0.35)
    for p,r in [((1.35,0.0,2.5),0.26),((0.98,0.05,2.95),0.34),((0.5,0.1,3.3),0.22)]: ball(r,c,p)
    # wagon
    w=cube(1.35,1.0,0.75,P['soft'],bevel=0.12); w.location=(-1.55,0,0.98)
    wb=cube(1.45,0.9,0.22,P['deep'],bevel=0.06); wb.location=(-1.55,0,0.52)
    for i,col in enumerate([P['pop'],c]):
        o=cube(0.5,0.62,0.5,col,bevel=0.08); o.location=(-1.82+0.56*i,0,1.52); o.rotation_euler.z=math.radians(12-22*i)
    for x in [-1.95,-1.15]:
        for y in [-0.55,0.55]: wheel(x,y,0.32,0.3)
    link=cube(0.4,0.2,0.14,P['deep'],bevel=0.04); link.location=(-0.7,0,0.55)
    for x in [-1.9,-0.95,0.0,0.95,1.8]:
        o=cube(0.3,1.55,0.14,P['soft'],bevel=0.05); o.location=(x,0,-0.04)

def pikoko(P):
    c=P['cream']
    # tail: a fan of feathers behind
    cols=[P['soft'],P['main'],P['soft'],P['main'],P['soft'],P['main'],P['soft']]
    for i,col in enumerate(cols):
        a=-78+26*i
        pts=[(0.0,0.0),(0.34,0.75),(0.5,1.5),(0.42,2.0),(0.2,2.3),(0,2.38),(-0.2,2.3),(-0.42,2.0),(-0.5,1.5),(-0.34,0.75)]
        f=prism(pts,0.16,col,bevel=0.06)
        e1=disc(0.28,0.08,P['pop'],bevel=0.03); e1.location=(0,1.8,0.1)
        e2=disc(0.14,0.08,P['deep'],bevel=0.03); e2.location=(0,1.77,0.15)
        g=group([f,e1,e2], rot=(0,0,-a))
        inner=group([g], rot=(90,0,0))
        group([inner], loc=(0,0.35+0.04*(i%2),0.85))
    ball(0.72,P['deep'],(0,-0.1,0.75),sc=(1,0.95,1.08))
    ball(0.4,P['main'],(0,-0.38,1.95))
    cone(0.12,0.0,0.34,P['pop'],(0,-0.8,1.9),rot=(98,0,0),bevel=0.02)
    for x in [-0.17,0.17]:
        ball(0.12,c,(x,-0.71,2.07)); ball(0.058,P['deep'],(x,-0.82,2.07))
    for x,col in [(-0.16,P['pop']),(0,c),(0.16,P['pop'])]:
        ball(0.09,col,(x,-0.35,2.5-abs(x)*0.5))
    for x in [-0.28,0.28]:
        ball(0.2,P['pop'],(x,-0.4,0.02),sc=(1,1.3,0.55))

def planet(P):
    c=P['cream']
    R=1.45; centre=Vector((0,0,1.5))
    ball(R,P['main'],centre)
    def patch(direction,col,ang,thick=0.05,seed=0):
        """a continent: a raised, wavy cap on the sphere"""
        d=Vector(direction).normalized(); u=d.orthogonal().normalized(); v=d.cross(u)
        bm=bmesh.new(); rng=random.Random(seed); n=48; rings=8
        wob=[1+0.16*math.sin(3*2*math.pi*i/n+seed)+0.1*math.sin(5*2*math.pi*i/n) for i in range(n)]
        mid=bm.verts.new(centre+d*(R+thick)); prev=None
        for k in range(1,rings+1):
            row=[]
            for i in range(n):
                a=math.radians(ang)*wob[i]*k/rings; ph=2*math.pi*i/n
                dirv=(d*math.cos(a)+(u*math.cos(ph)+v*math.sin(ph))*math.sin(a))
                lift=thick if k<rings else -0.02
                row.append(bm.verts.new(centre+dirv*(R+lift)))
            for i in range(n):
                j=(i+1)%n
                if prev is None: bm.faces.new((mid,row[i],row[j]))
                else: bm.faces.new((prev[i],row[i],row[j],prev[j]))
            prev=row
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
        me=bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free()
        o=bpy.data.objects.new('l',me); bpy.context.collection.objects.link(o); me.materials.append(mat(col)); smooth(o)
        return o
    patch((-0.55,-0.75,0.35),P['soft'],36,seed=1); patch((0.65,-0.6,-0.25),c,30,seed=4); patch((0.15,-0.2,1.0),P['soft'],32,seed=2)
    patch((0.9,0.2,0.5),P['pop'],24,seed=6); patch((-0.7,0.35,-0.6),P['pop'],28,seed=3); patch((0.0,0.9,0.1),c,30,seed=5); patch((-0.1,-0.45,-0.9),P['soft'],26,seed=7)
    def on(direction,h):
        d=Vector(direction).normalized(); return d, centre+d*(R+h), d.to_track_quat('Z','Y').to_euler()
    for dd,s in [((-0.3,-0.35,0.9),1.0),((0.1,-0.1,1.0),0.75)]:
        d,p,e=on(dd,0.35*s)
        for k,(rad,hh) in enumerate([(0.3,0.4),(0.22,0.35)]):
            o=cone(rad*s,0.02,hh*s,P['deep'],p+d*(k*0.22*s),bevel=0.03); o.rotation_euler=e
    d,p,e=on((-0.75,-0.65,0.25),0.22); o=cone(0.42,0.02,0.55,c,p,bevel=0.04); o.rotation_euler=e
    ball(0.34,c,(1.35,-0.7,2.7)); ball(0.09,P['soft'],(1.24,-0.99,2.79),sc=(1,0.5,1))
    flat(star(4,0.26,0.08),0.12,P['pop'],loc=(-1.4,-0.5,2.65)).rotation_euler=(math.radians(90),0,0)

def stoneage(P):
    c=P['cream']
    base(P['soft'],r=2.0,d=0.34,loc=(0,0,-0.17))
    wall=disc(0.85,0.85,c,bevel=0.1); wall.location=(-0.35,0.45,0.42)
    cone(1.25,0.06,1.35,P['main'],(-0.35,0.45,1.5),bevel=0.1)
    ball(0.16,P['deep'],(-0.35,0.45,2.22))
    standing([prism([(-0.28,0),(0.28,0),(0.28,0.32),(0.18,0.5),(0,0.56),(-0.18,0.5),(-0.28,0.32)],0.12,P['deep'],bevel=0.04)],(-0.45,-0.4,0.0),yaw=-6)
    for x,y,z in [(0.95,-0.7,0.2),(1.05,-0.28,0.2),(1.0,-0.49,0.55)]:
        o=disc(0.21,1.15,P['deep'],bevel=0.05); o.location=(x,y,z); o.rotation_euler=(0,math.radians(90),math.radians(14))
        for s in [-1,1]:
            e=disc(0.14,0.04,P['pop'],bevel=0.012); a=math.radians(14); e.location=(x+s*0.58*math.cos(a),y+s*0.58*math.sin(a),z); e.rotation_euler=(0,math.radians(90),a)
    for loc,r,col in [((1.05,0.75,0.28),0.45,P['main']),((0.62,1.2,0.2),0.33,P['soft']),((-1.45,-0.55,0.17),0.28,P['main'])]:
        o=gem(col,r=r); place(o,loc,(18,24,len(loc)*17))
    standing([meeple(P['pop'],depth=0.4)],(-1.1,-1.15,0.5),yaw=22,scale=0.46)

def tiivulised(P):
    c=P['cream']
    rng=random.Random(3)
    # nest
    for ring_,(rad,z,th) in enumerate([(1.15,0.05,0.24),(1.3,0.3,0.24),(1.24,0.55,0.2)]):
        bpy.ops.mesh.primitive_torus_add(major_radius=rad,minor_radius=th,major_segments=72,minor_segments=24,location=(0,0,z),rotation=(math.radians(rng.uniform(-4,4)),math.radians(rng.uniform(-4,4)),rng.random()*3))
        o=bpy.context.object; finish(o,P['pop'] if ring_!=1 else ('#b9802a','#d29a3a'),0)
    base(('#b9802a','#d29a3a'),r=1.2,d=0.2,loc=(0,0,0.05))
    for x,y,rz,col in [(-0.62,-0.55,20,c),(0.05,-0.75,-12,P['soft']),(0.66,-0.45,-30,c)]:
        ball(0.35,col,(x,y,0.72),sc=(1,1,1.28),rot=(8,rz*0.6,0))
    # bird
    ball(0.82,P['main'],(0.05,0.25,1.35),sc=(1.0,1.12,0.92))
    ball(0.58,P['soft'],(0.0,-0.28,1.22),sc=(0.95,0.8,0.95))
    ball(0.56,P['main'],(-0.1,-0.12,2.3))
    cone(0.19,0.0,0.46,P['pop'],(-0.19,-0.76,2.22),rot=(96,0,-8),bevel=0.02)
    for x in [-0.37,0.09]:
        ball(0.14,c,(x,-0.57,2.46)); ball(0.07,P['deep'],(x-0.012,-0.7,2.46))
    for x,s in [(-0.78,-1),(0.88,1)]:
        ball(0.5,P['deep'],(x,0.28,1.4),sc=(0.34,1.12,0.72),rot=(18,s*18,0))
    for i,a in enumerate([-26,0,26]):
        ball(0.5,P['deep'] if i%2 else P['main'],(0.05+a*0.011,1.28,1.68),sc=(0.3,1.05,0.16),rot=(32,0,-a))
    for x,z,r in [(-0.22,2.86,0.13),(-0.02,2.93,0.1)]: ball(r,P['deep'],(x,-0.02,z),sc=(0.7,0.7,1.5),rot=(-10,20 if x>-0.1 else -10,0))

def metsas(P):
    c=P['cream']
    base(P['soft'],r=1.9,d=0.34,loc=(0,0,-0.17))
    trunk=cone(0.78,0.58,1.9,c,(0,0.15,0.95),bevel=0.1)
    for loc,r,col in [((0,0.2,2.65),1.1,P['main']),((-0.9,0.25,2.25),0.65,P['deep']),((0.92,0.3,2.3),0.68,P['deep']),((0.25,0.1,3.45),0.68,P['main'])]:
        ball(r,col,loc,sc=(1,0.9,0.9))
    standing([prism([(-0.3,0),(0.3,0),(0.3,0.42),(0.2,0.62),(0,0.7),(-0.2,0.62),(-0.3,0.42)],0.14,P['deep'],bevel=0.05)],(0,-0.58,0.0))
    standing([disc(0.24,0.14,P['deep'],bevel=0.04), disc(0.16,0.2,P['pop'],bevel=0.03)],(0.02,-0.49,1.28))
    def shroom(x,y,s,col):
        st=disc(0.13*s,0.5*s,c,bevel=0.05); st.location=(x,y,0.25*s)
        ball(0.38*s,col,(x,y,0.52*s),sc=(1,1,0.68))
        for dx,dy in [(-0.15,-0.28),(0.18,-0.22),(0.02,-0.05)]:
            ball(0.065*s,c,(x+dx*s,y+dy*s,(0.52+0.25*math.sqrt(max(0,1-((dx*dx+dy*dy)/0.38**2))))*s),sc=(1,1,0.5))
    shroom(-1.2,-0.7,1.25,P['pop']); shroom(-0.72,-1.2,0.8,P['pop']); shroom(1.22,-0.65,1.0,P['pop'])

def splendor(P):
    off=[(-0.8,0.25,0),(-0.7,0.2,0.37),(-0.86,0.3,0.74),(-0.74,0.24,1.11)]
    for (x,y,z),(col,ring) in zip(off,[(P['main'],P['cream']),(P['soft'],P['cream']),(P['main'],P['cream']),(P['pop'],P['cream'])]):
        group(token(col,ring,r=1.0), loc=(x,y,z))
    place(gem(P['main'],r=1.25),(0.72,-0.6,1.12),(-12,13,8))
    place(gem(P['soft'],r=0.7),(-0.74,0.24,2.07),(0,0,22))          # rests on the stack
    place(gem(P['pop'],r=0.58),(-0.75,-1.15,0.3),(48,-30,12))


# ---- Brain Games shelf ----
def six(P):
    c=P['cream']
    def num(n,ink,heads):
        def art(cy,z):
            o=[text(n,0.78,ink,(0,cy+0.5,z),d=0.1)]
            for i in range(heads): o.append(ball(0.14,ink,(-0.3+0.3*i,cy-0.55,z+0.04),sc=(1,1,0.5)))
            return o
        return card(c,art)
    fan([num('12',P['soft'],1),num('55',P['main'],7) if False else num('55',P['main'],5),num('6',P['deep'],1)],(0,0,0))

def saboteur(P):
    c=P['cream']
    def path(rot):
        t=slab(1.5,1.5,0.3,P['soft'],r=0.2,bevel=0.07)
        r1=flat([(-0.2,-0.75),(0.2,-0.75),(0.2,0.2),(-0.2,0.2)],0.1,P['deep'],loc=(0,0,0.18))
        r2=flat([(-0.75,-0.2),(0.75,-0.2),(0.75,0.2),(-0.75,0.2)],0.1,P['deep'],loc=(0,0,0.18))
        return group([t,r1,r2],rot=(0,0,rot))
    group([path(0)],loc=(-0.95,0.3,0)); group([path(90)],loc=(0.65,0.3,0)); group([path(0)],loc=(0.65,1.95,0))
    for loc,r,col in [((1.15,-1.25,0.3),0.5,P['pop']),((0.5,-1.5,0.22),0.34,P['pop']),((1.75,-0.75,0.2),0.3,P['pop'])]:
        place(gem(col,r=r),loc,(14,20,40))
    h=disc(0.1,2.6,'#b9802a',bevel=0.03); h.rotation_euler=(0,math.radians(90),0); h.location=(-1.3,-1.4,0.1)
    for s_ in (-1,1): cone(0.2,0.02,0.9,P['deep'],(-2.5,-1.4+s_*0.45,0.1),rot=(-s_*90,0,0),bevel=0.03)

def themind(P):
    c=P['cream']
    def num(n,col,ink):
        return card(col,lambda cy,z:[text(n,1.2,ink,(0,cy,z+0.03),d=0.12)],border=c)
    fan([num('12',P['soft'],P['deep']),num('64',P['main'],c),num('37',P['deep'],c)],(0,0,0),spread=16)
    ball(0.3,P['pop'],(1.55,-0.9,0.3)); ball(0.2,P['pop'],(-1.5,-0.95,0.2))

def duet(P):
    c=P['cream']; n=5; step=0.5
    def key(rows):
        def art(cy,z):
            o=[]
            for i in range(n):
                for j in range(n):
                    col=rows[i][j]
                    o.append(slab(0.42,0.42,0.1,col,r=0.08,bevel=0.03,loc=(-1*step+j*step-0.0,cy-1*step+0.5*step*0+ (2-i)*step,z+0.03)))
            return o
        return card(c,art,w=3.0,h=3.0,border=c)
    A=P['main'];B=P['deep'];S=P['soft']
    rows=[[S,A,S,S,B],[S,S,A,S,S],[B,S,S,A,S],[S,A,S,S,S],[S,S,S,B,A]]
    g=key(rows)
    inner=group(g,rot=(90-12,0,0)); group([inner],loc=(0,0,0),rot=(0,0,-8))
    standing([meeple(P['pop'],depth=0.5)],(1.9,-0.7,0.05),yaw=-20,scale=0.8)

def outfoxed(P):
    c=P['cream']; O='#e07a2a'
    ball(1.05,(O,O),(0,0,1.2),sc=(1.05,0.9,0.95))
    for x,s in [(-0.75,-1),(0.75,1)]:
        cone(0.4,0.02,1.0,(O,O),(x,0.05,2.25),rot=(0,s*10,0),bevel=0.04)
        cone(0.22,0.02,0.7,P['deep'],(x,-0.17,2.2),rot=(0,s*10,0),bevel=0.03)
    ball(0.55,c,(0,-0.62,0.88),sc=(1.15,0.95,0.72))
    ball(0.17,P['deep'],(0,-1.08,1.05))
    for x in [-0.38,0.38]:
        ball(0.2,c,(x,-0.82,1.52)); ball(0.1,P['deep'],(x,-0.97,1.52))
    r=bpy.ops.mesh.primitive_torus_add(major_radius=0.55,minor_radius=0.1,major_segments=48,minor_segments=16,location=(1.35,-1.15,0.75),rotation=(math.radians(90),0,0))
    t=bpy.context.object; finish(t,P['pop'],0)
    h=disc(0.09,0.8,P['deep'],bevel=0.03); h.location=(1.75,-1.15,0.3); h.rotation_euler=(0,math.radians(40),0)
    ball(0.5,'#cfe6ee',(1.35,-1.19,0.75),sc=(1,0.12,1))

def halligalli(P):
    c=P['cream']
    base(P['deep'],r=1.6,d=0.3,loc=(0,0,0.0))
    ball(1.15,P['pop'],(0,0,0.55),sc=(1,1,0.85))
    ball(0.28,c,(0,0,1.62)); disc_=disc(1.25,0.14,P['soft'],bevel=0.04); disc_.location=(0,0,0.28)
    for loc,col,r in [((1.6,-1.2,0.35),P['main'],0.38),((-1.7,-1.0,0.3),P['soft'],0.32),((-1.1,-1.6,0.28),P['main'],0.28)]:
        ball(r,col,loc); cone(0.05,0.02,0.2,P['deep'],(loc[0],loc[1],loc[2]+r+0.05),bevel=0.01)

def mmm(P):
    Y='#f0b53a'; Y2='#f7cc62'
    w=prism([(-1.4,0),(1.4,0),(1.4,1.5)],2.0,(Y,Y2),bevel=0.1)
    w.rotation_euler=(math.radians(90),0,0); w.location=(0,0.3,0)
    for (x,z,r) in [(0.8,0.5,0.26),(0.2,0.3,0.18),(1.0,1.0,0.17),(-0.5,0.2,0.13)]:
        h=disc(r,0.08,'#c98a1c',bevel=0.02); h.rotation_euler=(math.radians(90),0,0); h.location=(x,-0.72,z)
    G='#b9bcc9'
    ball(0.5,(G,G),(-1.6,-1.35,0.45),sc=(1.3,1,0.9))
    for x in [-1.95,-1.4]: ball(0.26,P['soft'],(x,-1.3,0.95),sc=(1,0.35,1))
    ball(0.12,P['deep'],(-2.1,-1.45,0.5)); ball(0.05,P['deep'],(-2.03,-1.62,0.65))

def whodidit(P):
    c=P['cream']; T='#c9915a'
    ball(0.85,(T,T),(0,0.1,0.8),sc=(1,0.9,1.0))
    ball(0.8,c,(0,-0.55,0.55),sc=(0.9,0.5,0.8))
    for x in [-0.4,0.4]: ball(0.22,(T,T),(x,-0.4,0.12),sc=(1,1.3,0.55))
    ball(0.95,(T,T),(0,-0.05,1.9))
    for x,s_ in [(-0.95,-1),(0.95,1)]: ball(0.5,P['deep'],(x,0.0,1.8),sc=(0.55,0.5,1.25),rot=(0,s_*14,0))
    ball(0.5,c,(0,-0.75,1.62),sc=(1.1,0.9,0.75)); ball(0.2,P['deep'],(0,-1.2,1.75))
    for x in [-0.38,0.38]: ball(0.2,c,(x,-0.9,2.25)); ball(0.1,P['deep'],(x,-1.04,2.25))
    pd=disc(0.85,0.06,P['main'],bevel=0.02); pd.location=(1.9,-1.1,0.03)
    ball(0.3,P['main'],(1.35,-1.8,0.08),sc=(1,1,0.3))

def qork(P):
    c=P['cream']; K='#d6a265'
    for x,y in [(-1.0,-0.8),(0.9,-0.9),(-0.1,0.3)]:
        o=disc(0.34,0.8,(K,K),bevel=0.06); o.location=(x,y,0.4)
    cone(1.1,0.75,1.5,P['main'],(0.9,0.35,0.78),rot=(0,0,0),bevel=0.08)
    cu=disc(0.6,0.1,P['deep'],bevel=0.03); cu.location=(0.9,0.35,1.55)
    d=cube(0.7,0.7,0.7,c,bevel=0.15); d.location=(-1.4,0.9,0.35); d.rotation_euler.z=math.radians(25)
    for dx,dy in [(-0.15,-0.15),(0.15,0.15),(0,0)]:
        p=disc(0.08,0.05,P['deep'],bevel=0.015); p.location=(-1.4+dx,0.9+dy,0.72); p.rotation_euler.z=math.radians(25)

def hues(P):
    cols=['#e9564a','#f08a3a','#f4c33c','#9cc94a','#35a37a','#3aa0c9','#4a63c9','#8a55c4','#d655a0']
    for i,col in enumerate(cols):
        r,c_=divmod(i,3)
        slab(1.0,1.0,0.3,(col,col),r=0.18,bevel=0.08,loc=(-1.1+1.1*c_,1.1-1.1*r,0))
    cone(0.0,0.3,1.0,P['deep'],(0.0,-1.0,0.9),bevel=0.04,rot=(180,0,0)); ball(0.32,P['pop'],(0.0,-1.0,1.55))

def dobble(P):
    c=P['cream']
    for loc,col in [((-0.6,0.4,0),P['soft']),((0.8,-0.2,0.27),c)]:
        base(col,r=1.55,d=0.26,loc=loc)
    z=0.4
    flat(star(5,0.42,0.18),0.1,P['pop'],loc=(0.45,0.0,z+0.01),rot=0)
    flat(heart(0.45),0.1,P['main'],loc=(1.2,-0.7,z),bevel=0.03)
    ball(0.28,P['deep'],(0.5,-0.78,z+0.1),sc=(1,1,0.4)); ball(0.2,P['soft'],(1.25,0.35,z+0.08),sc=(1,1,0.4))
    flat(star(6,0.3,0.14),0.1,P['main'],loc=(-0.9,0.7,0.14),rot=20)
    flat(heart(0.33),0.1,P['deep'],loc=(-0.3,0.2,0.14),bevel=0.03); ball(0.2,P['pop'],(-0.7,-0.1,0.18),sc=(1,1,0.4))

def gotfive(P):
    c=P['cream']
    rack=cube(3.6,0.7,0.8,P['deep'],bevel=0.14); rack.location=(0,0.15,0.4)
    for i,(n,col) in enumerate([('7',P['soft']),('2',c),('9',P['pop']),('4',c),('5',P['soft'])]):
        x=-1.4+0.7*i
        standing([slab(0.62,0.9,0.2,col,r=0.1,bevel=0.04), text(n,0.5,P['deep'],(0,0,0.12),d=0.08)],(x,-0.28,0.55+0.0),yaw=0,lean=-6)
    standing([slab(0.7,1.0,0.2,P['main'],r=0.1,bevel=0.04), text('?',0.6,c,(0,0,0.12),d=0.08)],(1.3,-1.45,0.1),yaw=-14,lean=-6)

def courtisans(P):
    c=P['cream']
    def cardd(col,sym):
        return card(c,lambda cy,z:[flat(sym,0.1,col,loc=(0,cy,z+0.02),bevel=0.03)],border=col)
    fan([cardd(P['soft'],heart(0.5)),cardd(P['main'],star(5,0.5,0.22))],(0.15,0.3,-0.5),spread=18)
    ring=cone(0.95,0.8,0.7,P['pop'],(0,-1.2,0.35),bevel=0.07)
    for i in range(5):
        a=2*math.pi*i/5
        cone(0.2,0.02,0.75,P['pop'],(0.88*math.cos(a)*0.95,-1.2+0.88*math.sin(a)*0.95,1.0),bevel=0.03)
        ball(0.12,P['main'] if i%2 else c,(0.88*math.cos(a)*0.95,-1.2+0.88*math.sin(a)*0.95,1.45))

def magickeys(P):
    c=P['cream']
    body=cube(2.2,1.5,1.0,P['main'],bevel=0.12); body.location=(0,0.3,0.5)
    lid=disc(0.75,2.2,P['deep'],bevel=0.1); lid.rotation_euler=(0,math.radians(90),0); lid.location=(0,0.3,1.0); lid.scale=(1,1,1)
    lock=cube(0.4,0.1,0.5,P['pop'],bevel=0.04); lock.location=(0,-0.5,0.95)
    place(gem(P['pop'],r=0.6),(0.8,1.55,0.35),(10,15,20))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.34,minor_radius=0.1,major_segments=36,minor_segments=14,location=(-1.7,-1.25,0.12)); finish(bpy.context.object,P['pop'],0)
    sh=cube(1.0,0.16,0.14,P['pop'],bevel=0.04); sh.location=(-1.0,-1.25,0.12)
    for x in [-0.78,-0.55]:
        t=cube(0.12,0.3,0.14,P['pop'],bevel=0.03); t.location=(x,-1.38,0.12)

def pakapikk(P):
    c=P['cream']; SK='#f2c7a2'
    ball(0.8,(SK,SK),(0,0,1.45))
    ball(0.12,P['deep'],(-0.28,-0.72,1.62)); ball(0.12,P['deep'],(0.28,-0.72,1.62))
    ball(0.18,'#e7a082',(0,-0.8,1.4))
    ball(0.8,c,(0,-0.3,0.95),sc=(1,0.7,0.9)); 
    cone(0.95,0.04,2.0,P['main'],(0,0.05,2.8),rot=(8,0,0),bevel=0.05)
    ball(0.2,c,(0.08,0.25,3.85))
    ball(0.7,P['soft'],(0,0.1,0.45),sc=(1.05,0.8,1.0))
    for x in [-0.45,0.45]: ball(0.25,P['deep'],(x,-0.25,0.05),sc=(0.9,1.3,0.55))
    for x in [-0.95,0.95]: ball(0.25,SK,(x,-0.1,1.4))

# folder name: (recipe, camera height in degrees, hue)
GAMES={'carcassonne':(carcassonne,32,'blue'),'catan':(catan,40,'coral'),
      '7-wonders':(wonders,30,'amber'),'azul':(azul,48,'teal'),'dos':(dos,18,'violet'),'game-of-trains':(trains,24,'brick'),
      'metsas':(metsas,22,'moss'),'monopoly-deal':(monopoly,26,'teal'),'pikoko':(pikoko,20,'teal'),'planet':(planet,16,'sky'),
      'rummy':(rummy,22,'coral'),'stone-age':(stoneage,32,'brick'),'tiivulised':(tiivulised,22,'sky'),'uno':(uno,18,'coral'),
      'splendor':(splendor,24,'green'),
      '6-votab':(six,20,'brick'),'saboteur':(saboteur,34,'moss'),'the-mind':(themind,18,'violet'),'codenames-duet':(duet,26,'teal'),
      'outfoxed':(outfoxed,22,'coral'),'halli-galli':(halligalli,26,'green'),'mmm-juust':(mmm,24,'brick'),'who-did-it':(whodidit,22,'plum'),
      'qork':(qork,28,'sky'),'hues-and-cues':(hues,30,'plum'),'dobble':(dobble,36,'violet'),'got-five':(gotfive,22,'amber'),
      'courtisans':(courtisans,24,'plum'),'magic-keys':(magickeys,26,'teal'),'pakapikk':(pakapikk,18,'brick')}
HUES['green']=(('#2b8a6f','#46ad8c'),('#8fcbb2','#b5dfcc'),'#1d5c4b')

def build(name, res, samples):
    recipe,elevation,hue=GAMES[name]
    scene(res,samples); recipe(palette(hue))
    return elevation
