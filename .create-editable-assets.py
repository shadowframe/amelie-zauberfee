import bpy
from mathutils import Vector
from pathlib import Path
import hashlib
import json
import shutil
import struct
import sys

ROOT = Path(__file__).resolve().parent
TEMP = Path(sys.argv[sys.argv.index('--') + 1])
TEMP.mkdir(parents=True, exist_ok=True)

def enum_set(owner, name, value):
    values = {item.identifier for item in owner.bl_rna.properties[name].enum_items}
    if value not in values:
        raise ValueError(f'{name}: {value} not in {values}')
    setattr(owner, name, value)

def signature():
    objects = {}
    for obj in bpy.context.scene.objects:
        entry = {'type': obj.type, 'parent': obj.parent.name if obj.parent else None,
                 'matrix': [v for row in obj.matrix_local for v in row]}
        if obj.type == 'MESH':
            entry.update(vertices=[list(v.co) for v in obj.data.vertices],
                         polygons=[list(p.vertices) for p in obj.data.polygons],
                         uv=[list(v.uv) for v in obj.data.uv_layers.active.data],
                         material=[slot.material.name for slot in obj.material_slots])
        objects[obj.name] = entry
    images = {image.name: hashlib.sha256(struct.pack(f'{len(image.pixels)}f', *image.pixels[:])).hexdigest()
              for image in bpy.data.images if image.has_data}
    return {'objects': objects, 'images': images}

# Preserve the original pixels and full mesh/UV/pivot signature before relocating.
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'assets/blender/amelie-chibi.blend'))
original = signature()
(TEMP / 'original-chibi-signature.json').write_text(json.dumps(original))
for relative in ('public/assets/models/amelie-chibi.glb', 'public/assets/textures/amelie-chibi-basecolor.png'):
    source = ROOT / relative
    if source.exists():
        shutil.copyfile(source, TEMP / source.name)
for image in bpy.data.images:
    if image.packed_file:
        image.filepath_raw = '//../../../public/assets/textures/amelie-chibi-basecolor.png'
text = bpy.data.texts.get('START_HERE') or bpy.data.texts.new('START_HERE')
text.clear()
text.write('''AMELIE - EDITABLE BLOCK CHARACTER

31 separately editable named blocks, six animation empties, one shared material.
Blender is Z-up; front is -Y. Root scale 0.92 and animation pivot origins are intentional.
Keep AmelieChibi / Body / LeftArm / RightArm / LeftLeg / RightLeg names and hierarchy.
Edit block meshes normally. BaseColor_UV has one nonoverlapping island per face.
Paint the active Amelie_BaseColor_512 image in Texture Paint or an Image Editor.
External PNG: //../../../public/assets/textures/amelie-chibi-basecolor.png
The atlas is sRGB, nearest-filtered; each 32px cell has a 2px island margin.
After painting: Image > Save All Images, then File > Save this .blend.
Save All Images updates the packed image pixels (plain .blend Save does not).
Equivalent Python: bpy.data.images["Amelie_BaseColor_512"].pack(), then save blend.
Then run npm run assets:export -- --asset amelie-chibi from the repository.
To export both registered assets: npm run assets:export
Export never saves this blend. The saved packed image wins over separately changed
external PNG pixels; reload the image in Blender first to use external edits.

To export unsaved mesh/paint edits directly from Blender Python Console:
import bpy, runpy
runpy.run_path(bpy.path.abspath('//../../../scripts/export_assets.py'))['export_asset']('amelie-chibi')

Export snapshots current paint pixels to PNG and GLB; only temporary copies are joined
into five runtime meshes. The 31 source blocks, scene, names and selection survive.
''')
chibi = ROOT / 'assets/blender/characters/amelie-chibi.blend'
chibi.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(chibi), relative_remap=False)
bpy.ops.wm.open_mainfile(filepath=str(chibi))
assert signature() == original, 'Relocation changed Chibi geometry, UVs, hierarchy or pixels'
assert all(image.packed_file for image in bpy.data.images if image.has_data)

# Build only the extracted original blocks, never the live user's scene.
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0
spec = json.loads((ROOT / '.treasure-chest-migration.json').read_text())

def convert(value):
    x, y, z = value
    return (x, -z, y)

def linear(value):
    return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4

def rgb(code):
    return tuple(int(code[index:index + 2], 16) / 255 for index in (1, 3, 5))

image = bpy.data.images.new('TreasureChest_BaseColor_512', width=512, height=512, alpha=True)
enum_set(image, 'file_format', 'PNG')
image.colorspace_settings.name = 'sRGB'
image.filepath_raw = '//../../../public/assets/textures/treasure-chest-basecolor.png'
pixels = [1.0] * (512 * 512 * 4)
face_index = 0
for group in spec['groups']:
    for block in group['blocks']:
        color = (1.0, 1.0, 1.0) if block['material'] == 'ChestShell' else rgb(block['color'])
        for face in range(6):
            cell_x, cell_y = face_index % 16, face_index // 16
            for y in range(cell_y * 32, (cell_y + 1) * 32):
                for x in range(cell_x * 32, (cell_x + 1) * 32):
                    offset = (y * 512 + x) * 4
                    pixels[offset:offset + 4] = (*color, 1.0)
            face_index += 1
image.pixels.foreach_set(pixels)
image.update()
texture = ROOT / 'public/assets/textures/treasure-chest-basecolor.png'
texture.parent.mkdir(parents=True, exist_ok=True)
image.filepath_raw = str(texture)
image.save()
image.pack()
image.filepath_raw = '//../../../public/assets/textures/treasure-chest-basecolor.png'

materials = {}
for name in ('ChestShell', 'ChestTrim'):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = next(node for node in nodes if node.type == 'BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value = 0.92
    shader.inputs['Metallic'].default_value = 0.0
    shader.inputs['Base Color'].default_value = (*[linear(v) for v in rgb('#367e73')], 1.0) if name == 'ChestShell' else (1, 1, 1, 1)
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = image
    enum_set(tex, 'interpolation', 'Closest')
    tex.location = (-600, 150)
    nodes.active = tex
    if name == 'ChestShell':
        multiply = nodes.new('ShaderNodeMixRGB')
        enum_set(multiply, 'blend_type', 'MULTIPLY')
        multiply.label = 'Shell tint: green at rest; white atlas cells stay paintable'
        multiply.inputs[0].default_value = 1.0
        multiply.inputs[2].default_value = shader.inputs['Base Color'].default_value
        multiply.location = (-300, 150)
        mat.node_tree.links.new(tex.outputs['Color'], multiply.inputs[1])
        mat.node_tree.links.new(multiply.outputs['Color'], shader.inputs['Base Color'])
    else:
        mat.node_tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])
    materials[name] = mat

root = bpy.data.objects.new('TreasureChest', None)
scene.collection.objects.link(root)
enum_set(root, 'empty_display_type', 'PLAIN_AXES')
root.empty_display_size = 0.25
root['asset_id'] = 'treasure-chest'
root['coordinate_system'] = 'Three.js (x,y,z) -> Blender (x,-z,y)'
root['closed_lid_rotation_x'] = 0.0
face_index = 0
for entry in spec['groups']:
    group = bpy.data.objects.new(entry['name'], None)
    scene.collection.objects.link(group)
    group.parent = root
    group.location = convert(entry['position'])
    enum_set(group, 'empty_display_type', 'PLAIN_AXES')
    group.empty_display_size = 0.18
    for block in entry['blocks']:
        sx, sy, sz = block['size']
        vertices = [convert((x * sx / 2, y * sy / 2, z * sz / 2))
                    for x, y, z in ((-1,-1,-1), (1,-1,-1), (1,1,-1), (-1,1,-1),
                                    (-1,-1,1), (1,-1,1), (1,1,1), (-1,1,1))]
        faces = [(3,2,1,0), (4,5,6,7), (0,1,5,4), (1,2,6,5), (2,3,7,6), (3,0,4,7)]
        mesh = bpy.data.meshes.new(block['name'] + '_Mesh')
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        uv = mesh.uv_layers.new(name='BaseColor_UV')
        for polygon in mesh.polygons:
            cell_x, cell_y = face_index % 16, face_index // 16
            u0, v0 = (cell_x * 32 + 2) / 512, (cell_y * 32 + 2) / 512
            u1, v1 = (cell_x * 32 + 30) / 512, (cell_y * 32 + 30) / 512
            for loop, point in zip(polygon.loop_indices, ((u0,v0), (u1,v0), (u1,v1), (u0,v1))):
                uv.data[loop].uv = point
            face_index += 1
        obj = bpy.data.objects.new(block['name'], mesh)
        scene.collection.objects.link(obj)
        obj.parent = group
        obj.location = convert(block['position'])
        mesh.materials.append(materials[block['material']])
        obj['original_color_srgb'] = block['color']

assert face_index == 78
scene.view_layers[0].update()
for obj in scene.objects:
    obj.select_set(False)
body = bpy.data.objects['Body_Shell']
body.select_set(True)
bpy.context.view_layer.objects.active = body
scene.tool_settings.image_paint.canvas = image
text = bpy.data.texts.new('START_HERE')
text.write('''TREASURE CHEST - EDITABLE BLOCK ITEM

13 independent named meshes, one root, two sibling animation groups, two materials.
Keep TreasureChest / ChestBody / Lid names and hierarchy. Do not join the source blocks.
Closed rest pose: root and groups have rotation (0, 0, 0), scale (1, 1, 1).
Blender is Z-up; front is -Y. Three.js coordinates map as (x, -z, y).
Lid hinge: Blender (0, 0.4, 0.59), runtime Three.js (0, 0.59, -0.4).
Opening rotates Lid around local X by -1.12 radians; ChestBody remains fixed.
The base plate belongs to ChestBody and is included in the exported asset.

Paint TreasureChest_BaseColor_512 in Texture Paint or an Image Editor.
BaseColor_UV has 78 unique face islands in 32px cells with 2px padding on every edge.
ChestShell and ChestTrim share this one 512 x 512 sRGB nearest-filtered PNG.
Body_Shell / Lid_Shell start on WHITE cells; ChestShell multiplies the atlas by the
original green #367e73 (linear shader factor). Keep the multiply tint node: the game
changes this material to gold on open and restores green on close, without tinting trim.
ChestTrim has a white shader factor and atlas cells in the original brass/dark/base colors.
Both materials: roughness 0.92, metallic 0.0.
External PNG: //../../../public/assets/textures/treasure-chest-basecolor.png

After painting: Image > Save All Images, then File > Save this .blend.
Save All Images updates the packed image pixels (plain .blend Save does not).
Equivalent Python: bpy.data.images["TreasureChest_BaseColor_512"].pack(), then save blend.
Then run npm run assets:export -- --asset treasure-chest from the repository.
To export both registered assets: npm run assets:export
Export never saves this blend. The saved packed image wins over separately changed
external PNG pixels; reload the image in Blender first to use external edits.

To export unsaved mesh/paint edits directly from Blender Python Console:
import bpy, runpy
runpy.run_path(bpy.path.abspath('//../../../scripts/export_assets.py'))['export_asset']('treasure-chest')

Export snapshots current paint pixels to PNG and GLB; only temporary copies are joined
into two runtime meshes. The 13 source blocks, scene, names and selection survive.
''')
chest = ROOT / 'assets/blender/items/treasure-chest.blend'
chest.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(chest), relative_remap=False)
print('CREATED', chibi, chest, 'TEMP', TEMP)
