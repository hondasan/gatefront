import math
import os
import bpy
import bmesh
from mathutils import Vector, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
TEX_DIR = os.path.join(SCRIPT_DIR, "textures")
OUT_DIR = os.path.join(PROJECT_ROOT, "public", "models")
os.makedirs(OUT_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_empty(name, location=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = 0.2
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
        obj.matrix_parent_inverse.identity()
    obj.location = location
    return obj


def apply_box_uv(obj, scale=0.65):
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data
    verts = mesh.vertices
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop_idx in poly.loop_indices:
            v = verts[mesh.loops[loop_idx].vertex_index].co
            if az >= ax and az >= ay:
                u, w = v.x * scale + 0.5, v.y * scale + 0.5
            elif ax >= ay and ax >= az:
                u, w = v.y * scale + 0.5, v.z * scale + 0.5
            else:
                u, w = v.x * scale + 0.5, v.z * scale + 0.5
            uv_layer[loop_idx].uv = (u, w)


def make_mat(name, color, metallic=0.35, roughness=0.38, emission=None, emission_strength=0.0, tex_path=None):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if tex_path and os.path.exists(tex_path):
        tex_node = nodes.new("ShaderNodeTexImage")
        tex_node.image = bpy.data.images.load(tex_path, check_existing=True)
        links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    if emission is not None and emission_strength > 0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def hex_to_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))


def create_mesh_obj(name, bm, mat, location=(0, 0, 0), rotation=(0, 0, 0), scale=(1, 1, 1), parent=None, bevel_width=0.0, uv_scale=0.65):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
        obj.matrix_parent_inverse.identity()
    obj.location = location
    obj.rotation_euler = rotation
    obj.scale = scale

    if mat is not None:
        obj.data.materials.append(mat)

    if bevel_width > 0.0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel_width
        mod.segments = 2
        mod.limit_method = "ANGLE"

    apply_box_uv(obj, scale=uv_scale)
    return obj


def add_box(name, size, mat, location=(0, 0, 0), rotation=(0, 0, 0), parent=None, bevel=0.02, uv_scale=0.65):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    return create_mesh_obj(name, bm, mat, location=location, rotation=rotation, parent=parent, bevel_width=bevel, uv_scale=uv_scale)


def add_cyl(name, radius_top, radius_bot, depth, segs, mat, location=(0, 0, 0), rotation=(0, 0, 0), parent=None, bevel=0.0, uv_scale=0.65):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius_bot, radius2=radius_top, depth=depth)
    return create_mesh_obj(name, bm, mat, location=location, rotation=rotation, parent=parent, bevel_width=bevel, uv_scale=uv_scale)


def add_sphere(name, radius, u_segs, v_segs, mat, location=(0, 0, 0), rotation=(0, 0, 0), scale=(1, 1, 1), parent=None, uv_scale=0.65):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_segs, v_segments=v_segs, radius=radius)
    return create_mesh_obj(name, bm, mat, location=location, rotation=rotation, scale=scale, parent=parent, uv_scale=uv_scale)


def add_octa(name, radius, mat, location=(0, 0, 0), scale=(1, 1, 1), parent=None):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=radius)
    return create_mesh_obj(name, bm, mat, location=location, scale=scale, parent=parent)


def add_ring(name, r_inner, r_outer, thickness, segs, mat, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    bm = bmesh.new()
    ht = thickness * 0.5
    inner_top, inner_bot, outer_top, outer_bot = [], [], [], []
    for i in range(segs):
        ang = (i / segs) * math.pi * 2.0
        ca, sa = math.cos(ang), math.sin(ang)
        inner_top.append(bm.verts.new((ca * r_inner, sa * r_inner, ht)))
        inner_bot.append(bm.verts.new((ca * r_inner, sa * r_inner, -ht)))
        outer_top.append(bm.verts.new((ca * r_outer, sa * r_outer, ht)))
        outer_bot.append(bm.verts.new((ca * r_outer, sa * r_outer, -ht)))
    for i in range(segs):
        in_ = (i + 1) % segs
        bm.faces.new([inner_top[i], outer_top[i], outer_top[in_], inner_top[in_]])
        bm.faces.new([inner_bot[in_], outer_bot[in_], outer_bot[i], inner_bot[i]])
        bm.faces.new([outer_top[i], outer_bot[i], outer_bot[in_], outer_top[in_]])
        bm.faces.new([inner_bot[i], inner_top[i], inner_top[in_], inner_bot[in_]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return create_mesh_obj(name, bm, mat, location=location, rotation=rotation, parent=parent)


def apply_modifiers_and_join(parent_obj, merged_name):
    bpy.context.view_layer.update()
    children = [o for o in list(bpy.data.objects) if o.parent == parent_obj and o.type == "MESH"]
    if not children:
        return None
    for obj in children:
        if obj.modifiers:
            bpy.ops.object.select_all(action="DESELECT")
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            for mod in list(obj.modifiers):
                bpy.ops.object.modifier_apply(modifier=mod.name)

    if len(children) == 1:
        children[0].name = merged_name
        return children[0]

    empty_mesh = bpy.data.meshes.new(merged_name + "_mesh")
    base_obj = bpy.data.objects.new(merged_name, empty_mesh)
    bpy.context.scene.collection.objects.link(base_obj)
    base_obj.parent = parent_obj
    base_obj.matrix_parent_inverse.identity()

    bpy.ops.object.select_all(action="DESELECT")
    for obj in children:
        obj.select_set(True)
    base_obj.select_set(True)
    bpy.context.view_layer.objects.active = base_obj
    bpy.ops.object.join()
    return base_obj


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        use_selection=False,
    )
    print(f"Exported {path}")


# ==============================================================================
# 1. 主人公（自機）モデル: public/title-cover.jpg 完全準拠 (Blender +Y 前進)
# ==============================================================================
def build_captain_glb():
    reset_scene()
    tex = os.path.join(TEX_DIR, "captain_armor.png")

    m_blue = make_mat("CapBlue", hex_to_rgb("#2260d8"), metallic=0.35, roughness=0.34, tex_path=tex)
    m_blue_solid = make_mat("CapBlueSolid", hex_to_rgb("#225fd6"), metallic=0.38, roughness=0.32)
    m_dark = make_mat("CapDark", hex_to_rgb("#1c2536"), metallic=0.55, roughness=0.42)
    m_gold = make_mat("CapGold", hex_to_rgb("#f0b82e"), metallic=0.72, roughness=0.26)
    m_scarf = make_mat("CapScarf", hex_to_rgb("#dc2626"), metallic=0.05, roughness=0.68)
    m_scarf_dark = make_mat("CapScarfDark", hex_to_rgb("#991b1b"), metallic=0.05, roughness=0.72)
    m_visor = make_mat("CapVisor", hex_to_rgb("#38bdf8"), metallic=0.1, roughness=0.15, emission=hex_to_rgb("#0ea5e9"), emission_strength=1.4)
    m_orange_glow = make_mat("CapOrangeGlow", hex_to_rgb("#fb923c"), metallic=0.1, roughness=0.2, emission=hex_to_rgb("#f97316"), emission_strength=1.5)
    m_silver = make_mat("CapSilver", hex_to_rgb("#cbd5e1"), metallic=0.7, roughness=0.28)
    m_flash = make_mat("CapFlash", hex_to_rgb("#fde047"), metallic=0.0, roughness=0.1, emission=hex_to_rgb("#fef08a"), emission_strength=2.2)
    m_exo_yellow = make_mat("CapExoYellow", hex_to_rgb("#facc15"), metallic=0.32, roughness=0.28)
    m_exo_orange = make_mat("CapExoOrange", hex_to_rgb("#f97316"), metallic=0.28, roughness=0.30, emission=hex_to_rgb("#ea580c"), emission_strength=0.6)

    root = make_empty("CaptainRoot")

    # 胴体 (Body)
    body = make_empty("Body", (0, 0, 0), root)
    add_box("TorsoUnder", (0.46, 0.32, 0.44), m_dark, (0, 0, 0.56), parent=body, bevel=0.02)
    add_box("ChestPlate", (0.56, 0.36, 0.36), m_blue, (0, 0.03, 0.62), rotation=(-0.08, 0, 0), parent=body, bevel=0.035, uv_scale=0.9)
    add_box("ChestCoreFrame", (0.24, 0.08, 0.16), m_gold, (0, 0.21, 0.63), parent=body, bevel=0.01)
    add_box("ChestCoreGlow", (0.14, 0.04, 0.08), m_visor, (0, 0.24, 0.63), parent=body, bevel=0.005)
    add_box("BeltMain", (0.50, 0.35, 0.10), m_dark, (0, 0, 0.38), parent=body, bevel=0.015)
    add_box("BeltBuckle", (0.14, 0.06, 0.08), m_gold, (0, 0.18, 0.38), parent=body, bevel=0.01)
    add_box("HolsterL", (0.09, 0.16, 0.20), m_dark, (-0.28, -0.02, 0.34), parent=body, bevel=0.015)

    # 背面SFパワーパック（タイトルイメージの機械的バックパック）
    add_box("BackpackMain", (0.42, 0.22, 0.40), m_blue, (0, -0.22, 0.62), parent=body, bevel=0.03, uv_scale=0.9)
    add_box("BackpackFrame", (0.46, 0.12, 0.32), m_dark, (0, -0.28, 0.62), parent=body, bevel=0.02)
    add_box("BackpackCore", (0.14, 0.06, 0.20), m_visor, (0, -0.34, 0.62), parent=body, bevel=0.01)
    for sx in (-0.15, 0.15):
        add_cyl(f"Thruster_{sx}", 0.06, 0.075, 0.12, 10, m_silver, (sx, -0.26, 0.44), rotation=(0.35, 0, 0), parent=body)

    # 頭部（タイトル絵の丸み＋顎ガード＋2本金ライン＋V字シアンバイザー）
    head = make_empty("Head", (0, 0.02, 1.04), root)
    add_sphere("HelmetDome", 0.35, 16, 12, m_blue, (0, 0, 0.04), scale=(1.04, 1.06, 0.98), parent=head, uv_scale=0.8)
    add_box("HelmetForehead", (0.42, 0.24, 0.18), m_blue_solid, (0, 0.22, 0.12), rotation=(-0.22, 0, 0), parent=head, bevel=0.03)
    add_box("HelmetCheekL", (0.15, 0.24, 0.22), m_blue_solid, (-0.25, 0.14, -0.06), rotation=(0, 0, -0.22), parent=head, bevel=0.025)
    add_box("HelmetCheekR", (0.15, 0.24, 0.22), m_blue_solid, (0.25, 0.14, -0.06), rotation=(0, 0, 0.22), parent=head, bevel=0.025)
    add_box("HelmetChin", (0.30, 0.20, 0.18), m_dark, (0, 0.24, -0.14), rotation=(0.18, 0, 0), parent=head, bevel=0.02)
    add_box("HelmetCrest", (0.09, 0.42, 0.08), m_blue_solid, (0, -0.02, 0.36), parent=head, bevel=0.02)
    for sx in (-0.13, 0.13):
        add_box(f"GoldStripe_{sx}", (0.045, 0.42, 0.045), m_gold, (sx, -0.01, 0.34), rotation=(0, sx * 1.4, 0), parent=head, bevel=0.01)
    # V字シアンバイザー（左右斜め）
    add_box("VisorBase", (0.38, 0.12, 0.14), m_dark, (0, 0.30, 0.00), parent=head, bevel=0.01)
    add_box("VisorGlowL", (0.20, 0.06, 0.07), m_visor, (-0.10, 0.34, 0.01), rotation=(0.1, 0, 0.20), parent=head, bevel=0.005)
    add_box("VisorGlowR", (0.20, 0.06, 0.07), m_visor, (0.10, 0.34, 0.01), rotation=(0.1, 0, -0.20), parent=head, bevel=0.005)
    # 左右丸イヤーポッド＋アンテナ
    for sx in (-0.36, 0.36):
        add_cyl(f"EarPod_{sx}", 0.13, 0.13, 0.10, 14, m_dark, (sx, -0.02, 0.0), rotation=(0, math.pi / 2, 0), parent=head)
        add_cyl(f"EarCore_{sx}", 0.07, 0.07, 0.12, 12, m_silver, (sx, -0.02, 0.0), rotation=(0, math.pi / 2, 0), parent=head)

    # 深紅マフラー（首回りネックラップ + 連続波形テーパー布メッシュ）
    scarf_root = make_empty("ScarfRoot", (0, 0, 0.77), root)
    add_cyl("NeckScarf", 0.30, 0.34, 0.15, 16, m_scarf, (0, 0.01, 0.0), parent=scarf_root, bevel=0.02)
    add_box("ScarfFoldFront", (0.38, 0.18, 0.14), m_scarf_dark, (0, 0.17, -0.02), rotation=(0.15, 0, 0), parent=scarf_root, bevel=0.03)
    scarf_tail = make_empty("ScarfTail", (-0.06, -0.22, 0.01), scarf_root)
    bm_scarf = bmesh.new()
    ctrl = [
        (Vector((0.0, 0.06, 0.0)), 0.16, 0.045),
        (Vector((-0.08, -0.14, 0.03)), 0.17, 0.040),
        (Vector((-0.20, -0.36, -0.01)), 0.15, 0.035),
        (Vector((-0.34, -0.58, 0.04)), 0.13, 0.030),
        (Vector((-0.50, -0.78, 0.08)), 0.09, 0.024),
        (Vector((-0.66, -0.94, 0.05)), 0.03, 0.014),
    ]
    rings = []
    for pt, hw, hh in ctrl:
        v0 = bm_scarf.verts.new(pt + Vector((-hw, 0, hh)))
        v1 = bm_scarf.verts.new(pt + Vector((hw, 0, hh)))
        v2 = bm_scarf.verts.new(pt + Vector((hw, 0, -hh)))
        v3 = bm_scarf.verts.new(pt + Vector((-hw, 0, -hh)))
        rings.append([v0, v1, v2, v3])
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        for j in range(4):
            jn = (j + 1) % 4
            bm_scarf.faces.new([a[j], a[jn], b[jn], b[j]])
    bm_scarf.faces.new(list(reversed(rings[0])))
    bm_scarf.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm_scarf, faces=bm_scarf.faces)
    create_mesh_obj("ScarfFlowMesh", bm_scarf, m_scarf, parent=scarf_tail)

    # 左右腕（金縁ドーム肩アーマー＋上腕・前腕）
    for side_name, sx in [("LeftArm", -0.37), ("RightArm", 0.37)]:
        arm = make_empty(side_name, (sx, 0.02, 0.68), root)
        sign = -1 if sx < 0 else 1
        # 金縁ドーム型ポールドロン
        add_sphere(f"{side_name}_Pauldron", 0.17, 12, 10, m_blue, (sign * 0.04, 0.0, 0.04), scale=(1.1, 1.15, 0.9), parent=arm, uv_scale=1.0)
        add_box(f"{side_name}_GoldTrim", (0.22, 0.24, 0.045), m_gold, (sign * 0.06, 0.0, -0.02), rotation=(0, sign * 0.3, 0), parent=arm, bevel=0.01)
        # 上腕・前腕
        fwd = 0.14 if sx > 0 else 0.06
        pitch = 0.55 if sx > 0 else 0.25
        add_box(f"{side_name}_Upper", (0.13, 0.14, 0.22), m_dark, (sign * 0.02, fwd * 0.3, -0.14), rotation=(-pitch * 0.5, 0, 0), parent=arm, bevel=0.015)
        add_box(f"{side_name}_Fore", (0.15, 0.16, 0.22), m_blue, (sign * 0.02, fwd, -0.26), rotation=(-pitch, 0, 0), parent=arm, bevel=0.02, uv_scale=1.0)

    # 左右脚（太腿＋金縁膝当て＋重ブーツ）
    for leg_name, sx in [("LeftLeg", -0.15), ("RightLeg", 0.15)]:
        leg = make_empty(leg_name, (sx, 0, 0.36), root)
        add_box(f"{leg_name}_Thigh", (0.17, 0.18, 0.20), m_blue, (0, 0, -0.09), parent=leg, bevel=0.02, uv_scale=1.0)
        add_box(f"{leg_name}_Knee", (0.14, 0.08, 0.11), m_gold, (0, 0.10, -0.18), parent=leg, bevel=0.015)
        add_box(f"{leg_name}_Shin", (0.18, 0.20, 0.18), m_blue, (0, 0, -0.24), parent=leg, bevel=0.02, uv_scale=1.0)
        add_box(f"{leg_name}_Boot", (0.20, 0.28, 0.11), m_dark, (0, 0.04, -0.32), parent=leg, bevel=0.02)

    # 武器アンカー＋初期装備「ブルーホークライフル」＆マズルフラッシュ
    recoil_grp = make_empty("WeaponRecoilGroup", (0.28, 0.28, 0.52), root)
    weapon_anchor = make_empty("WeaponAnchor", (0, 0, 0), recoil_grp)
    add_box("RifleBody", (0.14, 0.54, 0.16), m_dark, (0, 0.14, 0), parent=weapon_anchor, bevel=0.015)
    add_box("RifleShroud", (0.16, 0.42, 0.12), m_blue_solid, (0, 0.16, 0.04), parent=weapon_anchor, bevel=0.015)
    add_box("RifleGoldRail", (0.10, 0.38, 0.045), m_gold, (0, 0.15, 0.11), parent=weapon_anchor, bevel=0.008)
    add_cyl("RifleScope", 0.038, 0.038, 0.16, 10, m_dark, (0, 0.10, 0.15), rotation=(math.pi / 2, 0, 0), parent=weapon_anchor)
    add_box("RifleSlitL", (0.02, 0.24, 0.035), m_orange_glow, (-0.08, 0.20, 0.03), parent=weapon_anchor)
    add_box("RifleSlitR", (0.02, 0.24, 0.035), m_orange_glow, (0.08, 0.20, 0.03), parent=weapon_anchor)
    add_box("RifleMag", (0.08, 0.11, 0.16), m_gold, (0, 0.16, -0.12), rotation=(-0.22, 0, 0), parent=weapon_anchor, bevel=0.01)
    add_cyl("RifleBarrel", 0.042, 0.048, 0.28, 10, m_silver, (0, 0.44, 0.02), rotation=(math.pi / 2, 0, 0), parent=weapon_anchor)
    add_cyl("RifleMuzzle", 0.05, 0.05, 0.04, 10, m_orange_glow, (0, 0.57, 0.02), rotation=(math.pi / 2, 0, 0), parent=weapon_anchor)

    muzzle = make_empty("MuzzleFlash", (0, 0.62, 0.02), recoil_grp)
    add_octa("FlashCore", 0.14, m_flash, (0, 0, 0), scale=(1.0, 2.2, 1.0), parent=muzzle)

    # 重装甲取得時パーツ（互換用） + 3段階ビジュアル進化パーツ (EvoTier1 / EvoTier2 / EvoTier3)
    heavy = make_empty("HeavyArmor", (0, 0, 0), root)
    for sx in (-0.48, 0.48):
        add_box(f"HeavyWing_{sx}", (0.18, 0.30, 0.30), m_gold, (sx, -0.02, 0.78), parent=heavy, bevel=0.02)
    add_ring("HeavyHalo", 0.30, 0.38, 0.04, 18, m_visor, (0, -0.35, 0.66), rotation=(math.pi / 2, 0, 0), parent=heavy)

    # EvoTier1 (Mk-II 強化アーマー: 肩拡張＋背面リアクター)
    evo1 = make_empty("EvoTier1", (0, 0, 0), root)
    for sx in (-0.46, 0.46):
        add_box(f"Evo1_Shoulder_{sx}", (0.24, 0.36, 0.24), m_gold, (sx, 0.0, 0.78), parent=evo1, bevel=0.03)
        add_box(f"Evo1_Pad_{sx}", (0.20, 0.30, 0.16), m_blue_solid, (sx * 1.08, 0.0, 0.84), parent=evo1, bevel=0.02)
    add_cyl("Evo1_CoreRing", 0.24, 0.24, 0.08, 16, m_dark, (0, -0.36, 0.62), rotation=(math.pi / 2, 0, 0), parent=evo1)
    add_cyl("Evo1_CoreGlow", 0.16, 0.16, 0.10, 14, m_visor, (0, -0.38, 0.62), rotation=(math.pi / 2, 0, 0), parent=evo1)

    # EvoTier2 (Mk-III 重装エグゾスーツ: 添付画像風の大型イエロー肩＋円形リアクター＋V字オレンジフィン)
    evo2 = make_empty("EvoTier2", (0, 0, 0), root)
    for sx in (-1, 1):
        # 超大型イエロー＆暗鉄ショルダーブロック
        add_box(f"Evo2_MegaSh_{sx}", (0.44, 0.56, 0.38), m_exo_yellow, (sx * 0.58, -0.02, 0.78), parent=evo2, bevel=0.05)
        add_box(f"Evo2_MegaTrim_{sx}", (0.48, 0.38, 0.18), m_dark, (sx * 0.58, -0.02, 0.66), parent=evo2, bevel=0.03)
        # 背面ブースタータンク
        add_cyl(f"Evo2_Tank_{sx}", 0.16, 0.18, 0.48, 12, m_dark, (sx * 0.36, -0.38, 0.62), parent=evo2)
        add_cyl(f"Evo2_Nozzle_{sx}", 0.12, 0.08, 0.12, 10, m_visor, (sx * 0.36, -0.38, 0.34), parent=evo2)
        # V字オレンジスタビライザーフィン
        add_box(f"Evo2_VFin_{sx}", (0.08, 0.20, 0.52), m_exo_orange, (sx * 0.24, -0.44, 0.96), rotation=(0.35, sx * 0.42, 0), parent=evo2, bevel=0.02)
        # 前腕重ガントレット
        add_box(f"Evo2_Gauntlet_{sx}", (0.22, 0.26, 0.24), m_exo_yellow, (sx * 0.44, 0.18, 0.44), parent=evo2, bevel=0.03)
    # 背面大型円形リアクター（中央シアン発光＋暗鉄リング）
    add_cyl("Evo2_ReactorHousing", 0.34, 0.34, 0.18, 18, m_dark, (0, -0.40, 0.64), rotation=(math.pi / 2, 0, 0), parent=evo2)
    add_cyl("Evo2_ReactorCore", 0.22, 0.22, 0.22, 16, m_visor, (0, -0.42, 0.64), rotation=(math.pi / 2, 0, 0), parent=evo2)

    # EvoTier3 (Mk-IV 決戦メック: 展開エネルギーウイング＋肩連装ポッド＋二重ハロー)
    evo3 = make_empty("EvoTier3", (0, 0, 0), root)
    for sx in (-1, 1):
        add_box(f"Evo3_WingArm_{sx}", (0.88, 0.14, 0.22), m_gold, (sx * 0.72, -0.38, 0.96), rotation=(0.15, sx * -0.32, sx * -0.25), parent=evo3, bevel=0.02)
        add_box(f"Evo3_WingBlade_{sx}", (0.95, 0.08, 0.28), m_visor, (sx * 0.85, -0.40, 0.86), rotation=(0.15, sx * -0.32, sx * -0.25), parent=evo3, bevel=0.01)
        add_box(f"Evo3_ShoulderPod_{sx}", (0.24, 0.42, 0.20), m_dark, (sx * 0.56, 0.02, 1.04), parent=evo3, bevel=0.025)
        add_cyl(f"Evo3_PodMuzzle_{sx}", 0.06, 0.06, 0.16, 8, m_orange_glow, (sx * 0.56, 0.25, 1.04), rotation=(math.pi / 2, 0, 0), parent=evo3)
    add_ring("Evo3_OuterHalo", 0.44, 0.54, 0.05, 22, m_visor, (0, -0.48, 0.68), rotation=(math.pi / 2, 0, 0), parent=evo3)

    # メッシュ結合してドローコール大幅削減（アニメ単位に1メッシュ化）
    for parent_node, m_name in [
        (body, "BodyMesh"),
        (head, "HeadMesh"),
        (scarf_root, "ScarfNeckMesh"),
        (scarf_tail, "ScarfTailMesh"),
        (bpy.data.objects.get("LeftArm"), "LeftArmMesh"),
        (bpy.data.objects.get("RightArm"), "RightArmMesh"),
        (bpy.data.objects.get("LeftLeg"), "LeftLegMesh"),
        (bpy.data.objects.get("RightLeg"), "RightLegMesh"),
        (weapon_anchor, "WeaponDefaultMesh"),
        (heavy, "HeavyArmorMesh"),
        (evo1, "EvoTier1Mesh"),
        (evo2, "EvoTier2Mesh"),
        (evo3, "EvoTier3Mesh"),
    ]:
        if parent_node is not None:
            apply_modifiers_and_join(parent_node, m_name)

    export_glb("captain.glb")


# ==============================================================================
# 2. 随伴兵士モデル: タイトル絵のティール兵士準拠 (Blender +Y 前進)
# ==============================================================================
def build_soldier_glb():
    reset_scene()
    m_teal = make_mat("SolTeal", hex_to_rgb("#0891b2"), metallic=0.35, roughness=0.36)
    m_dark = make_mat("SolDark", hex_to_rgb("#1e293b"), metallic=0.5, roughness=0.42)
    m_visor = make_mat("SolVisor", hex_to_rgb("#38bdf8"), metallic=0.2, roughness=0.2, emission=hex_to_rgb("#38bdf8"), emission_strength=1.5)
    m_silver = make_mat("SolSilver", hex_to_rgb("#94a3b8"), metallic=0.65, roughness=0.3)

    root = make_empty("SoldierRoot")
    add_box("BodyMesh_chest", (0.42, 0.30, 0.42), m_teal, (0, 0, 0.48), parent=root, bevel=0.025)
    add_box("BodyMesh_gun", (0.11, 0.48, 0.14), m_dark, (0.23, 0.20, 0.46), parent=root, bevel=0.01)
    add_cyl("BodyMesh_barrel", 0.03, 0.03, 0.22, 8, m_silver, (0.23, 0.48, 0.48), rotation=(math.pi / 2, 0, 0), parent=root)

    head_grp = make_empty("HeadGroup", (0, 0, 0), root)
    add_sphere("HeadDome", 0.27, 14, 10, m_teal, (0, 0.01, 0.86), scale=(1.04, 1.04, 0.96), parent=head_grp)
    add_box("ChinMask", (0.24, 0.14, 0.12), m_dark, (0, 0.19, 0.74), parent=head_grp, bevel=0.015)
    for sx in (-0.28, 0.28):
        add_cyl(f"SolEar_{sx}", 0.09, 0.09, 0.07, 12, m_dark, (sx, 0, 0.86), rotation=(0, math.pi / 2, 0), parent=head_grp)

    add_box("VisorMesh", (0.30, 0.08, 0.11), m_visor, (0, 0.24, 0.86), parent=root, bevel=0.01)

    left_leg = make_empty("LeftLeg", (-0.12, 0, 0.28), root)
    add_box("SolLegL", (0.14, 0.16, 0.26), m_dark, (0, 0, -0.13), parent=left_leg, bevel=0.015)
    right_leg = make_empty("RightLeg", (0.12, 0, 0.28), root)
    add_box("SolLegR", (0.14, 0.16, 0.26), m_dark, (0, 0, -0.13), parent=right_leg, bevel=0.015)

    # Soldier メッシュ結合 (BodyMesh / HeadMesh / VisorMesh / LeftLeg / RightLeg)
    body_grp = make_empty("BodyGroup", (0, 0, 0), root)
    for o in list(bpy.data.objects):
        if o.parent == root and o.type == "MESH" and o.name.startswith("BodyMesh_"):
            o.parent = body_grp
            o.matrix_parent_inverse.identity()
    apply_modifiers_and_join(body_grp, "BodyMesh")
    apply_modifiers_and_join(head_grp, "HeadMesh")
    apply_modifiers_and_join(left_leg, "LeftLegMesh")
    apply_modifiers_and_join(right_leg, "RightLegMesh")
    # 親のBodyGroupは中身が結合されたので直接rootへ戻す
    bm_obj = bpy.data.objects.get("BodyMesh")
    if bm_obj:
        bm_obj.parent = root
        bm_obj.matrix_parent_inverse.identity()
    hm_obj = bpy.data.objects.get("HeadMesh")
    if hm_obj:
        hm_obj.parent = root
        hm_obj.matrix_parent_inverse.identity()
    bpy.data.objects.remove(body_grp, do_unlink=True)
    bpy.data.objects.remove(head_grp, do_unlink=True)

    export_glb("soldier.glb")


# ==============================================================================
# 3. 第1ボス: アイアンクロー要塞 (Blender -Y 向き = Three.js +Z プレイヤー向き)
# ==============================================================================
def build_boss_giant_claw_glb():
    reset_scene()
    tex = os.path.join(TEX_DIR, "boss_iron_claw_armor.png")

    m_armor = make_mat("ClawArmor", hex_to_rgb("#d9531e"), metallic=0.42, roughness=0.38, tex_path=tex)
    m_dark = make_mat("ClawDark", hex_to_rgb("#26303d"), metallic=0.62, roughness=0.38)
    m_yellow = make_mat("ClawHazard", hex_to_rgb("#facc15"), metallic=0.4, roughness=0.32)
    m_core = make_mat("ClawCore", hex_to_rgb("#facc15"), metallic=0.1, roughness=0.2, emission=hex_to_rgb("#eab308"), emission_strength=1.35)
    m_shield = make_mat("ClawShield", hex_to_rgb("#f97316"), metallic=0.15, roughness=0.22, emission=hex_to_rgb("#ea580c"), emission_strength=1.25)
    m_steel = make_mat("ClawSteel", hex_to_rgb("#94a3b8"), metallic=0.75, roughness=0.28)

    root = make_empty("BossGiantClaw")

    # 本体ハル (Body)
    body = make_empty("Body", (0, 0, 0), root)
    add_box("MainHull", (3.3, 2.5, 1.9), m_armor, (0, 0, 1.95), parent=body, bevel=0.14, uv_scale=0.35)
    add_box("FrontGlacis", (2.6, 0.8, 1.4), m_armor, (0, -1.25, 1.85), rotation=(-0.35, 0, 0), parent=body, bevel=0.1, uv_scale=0.4)
    add_box("UpperDeck", (2.5, 2.0, 0.75), m_dark, (0, 0.1, 3.05), parent=body, bevel=0.08)
    add_box("BridgeTower", (1.3, 1.1, 0.65), m_armor, (0, 0.25, 3.55), parent=body, bevel=0.06, uv_scale=0.45)
    for sx in (-1.65, 1.65):
        add_box(f"ShoulderGuard_{sx}", (0.55, 2.1, 1.1), m_dark, (sx, 0, 2.2), parent=body, bevel=0.06)
        add_box(f"HazardBumper_{sx}", (0.85, 0.35, 0.45), m_yellow, (sx * 0.72, -1.45, 1.35), parent=body, bevel=0.03)

    # 上部武装リグ (WeaponRig: 双連大型オートキャノン)
    wrig = make_empty("WeaponRig", (0, -0.2, 3.35), root)
    add_box("TurretBase", (1.6, 1.2, 0.5), m_dark, (0, 0, 0.15), parent=wrig, bevel=0.05)
    for sx in (-0.48, 0.48):
        add_cyl(f"AutoCannon_{sx}", 0.16, 0.20, 2.1, 12, m_steel, (sx, -1.15, 0.15), rotation=(math.pi / 2, 0, 0), parent=wrig)
        add_cyl(f"MuzzleRing_{sx}", 0.21, 0.21, 0.25, 12, m_shield, (sx, -2.15, 0.15), rotation=(math.pi / 2, 0, 0), parent=wrig)

    # 関節付き6脚 (Legs)
    legs = make_empty("Legs", (0, 0, 0), root)
    for side_sign in (-1, 1):
        for idx, y_off in enumerate((-0.95, 0.05, 1.05)):
            hip_x = side_sign * 1.65
            add_sphere(f"Hip_{side_sign}_{idx}", 0.28, 10, 8, m_dark, (hip_x, y_off, 1.35), parent=legs)
            add_box(f"Femur_{side_sign}_{idx}", (1.1, 0.32, 0.34), m_armor, (hip_x + side_sign * 0.55, y_off, 1.25), rotation=(0, side_sign * -0.35, 0), parent=legs, bevel=0.04, uv_scale=0.5)
            add_box(f"Tibia_{side_sign}_{idx}", (0.34, 0.34, 1.15), m_dark, (hip_x + side_sign * 1.05, y_off, 0.62), rotation=(0, side_sign * 0.12, 0), parent=legs, bevel=0.04)
            add_box(f"Foot_{side_sign}_{idx}", (0.55, 0.55, 0.20), m_yellow, (hip_x + side_sign * 1.12, y_off, 0.10), parent=legs, bevel=0.03)

    # 中央単眼コア (Core)
    core = make_empty("Core", (0, -1.48, 2.05), root)
    add_cyl("CoreFrame", 0.72, 0.78, 0.28, 18, m_dark, (0, 0.05, 0), rotation=(math.pi / 2, 0, 0), parent=core)
    add_sphere("CoreEye", 0.52, 16, 12, m_core, (0, -0.08, 0), parent=core)

    # 左右破壊可能ハサミアーム＆シールドコア (LeftPart / RightPart at X = ±2.55)
    for p_name, sign in [("LeftPart", -1), ("RightPart", 1)]:
        part = make_empty(p_name, (sign * 2.55, -1.05, 1.75), root)
        add_box(f"{p_name}_ArmHousing", (1.25, 1.75, 1.15), m_armor, (0, 0.2, 0), parent=part, bevel=0.08, uv_scale=0.45)
        add_box(f"{p_name}_UpperClaw", (0.48, 1.45, 0.36), m_dark, (sign * 0.22, -1.15, 0.42), rotation=(0.24, 0, sign * -0.15), parent=part, bevel=0.04)
        add_box(f"{p_name}_LowerClaw", (0.48, 1.45, 0.34), m_steel, (sign * 0.22, -1.15, -0.38), rotation=(-0.26, 0, sign * -0.15), parent=part, bevel=0.04)
        add_octa(f"{p_name}_ShieldCore", 0.40, m_shield, (0, -0.82, 0.04), parent=part)
        add_cyl(f"{p_name}_ShieldHalo", 0.50, 0.50, 0.08, 18, m_core, (0, -0.78, 0.04), rotation=(math.pi / 2, 0, 0), parent=part)

    for node_name, m_name in [
        ("Body", "BossClawBodyMesh"),
        ("WeaponRig", "BossClawWeaponMesh"),
        ("Legs", "BossClawLegsMesh"),
        ("Core", "BossClawCoreMesh"),
        ("LeftPart", "BossClawLeftMesh"),
        ("RightPart", "BossClawRightMesh"),
    ]:
        n = bpy.data.objects.get(node_name)
        if n is not None:
            apply_modifiers_and_join(n, m_name)

    export_glb("boss_giant_claw.glb")


# ==============================================================================
# 4. 第2ボス: マグマドレッド戦車 (Blender -Y 向き)
# ==============================================================================
def build_boss_molten_dread_glb():
    reset_scene()
    tex = os.path.join(TEX_DIR, "boss_magma_dread_armor.png")

    m_armor = make_mat("DreadArmor", hex_to_rgb("#991b1b"), metallic=0.45, roughness=0.4, tex_path=tex)
    m_dark = make_mat("DreadDark", hex_to_rgb("#1c1917"), metallic=0.65, roughness=0.42)
    m_lava = make_mat("DreadLava", hex_to_rgb("#f97316"), metallic=0.05, roughness=0.2, emission=hex_to_rgb("#ea580c"), emission_strength=1.45)
    m_gold = make_mat("DreadGold", hex_to_rgb("#facc15"), metallic=0.65, roughness=0.3)
    m_steel = make_mat("DreadSteel", hex_to_rgb("#64748b"), metallic=0.78, roughness=0.26)

    root = make_empty("BossMoltenDread")

    # 車体＋左右キャタピラ (Body)
    body = make_empty("Body", (0, 0, 0), root)
    add_box("TankHull", (3.1, 3.4, 1.45), m_armor, (0, 0.1, 1.25), parent=body, bevel=0.12, uv_scale=0.35)
    add_box("DozerBlade", (3.6, 0.55, 0.95), m_dark, (0, -1.75, 0.65), rotation=(-0.45, 0, 0), parent=body, bevel=0.06)
    for sx in (-1.85, 1.85):
        add_box(f"TrackHousing_{sx}", (0.95, 3.7, 1.05), m_dark, (sx, 0.05, 0.65), parent=body, bevel=0.08)
        for wy in (-1.35, -0.45, 0.45, 1.35):
            add_cyl(f"RoadWheel_{sx}_{wy}", 0.42, 0.42, 1.02, 14, m_steel, (sx, wy, 0.46), rotation=(0, math.pi / 2, 0), parent=body)
            add_cyl(f"WheelHub_{sx}_{wy}", 0.18, 0.18, 1.08, 10, m_lava, (sx, wy, 0.46), rotation=(0, math.pi / 2, 0), parent=body)

    # 旋回双連重砲塔 (WeaponRig)
    wrig = make_empty("WeaponRig", (0, 0.1, 2.35), root)
    add_box("TurretHull", (2.3, 2.2, 0.95), m_armor, (0, 0, 0), parent=wrig, bevel=0.12, uv_scale=0.4)
    add_box("TurretHatch", (1.2, 1.1, 0.35), m_dark, (0, 0.3, 0.55), parent=wrig, bevel=0.04)
    for sx in (-0.52, 0.52):
        add_cyl(f"HeavyBarrel_{sx}", 0.19, 0.24, 2.6, 14, m_steel, (sx, -1.6, 0.05), rotation=(math.pi / 2, 0, 0), parent=wrig)
        add_box(f"BarrelSleeve_{sx}", (0.48, 0.85, 0.46), m_armor, (sx, -0.85, 0.05), parent=wrig, bevel=0.04, uv_scale=0.5)
        add_cyl(f"BarrelGlow_{sx}", 0.22, 0.22, 0.2, 12, m_lava, (sx, -2.85, 0.05), rotation=(math.pi / 2, 0, 0), parent=wrig)

    # 中央溶岩炉コア (Core)
    core = make_empty("Core", (0, -1.48, 1.55), root)
    add_sphere("MagmaCoreSphere", 0.44, 16, 12, m_lava, (0, 0, 0), parent=core)
    add_cyl("MagmaCoreRing", 0.56, 0.56, 0.14, 18, m_gold, (0, 0.08, 0), rotation=(math.pi / 2, 0, 0), parent=core)

    # 左右回転掘削ドリル＆熱核シールド (LeftPart / RightPart)
    for p_name, sign in [("LeftPart", -1), ("RightPart", 1)]:
        part = make_empty(p_name, (sign * 2.55, -1.1, 1.35), root)
        add_box(f"{p_name}_Pod", (1.15, 1.65, 1.05), m_armor, (0, 0.25, 0), parent=part, bevel=0.08, uv_scale=0.45)
        add_cyl(f"{p_name}_DrillCone", 0.06, 0.56, 1.45, 12, m_steel, (0, -1.15, 0), rotation=(math.pi / 2, 0, 0), parent=part)
        add_cyl(f"{p_name}_DrillRing", 0.48, 0.48, 0.14, 12, m_gold, (0, -0.75, 0), rotation=(math.pi / 2, 0, 0), parent=part)
        add_octa(f"{p_name}_HeatCore", 0.36, m_lava, (0, -0.25, 0.58), parent=part)

    for node_name, m_name in [
        ("Body", "BossDreadBodyMesh"),
        ("WeaponRig", "BossDreadWeaponMesh"),
        ("Core", "BossDreadCoreMesh"),
        ("LeftPart", "BossDreadLeftMesh"),
        ("RightPart", "BossDreadRightMesh"),
    ]:
        n = bpy.data.objects.get(node_name)
        if n is not None:
            apply_modifiers_and_join(n, m_name)

    export_glb("boss_molten_dread.glb")


# ==============================================================================
# 5. 第3ボス: ヴァルキリー要塞機 (Blender -Y 向き)
# ==============================================================================
def build_boss_azure_valkyrie_glb():
    reset_scene()
    tex = os.path.join(TEX_DIR, "boss_azure_valkyrie_armor.png")

    m_armor = make_mat("ValkArmor", hex_to_rgb("#1e3a8a"), metallic=0.52, roughness=0.32, tex_path=tex)
    m_silver = make_mat("ValkSilver", hex_to_rgb("#cbd5e1"), metallic=0.72, roughness=0.25)
    m_dark = make_mat("ValkDark", hex_to_rgb("#0f172a"), metallic=0.6, roughness=0.38)
    m_cyan = make_mat("ValkCyan", hex_to_rgb("#38bdf8"), metallic=0.1, roughness=0.2, emission=hex_to_rgb("#0284c7"), emission_strength=1.4)
    m_rose = make_mat("ValkRose", hex_to_rgb("#f43f5e"), metallic=0.1, roughness=0.2, emission=hex_to_rgb("#e11d48"), emission_strength=1.5)

    root = make_empty("BossAzureValkyrie")

    # ステルス機体＋デルタ主翼＋双垂直尾翼 (Body)
    body = make_empty("Body", (0, 0, 0), root)
    add_box("Fuselage", (1.65, 4.0, 1.05), m_armor, (0, 0.1, 2.05), parent=body, bevel=0.14, uv_scale=0.35)
    add_cyl("NoseCone", 0.12, 0.72, 1.5, 8, m_armor, (0, -2.4, 1.95), rotation=(math.pi / 2, 0, 0), parent=body, uv_scale=0.45)
    add_box("Canopy", (0.78, 1.45, 0.48), m_cyan, (0, -0.75, 2.65), rotation=(-0.18, 0, 0), parent=body, bevel=0.06)
    for side_sign in (-1, 1):
        # 後退デルタ主翼
        add_box(f"MainWing_{side_sign}", (2.9, 1.95, 0.18), m_armor, (side_sign * 2.1, 0.35, 2.05), rotation=(0, side_sign * -0.06, side_sign * 0.42), parent=body, bevel=0.04, uv_scale=0.35)
        add_box(f"WingTip_{side_sign}", (0.75, 0.95, 0.12), m_silver, (side_sign * 3.45, 0.95, 2.15), rotation=(0, 0, side_sign * 0.35), parent=body, bevel=0.02)
        # 垂直尾翼
        add_box(f"TailFin_{side_sign}", (0.14, 1.25, 1.15), m_silver, (side_sign * 0.95, 1.45, 2.85), rotation=(0.35, side_sign * 0.24, 0), parent=body, bevel=0.02)

    # 推進ノズル＆センタービーム (WeaponRig)
    wrig = make_empty("WeaponRig", (0, 0, 2.0), root)
    for sx in (-0.65, 0.65):
        add_cyl(f"JetNozzle_{sx}", 0.38, 0.46, 0.85, 14, m_dark, (sx, 2.05, 0), rotation=(math.pi / 2, 0, 0), parent=wrig)
        add_cyl(f"Afterburner_{sx}", 0.28, 0.06, 0.95, 12, m_cyan, (sx, 2.75, 0), rotation=(math.pi / 2, 0, 0), parent=wrig)
    add_cyl("CenterBeamBarrel", 0.16, 0.22, 1.45, 12, m_silver, (0, -1.65, -0.42), rotation=(math.pi / 2, 0, 0), parent=wrig)

    # 機首プラズマコア (Core)
    core = make_empty("Core", (0, -1.85, 1.65), root)
    add_sphere("PlasmaCore", 0.42, 16, 12, m_rose, (0, 0, 0), parent=core)
    add_cyl("PlasmaRing", 0.56, 0.56, 0.10, 18, m_cyan, (0, 0.08, 0), rotation=(math.pi / 2, 0, 0), parent=core)

    # 翼下シールドポッド＆ミサイルラック (LeftPart / RightPart)
    for p_name, sign in [("LeftPart", -1), ("RightPart", 1)]:
        part = make_empty(p_name, (sign * 2.55, -0.35, 1.55), root)
        add_box(f"{p_name}_WingPod", (1.25, 1.85, 0.78), m_armor, (0, 0, 0), parent=part, bevel=0.08, uv_scale=0.45)
        add_box(f"{p_name}_MissileRack", (0.95, 0.75, 0.45), m_dark, (0, -0.65, -0.32), parent=part, bevel=0.03)
        add_octa(f"{p_name}_ShieldGen", 0.38, m_rose, (0, -0.82, 0.15), parent=part)
        add_cyl(f"{p_name}_ShieldHalo", 0.50, 0.50, 0.07, 18, m_cyan, (0, -0.78, 0.15), rotation=(math.pi / 2, 0, 0), parent=part)

    for node_name, m_name in [
        ("Body", "BossValkBodyMesh"),
        ("WeaponRig", "BossValkWeaponMesh"),
        ("Core", "BossValkCoreMesh"),
        ("LeftPart", "BossValkLeftMesh"),
        ("RightPart", "BossValkRightMesh"),
    ]:
        n = bpy.data.objects.get(node_name)
        if n is not None:
            apply_modifiers_and_join(n, m_name)

    export_glb("boss_azure_valkyrie.glb")


if __name__ == "__main__":
    build_captain_glb()
    build_soldier_glb()
    build_boss_giant_claw_glb()
    build_boss_molten_dread_glb()
    build_boss_azure_valkyrie_glb()
    print("ALL 5 GLB MODELS GENERATED SUCCESSFULLY")
