#!/usr/bin/env python3
"""
Προετοιμασία των μοντέλων του χρήστη για το παιχνίδι.

Το STL των 605.000 τριγώνων είναι για εκτύπωση, όχι για παιχνίδι: απλοποιείται,
γυρίζει σε Y-up, κεντράρεται και αποθηκεύεται ως GLB. Τα GLB απλοποιούνται
επίσης όπου χρειάζεται και κρατούν τα υλικά τους.
"""
import json, os, struct, sys
import numpy as np
import trimesh
import fast_simplification

SRC = 'assets/src'
OUT = 'public/models'
os.makedirs(OUT, exist_ok=True)


def simplify(mesh: trimesh.Trimesh, target: int) -> trimesh.Trimesh:
    """Απλοποίηση με διατήρηση σχήματος (quadric)."""
    if len(mesh.faces) <= target:
        return mesh
    ratio = 1.0 - target / len(mesh.faces)
    v, f = fast_simplification.simplify(
        mesh.vertices.astype(np.float32), mesh.faces.astype(np.uint32), ratio)
    return trimesh.Trimesh(vertices=v, faces=f, process=False)


def report(name, mesh):
    b = mesh.bounds
    print(f"  {name}: {len(mesh.faces)} τρίγωνα | διαστάσεις "
          f"{(b[1]-b[0]).round(3)}")


def prepare_stl(path, out_name, target_faces, target_height):
    print(f"\n{os.path.basename(path)}")
    mesh = trimesh.load(path, force='mesh')
    print(f"  αρχικό: {len(mesh.faces)} τρίγωνα")
    mesh.merge_vertices()
    mesh = simplify(mesh, target_faces)

    # τα μοντέλα εκτύπωσης είναι Z-up· το Three.js θέλει Y-up
    mesh.apply_transform(trimesh.transformations.rotation_matrix(-np.pi / 2, [1, 0, 0]))
    # κλίμακα σε ανθρώπινο ύψος και κεντράρισμα στα πόδια
    b = mesh.bounds
    h = b[1][1] - b[0][1]
    mesh.apply_scale(target_height / h)
    b = mesh.bounds
    mesh.apply_translation([-(b[0][0] + b[1][0]) / 2, -b[0][1], -(b[0][2] + b[1][2]) / 2])
    mesh.fix_normals()
    report(out_name, mesh)
    mesh.export(os.path.join(OUT, out_name))
    print(f"  → {out_name} ({os.path.getsize(os.path.join(OUT, out_name))//1024} KB)")
    return mesh


def prepare_glb(path, out_name, target_faces, target_size=None, axis=1):
    """Απλοποιεί κρατώντας χωριστά τα υλικά (ένα primitive ανά υλικό)."""
    print(f"\n{os.path.basename(path)}")
    scene = trimesh.load(path, force='scene')
    total_before = sum(len(g.faces) for g in scene.geometry.values())
    print(f"  αρχικό: {total_before} τρίγωνα σε {len(scene.geometry)} κομμάτια")

    # κάθε κομμάτι παίρνει αναλογικό μερίδιο του στόχου
    new_scene = trimesh.Scene()
    for name, geom in scene.geometry.items():
        if not isinstance(geom, trimesh.Trimesh) or len(geom.faces) == 0:
            continue
        share = max(120, int(target_faces * len(geom.faces) / total_before))
        g2 = simplify(geom, share)
        g2.visual = geom.visual
        for node_name in scene.graph.nodes_geometry:
            tf, gname = scene.graph[node_name]
            if gname == name:
                g2.apply_transform(tf)
                break
        new_scene.add_geometry(g2, geom_name=name)

    merged = new_scene.dump(concatenate=False)
    combined = trimesh.util.concatenate(merged) if len(merged) > 1 else merged[0]
    b = combined.bounds
    if target_size:
        size = b[1][axis] - b[0][axis]
        scale = target_size / size
        for g in merged:
            g.apply_scale(scale)
        combined = trimesh.util.concatenate(merged) if len(merged) > 1 else merged[0]
        b = combined.bounds
    # κεντράρισμα: X,Z στο μέσο, Y στη βάση
    shift = [-(b[0][0] + b[1][0]) / 2, -b[0][1], -(b[0][2] + b[1][2]) / 2]
    out = trimesh.Scene()
    for g in merged:
        g.apply_translation(shift)
        out.add_geometry(g)

    total_after = sum(len(g.faces) for g in merged)
    bb = out.bounds
    print(f"  τελικό: {total_after} τρίγωνα | διαστάσεις {(bb[1]-bb[0]).round(3)}")
    data = out.export(file_type='glb')
    with open(os.path.join(OUT, out_name), 'wb') as f:
        f.write(data)
    print(f"  → {out_name} ({len(data)//1024} KB)")


if __name__ == '__main__':
    prepare_stl(f'{SRC}/f109e7d7-jensen_huang_2.stl', 'hero.glb',
                target_faces=9000, target_height=1.85)
    prepare_glb(f'{SRC}/528c4601-02-gpu-chip.glb', 'chip.glb',
                target_faces=900, target_size=0.72, axis=0)
    prepare_glb(f'{SRC}/a6bbe404-01-server-rack.glb', 'server.glb',
                target_faces=3200, target_size=2.6, axis=0)
    prepare_glb(f'{SRC}/f412bae5-03-character_1.glb', 'wife.glb',
                target_faces=4500, target_size=1.72, axis=1)
    print('\nέτοιμα στο', OUT)
