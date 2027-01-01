import bpy
from mathutils import Matrix, Quaternion, Vector
from pathlib import Path
import collections
import hashlib
import json
import math
import runpy
import struct
import sys

ROOT = Path(__file__).resolve().parent
TEMP = Path(sys.argv[sys.argv.index('--') + 1])
SPEC = json.loads((ROOT / '.treasure-chest-migration.json').read_text())

def close(actual, expected, tolerance=2e-6):
    assert len(actual) == len(expected) and all(abs(a-b) < tolerance for a,b in zip(actual,expected)), (actual,expected)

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
              for image in bpy.data.images if image.source in ('FILE','GENERATED') and all(image.size)}
    return {'objects': objects, 'images': images}

def glb(path):
    data = Path(path).read_bytes()
    assert data[:4] == b'glTF'
    length, kind = struct.unpack_from('<I4s', data, 12)
    assert kind == b'JSON'
    doc = json.loads(data[20:20+length])
    offset = 20 + length
    binary_length, kind = struct.unpack_from('<I4s', data, offset)
    assert kind == b'BIN\x00'
    return doc, data[offset+8:offset+8+binary_length]

def accessor(doc, binary, index):
    item = doc['accessors'][index]
    view = doc['bufferViews'][item['bufferView']]
    count = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[item['type']]
    code = {5121:'B',5123:'H',5125:'I',5126:'f'}[item['componentType']]
    fmt = '<' + code * count
    size = struct.calcsize(fmt)
    offset = view.get('byteOffset',0) + item.get('byteOffset',0)
    stride = view.get('byteStride',size)
    return [struct.unpack_from(fmt,binary,offset+i*stride) for i in range(item['count'])]

def transforms(doc, opened=False):
    matrices = {}
    def walk(index, parent):
        node = doc['nodes'][index]
        if 'matrix' in node:
            local = Matrix([node['matrix'][i:i+4] for i in range(0,16,4)]).transposed()
        else:
            t = Matrix.Translation(Vector(node.get('translation',(0,0,0))))
            x,y,z,w = node.get('rotation',(0,0,0,1))
            rotation = Quaternion((w,x,y,z)).to_matrix().to_4x4()
            scale = Matrix.Diagonal((*node.get('scale',(1,1,1)),1))
            local = t @ rotation @ scale
        if opened and node.get('name') == 'Lid':
            local = local @ Matrix.Rotation(-1.12,4,'X')
        matrix = parent @ local
        matrices[index] = matrix
        for child in node.get('children',[]):
            walk(child,matrix)
    for index in doc['scenes'][doc.get('scene',0)]['nodes']:
        walk(index,Matrix.Identity(4))
    return matrices

def geometry(doc, binary, opened=False):
    matrices = transforms(doc, opened)
    result = []
    for index,node in enumerate(doc['nodes']):
        if 'mesh' not in node:
            continue
        for primitive in doc['meshes'][node['mesh']]['primitives']:
            positions = accessor(doc,binary,primitive['attributes']['POSITION'])
            uv = accessor(doc,binary,primitive['attributes']['TEXCOORD_0'])
            indices = [entry[0] for entry in accessor(doc,binary,primitive['indices'])]
            for i in indices:
                point = matrices[index] @ Vector(positions[i])
                result.append((node['name'], tuple(round(v,6) for v in point), tuple(round(v,6) for v in uv[i])))
    return result

def image_bytes(doc, binary):
    assert len(doc['images']) == 1 and doc['images'][0]['mimeType'] == 'image/png'
    view = doc['bufferViews'][doc['images'][0]['bufferView']]
    start = view.get('byteOffset',0)
    return binary[start:start+view['byteLength']]

def source_checks():
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'assets/blender/amelie-chibi.blend'))
    original = signature()
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'assets/blender/characters/amelie-chibi.blend'))
    assert signature() == original
    assert len([obj for obj in bpy.context.scene.objects if obj.type == 'MESH']) == 31
    assert len([obj for obj in bpy.context.scene.objects if obj.type == 'EMPTY']) == 6
    assert bpy.data.images['Amelie_BaseColor_512'].filepath == '//../../../public/assets/textures/amelie-chibi-basecolor.png'
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'assets/blender/items/treasure-chest.blend'))
    root = bpy.data.objects['TreasureChest']
    meshes = [obj for obj in root.children_recursive if obj.type == 'MESH']
    assert len(meshes) == 13
    assert {obj.name for obj in root.children} == {'ChestBody','Lid'}
    assert all(obj.type == 'EMPTY' for obj in root.children)
    close(bpy.data.objects['Lid'].location,(0,.4,.59))
    assert all(tuple(obj.scale) == (1,1,1) and tuple(obj.rotation_euler) == (0,0,0) for obj in [root,*root.children_recursive])
    points = [obj.matrix_world @ Vector(vertex) for obj in meshes for vertex in obj.bound_box]
    three = [(p.x,p.z,-p.y) for p in points]
    close([min(p[i] for p in three) for i in range(3)],SPEC['bounds']['min'])
    close([max(p[i] for p in three) for i in range(3)],SPEC['bounds']['max'])
    image = bpy.data.images['TreasureChest_BaseColor_512']
    assert tuple(image.size) == (512,512) and image.packed_file and image.colorspace_settings.name == 'sRGB'
    assert image.filepath == '//../../../public/assets/textures/treasure-chest-basecolor.png'
    regions = []
    for mesh in meshes:
        for face in mesh.data.polygons:
            uv = [mesh.data.uv_layers.active.data[i].uv for i in face.loop_indices]
            box = tuple(round(v*512) for v in (min(p.x for p in uv),min(p.y for p in uv),max(p.x for p in uv),max(p.y for p in uv)))
            assert box[0] % 32 == box[1] % 32 == 2 and box[2]-box[0] == box[3]-box[1] == 28
            assert box not in regions
            regions.append(box)
            if mesh.name in {'Body_Shell','Lid_Shell'}:
                x,y = (box[0]+box[2])//2,(box[1]+box[3])//2
                close(image.pixels[(y*512+x)*4:(y*512+x)*4+4],(1,1,1,1))
    assert len(regions) == 78
    materials = {slot.material for obj in meshes for slot in obj.material_slots}
    assert {mat.name for mat in materials} == {'ChestShell','ChestTrim'}
    for mat in materials:
        shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        close((shader.inputs['Roughness'].default_value,shader.inputs['Metallic'].default_value),(.92,0))
        tex = [n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE']
        assert len(tex) == 1 and tex[0].image == image and tex[0].interpolation == 'Closest'
    shell = bpy.data.materials['ChestShell']
    shader = next(n for n in shell.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    close(shader.inputs['Base Color'].default_value,(.03688945,.20863687,.17144111,1))
    body_before = [tuple(obj.matrix_world @ v.co) for obj in bpy.data.objects['ChestBody'].children for v in obj.data.vertices]
    lid_before = [tuple(obj.matrix_world @ v.co) for obj in bpy.data.objects['Lid'].children for v in obj.data.vertices]
    bpy.data.objects['Lid'].rotation_euler.x = -1.12
    bpy.context.view_layer.update()
    body_after = [tuple(obj.matrix_world @ v.co) for obj in bpy.data.objects['ChestBody'].children for v in obj.data.vertices]
    lid_after = [tuple(obj.matrix_world @ v.co) for obj in bpy.data.objects['Lid'].children for v in obj.data.vertices]
    assert body_before == body_after and lid_before != lid_after
    assert max(p[2] for p in lid_after) > max(p[2] for p in lid_before) + .5
    print('SOURCE PASS: Chibi exact source geometry/UV/pixel parity; chest 13 meshes/78 padded UV faces, bounds, pivots, materials, hinge')

source_checks()
api = runpy.run_path(str(ROOT / 'scripts/export_assets.py'))
for asset in ('amelie-chibi','treasure-chest'):
    source = ROOT / ('assets/blender/characters/amelie-chibi.blend' if asset == 'amelie-chibi' else 'assets/blender/items/treasure-chest.blend')
    bpy.ops.wm.open_mainfile(filepath=str(source))
    before = signature()
    source_corner_pairs = set()
    if asset == 'treasure-chest':
        for obj in bpy.context.scene.objects:
            if obj.type != 'MESH':
                continue
            for loop in obj.data.loops:
                p = obj.matrix_world @ obj.data.vertices[loop.vertex_index].co
                uv = obj.data.uv_layers.active.data[loop.index].uv
                source_corner_pairs.add((tuple(round(v,6) for v in (p.x,p.z,-p.y)), tuple(round(v,6) for v in (uv.x,1-uv.y))))
    export_glb = TEMP / f'{asset}-validated.glb'
    export_png = TEMP / f'{asset}-validated.png'
    api['export_asset'](asset,output=export_glb,texture=export_png)
    after = signature()
    if after != before:
        print('SOURCE DIFFERENCES', {section:{name:(before[section].get(name),after[section].get(name)) for name in set(before[section]) | set(after[section]) if before[section].get(name) != after[section].get(name)} for section in before})
    assert after == before, f'{asset} export altered editable source state'
    document,binary = glb(export_glb)
    assert image_bytes(document,binary) == export_png.read_bytes()
    assert len(document['meshes']) == (5 if asset == 'amelie-chibi' else 2)
    assert len(geometry(document,binary)) == (1116 if asset == 'amelie-chibi' else 468)
    if asset == 'amelie-chibi':
        old_doc,old_bin = glb(TEMP / 'amelie-chibi.glb')
        assert collections.Counter(geometry(document,binary)) == collections.Counter(geometry(old_doc,old_bin)), 'Chibi GLB position/UV parity changed'
        old_image = bpy.data.images.load(str(TEMP / 'amelie-chibi-basecolor.png'),check_existing=False)
        fresh_image = bpy.data.images.load(str(export_png),check_existing=False)
        assert tuple(old_image.pixels[:]) == tuple(fresh_image.pixels[:]), 'Chibi texture pixels changed'
    else:
        nodes = {node['name']:node for node in document['nodes']}
        assert {document['nodes'][i]['name'] for i in nodes['TreasureChest']['children']} == {'ChestBody','Lid'}
        close(nodes['Lid']['translation'],(0,.59,-.4))
        mats = {mat['name']:mat for mat in document['materials']}
        assert set(mats) == {'ChestShell','ChestTrim'}
        close(mats['ChestShell']['pbrMetallicRoughness']['baseColorFactor'],(.03688945,.20863687,.17144111,1))
        close(mats['ChestTrim']['pbrMetallicRoughness'].get('baseColorFactor',(1,1,1,1)),(1,1,1,1))
        for mat in mats.values():
            close((mat['pbrMetallicRoughness']['roughnessFactor'],mat['pbrMetallicRoughness']['metallicFactor']),(.92,0))
        closed = geometry(document,binary)
        assert {(p,uv) for _,p,uv in closed} == source_corner_pairs, 'Chest exported face geometry/UVs changed'
        points = [item[1] for item in closed]
        close([min(p[i] for p in points) for i in range(3)],SPEC['bounds']['min'])
        close([max(p[i] for p in points) for i in range(3)],SPEC['bounds']['max'])
        opened = geometry(document,binary,True)
        body_closed = [v for v in closed if 'ChestBody' in v[0]]
        body_opened = [v for v in opened if 'ChestBody' in v[0]]
        assert body_closed == body_opened and closed != opened
        assert all(sampler.get('magFilter') == 9728 and sampler.get('minFilter') in (9728,9984) for sampler in document['samplers'])
    print('GLB PASS:',asset,'mesh groups',len(document['meshes']),'embedded PNG parity, geometry/UV/materials/pivots')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(export_glb))
    imported_meshes = [obj for obj in bpy.context.scene.objects if obj.type == 'MESH']
    assert len(imported_meshes) == (5 if asset == 'amelie-chibi' else 2)
    if asset == 'treasure-chest':
        assert {obj.name for obj in bpy.data.objects['TreasureChest'].children} == {'ChestBody','Lid'}
        close(bpy.data.objects['Lid'].location,(0,.4,.59))
        assert bpy.data.objects['Lid'].parent == bpy.data.objects['ChestBody'].parent
        imported_shader = next(n for n in bpy.data.materials['ChestShell'].node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        imported_factor = next(n for n in bpy.data.materials['ChestShell'].node_tree.nodes if n.type == 'MIX')
        close(next(s for s in imported_factor.inputs if s.identifier == 'B_Color').default_value,(.03688945,.20863687,.17144111,1))
    print('IMPORT PASS:',asset,'GLB reimports with preserved runtime groups and materials')

    # Exercise the actual Blender Save All Images -> Save -> reopen -> export path.
    bpy.ops.wm.open_mainfile(filepath=str(source))
    image = next(image for image in bpy.data.images if image.packed_file)
    pixel_offset = (16*512+16)*4
    painted = (17/255,113/255,211/255,1.0)
    image.pixels[pixel_offset:pixel_offset+4] = painted
    image.update()
    assert bpy.ops.image.save_all_modified() == {'FINISHED'}
    temp_blend = TEMP / f'{asset}-paint.blend'
    bpy.ops.wm.save_as_mainfile(filepath=str(temp_blend),relative_remap=False)
    bpy.ops.wm.open_mainfile(filepath=str(temp_blend))
    image = next(image for image in bpy.data.images if image.packed_file)
    close(image.pixels[pixel_offset:pixel_offset+4],painted)
    paint_glb = TEMP / f'{asset}-paint.glb'
    paint_png = TEMP / f'{asset}-paint.png'
    api['export_asset'](asset,output=paint_glb,texture=paint_png)
    exported = bpy.data.images.load(str(paint_png),check_existing=False)
    close(exported.pixels[pixel_offset:pixel_offset+4],painted)
    paint_doc,paint_bin = glb(paint_glb)
    assert image_bytes(paint_doc,paint_bin) == paint_png.read_bytes()
    print('PAINT PASS:',asset,'Save All Images -> Save temp blend -> reopen -> export preserves painted PNG in GLB')
print('ALL SCOPED BLENDER ASSET CHECKS PASSED')
