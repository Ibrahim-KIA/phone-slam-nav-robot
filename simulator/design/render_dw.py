"""DW-01 concept model. Millimetre dimensions are visual envelopes, not fabrication drawings."""
import bpy, math, os, sys
from mathutils import Vector
from pathlib import Path
from math import radians
out=Path(sys.argv[sys.argv.index("--")+1]).resolve() if "--" in sys.argv else Path.cwd()
out.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def material(n,c,metal=0,rough=.5,em=0):
 m=bpy.data.materials.new(n);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 for key,val in [('Base Color',(*c,1)),('Metallic',metal),('Roughness',rough),('Emission Color',(*c,1)),('Emission Strength',em)]:p.inputs[key].default_value=val
 return m
acid=material('DW chartreuse',(.59,.72,.025),.21,.28)
satin=material('Anthracite composite',(.038,.049,.044),.18,.38)
rubber=material('Tire rubber',(.017,.024,.024),0,.53)
alloy=material('Brushed aluminium',(.40,.45,.39),.82,.31)
glass=material('Smoke canopy',(.025,.067,.086),.45,.19)
white=material('Front light',(.89,.96,.66),.05,.3,1.6)
red=material('Rear light',(.74,.055,.035),0,.38,1.0)
floor=material('Warm graphite studio',(.056,.067,.056),.04,.53)
def coat(o,mat,bevel=0):
 o.data.materials.append(mat)
 if bevel:
  b=o.modifiers.new('Machined edge radii','BEVEL');b.width=bevel;b.segments=3
  o.modifiers.new('Corner-weighted normals','WEIGHTED_NORMAL')
 return o
def block(name,location,dims,mat,bevel=.004):
 bpy.ops.mesh.primitive_cube_add(size=1,location=location);o=bpy.context.object;o.name=name;o.dimensions=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return coat(o,mat,bevel)
def cyl(name,location,radius,depth,mat,bevel=.002):
 bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=radius,depth=depth,location=location,rotation=(radians(90),0,0))
 o=bpy.context.object;o.name=name
 return coat(o,mat,bevel)
def shell(name, sections, mat,bevel=.005):
 v=[]; f=[]
 for x,width,zlo,zhi in sections:v += [(x,-width,zlo),(x,width,zlo),(x,width,zhi),(x,-width,zhi)]
 f.append((3,2,1,0))
 for i in range(len(sections)-1):
  for j in range(4):
   a=i*4+j;b=i*4+(j+1)%4
   f.append((a,b,b+4,a+4))
 f.append(tuple(range(len(v)-4,len(v))))
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(v,[],f);mesh.update()
 obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj);coat(obj,mat,bevel);return obj
def text(name,word,where,size,mat,rotation=(0,0,0)):
 c=bpy.data.curves.new(name,'FONT');c.body=word;c.size=size;c.align_x='CENTER';c.align_y='CENTER';c.extrude=.00025
 o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.location=where;o.rotation_euler=rotation;o.data.materials.append(mat)
 return o
# Nominal 290 mm body, 170 mm wheel span, 0.17 m conservative radius.
block('Removable dark lower deck',(0,0,.040),(.273,.133,.038),satin,.009)
shell('DW-01 formed main shell',[
 (-.145,.059,.060,.077),(-.112,.075,.055,.092),(-.028,.080,.049,.098),(.067,.080,.050,.096),(.119,.072,.054,.078),(.145,.052,.060,.066)
],acid,.006)
shell('Tinted sensor canopy',[
 (-.074,.048,.093,.104),(-.039,.055,.095,.133),(.021,.055,.095,.137),(.073,.049,.094,.102)
],glass,.004)
block('Sensor fascia',(.147,0,.063),(.006,.058,.016),satin,.002)
for x in (-.091,.092):
 for side in (-1,1):
  y=side*.073
  cyl('Tire', (x,y,.031),.029,.025,rubber)
  cyl('Hub',(x,y+side*.014,.031),.018,.004,alloy)
  cyl('Centre cap',(x,y+side*.016,.031),.008,.003,satin)
for sign in (-1,1):
 block('Fascia lamp',(.140,sign*.046,.064),(.012,.019,.007),white,.002)
 block('Rear lamp',(-.142,sign*.046,.069),(.009,.022,.006),red,.002)
text('Cowl brand','DW',(.094,0,.0905),.028,satin,(radians(19.1),0,radians(90)))
text('Side mark L','DW / 01',(0,-.081,.075),.015,satin,(radians(90),0,0))
block('Studio deck',(0,0,-.014),(8,8,.022),floor,.0)
def look(o,point): o.rotation_euler=(Vector(point)-o.location).to_track_quat('-Z','Y').to_euler()
for n,loc,col,power,size in [
 ('Key softbox',(.55,-.51,.7),(1,.94,.79),58,.52),
 ('Fill',(-.48,-.31,.44),(.63,.88,1),23,.41),
 ('Rim',(-.12,.56,.5),(.87,1,.59),63,.43)
]:
 d=bpy.data.lights.new(n,'AREA');d.color=col;d.energy=power;d.shape='DISK';d.size=size
 o=bpy.data.objects.new(n,d);bpy.context.collection.objects.link(o);o.location=loc;look(o,(0,0,0))
d=bpy.data.cameras.new('DW product camera');cam=bpy.data.objects.new('DW product camera',d)
bpy.context.collection.objects.link(cam);cam.location=(.50,-.57,.40);look(cam,(0,0,.056));d.type='ORTHO';d.ortho_scale=.48
scene=bpy.context.scene;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=42;scene.cycles.use_denoising=False
scene.render.resolution_x=1100;scene.render.resolution_y=700;scene.render.resolution_percentage=100
scene.world.color=(.08,.09,.075)
scene.view_settings.exposure=-.27
scene.render.image_settings.file_format='JPEG';scene.render.image_settings.quality=94
scene.render.filepath='//DW-01-Concept.jpg'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'DW-01-Concept.blend'))
bpy.ops.render.render(write_still=True)
