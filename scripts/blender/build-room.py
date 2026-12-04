"""Compose the "My Room" scene from Kenney's Furniture Kit (CC0) and export public/models/room.glb.
Spots where unlocked objects can go are exported as empty nodes named spot_<id>, with
extras {"label": ..., "size": max radius}.
Usage: blender -b --factory-startup --python build-room.py -- <kenney GLTF format dir> <out.glb> [preview.png]"""
import bpy, sys, os, math
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1 :]
KIT, OUT = args[0], args[1]
PREVIEW = args[2] if len(args) > 2 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
room = bpy.data.collections.new("Room")
scene.collection.children.link(room)


def bbox(objs):
    pts = [o.matrix_world @ Vector(c) for o in objs if o.type == "MESH" for c in o.bound_box]
    return (Vector((min(p[i] for p in pts) for i in range(3))), Vector((max(p[i] for p in pts) for i in range(3))))


def place(name, x, y, rot=0, z=0.0):
    """Import a kit model, rotate it about Z, and put its bounding-box min corner at (x, y, z)."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(KIT, name + ".glb"))
    new = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in new if o.parent is None]
    pivot = bpy.data.objects.new(name, None)
    scene.collection.objects.link(pivot)
    for r in roots:
        r.parent = pivot
    pivot.rotation_euler.z = math.radians(rot)
    bpy.context.view_layer.update()
    mn, _ = bbox(new)
    pivot.location += Vector((x, y, z)) - mn
    bpy.context.view_layer.update()
    for o in new + [pivot]:
        for c in o.users_collection:
            c.objects.unlink(o)
        room.objects.link(o)
    return new


W, D = 3, 3  # room size in tiles (x, y); back wall at y = D, left wall at x = 0

# floor + walls
for i in range(W):
    for j in range(D):
        place("floorFull", i, j)
for i in range(W):
    place("wallWindow" if i == 1 else "wall", i, D)
for j in range(D):
    place("wall", -0.05, j, rot=90)
place("wallCorner", -0.05, D - 0.5 + 0.05)

# back wall: bookcase, low shelf under the window, desk + chair, plant
bookcase = place("bookcaseOpen", 0.6, D - 0.25)
place("books", 0.65, D - 0.2, z=0.0)  # a few books on the bottom shelf
lowshelf = place("bookcaseOpenLow", 1.3, D - 0.25)
desk = place("desk", 2.2, D - 0.38)
place("chairDesk", 2.4, D - 0.85, rot=180)
place("lampSquareTable", 2.75, D - 0.25, z=0.384)
place("pottedPlant", 2.7, 0.15)
place("plantSmall2", 1.75, D - 0.2, z=0.4)

# left wall: bed with a nightstand, floor lamp
place("bedSingle", 0.0, 0.35, rot=0)
nightstand = place("cabinetBedDrawerTable", 0.05, 1.55, rot=90)
place("lampRoundFloor", 0.1, 0.05)

# centre: rug
rug = place("rugRound", 1.05, 0.75)

# warm colours: wooden floor, soft wall colour
def tint(prefix, rgb, only_light=False):
    for o in room.objects:
        if not (o.name.startswith(prefix) or (o.parent and o.parent.name.startswith(prefix))):
            continue
        for slot in getattr(o, "material_slots", []):
            m = slot.material
            if not m or not m.use_nodes:
                continue
            bsdf = m.node_tree.nodes.get("Principled BSDF")
            if not bsdf:
                continue
            c = bsdf.inputs["Base Color"].default_value
            if only_light and (c[0] + c[1] + c[2]) / 3 < 0.7:
                continue
            bsdf.inputs["Base Color"].default_value = (*rgb, 1)
tint("floorFull", (0.42, 0.26, 0.15))
tint("wall", (0.62, 0.7, 0.78), only_light=True)

# --- spots ---------------------------------------------------------------
def ray_down(x, y, z_from):
    hit, loc, *_ = scene.ray_cast(bpy.context.view_layer.depsgraph, Vector((x, y, z_from)), Vector((0, 0, -1)))
    return loc.z if hit else None


spots = []


def spot(id_, label, objs, size, z=None, dy=0.0):
    mn, mx = bbox(objs)
    c = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2 + dy, mx.z if z is None else z))
    spots.append((id_, label, c, size))


bpy.context.view_layer.update()
spot("bookcase_top", "Bookcase top", bookcase, 0.17)
bmn, bmx = bbox(bookcase)
shelf_z = ray_down((bmn.x + bmx.x) / 2, (bmn.y + bmx.y) / 2, bmx.z - 0.12)
spot("bookcase_shelf", "Bookcase shelf", bookcase, 0.14, z=shelf_z)
spot("window_shelf", "Under the window", lowshelf, 0.18)
spot("desk", "Desk", desk, 0.17, dy=0.02)
spot("nightstand", "Nightstand", nightstand, 0.12)
spot("rug", "Rug", rug, 0.3)

for id_, label, c, size in spots:
    e = bpy.data.objects.new("spot_" + id_, None)
    e.empty_display_type = "SPHERE"
    e.empty_display_size = size
    e.location = c
    e["label"] = label
    e["size"] = size
    room.objects.link(e)
    print(f"SPOT {id_:15s} {tuple(round(a, 3) for a in c)} size {size}")

# --- export ----------------------------------------------------------------
bpy.ops.object.select_all(action="DESELECT")
for o in room.objects:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_extras=True)
print("EXPORTED", OUT)

# --- optional preview render (with spheres where the spots are) -----------
if PREVIEW:
    for id_, label, c, size in spots:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=size, location=c + Vector((0, 0, size)))
        s = bpy.context.object
        m = bpy.data.materials.new("spot")
        m.diffuse_color = (0.2, 0.9, 0.5, 1)
        m.use_nodes = True
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.2, 0.9, 0.5, 1)
        s.data.materials.append(m)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    target = Vector((W / 2 - 0.1, D / 2 + 0.1, 0.45))
    cam.location = Vector((W + 1.6, -2.0, 2.9))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 32
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.5
    sun.rotation_euler = (math.radians(50), 0, math.radians(30))
    scene.collection.objects.link(sun)
    w = bpy.data.worlds.new("w")
    scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.75, 0.78, 0.85, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.9
    eng = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    scene.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in eng else "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x, scene.render.resolution_y = 960, 640
    scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
    print("RENDERED", PREVIEW)
