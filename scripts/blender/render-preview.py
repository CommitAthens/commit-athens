import bpy, sys, math
from mathutils import Vector
args = sys.argv[sys.argv.index("--")+1:]
src, out = args[0], args[1]
elev = float(args[2]) if len(args) > 2 else 25
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs=[o for o in bpy.context.scene.objects if o.type=='MESH']
pts=[o.matrix_world @ v.co for o in objs for v in o.data.vertices]
mn=Vector((min(p[i] for p in pts) for i in range(3))); mx=Vector((max(p[i] for p in pts) for i in range(3)))
c=(mn+mx)/2; r=(mx-mn).length/2
sc=bpy.context.scene
cam=bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera=cam
el=math.radians(elev); az=math.radians(-35)
d=r*2.6
cam.location=c+Vector((math.cos(el)*math.sin(az)*d, -math.cos(el)*math.cos(az)*d, math.sin(el)*d))
cam.rotation_euler=(c-cam.location).to_track_quat('-Z','Y').to_euler()
for loc,e in [((3,-3,5),4),((-4,-2,3),2)]:
    L=bpy.data.objects.new("l", bpy.data.lights.new("l","SUN")); L.data.energy=e; L.location=loc
    L.rotation_euler=(Vector((0,0,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(L)
w=bpy.data.worlds.new("w"); sc.world=w; w.use_nodes=True; w.node_tree.nodes["Background"].inputs[0].default_value=(0.6,0.6,0.65,1); w.node_tree.nodes["Background"].inputs[1].default_value=0.8
sc.render.engine='BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
sc.render.resolution_x=sc.render.resolution_y=640
sc.render.filepath=out
bpy.ops.render.render(write_still=True)
print("RENDERED", out)
