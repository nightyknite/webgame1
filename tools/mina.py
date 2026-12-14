"""Blender 5: blender -b --factory-startup --python tools/mina.py"""
import bpy, math, pathlib
from math import sin, cos, pi
bpy.ops.wm.read_factory_settings(use_empty=True)
verts, faces, colors, weights = [], [], [], []
palette = dict(snow='f5f6ff', ink='17213c', violet='7057c2', mint='47ffe1',
               lilac='aa90e0', glint='ddc7ff', shade='7661b9', skin='ffcca7',
               boot='34416c', pink='ce5072', iris='187489', gold='ffba57')
bones = {'Waist':(0,0,.94,None),'Chest':(0,0,1.14,'Waist'),
         'Head':(0,0,1.54,'Chest'),'Hair':(.09,-.15,1.86,'Head'),
         'Tip':(.26,-.35,1.63,'Hair')}
for d,s in [(-1,'L'),(1,'R')]:
    bones.update({'Hip'+s:(d*.126,0,.94,'Waist'),'Knee'+s:(d*.126,0,.51,'Hip'+s),
                  'Foot'+s:(d*.126,0,.14,'Knee'+s),'Arm'+s:(d*.273,0,1.45,'Chest'),
                  'Elbow'+s:(d*.326,0,1.15,'Arm'+s),'Flap'+s:(d*.13,-.1,1.06,'Waist'),
                  'Ribbon'+s:(.15,-.28,1.95,'Head')})

def blend(a,b,h,w=.09):
    def weights_at(z):
        t=max(0,min(1,.5+(z-h)/(2*w)))
        return {a:t,b:1-t}
    return weights_at

def loft(bone,color,rows,n=20):
    # Cross sections are specified from the sole upwards in Blender coordinates.
    for j,(z,x,y,rx,ry) in enumerate(rows):
        base=len(verts)
        for i in range(n):
            angle=2*pi*i/n
            verts.append((x+rx*cos(angle),y+ry*sin(angle),z))
            weights.append(bone(z) if callable(bone) else {bone:1})
            if j:
                a,b=base+i,base+(i+1)%n
                faces.append((a-n,b-n,b,a));colors.append(color)
        if j in (0,len(rows)-1):
            ids=list(range(base,base+n))
            faces.append(ids if j else ids[::-1]);colors.append(color)

def oval(b,c,x,y,z,rx,ry,rz,n=16):
    loft(b,c,[(z+rz*sin(a),x,y,rx*cos(a),ry*cos(a))
              for a in [-1.56+3.12*i/12 for i in range(13)]],n)

def band(b,c,x,y,z,rx,ry,h):
    loft(b,c,[(z-h/2,x,y,rx,ry),(z+h/2,x,y,rx,ry)])

body=blend('Chest','Waist',1.14,.16)
loft(body,'snow',[(z,0,y,w,r) for z,w,r,y in [
    (.873,.288,.19,0),(.98,.277,.176,0),(1.12,.175,.133,0),
    (1.25,.2,.144,0),(1.37,.235,.165,.012),(1.45,.257,.13,0),(1.51,.185,.104,0)]],32)
band('Waist','ink',0,0,1.06,.21,.157,.08)
band('Waist','mint',0,0,1.06,.214,.16,.015)
band('Chest','skin',0,0,1.55,.09,.09,.18)
loft('Chest','ink',[(1.414,0,0,.226,.156),(1.55,0,-.033,.21,.15),
                    (1.59,0,-.044,.197,.138)],32)
band('Chest','mint',0,-.044,1.578,.201,.142,.026)
oval('Chest','ink',0,.173,1.396,.072,.017,.079)
oval('Chest','gold',0,.191,1.396,.05,.01,.058)
oval('Chest','mint',0,.201,1.396,.027,.012,.039)
oval('Chest','ink',0,-.142,1.34,.135,.052,.162)
oval('Chest','mint',0,-.19,1.34,.073,.015,.075)
oval('Chest','ink',0,-.205,1.34,.042,.009,.044)
for d,s in [(-1,'L'),(1,'R')]:
    x=.126*d
    # Split officer's mantle, feather-shaped pauldrons and luminous piping.
    loft('Chest','boot',[(1.10,d*.126,-.11,.026,.019),(1.39,d*.18,-.103,.064,.039),
                        (1.47,d*.198,0,.059,.143),(1.51,d*.171,.01,.037,.088)])
    loft('Chest','violet',[(1.079,d*.11,.12,.009,.009),(1.3,d*.143,.116,.027,.029),
                          (1.458,d*.222,.084,.044,.039)])
    oval('Chest','gold',d*.14,.147,1.314,.015,.009,.018)
    for j,col in enumerate(['ink','mint','snow']):
        z=1.335+j*.031
        loft('Arm'+s,col,[(z,d*.321,0,.112,.127),(z+.04,d*.341,-.01,.138,.145),
                           (z+.115,d*.308,-.016,.122,.126),(z+.17,d*.235,0,.016,.033)])
    loft('Arm'+s,'violet',[(1.395,d*.339,-.139,.06,.019),(1.485,d*.35,-.129,.042,.019),
                           (1.55,d*.389,-.08,.004,.003)])
    oval('Arm'+s,'gold',d*.364,-.146,1.44,.021,.012,.021)
    leg=blend('Hip'+s,'Knee'+s,.51)
    loft(leg,'ink',[(z,x,y,r,r*1.11) for z,r,y in [
        (.125,.065,0),(.31,.093,-.016),(.45,.078,0),(.51,.079,0),
        (.61,.084,0),(.79,.108,0),(.94,.108,0),(1,.071,0)]])
    band('Hip'+s,'violet',x,0,.704,.101,.114,.05)
    band('Knee'+s,'snow',x,-.013,.338,.102,.112,.125)
    band('Knee'+s,'mint',x,-.013,.343,.103,.114,.021)
    loft('Foot'+s,'boot',[(.025,x,.054,.103,.167),(.08,x,.052,.109,.178),
                          (.127,x,.04,.1,.149),(.17,x,0,.084,.092),(.235,x,0,.08,.083)])
    band('Foot'+s,'violet',x,.055,.03,.105,.172,.041)
    oval('Foot'+s,'mint',x,-.114,.083,.08,.014,.024)
    arm=blend('Arm'+s,'Elbow'+s,1.15)
    loft(arm,'snow',[(z,d*w,0,r,r*1.06) for z,w,r in [
        (.9,.343,.062),(1.04,.336,.08),(1.15,.326,.07),(1.37,.299,.092),
        (1.45,.272,.104),(1.51,.254,.062),(1.522,.25,.012)]])
    band('Arm'+s,'violet',d*.306,0,1.36,.099,.103,.067)
    band('Elbow'+s,'boot',d*.343,0,.94,.081,.081,.11)
    band('Elbow'+s,'mint',d*.343,0,.96,.083,.083,.018)
    oval('Elbow'+s,'ink',d*.345,.015,.847,.067,.073,.092)
    loft('Flap'+s,'violet',[(.35,d*.41,-.293,.006,.006),(.56,d*.273,-.25,.163,.024),
                             (.8,d*.165,-.212,.154,.031),(1.066,d*.118,-.121,.101,.04)])
    loft('Flap'+s,'snow',[(.495,d*.355,-.292,.006,.005),(.67,d*.254,-.27,.13,.016),
                           (.88,d*.195,-.219,.119,.023),(1.046,d*.125,-.164,.091,.019)])
    loft('Flap'+s,'mint',[(.4,d*.409,-.299,.005,.005),(.61,d*.403,-.27,.026,.017),
                           (.91,d*.274,-.21,.017,.015)])
# Face and layered bangs
loft('Head','skin',[(z,0,y,w,r) for z,w,r,y in [
    (1.546,.034,.081,.063),(1.59,.12,.139,.034),(1.68,.185,.176,.021),
    (1.79,.192,.189,.012),(1.91,.166,.158,0),(1.98,.09,.08,0)]],40)
oval('Head','lilac',0,-.053,1.823,.221,.216,.237,32)
oval('Head','pink',0,.19,1.636,.039,.009,.009)
for d in (-1,1):
    oval('Head','snow',d*.078,.189,1.733,.053,.015,.043)
    oval('Head','iris',d*.078,.201,1.731,.033,.011,.04)
    oval('Head','ink',d*.078,.209,1.737,.018,.007,.026)
    oval('Head','snow',d*.067,.217,1.75,.01,.005,.01)
    oval('Head','ink',d*.08,.204,1.772,.056,.012,.009)
    loft('Head','ink',[(1.765,d*.106,.2,.01,.006),(1.775,d*.123,.197,.018,.007),
                       (1.796,d*.153,.177,.001,.001)])
    oval('Head','boot',d*.204,-.012,1.723,.047,.08,.088)
    oval('Head','mint',d*.245,-.012,1.723,.011,.055,.056)
    for i in range(3):
        loft('Head',['shade','lilac','glint'][i],[(1.41+i*.055,d*(.217+i*.017),-.15,.002,.002),
             (1.68,d*(.174+i*.013),.05-i*.056,.047,.074),(1.86,d*.174,.08-i*.06,.055,.086),(2,d*.105,0,.051,.043)])
for i in range(-4,5):
    loft('Head','glint' if i%3==0 else 'lilac',[(1.807-.009*abs(i),i*.043-.027,.201-i*i*.005,.002,.003),
        (1.906,i*.041,.152-i*i*.005,.058,.054),(2,i*.028,.091,.05,.045),(2.048,i*.014,0,.028,.02)])
# High side ponytail with curved, individually tapered locks.
for i in range(-4,5):
    loft(blend('Hair','Tip',1.63,.16),['lilac','shade','lilac','glint'][i%4],[
        (1.12+.075*abs(i),.13+i*.063,-.53+.04*sin(i),.002,.002),
        (1.36+.049*abs(i),.243+i*.056,-.443+.041*sin(i),.041,.05),
        (1.56+.021*abs(i),.3+i*.044,-.383+.052*sin(i),.064,.069),
        (1.74,.297+i*.036,-.336+.046*sin(i),.066,.081),
        (1.91,.24+i*.027,-.287+.026*sin(i),.055,.058),
        (1.978,.15+i*.012,-.218,.027,.036)],24)
for d,s in [(-1,'L'),(1,'R')]:
    loft('Head','mint',[(1.937,.153,-.286,.025,.025),(2.023,.153+d*.1,-.273,.081,.047),
                        (2.109,.153+d*.155,-.232,.052,.03),(2.17,.153+d*.228,-.211,.002,.003)])
    loft('Ribbon'+s,'mint',[(1.248,.145+d*.45,-.44,.004,.003),
                            (1.42,.154+d*.375,-.426,.054,.021),
                            (1.62,.153+d*.271,-.384,.04,.018),
                            (1.82,.153+d*.206,-.36,.043,.019),
                            (1.961,.153,-.312,.025,.013)])
oval('Head','gold',.153,-.315,1.968,.071,.047,.07)
oval('Head','iris',.153,-.359,1.968,.043,.012,.045)
mesh=bpy.data.meshes.new('Mina')
mesh.from_pydata(verts,[],faces);mesh.update()
obj=bpy.data.objects.new('Mina',mesh);bpy.context.collection.objects.link(obj)
for name,hexcode in palette.items():
    mat=bpy.data.materials.new(name)
    # glTF reads the shader inputs, not the viewport display colour.
    mat.use_nodes=True
    inputs=mat.node_tree.nodes.get('Principled BSDF').inputs
    inputs['Base Color'].default_value=[(int(hexcode[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
    inputs['Roughness'].default_value=.42
    mesh.materials.append(mat)
for f,c in zip(mesh.polygons,colors):
    f.material_index=list(palette).index(c);f.use_smooth=len(f.vertices)==4
rig=bpy.data.objects.new('Pilot',bpy.data.armatures.new('Pilot'));bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
for name,(x,y,z,parent) in bones.items():
    bone=rig.data.edit_bones.new(name);bone.head=(x,y,z);bone.tail=(x,y,z+.12)
    if parent:bone.parent=rig.data.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
groups={k:obj.vertex_groups.new(name=k) for k in bones}
for i,mapping in enumerate(weights):
    for k,v in mapping.items():
        if v>0:groups[k].add([i],v,'REPLACE')
obj.parent=rig;obj.modifiers.new('Skin','ARMATURE').object=rig
bpy.ops.export_scene.gltf(filepath=str(pathlib.Path(__file__).resolve().parents[1]/'assets/mina.glb'),export_format='GLB',export_animations=False)
