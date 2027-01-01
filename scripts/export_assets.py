"""Export catalog assets from the current editable scene without saving its blend.

From Blender's Python Console, load this file with runpy.run_path and call
export_asset(asset_id, output=None, texture=None). Paths are project-relative.
"""

import argparse
import json
from pathlib import Path
from shutil import copyfile
import sys
import tempfile

import bpy


ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / 'assets/blender/assets.json'


def load_catalog():
    with CATALOG.open(encoding='utf-8') as file:
        catalog = json.load(file)
    if not isinstance(catalog, dict) or catalog.get('version') != 1 or not isinstance(catalog.get('assets'), list):
        raise ValueError('Asset catalog must contain version 1 and an assets array.')
    assets = {}
    paths = {'source': set(), 'output': set(), 'texture': set()}
    for asset in catalog['assets']:
        if not isinstance(asset, dict):
            raise ValueError('Each asset must be an object.')
        for field in ('id', 'category', 'source', 'root', 'output', 'texture'):
            if not isinstance(asset.get(field), str) or not asset[field].strip():
                raise ValueError(f'Asset field {field} must be a nonempty string.')
        asset_id = asset['id']
        if asset_id in assets:
            raise ValueError(f'Duplicate asset id: {asset_id}')
        if asset['category'] not in ('characters', 'items', 'world'):
            raise ValueError(f'{asset_id}: category must be characters, items, or world.')
        for field, extension in (('source', '.blend'), ('output', '.glb'), ('texture', '.png')):
            path = Path(asset[field])
            if path.is_absolute() or '..' in path.parts or path.suffix.lower() != extension:
                raise ValueError(f'{asset_id}: {field} must be a project-relative {extension} path.')
            if path in paths[field]:
                raise ValueError(f'{asset_id}: duplicate {field} path: {path}')
            paths[field].add(path)
        if Path(asset['source']).parent != Path('assets/blender') / asset['category']:
            raise ValueError(f'{asset_id}: source must be in assets/blender/{asset["category"]}/.')
        groups = asset.get('groups')
        skeletal = isinstance(asset.get('animation'), dict) and asset['animation'].get('profile') == 'skeletal'
        if not isinstance(groups, list) or (not groups and not skeletal):
            raise ValueError(f'{asset_id}: groups must be a nonempty array for rigid assets; skeletal assets may use an empty array.')
        parents = {}
        for group in groups:
            if not isinstance(group, dict) or any(not isinstance(group.get(key), str) or not group[key].strip() for key in ('name', 'parent')):
                raise ValueError(f'{asset_id}: each group needs a name and parent.')
            if group['name'] == asset['root'] or group['name'] in parents:
                raise ValueError(f'{asset_id}: duplicate or ambiguous group: {group["name"]}')
            parents[group['name']] = group['parent']
        for name in parents:
            ancestors = {name}
            parent = parents[name]
            while parent != asset['root']:
                if parent not in parents or parent in ancestors:
                    raise ValueError(f'{asset_id}: invalid group hierarchy at {name}.')
                ancestors.add(parent)
                parent = parents[parent]
        animation = asset.get('animation')
        if animation is not None:
            if (not isinstance(animation, dict) or animation.get('profile') != 'skeletal' or
                    not isinstance(animation.get('armature'), str) or not animation['armature'].strip() or
                    not isinstance(animation.get('rootBone'), str) or not animation['rootBone'].strip() or
                    animation.get('rootMotion') != 'in-place'):
                raise ValueError(f'{asset_id}: animation must declare a skeletal armature, root bone, and in-place root motion.')
            bones = animation.get('bones')
            clips = animation.get('clips')
            if (not isinstance(bones, list) or not bones or any(not isinstance(bone, str) or not bone.strip() for bone in bones) or
                    len(set(bones)) != len(bones) or animation['rootBone'] not in bones):
                raise ValueError(f'{asset_id}: animation.bones must contain unique names including rootBone.')
            if not isinstance(clips, dict) or clips != {'Idle': 'Idle', 'Walk': 'Walk', 'Action': 'Action'}:
                raise ValueError(f'{asset_id}: animation.clips must map Idle, Walk, and Action to actions with the same names.')
        assets[asset_id] = asset
    return assets


def _action_fcurves(action):
    if hasattr(action, 'fcurves'):
        return list(action.fcurves)
    curves = []
    for layer in action.layers:
        for strip in layer.strips:
            for channelbag in strip.channelbags:
                curves.extend(channelbag.fcurves)
    return curves


def _base_color_image(material):
    if material.node_tree is None:
        raise ValueError(f'{material.name}: a node-based Principled material is required.')
    shaders = [node for node in material.node_tree.nodes if node.type == 'BSDF_PRINCIPLED']
    outputs = [node for node in material.node_tree.nodes if node.type == 'OUTPUT_MATERIAL' and node.is_active_output]
    if len(shaders) != 1 or len(outputs) != 1 or not outputs[0].inputs['Surface'].is_linked or outputs[0].inputs['Surface'].links[0].from_node != shaders[0]:
        raise ValueError(f'{material.name}: use one Principled shader connected directly to Material Output.')
    color = shaders[0].inputs['Base Color']
    if len(color.links) != 1:
        raise ValueError(f'{material.name}: Base Color must use the editable PNG atlas.')
    link = color.links[0]
    if link.from_socket.type != 'RGBA':
        raise ValueError(f'{material.name}: Base Color must use a Color output, not alpha or scalar data.')
    node = link.from_node
    # A constant multiplication is glTF's per-material baseColorFactor; keep it
    # intact so one shared atlas can serve both colored shell and neutral trim.
    if node.type == 'MIX':
        if node.data_type != 'RGBA' or node.blend_type != 'MULTIPLY' or node.clamp_result:
            raise ValueError(f'{material.name}: only an unclamped Color Mix MULTIPLY is supported.')
        sockets = {socket.identifier: socket for socket in node.inputs}
        factor = sockets['Factor_Float']
        if factor.is_linked or factor.default_value != 1.0:
            raise ValueError(f'{material.name}: Color Mix MULTIPLY must use Factor 1.')
        linked = [sockets[key] for key in ('A_Color', 'B_Color') if sockets[key].is_linked]
        if len(linked) != 1 or len(linked[0].links) != 1:
            raise ValueError(f'{material.name}: Base Color multiply needs one texture and one constant color.')
        link = linked[0].links[0]
        if link.from_socket.type != 'RGBA':
            raise ValueError(f'{material.name}: Color Mix must use the texture Color output.')
        node = link.from_node
    if node.type != 'TEX_IMAGE' or node.image is None or any(socket.is_linked for socket in node.inputs):
        raise ValueError(f'{material.name}: Base Color must use an image texture with the default UV coordinates.')
    image = node.image
    if image.source not in ('FILE', 'GENERATED') or image.file_format != 'PNG' or image.is_multiview or not all(image.size):
        raise ValueError(f'{material.name}: use one editable, nonempty PNG image, not tiled/sequence/movie/multiview images.')
    return image


def export_asset(asset_id, output=None, texture=None):
    """Export evaluated copies grouped by catalog pivots, retaining unsaved edits."""
    assets = load_catalog()
    if asset_id not in assets:
        raise ValueError(f'Unknown asset {asset_id!r}. Available: {", ".join(assets)}')
    asset = assets[asset_id]
    output = (ROOT / (output or asset['output'])).resolve()
    texture = (ROOT / (texture or asset['texture'])).resolve()
    if output == texture or output == Path(bpy.data.filepath).resolve() or texture == Path(bpy.data.filepath).resolve():
        raise ValueError('Output, texture, and source blend paths must be different.')
    source_scene = bpy.context.scene
    root = source_scene.objects.get(asset['root'])
    if root is None or root.type != 'EMPTY' or root.parent is not None:
        raise ValueError(f'{asset_id}: current scene must contain the unparented root empty {asset["root"]}.')
    sources = [root, *root.children_recursive]
    groups = {group['name']: source_scene.objects.get(group['name']) for group in asset['groups']}
    animation = asset.get('animation')
    armature = None
    if animation is not None:
        armature = source_scene.objects.get(animation['armature'])
        if armature is None or armature.type != 'ARMATURE' or armature not in sources:
            raise ValueError(f'{asset_id}: expected configured armature {animation["armature"]} below the asset root.')
        bone_names = {bone.name for bone in armature.data.bones}
        missing_bones = set(animation['bones']) - bone_names
        if missing_bones:
            raise ValueError(f'{asset_id}: missing configured bones: {", ".join(sorted(missing_bones))}.')
        if animation['rootBone'] not in bone_names:
            raise ValueError(f'{asset_id}: root bone {animation["rootBone"]} is missing.')
        for state, action_name in animation['clips'].items():
            action = bpy.data.actions.get(action_name)
            if action is None:
                raise ValueError(f'{asset_id}: missing {state} action {action_name}.')
            curves = _action_fcurves(action)
            if action.frame_range[1] <= action.frame_range[0] or not any(curve.data_path.startswith('pose.bones[') for curve in curves):
                raise ValueError(f'{asset_id}: {action_name} must contain a timed pose-bone animation.')
            root_path = f'pose.bones["{animation["rootBone"]}"].location'
            for curve in curves:
                values = [point.co.y for point in curve.keyframe_points]
                if curve.data_path in (root_path, 'location') and values and max(values) - min(values) > 1e-6:
                    raise ValueError(f'{asset_id}: {action_name} animates the armature/root-bone location; clips must be in-place.')
    elif any(obj.type == 'ARMATURE' for obj in sources):
        raise ValueError(f'{asset_id}: armatures require an explicit skeletal animation profile.')
    for group in asset['groups']:
        pivot = groups[group['name']]
        parent = root if group['parent'] == root.name else groups[group['parent']]
        if pivot is None or pivot.type != 'EMPTY' or pivot not in sources or pivot.parent != parent:
            raise ValueError(f'{asset_id}: expected empty {group["name"]} directly under {group["parent"]}.')
    collider_name = asset.get('collider')
    collider = source_scene.objects.get(collider_name) if collider_name else None
    if collider_name and (collider is None or collider.type != 'MESH' or collider.parent != root):
        raise ValueError(f'{asset_id}: expected mesh {collider_name} directly under {root.name}.')
    meshes = [obj for obj in sources if obj.type == 'MESH' and obj != collider]
    allowed_armature = animation is not None and source_scene.objects.get(animation['armature'])
    if any(obj != root and obj not in groups.values() and obj.type != 'MESH' and obj != allowed_armature for obj in sources):
        raise ValueError(f'{asset_id}: root descendants must be configured group empties, meshes, or the configured armature.')
    if not meshes or (animation is None and any(obj.parent not in groups.values() for obj in meshes)):
        raise ValueError(f'{asset_id}: every rigid mesh must belong directly to a configured group.')
    if animation is not None and any(obj.parent != armature for obj in meshes):
        raise ValueError(f'{asset_id}: skeletal meshes must be direct children of the configured armature.')
    if animation is None and any(not any(obj.parent == pivot for obj in meshes) for pivot in groups.values()):
        raise ValueError(f'{asset_id}: every rigid group must contain at least one editable mesh.')
    if animation is not None:
        skinned = [obj for obj in meshes if any(modifier.type == 'ARMATURE' and modifier.object == armature for modifier in obj.modifiers)]
        if not skinned:
            raise ValueError(f'{asset_id}: skeletal profile needs a mesh with an Armature modifier targeting {armature.name}.')
        available_groups = {group.name for obj in skinned for group in obj.vertex_groups}
        if not set(animation['bones']).issubset(available_groups):
            raise ValueError(f'{asset_id}: configured bones need matching vertex groups on the skinned meshes.')
        if any(modifier.type != 'ARMATURE' or modifier.object != armature for obj in meshes for modifier in obj.modifiers):
            raise ValueError(f'{asset_id}: meshes may only use the configured Armature modifier.')

    source_names = {obj: obj.name for obj in sources}
    selection = list(bpy.context.selected_objects)
    active = bpy.context.view_layer.objects.active
    source_mode = active.mode if active else 'OBJECT'
    export_scene = None
    copied_mesh_names = []
    materials = {}
    material_names = {}
    export_image = None
    try:
        if source_mode != 'OBJECT':
            bpy.ops.object.mode_set(mode='OBJECT')
        depsgraph = bpy.context.evaluated_depsgraph_get()
        export_scene = bpy.data.scenes.new(f'{asset_id} export (temporary)')
        copies = {}
        for obj in sources:
            copy = obj.copy()
            export_scene.collection.objects.link(copy)
            copies[obj] = copy
            if obj == collider:
                evaluated = obj.evaluated_get(depsgraph)
                copy.data = bpy.data.meshes.new_from_object(evaluated, depsgraph=depsgraph)
                copied_mesh_names.append(copy.data.name)
                copy.data.materials.clear()
                copy.modifiers.clear()
            elif obj.type == 'MESH':
                if animation is not None:
                    copy.data = obj.data.copy()
                    copied_mesh_names.append(copy.data.name)
                else:
                    evaluated = obj.evaluated_get(depsgraph)
                    copy.data = bpy.data.meshes.new_from_object(evaluated, preserve_all_data_layers=True, depsgraph=depsgraph)
                    copied_mesh_names.append(copy.data.name)
                    copy.modifiers.clear()
                if not copy.data.uv_layers or copy.data.uv_layers.active is None or not copy.data.polygons:
                    raise ValueError(f'{obj.name}: evaluated mesh needs faces and an active UV map.')
                # Evaluated materials are read-only depsgraph IDs. Copy and
                # temporarily rename their original editable datablocks instead.
                material_slots = evaluated.material_slots if animation is None else obj.material_slots
                slots = [slot.material.original if slot.material else None for slot in material_slots]
                if not slots or None in slots or any(face.material_index >= len(slots) for face in copy.data.polygons):
                    raise ValueError(f'{obj.name}: every face needs a valid material slot.')
                copy.data.materials.clear()
                for index, material in enumerate(slots):
                    if material not in materials:
                        _base_color_image(material)
                        materials[material] = material.copy()
                        material_names[material] = material.name
                    copy.data.materials.append(materials[material])
                    copy.material_slots[index].material = materials[material]
            if animation is None or obj != armature:
                copy.animation_data_clear()
            copy.hide_viewport = False
            copy.hide_render = False
        images = {_base_color_image(material) for material in materials}
        if len(images) != 1:
            raise ValueError(f'{asset_id}: all materials must share the same editable PNG atlas.')
        source_image = next(iter(images))
        output.parent.mkdir(parents=True, exist_ok=True)
        texture.parent.mkdir(parents=True, exist_ok=True)
        # Save current pixels rather than packed bytes: dirty Texture Paint wins.
        # Reload a unique snapshot to prevent Blender reusing a stale disk image.
        with tempfile.TemporaryDirectory(prefix=f'{asset_id}-texture-') as temporary:
            snapshot = Path(temporary) / 'basecolor.png'
            source_image.save(filepath=str(snapshot), save_copy=True)
            copyfile(snapshot, texture)
            export_image = bpy.data.images.load(str(snapshot), check_existing=False)
            export_image.pack()
        for material in materials.values():
            for node in material.node_tree.nodes:
                if node.type == 'TEX_IMAGE' and node.image == source_image:
                    node.image = export_image
                    node.interpolation = 'Closest'
        for obj, copy in copies.items():
            copy.parent = copies.get(obj.parent)
            copy.matrix_parent_inverse = obj.matrix_parent_inverse.copy()
            copy.matrix_basis = obj.matrix_basis.copy()
            if animation is not None and obj.type == 'MESH':
                for modifier in copy.modifiers:
                    if modifier.type == 'ARMATURE' and modifier.object == armature:
                        modifier.object = copies[armature]
        # glTF uses datablock names. Free them only while exporting copies.
        for obj in sources:
            obj.name = '__asset_source_' + source_names[obj]
        for obj, copy in copies.items():
            copy.name = source_names[obj]
        for material, name in material_names.items():
            material.name = '__asset_source_' + name
        for material, copy in materials.items():
            copy.name = material_names[material]
        bpy.context.window.scene = export_scene
        if animation is None:
            for name, pivot in groups.items():
                children = [copies[obj] for obj in meshes if obj.parent == pivot]
                bpy.ops.object.select_all(action='DESELECT')
                for child in children:
                    child.select_set(True)
                bpy.context.view_layer.objects.active = children[0]
                if len(children) > 1:
                    bpy.ops.object.join()
                children[0].name = name + 'Mesh'
        bpy.ops.object.select_all(action='SELECT')
        bpy.ops.export_scene.gltf(
            filepath=str(output), export_format='GLB', use_selection=True, use_active_scene=True,
            export_yup=True, export_animations=animation is not None, export_skins=animation is not None,
            export_animation_mode='ACTIONS' if animation is not None else 'ACTIVE_ACTIONS',
            export_rest_position_armature=True, export_cameras=False, export_lights=False,
            export_materials='EXPORT', export_image_format='AUTO', export_texcoords=True,
            export_normals=True, export_extras=False, export_apply=False)
    finally:
        bpy.context.window.scene = source_scene
        if export_scene is not None:
            for obj in list(export_scene.objects):
                bpy.data.objects.remove(obj, do_unlink=True)
            bpy.data.scenes.remove(export_scene)
        for obj, name in source_names.items():
            obj.name = name
        for name in copied_mesh_names:
            mesh = bpy.data.meshes.get(name)
            if mesh is not None and mesh.users == 0:
                bpy.data.meshes.remove(mesh)
        for material, copy in materials.items():
            bpy.data.materials.remove(copy)
            material.name = material_names[material]
        if export_image is not None:
            bpy.data.images.remove(export_image)
        for obj in bpy.context.view_layer.objects:
            obj.select_set(obj in selection)
        bpy.context.view_layer.objects.active = active
        if source_mode != 'OBJECT':
            bpy.ops.object.mode_set(mode=source_mode)
    print(f'Exported {asset_id}: {output}\nTexture snapshot: {texture}\nSource blend was not saved or regenerated.')
    return output


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--asset', required=True)
    parser.add_argument('--output', type=Path)
    parser.add_argument('--texture', type=Path)
    arguments = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    export_asset(arguments.asset, arguments.output, arguments.texture)
