#!/usr/bin/env python3
"""
Αρθρώνει έναν στατικό χαρακτήρα GLB για το παιχνίδι.

Το μοντέλο έρχεται ως ακίνητο γλυπτό με πολλά υλικά. Εδώ γίνονται τρία
πράγματα: τα υλικά γίνονται χρώματα ανά κορυφή ώστε να σχεδιάζεται με μία
κλήση, το σώμα κόβεται στις αρθρώσεις, και κάθε κομμάτι μετατοπίζεται ώστε το
κέντρο περιστροφής του να πέσει πάνω στην άρθρωση. Ο renderer τα δένει στον
σκελετό που κινεί ήδη τους χαρακτήρες.
"""
import json
import numpy as np
import trimesh

SRC = 'assets/src/e641b373-04-leather-jacket-character.glb'
DST = 'public/models/hero-rigged.glb'
INFO = 'public/models/hero-rig.json'
TARGET_H = 1.80

# Αναλογίες μετρημένες πάνω σε αυτό το μοντέλο (ποσοστά του ύψους).
# Το κεφάλι είναι σκόπιμα μεγάλο, οπότε δεν ισχύουν οι τυπικές ανθρωπομετρικές.
R_HIP = 0.427
R_SHOULDER = 0.726
R_NECK = 0.775
R_KNEE = 0.250


def flatten_with_colors(path: str) -> trimesh.Trimesh:
    """Ένα mesh με τα χρώματα των υλικών περασμένα στις κορυφές."""
    sc = trimesh.load(path, force='scene')
    pieces = []
    for name, geom in sc.geometry.items():
        if not isinstance(geom, trimesh.Trimesh) or len(geom.faces) == 0:
            continue
        g = geom.copy()
        for node in sc.graph.nodes_geometry:
            tf, gname = sc.graph[node]
            if gname == name:
                g.apply_transform(tf)
                break
        col = np.array([170, 175, 180, 255], dtype=np.uint8)
        mat = getattr(geom.visual, 'material', None)
        bc = getattr(mat, 'baseColorFactor', None) if mat is not None else None
        if bc is not None:
            arr = np.array(bc, dtype=float)
            if arr.max() <= 1.001:
                arr = arr * 255
            col = np.clip(arr, 0, 255).astype(np.uint8)
            if col.shape[0] == 3:
                col = np.append(col, 255)
        g.visual = trimesh.visual.ColorVisuals(
            mesh=g, vertex_colors=np.tile(col, (len(g.vertices), 1)))
        pieces.append(g)
    return trimesh.util.concatenate(pieces)


def main() -> None:
    m = flatten_with_colors(SRC)
    print(f"αρχικό: {len(m.faces)} τρίγωνα, {len(m.vertices)} κορυφές")

    # κλίμακα και κεντράρισμα στα πόδια
    b = m.bounds
    m.apply_scale(TARGET_H / (b[1][1] - b[0][1]))
    b = m.bounds
    m.apply_translation([-(b[0][0] + b[1][0]) / 2, -b[0][1], -(b[0][2] + b[1][2]) / 2])

    H = m.bounds[1][1]
    hipY, shoulderY = R_HIP * H, R_SHOULDER * H
    neckY, kneeY = R_NECK * H, R_KNEE * H
    v = m.vertices
    torso = v[(v[:, 1] > hipY) & (v[:, 1] < shoulderY)]
    axisX = float(np.median(torso[:, 0]))
    # πλάτος κορμού: ό,τι ξεφεύγει στο ύψος των ώμων είναι χέρι
    # Στο μοντέλο τα χέρια κρέμονται κολλητά στο σώμα, οπότε δεν υπάρχει κενό
    # να βρεθεί αυτόματα. Το όριο παίρνεται από το πλάτος του κορμού (το μπλουζάκι
    # φτάνει ±0,227) και ό,τι είναι πιο έξω ανήκει στο χέρι, μαζί με τον ώμο
    # του μπουφάν που κινείται μαζί του.
    band = v[(v[:, 1] > shoulderY - 0.16) & (v[:, 1] < shoulderY + 0.04)]
    halfTorso = float(np.percentile(np.abs(band[:, 0] - axisX), 62))
    halfTorso = max(0.225, min(0.26, halfTorso))
    print(f"ύψος {H:.2f} | άξονας {axisX:.3f} | ισχία {hipY:.2f} ώμοι {shoulderY:.2f} "
          f"λαιμός {neckY:.2f} γόνατο {kneeY:.2f} | μισό πλάτος κορμού {halfTorso:.3f}")

    c = m.triangles_center
    # τα χέρια φτάνουν πιο χαμηλά από τη μέση, οπότε το κάτω όριο πέφτει
    armL = (c[:, 1] >= hipY - 0.06) & (c[:, 1] < neckY) & (c[:, 0] < axisX - halfTorso)
    armR = (c[:, 1] >= hipY - 0.06) & (c[:, 1] < neckY) & (c[:, 0] > axisX + halfTorso)
    parts = {
        'head':  c[:, 1] >= neckY,
        'armL':  armL,
        'armR':  armR,
        # ζώνη επικάλυψης στο γόνατο: τα δύο κομμάτια μοιράζονται μια λεπτή
        # λωρίδα, ώστε η τομή να μην ανοίγει τρύπα όταν λυγίζει το πόδι
        'legL':  (c[:, 1] < hipY) & (c[:, 1] >= kneeY - 0.05) & (c[:, 0] < axisX),
        'shinL': (c[:, 1] < kneeY + 0.05) & (c[:, 0] < axisX),
        'legR':  (c[:, 1] < hipY) & (c[:, 1] >= kneeY - 0.05) & (c[:, 0] >= axisX),
        'shinR': (c[:, 1] < kneeY + 0.05) & (c[:, 0] >= axisX),
    }
    used = np.zeros(len(c), dtype=bool)
    for mask in parts.values():
        used |= mask
    parts['torso'] = ~used

    legHalf = 0.055 * H
    pivots = {
        'head':  [axisX, neckY, 0.0],
        'torso': [axisX, hipY, 0.0],
        'armL':  [axisX - halfTorso - 0.015, shoulderY - 0.02, 0.0],
        'armR':  [axisX + halfTorso + 0.015, shoulderY - 0.02, 0.0],
        'legL':  [axisX - legHalf, hipY, 0.0],
        'shinL': [axisX - legHalf, kneeY, 0.0],
        'legR':  [axisX + legHalf, hipY, 0.0],
        'shinR': [axisX + legHalf, kneeY, 0.0],
    }

    scene = trimesh.Scene()
    meta = {}
    for name, mask in parts.items():
        if mask.sum() < 8:
            print(f"  ! {name}: μόνο {mask.sum()} τρίγωνα, παραλείπεται")
            continue
        piece = m.copy()
        piece.update_faces(mask)
        piece.remove_unreferenced_vertices()
        piece.apply_translation([-pivots[name][0], -pivots[name][1], -pivots[name][2]])
        piece.fix_normals()
        _ = piece.vertex_normals        # χωρίς normals το υλικό βγαίνει μαύρο
        scene.add_geometry(piece, geom_name=name, node_name=name)
        meta[name] = {'pivot': [round(x, 4) for x in pivots[name]], 'faces': int(mask.sum())}
        print(f"  {name}: {mask.sum()} τρίγωνα, pivot {np.round(pivots[name], 3)}")

    data = scene.export(file_type='glb')
    with open(DST, 'wb') as f:
        f.write(data)
    print(f"→ {DST} ({len(data)//1024} KB)")

    with open(INFO, 'w') as f:
        json.dump({'height': round(float(H), 4), 'axisX': round(axisX, 4),
                   'hipY': round(float(hipY), 4), 'shoulderY': round(float(shoulderY), 4),
                   'neckY': round(float(neckY), 4), 'kneeY': round(float(kneeY), 4),
                   'legHalf': round(float(legHalf), 4), 'halfTorso': round(float(halfTorso), 4),
                   'parts': meta}, f, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
