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
         'Tip':(.14,-.34,1.57,'Hair')}
for d,s in [(-1,'L'),(1,'R')]:
    bones.update({'Hip'+s:(d*.126,0,.94,'Waist'),'Knee'+s:(d*.126,0,.51,'Hip'+s),
                  'Foot'+s:(d*.126,0,.14,'Knee'+s),'Arm'+s:(d*.273,0,1.45,'Chest'),
                  'Elbow'+s:(d*.326,0,1.15,'Arm'+s),'Flap'+s:(d*.13,-.1,1.06,'Waist')})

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
    (.89,.264,.173,0),(.98,.235,.158,0),(1.12,.175,.133,0),
    (1.25,.2,.144,0),(1.37,.235,.165,.012),(1.45,.257,.13,0),(1.51,.185,.104,0)]],32)
band('Waist','ink',0,0,1.06,.21,.157,.08)
band('Waist','mint',0,0,1.06,.214,.16,.015)
band('Chest','skin',0,0,1.55,.09,.09,.18)
oval('Chest','violet',0,-.028,1.51,.224,.173,.078)
oval('Chest','ink',0,-.142,1.34,.135,.052,.162)
oval('Chest','mint',0,-.19,1.34,.073,.015,.075)
oval('Chest','ink',0,-.205,1.34,.042,.009,.044)
for d,s in [(-1,'L'),(1,'R')]:
    x=.126*d
    leg=blend('Hip'+s,'Knee'+s,.51)
    loft(leg,'ink',[(z,x,y,r,r*1.11) for z,r,y in [
        (.125,.065,0),(.31,.093,-.016),(.45,.078,0),(.51,.079,0),
        (.61,.084,0),(.79,.108,0),(.94,.119,0),(1,.105,0)]])
    band('Hip'+s,'violet',x,0,.704,.101,.114,.05)
    band('Knee'+s,'snow',x,-.013,.338,.102,.112,.125)
    band('Knee'+s,'mint',x,-.013,.343,.103,.114,.021)
    loft('Foot'+s,'boot',[(.025,x,.054,.103,.167),(.08,x,.052,.109,.178),
                          (.127,x,.04,.1,.149),(.17,x,0,.084,.092),(.235,x,0,.08,.083)])
    band('Foot'+s,'violet',x,.055,.03,.105,.172,.041)
    arm=blend('Arm'+s,'Elbow'+s,1.15)
    loft(arm,'snow',[(z,d*w,0,r,r*1.06) for z,w,r in [
        (.9,.343,.062),(1.04,.336,.08),(1.15,.326,.07),(1.37,.299,.092),
        (1.45,.272,.104),(1.51,.254,.062),(1.522,.25,.012)]])
    band('Arm'+s,'violet',d*.306,0,1.36,.099,.103,.067)
    band('Elbow'+s,'boot',d*.343,0,.94,.081,.081,.11)
    band('Elbow'+s,'mint',d*.343,0,.96,.083,.083,.018)
    oval('Elbow'+s,'ink',d*.345,.015,.847,.067,.073,.092)
    loft('Flap'+s,'violet',[(.55,d*.24,-.22,.012,.014),(.76,d*.18,-.176,.113,.035),
                             (.97,d*.134,-.135,.108,.034),(1.066,d*.125,-.112,.086,.03)])
    oval('Flap'+s,'mint',d*.206,-.217,.737,.022,.013,.075)
# Face and layered bangs
loft('Head','skin',[(z,0,y,w,r) for z,w,r,y in [
    (1.546,.034,.081,.063),(1.59,.12,.139,.034),(1.68,.185,.176,.021),
    (1.79,.192,.189,.012),(1.91,.166,.158,0),(1.98,.09,.08,0)]],40)
oval('Head','lilac',0,-.053,1.823,.221,.216,.237,32)
oval('Head','pink',0,.19,1.636,.039,.009,.009)
for d in (-1,1):
    oval('Head','snow',d*.078,.182,1.733,.052,.014,.057)
    oval('Head','iris',d*.078,.194,1.731,.033,.011,.048)
    oval('Head','ink',d*.078,.203,1.742,.018,.007,.032)
    oval('Head','snow',d*.067,.211,1.76,.01,.005,.012)
    oval('Head','ink',d*.08,.187,1.786,.055,.012,.009)
    oval('Head','boot',d*.204,-.012,1.723,.047,.08,.088)
    oval('Head','mint',d*.245,-.012,1.723,.011,.055,.056)
    for i in range(3):
        loft('Head',['shade','lilac','glint'][i],[(1.41+i*.055,d*(.217+i*.017),-.15,.002,.002),
             (1.68,d*(.174+i*.013),.05-i*.056,.047,.074),(1.86,d*.174,.08-i*.06,.055,.086),(2,d*.105,0,.051,.043)])
for i in range(-4,5):
    loft('Head','glint' if i%3==0 else 'lilac',[(1.807-.009*abs(i),i*.043-.027,.201-i*i*.005,.002,.003),
        (1.906,i*.041,.152-i*i*.005,.058,.054),(2,i*.028,.091,.05,.045),(2.048,i*.014,0,.028,.02)])
oval('Head','gold',.092,-.209,1.9,.098,.095,.091)
for i in range(-3,4):
    loft(blend('Hair','Tip',1.57,.145),['glint','shade','lilac'][i%3],[
        (1.19+.034*abs(i),.185+i*.047,-.43-i*.014,.003,.003),
        (1.39,.198+i*.04,-.373,.052,.064),(1.57,.14+i*.036,-.34,.066,.081),
        (1.74,.12+i*.031,-.307,.067,.084),(1.92,.088+i*.02,-.235,.04,.045)])
mesh=bpy.data.meshes.new('Mina')
mesh.from_pydata(verts,[],faces);mesh.update()
obj=bpy.data.objects.new('Mina',mesh);bpy.context.collection.objects.link(obj)
for name,hexcode in palette.items():
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=[(int(hexcode[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
    mat.roughness=.42;mesh.materials.append(mat)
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
