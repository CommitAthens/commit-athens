#!/usr/bin/env python3
"""Συγχωνεύει πολλαπλά υλικά σε ένα mesh με χρώματα ανά κορυφή.
Ένα chip με έξι υλικά κοστίζει έξι κλήσεις σχεδίασης· με αυτό, μία."""
import numpy as np, trimesh, sys

def flatten(src, dst, scale_to=None, axis=0):
    sc = trimesh.load(src, force='scene')
    pieces = []
    for name, geom in sc.geometry.items():
        if not isinstance(geom, trimesh.Trimesh) or len(geom.faces) == 0:
            continue
        g = geom.copy()
        for node in sc.graph.nodes_geometry:
            tf, gname = sc.graph[node]
            if gname == name:
                g.apply_transform(tf); break
        # χρώμα από το υλικό → χρώμα ανά κορυφή
        col = np.array([180, 185, 190, 255], dtype=np.uint8)
        vis = geom.visual
        try:
            if hasattr(vis, 'material') and vis.material is not None:
                mat = vis.material
                bc = getattr(mat, 'baseColorFactor', None)
                if bc is None:
                    bc = getattr(mat, 'diffuse', None)
                if bc is not None:
                    arr = np.array(bc, dtype=float)
                    if arr.max() <= 1.001: arr = arr * 255
                    col = np.clip(arr, 0, 255).astype(np.uint8)
                    if col.shape[0] == 3: col = np.append(col, 255)
            elif hasattr(vis, 'vertex_colors') and len(vis.vertex_colors):
                col = np.array(vis.vertex_colors[0], dtype=np.uint8)
        except Exception:
            pass
        cols = np.tile(col, (len(g.vertices), 1))
        g.visual = trimesh.visual.ColorVisuals(mesh=g, vertex_colors=cols)
        pieces.append(g)
    merged = trimesh.util.concatenate(pieces)
    b = merged.bounds
    if scale_to:
        merged.apply_scale(scale_to / (b[1][axis] - b[0][axis]))
        b = merged.bounds
    merged.apply_translation([-(b[0][0]+b[1][0])/2, -b[0][1], -(b[0][2]+b[1][2])/2])
    merged.fix_normals()
    _ = merged.vertex_normals             # χωρίς normals το υλικό βγαίνει μαύρο
    data = merged.export(file_type='glb')
    open(dst, 'wb').write(data)
    print(f"{dst}: {len(merged.faces)} τρίγωνα, 1 mesh, "
          f"διαστάσεις {(merged.bounds[1]-merged.bounds[0]).round(3)}, {len(data)//1024} KB")

if __name__ == '__main__':
    flatten('public/models/chip.glb', 'public/models/chip.glb', 0.74, 0)
    flatten('public/models/server.glb', 'public/models/server.glb', 2.6, 0)
    flatten('public/models/wife.glb', 'public/models/wife.glb', 1.72, 1)
