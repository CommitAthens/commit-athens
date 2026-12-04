"""Rebuild a cup-like scan as a clean surface of revolution and bake the scan's colours onto it.
Usage: blender -b --factory-startup --python lathe.py -- in.glb out.glb"""
import bpy, bmesh, sys, math
import numpy as np
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index("--") + 1 :]
SRC, OUT = args[0], args[1]
TEX = 2048
N = 128  # segments around

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
hi = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = hi
hi.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = hi.data


def pct(vals, p):
    s = sorted(vals)
    return s[min(len(s) - 1, int(p * len(s)))]


# --- level the table and centre the cup (same as clean.py) ---
zmax = max(v.co.z for v in me.vertices)
top = [v.co for v in me.vertices if v.co.z > 0.6 * zmax]
cx, cy = pct([p.x for p in top], 0.5), pct([p.y for p in top], 0.5)
R = pct([math.hypot(p.x - cx, p.y - cy) for p in top], 0.95)
ring = [v.co for v in me.vertices if 1.3 * R < math.hypot(v.co.x - cx, v.co.y - cy) < 2.5 * R]
n = len(ring)
S = lambda f: sum(f(p) for p in ring)
A = Matrix(((S(lambda p: p.x * p.x), S(lambda p: p.x * p.y), S(lambda p: p.x)),
            (S(lambda p: p.x * p.y), S(lambda p: p.y * p.y), S(lambda p: p.y)),
            (S(lambda p: p.x), S(lambda p: p.y), n)))
a, b, c = A.inverted() @ Vector((S(lambda p: p.x * p.z), S(lambda p: p.y * p.z), S(lambda p: p.z)))
normal = Vector((-a, -b, 1)).normalized()
me.transform(Matrix.Translation(-Vector((cx, cy, a * cx + b * cy + c))))
me.transform(normal.rotation_difference(Vector((0, 0, 1))).to_matrix().to_4x4())

# keep the scan near the cup only (bake source)
bm = bmesh.new()
bm.from_mesh(me)
H0 = max(v.co.z for v in bm.verts if math.hypot(v.co.x, v.co.y) < R)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < H0 * 0.015 or math.hypot(v.co.x, v.co.y) > 1.15 * R], context="VERTS")
bm.to_mesh(me)
bm.free()

# --- measure the cup: axis per slice, then fit radius r(z) = r0 + k z ---
verts = [v.co.copy() for v in me.vertices]
H = pct([p.z for p in verts], 0.995)
mid = [p for p in verts if 0.15 * H < p.z < 0.8 * H]
ax, ay = sum(p.x for p in mid) / len(mid), sum(p.y for p in mid) / len(mid)
me.transform(Matrix.Translation(Vector((-ax, -ay, 0))))
verts = [v.co.copy() for v in me.vertices]
zs, rs = [], []
SL = 30
for i in range(SL):
    z0, z1 = H * (0.08 + 0.8 * i / SL), H * (0.08 + 0.8 * (i + 1) / SL)
    d = [math.hypot(p.x, p.y) for p in verts if z0 <= p.z < z1]
    if len(d) > 30:
        zs.append((z0 + z1) / 2)
        rs.append(pct(d, 0.85))
k, r0 = np.polyfit(zs, rs, 1)
print(f"cup height {H:.3f}, radius bottom {r0:.3f} top {r0 + k * H:.3f}")
rad = lambda z: r0 + k * z

# --- build the lathe mesh: outer wall, rolled lip, inner wall, inner floor, outer bottom ---
L = 0.018 * H  # lip radius (wall is 2L thick at the top)
T = 2 * L
prof = []  # (radius, z, uv_v)
M = 48
for i in range(M + 1):  # outer wall
    z = (H - L) * i / M
    prof.append((rad(z), z, 0.02 + 0.66 * i / M))
for j in range(1, 12):  # lip: half circle over the top
    th = math.pi * j / 12
    rc = rad(H - L) - L
    prof.append((rc + L * math.cos(th), H - L + L * math.sin(th), 0.68 + 0.06 * j / 12))
for i in range(M + 1):  # inner wall, top to floor
    z = (H - L) - (H - L - T) * i / M
    prof.append((rad(z) - T, z, 0.74 + 0.2 * i / M))

bm = bmesh.new()
uvl = bm.loops.layers.uv.new("UVMap")
grid = []
for (r, z, _) in prof:
    row = [bm.verts.new((r * math.cos(2 * math.pi * s / N), r * math.sin(2 * math.pi * s / N), z)) for s in range(N)]
    grid.append(row)
for i in range(len(prof) - 1):
    for s in range(N):
        s2 = (s + 1) % N
        f = bm.faces.new((grid[i][s], grid[i][s2], grid[i + 1][s2], grid[i + 1][s]))
        u0, u1 = s / N, (s + 1) / N
        for loop, (u, v) in zip(f.loops, ((u0, prof[i][2]), (u1, prof[i][2]), (u1, prof[i + 1][2]), (u0, prof[i + 1][2]))):
            loop[uvl].uv = (u, v)


def cap(row, z, centre_v, rim_v):
    centre = bm.verts.new((0, 0, z))
    for s in range(N):
        s2 = (s + 1) % N
        f = bm.faces.new((row[s], row[s2], centre))
        for loop, (u, v) in zip(f.loops, ((s / N, rim_v), ((s + 1) / N, rim_v), ((s + 0.5) / N, centre_v))):
            loop[uvl].uv = (u, v)


cap(grid[-1], prof[-1][1], 0.955, 0.94)  # inner floor
cap(grid[0], 0.0, 0.995, 0.965)  # outer bottom
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
mesh = bpy.data.meshes.new("Cup")
bm.to_mesh(mesh)
bm.free()
lo = bpy.data.objects.new("Cup", mesh)
bpy.context.collection.objects.link(lo)
for p in mesh.polygons:
    p.use_smooth = True
print(f"lathe: {len(mesh.polygons)} faces")

# --- bake colours from the scan ---
img = bpy.data.images.new("CupColor", TEX, TEX, alpha=True)
img.pixels.foreach_set([0.0] * (TEX * TEX * 4))
mat = bpy.data.materials.new("Cup")
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes["Principled BSDF"]
bsdf.inputs["Roughness"].default_value = 0.65
bsdf.inputs["Metallic"].default_value = 0.0
tex = nt.nodes.new("ShaderNodeTexImage")
tex.image = img
nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
mesh.materials.append(mat)
nt.nodes.active = tex

sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = 1
bk = sc.render.bake
bk.use_selected_to_active = True
bk.cage_extrusion = 0.15 * H
bk.max_ray_distance = 0.3 * H
bk.margin = 4
bpy.ops.object.select_all(action="DESELECT")
hi.select_set(True)
lo.select_set(True)
bpy.context.view_layer.objects.active = lo
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"})

# --- fill unreached texels from neighbours (cylindrical layout: neighbours on the surface) ---
px = np.empty(TEX * TEX * 4, dtype=np.float32)
img.pixels.foreach_get(px)
px = px.reshape(TEX, TEX, 4)
known = px[..., 3] > 0.5
print(f"baked texels: {100 * known.mean():.1f}%")


def push_pull(col, mask):
    if min(col.shape[:2]) <= 1 or mask.all():
        return col
    h, w = col.shape[0] // 2, col.shape[1] // 2
    c4 = (col * mask[..., None])[: h * 2, : w * 2].reshape(h, 2, w, 2, 3).sum((1, 3))
    m4 = mask[: h * 2, : w * 2].reshape(h, 2, w, 2).sum((1, 3))
    small = np.where(m4[..., None] > 0, c4 / np.maximum(m4, 1)[..., None], 0)
    small = push_pull(small, m4 > 0)
    up = np.repeat(np.repeat(small, 2, 0), 2, 1)
    for _ in range(2):
        up = (up + np.roll(up, 1, 0) + np.roll(up, -1, 0) + np.roll(up, 1, 1) + np.roll(up, -1, 1)) / 5
    out = col.copy()
    sub = ~mask[: h * 2, : w * 2]
    out[: h * 2, : w * 2][sub] = up[sub]
    return out


# wrap horizontally so the seam blends: pad left/right, fill, crop
pad = TEX // 8
col = np.concatenate([px[:, -pad:, :3], px[..., :3], px[:, :pad, :3]], 1)
msk = np.concatenate([known[:, -pad:], known, known[:, :pad]], 1)
W = 1 << (col.shape[1] - 1).bit_length()
col = np.pad(col, ((0, 0), (0, W - col.shape[1]), (0, 0)))
msk = np.pad(msk, ((0, 0), (0, W - msk.shape[1])))
col = push_pull(col, msk)[:, pad : pad + TEX]
px[..., :3] = col
px[..., 3] = 1.0
img.pixels.foreach_set(px.ravel())
img.alpha_mode = "NONE"

# --- export only the clean cup ---
bpy.data.objects.remove(hi)
bpy.ops.object.select_all(action="DESELECT")
lo.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True,
                          export_image_format="JPEG", export_image_quality=85)
print("EXPORTED", OUT)
