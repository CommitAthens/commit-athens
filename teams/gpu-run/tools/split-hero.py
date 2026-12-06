#!/usr/bin/env python3
"""
Αρθρώνει το μοντέλο του ήρωα.

Το STL είναι ένα ενιαίο, ακίνητο γλυπτό για εκτύπωση: δεν έχει σκελετό, οπότε
σκέτο θα γλιστρούσε στην πίστα σαν άγαλμα. Εδώ κόβεται σε έξι κομμάτια στα
σημεία των αρθρώσεων, κάθε κομμάτι μετατοπίζεται ώστε το κέντρο περιστροφής
του να είναι στο μηδέν, και εξάγεται με όνομα. Ο renderer τα δένει πάνω στον
ίδιο σκελετό που κινεί ήδη τους άλλους χαρακτήρες.
"""
import numpy as np
import trimesh

SRC = 'public/models/hero.glb'
DST = 'public/models/hero-rigged.glb'
TARGET_H = 1.80
BASE_CUT = 0.095          # ο δίσκος εκτύπωσης κάτω από το μοντέλο


def main() -> None:
    m = trimesh.load(SRC, force='mesh')

    # 1. αφαίρεση της βάσης εκτύπωσης
    centers = m.triangles_center
    keep = centers[:, 1] > BASE_CUT
    m.update_faces(keep)
    m.remove_unreferenced_vertices()

    # 2. κεντράρισμα στα πόδια και κλίμακα σε ανθρώπινο ύψος
    b = m.bounds
    m.apply_translation([-(b[0][0] + b[1][0]) / 2, -b[0][1], -(b[0][2] + b[1][2]) / 2])
    b = m.bounds
    m.apply_scale(TARGET_H / (b[1][1] - b[0][1]))
    b = m.bounds
    m.apply_translation([0, -b[0][1], 0])
    print(f"μετά την αφαίρεση βάσης: {len(m.faces)} τρίγωνα, ύψος {m.bounds[1][1]:.2f}")

    v = m.vertices
    H = m.bounds[1][1]
    hipY = 0.525 * H          # ισχία
    shoulderY = 0.805 * H     # ώμοι
    neckY = 0.855 * H         # λαιμός

    # το γλυπτό δεν είναι συμμετρικό· βρίσκουμε τον πραγματικό άξονα του κορμού
    torso = v[(v[:, 1] > hipY) & (v[:, 1] < shoulderY)]
    axisX = float(np.median(torso[:, 0]))
    print(f"άξονας κορμού x={axisX:.3f} | ισχία {hipY:.2f} ώμοι {shoulderY:.2f} λαιμός {neckY:.2f}")

    c = m.triangles_center
    # πλάτος κορμού στο ύψος των ώμων: ό,τι ξεφεύγει είναι χέρι
    band = v[(v[:, 1] > shoulderY - 0.12) & (v[:, 1] < shoulderY + 0.02)]
    halfTorso = 0.26 * float(np.percentile(np.abs(band[:, 0] - axisX), 96))
    halfTorso = max(0.11, min(0.20, halfTorso * 4))
    print(f"μισό πλάτος κορμού {halfTorso:.3f}")

    kneeY = 0.278 * H          # γόνατο
    elbowY = 0.630 * H         # αγκώνας
    armMaskL = (c[:, 1] >= hipY + 0.18) & (c[:, 1] < neckY) & (c[:, 0] < axisX - halfTorso)
    armMaskR = (c[:, 1] >= hipY + 0.18) & (c[:, 1] < neckY) & (c[:, 0] > axisX + halfTorso)
    parts = {
        'head':  (c[:, 1] >= neckY),
        # τα χέρια μένουν ενιαία: στη στάση του γλυπτού είναι τεντωμένα
        # οριζόντια, οπότε οριζόντια κοπή στον αγκώνα δεν βγάζει γεωμετρία
        'armL':  armMaskL,
        'armR':  armMaskR,
        'legL':  (c[:, 1] < hipY) & (c[:, 1] >= kneeY) & (c[:, 0] < axisX),
        'shinL': (c[:, 1] < kneeY) & (c[:, 0] < axisX),
        'legR':  (c[:, 1] < hipY) & (c[:, 1] >= kneeY) & (c[:, 0] >= axisX),
        'shinR': (c[:, 1] < kneeY) & (c[:, 0] >= axisX),
    }
    used = np.zeros(len(c), dtype=bool)
    for mask in parts.values():
        used |= mask
    parts['torso'] = ~used

    # σημεία περιστροφής: εκεί κουμπώνει κάθε κομμάτι στον σκελετό
    pivots = {
        'head':  [axisX, neckY, 0.0],
        'torso': [axisX, hipY, 0.0],
        'armL':  [axisX - halfTorso - 0.02, shoulderY - 0.03, 0.0],
        'armR':  [axisX + halfTorso + 0.02, shoulderY - 0.03, 0.0],
        'legL':  [axisX - 0.085, hipY, 0.0],
        'shinL': [axisX - 0.085, kneeY, 0.0],
        'legR':  [axisX + 0.085, hipY, 0.0],
        'shinR': [axisX + 0.085, kneeY, 0.0],
    }

    # Το STL δεν έχει χρώματα. Βάφουμε ανά κορυφή με βάση το ύψος και το
    # κομμάτι: μαλλιά, δέρμα, γυαλιά, δερμάτινο μπουφάν, παντελόνι, παπούτσια.
    COLORS = {
        'hair':    (214, 216, 220),
        'skin':    (201, 157, 118),
        'glasses': (22, 24, 28),
        'jacket':  (26, 27, 32),
        'collar':  (44, 46, 53),
        'pants':   (58, 62, 74),
        'shoes':   (18, 19, 22),
    }

    def paint(piece, name):
        vv = piece.vertices
        cols = np.zeros((len(vv), 4), dtype=np.uint8)
        cols[:, 3] = 255
        pivot = pivots[name]
        worldY = vv[:, 1] + pivot[1]
        worldZ = vv[:, 2] + pivot[2]
        if name == 'head':
            base = np.array(COLORS['skin'], dtype=np.uint8)
            cols[:, :3] = base
            cols[worldY > neckY + 0.135, :3] = COLORS['hair']
            # σκελετός γυαλιών: στενή ζώνη στο μπροστινό μέρος του προσώπου
            band = (worldY > neckY + 0.060) & (worldY < neckY + 0.105) & (worldZ > 0.02)
            cols[band, :3] = COLORS['glasses']
        elif name in ('armL', 'armR'):
            cols[:, :3] = COLORS['jacket']
            cols[worldY < shoulderY - 0.34, :3] = COLORS['skin']     # παλάμες
        elif name == 'torso':
            cols[:, :3] = COLORS['jacket']
            cols[worldY > shoulderY - 0.06, :3] = COLORS['collar']
        else:
            cols[:, :3] = COLORS['pants']
            cols[worldY < 0.115, :3] = COLORS['shoes']
        piece.visual = trimesh.visual.ColorVisuals(mesh=piece, vertex_colors=cols)

    scene = trimesh.Scene()
    meta = {}
    for name, mask in parts.items():
        if mask.sum() < 8:
            print(f"  ! {name}: πολύ λίγα τρίγωνα ({mask.sum()}), παραλείπεται")
            continue
        piece = m.copy()
        piece.update_faces(mask)
        piece.remove_unreferenced_vertices()
        piece.apply_translation([-pivots[name][0], -pivots[name][1], -pivots[name][2]])
        # Τα χέρια του γλυπτού είναι ανοιχτά σε στάση ομιλίας. Τα κατεβάζουμε
        # γύρω από τον ώμο ώστε η ουδέτερη στάση να είναι φυσική και οι πόζες
        # του τρεξίματος να ξεκινούν από εκεί.
        if name == 'armL':
            piece.apply_transform(trimesh.transformations.rotation_matrix(-1.30, [0, 0, 1]))
            piece.apply_transform(trimesh.transformations.rotation_matrix(0.55, [1, 0, 0]))
        elif name == 'armR':
            piece.apply_transform(trimesh.transformations.rotation_matrix(1.30, [0, 0, 1]))
            piece.apply_transform(trimesh.transformations.rotation_matrix(0.55, [1, 0, 0]))
        piece.fix_normals()
        _ = piece.vertex_normals          # εξαναγκάζει υπολογισμό πριν την εξαγωγή
        paint(piece, name)
        scene.add_geometry(piece, geom_name=name, node_name=name)
        meta[name] = {'pivot': [round(x, 4) for x in pivots[name]],
                      'faces': int(mask.sum())}
        print(f"  {name}: {mask.sum()} τρίγωνα, pivot {np.round(pivots[name],3)}")

    data = scene.export(file_type='glb')
    with open(DST, 'wb') as f:
        f.write(data)
    print(f"→ {DST} ({len(data)//1024} KB)")

    import json
    with open('public/models/hero-rig.json', 'w') as f:
        json.dump({'height': round(float(H), 4), 'axisX': round(axisX, 4),
                   'hipY': round(float(hipY), 4), 'shoulderY': round(float(shoulderY), 4),
                   'neckY': round(float(neckY), 4), 'kneeY': round(float(kneeY), 4),
                   'elbowY': round(float(elbowY), 4), 'halfTorso': round(float(halfTorso), 4),
                   'parts': meta}, f, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
