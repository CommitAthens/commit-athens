"""Clean up the paper cup's baked texture (output of cup-lathe.py) and re-export it.

The bake from the phone scan is good only on the front: the back picked up the room, there
are dark filled-in holes, and the inside is streaky. The real cup is simple (dark paper,
white rim / bottom band / inside, a white "Hub" logo twice and a recycling sticker), so we
rebuild it as flat colours and keep only the logo shape and the sticker from the scan:
- logo: thresholded, holes filled, edges smoothed, stamped at both places it sits on the cup
- sticker: kept as-is (slightly sharpened) inside a clean rectangle
- everything else: solid colours with a faint paper grain

UV layout (from cup-lathe.py): outer wall v 0.02-0.68, lip 0.68-0.74, inner wall 0.74-0.94,
inner floor ~0.94-0.955, outer bottom 0.965-0.995; u goes once around the cup.
Usage: blender -b --factory-startup --python cup-clean-texture.py -- in.glb out.glb [debug_tex.png]
"""
import bpy, sys
import numpy as np

args = sys.argv[sys.argv.index("--") + 1 :]
SRC, OUT = args[0], args[1]
DEBUG = args[2] if len(args) > 2 else None

# Measured on the bake (fractions of the texture). See the docstring for the layout.
LOGO_V, LOGO_U = (0.32, 0.47), (0.40, 0.73)
SECOND_LOGO_SHIFT = 0.55  # the back logo, measured from the partial copy at u ~0.97
STICKER_V, STICKER_U = (0.085, 0.225), (0.75, 0.94)
EXPOSURE = 1.2  # the scan is a bit dim
BODY = np.array([0.188, 0.165, 0.141]) * EXPOSURE  # median of clean dark paper
PAPER = np.array([0.88, 0.86, 0.82])

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
img = next(i for i in bpy.data.images if i.size[0] > 0)
W, H = img.size
px = np.empty(W * H * 4, np.float32)
img.pixels.foreach_get(px)
px = px.reshape(H, W, 4)[..., :3].astype(np.float64)  # row 0 = v 0
lum = px.mean(2)


def box(a, r, wrap_x=False):
    """Separable box blur of radius r (2D or 3D array)."""
    for axis in (0, 1):
        if wrap_x and axis == 1:
            pad = np.concatenate([a[:, -r:], a, a[:, :r]], 1)
        else:
            pw = [(0, 0)] * a.ndim
            pw[axis] = (r, r)
            pad = np.pad(a, pw, mode="edge")
        c = np.cumsum(pad, axis=axis)
        c = np.concatenate([np.zeros_like(np.take(c, [0], axis=axis)), c], axis=axis)
        n = a.shape[axis]
        a = (np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis=axis) - np.take(c, range(0, n), axis=axis)) / (2 * r + 1)
    return a


def dilate(m, r):
    return box(m.astype(np.float64), r) > 1e-6


def erode(m, r):
    return box(m.astype(np.float64), r) > 1 - 1e-6


def fill_small(dark, enclosed_only, max_area):
    """Turn False-regions smaller than max_area into True.
    enclosed_only=True: only regions not touching the border. False: only regions touching it."""
    h, w = dark.shape
    holes = ~dark
    seen = np.zeros_like(holes)
    out = dark.copy()
    for y0 in range(h):
        for x0 in np.where(holes[y0] & ~seen[y0])[0]:
            stack = [(y0, x0)]
            seen[y0, x0] = True
            comp, border = [], False
            while stack:
                y, x = stack.pop()
                comp.append((y, x))
                if y in (0, h - 1) or x in (0, w - 1):
                    border = True
                for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                    if 0 <= ny < h and 0 <= nx < w and holes[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        stack.append((ny, nx))
            if (border != enclosed_only) and len(comp) < max_area:
                ys, xs = zip(*comp)
                out[list(ys), list(xs)] = True
    return out


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def rows(v0, v1):
    return slice(int(v0 * H), int(v1 * H))


def cols(u0, u1):
    return slice(int(u0 * W), int(u1 * W))


# --- where the dark body starts/ends on the outer wall (median over the clean front) ---
front = lum[:, cols(0.45, 0.75)]
dark = np.percentile(front, 25, axis=1) < 0.35
outer = np.arange(H)[(np.arange(H) > 0.02 * H) & (np.arange(H) < 0.68 * H)]
body_rows = outer[dark[outer]]
v_body0, v_body1 = body_rows.min() / H, (body_rows.max() + 1) / H
print(f"dark body v {v_body0:.3f}-{v_body1:.3f}")

# --- base: paper everywhere, dark body band with soft 1.5 px edges ---
v = (np.arange(H) + 0.5) / H
band = smoothstep(v_body0 - 0.6 / H, v_body0 + 0.6 / H, v) * (1 - smoothstep(v_body1 - 0.6 / H, v_body1 + 0.6 / H, v))
out = PAPER[None, None, :] * (1 - band[:, None, None]) + BODY[None, None, :] * band[:, None, None]
out = np.broadcast_to(out, (H, W, 3)).copy()

# a little shading inside so it doesn't look flat: darker towards the floor
inner = smoothstep(0.74, 0.95, v) * (v < 0.96)
out *= (1 - 0.18 * inner)[:, None, None]

# --- logo: clean mask from the scan, both copies ---
crop = lum[rows(*LOGO_V), cols(*LOGO_U)]
m = crop > 0.36  # between body (~0.19) and logo white (~0.63); low enough to keep the thin drop outline
m = erode(dilate(m, 2), 2)  # join small breaks in strokes
m = fill_small(m, True, 900)  # pinholes in the letters (real gaps like inside the "b" are bigger)
m = ~fill_small(~m, True, 900)  # white specks around the letters
m = ~fill_small(~m, False, m.size)  # white blur touching the crop edge (left of the drop)
m = box(m.astype(np.float64), 5) > 0.5  # round off the ragged edges
alpha_crop = smoothstep(0.3, 0.7, box(m.astype(np.float64), 1))  # antialias
alpha = np.zeros((H, W))
alpha[rows(*LOGO_V), cols(*LOGO_U)] = alpha_crop
alpha = np.maximum(alpha, np.roll(alpha, int(SECOND_LOGO_SHIFT * W), axis=1))
out = out * (1 - alpha[..., None]) + PAPER[None, None, :] * alpha[..., None]

# --- sticker: keep the scan pixels inside a clean rounded rectangle ---
sr, sc = rows(*STICKER_V), cols(*STICKER_U)
s = px[sr, sc]
sat = s.max(2) - s.min(2)
col = sat > 0.2  # red / blue halves
ys = np.where(col.mean(1) > 0.3)[0]
xs = np.where(col.mean(0) > 0.3)[0]
y0, y1, x0, x1 = ys.min(), ys.max(), xs.min() + 1, xs.max() - 1
y0 = max(0, y0 - int(0.22 * (y1 - y0)))  # the black/white text strip below the colours (lower v)
print(f"sticker box rows {y0}-{y1} cols {x0}-{x1} (in crop)")
yy, xx = np.mgrid[0 : s.shape[0], 0 : s.shape[1]]
R = 6.0
dx = np.maximum(np.maximum(x0 + R - xx, xx - (x1 - R)), 0)
dy = np.maximum(np.maximum(y0 + R - yy, yy - (y1 - R)), 0)
inside = R - np.hypot(dx, dy)  # >0 inside the rounded rect
sm = smoothstep(-0.8, 0.8, inside)
sharp = s + 0.6 * (s - box(s, 2))  # light unsharp mask
sharp = np.clip(sharp * EXPOSURE, 0, 1)
region = out[sr, sc]
out[sr, sc] = region * (1 - sm[..., None]) + sharp * sm[..., None]

# --- faint paper grain (wraps around the seam) ---
rng = np.random.default_rng(7)
grain = box(rng.standard_normal((H, W)), 1, wrap_x=True)
out *= 1 + 0.035 * grain[..., None]
out = np.clip(out, 0, 1)

# The imported image is packed: write into a fresh image and plug that in instead.
rgba = np.concatenate([out, np.ones((H, W, 1))], 2).astype(np.float32)
clean = bpy.data.images.new("CupClean", W, H, alpha=False)
clean.pixels.foreach_set(rgba.ravel())
clean.update()
for mat in bpy.data.materials:
    if mat.use_nodes:
        for node in mat.node_tree.nodes:
            if node.type == "TEX_IMAGE" and node.image == img:
                node.image = clean
if DEBUG:
    clean.filepath_raw = DEBUG
    clean.file_format = "PNG"
    clean.save()

# matte paper
for mat in bpy.data.materials:
    if mat.use_nodes and "Principled BSDF" in mat.node_tree.nodes:
        b = mat.node_tree.nodes["Principled BSDF"]
        b.inputs["Roughness"].default_value = 0.7
        b.inputs["Metallic"].default_value = 0.0

bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True,
                          export_image_format="JPEG", export_image_quality=90)
print("EXPORTED", OUT)
