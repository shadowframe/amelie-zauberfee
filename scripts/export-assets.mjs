import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, extname, isAbsolute, normalize, resolve, sep } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));

function loadCatalog() {
  const catalog = JSON.parse(readFileSync(resolve(root, 'assets/blender/assets.json'), 'utf8'));
  if (!catalog || catalog.version !== 1 || !Array.isArray(catalog.assets)) {
    throw new Error('Asset catalog must contain version 1 and an assets array.');
  }
  const assets = new Map();
  const paths = { source: new Set(), output: new Set(), texture: new Set() };
  for (const asset of catalog.assets) {
    if (!asset || typeof asset !== 'object') throw new Error('Each asset must be an object.');
    for (const field of ['id', 'category', 'source', 'root', 'output', 'texture']) {
      if (typeof asset[field] !== 'string' || !asset[field].trim()) {
        throw new Error(`Asset field ${field} must be a nonempty string.`);
      }
    }
    if (assets.has(asset.id)) throw new Error(`Duplicate asset id: ${asset.id}`);
    if (!['characters', 'items', 'world'].includes(asset.category)) {
      throw new Error(`${asset.id}: category must be characters, items, or world.`);
    }
    for (const [field, extension] of [['source', '.blend'], ['output', '.glb'], ['texture', '.png']]) {
      const path = normalize(asset[field]);
      if (isAbsolute(asset[field]) || asset[field].split(/[\\/]/).includes('..') || extname(path).toLowerCase() !== extension) {
        throw new Error(`${asset.id}: ${field} must be a project-relative ${extension} path.`);
      }
      if (paths[field].has(path)) throw new Error(`${asset.id}: duplicate ${field} path: ${path}`);
      paths[field].add(path);
    }
    if (dirname(normalize(asset.source)) !== ['assets', 'blender', asset.category].join(sep)) {
      throw new Error(`${asset.id}: source must be in assets/blender/${asset.category}/.`);
    }
    const skeletal = asset.animation?.profile === 'skeletal';
    if (!Array.isArray(asset.groups) || (!asset.groups.length && !skeletal)) {
      throw new Error(`${asset.id}: groups must be a nonempty array for rigid assets; skeletal assets may use an empty array.`);
    }
    const parents = new Map();
    for (const group of asset.groups) {
      if (!group || ['name', 'parent'].some((key) => typeof group[key] !== 'string' || !group[key].trim())) {
        throw new Error(`${asset.id}: each group needs a name and parent.`);
      }
      if (group.name === asset.root || parents.has(group.name)) {
        throw new Error(`${asset.id}: duplicate or ambiguous group: ${group.name}`);
      }
      parents.set(group.name, group.parent);
    }
    for (const [name, initialParent] of parents) {
      const ancestors = new Set([name]);
      let parent = initialParent;
      while (parent !== asset.root) {
        if (!parents.has(parent) || ancestors.has(parent)) {
          throw new Error(`${asset.id}: invalid group hierarchy at ${name}.`);
        }
        ancestors.add(parent);
        parent = parents.get(parent);
      }
    }
    if (asset.animation !== undefined) {
      const animation = asset.animation;
      if (!animation || animation.profile !== 'skeletal' || typeof animation.armature !== 'string' || !animation.armature.trim() ||
        typeof animation.rootBone !== 'string' || !animation.rootBone.trim() || animation.rootMotion !== 'in-place' ||
        !Array.isArray(animation.bones) || !animation.bones.length || animation.bones.some((bone) => typeof bone !== 'string' || !bone.trim()) ||
        new Set(animation.bones).size !== animation.bones.length ||
        !animation.clips || ['Idle', 'Walk', 'Action'].some((state) => typeof animation.clips[state] !== 'string' || !animation.clips[state].trim()) ||
        ['Idle', 'Walk', 'Action'].some((state) => animation.clips[state] !== state) || Object.keys(animation.clips).length !== 3) {
        throw new Error(`${asset.id}: animation must define a skeletal armature, unique bones, Idle/Walk/Action clips, and in-place root motion.`);
      }
      if (!animation.bones.includes(animation.rootBone)) {
        throw new Error(`${asset.id}: animation.rootBone must be included in animation.bones.`);
      }
    }
    assets.set(asset.id, asset);
  }
  return assets;
}

function run() {
  const assets = loadCatalog();
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--list') {
    for (const asset of assets.values()) console.log(`${asset.id}\t${asset.category}\t${asset.source}`);
    return;
  }
  let selected = [...assets.values()];
  if (args.length) {
    if (args.length !== 2 || args[0] !== '--asset' || !args[1]) {
      throw new Error('Usage: node scripts/export-assets.mjs [--asset <id> | --list]');
    }
    const asset = assets.get(args[1]);
    if (!asset) throw new Error(`Unknown asset "${args[1]}". Available: ${[...assets.keys()].join(', ')}`);
    selected = [asset];
  }
  // Validate all selected sources before starting Blender or writing exports.
  for (const asset of selected) {
    const source = resolve(root, asset.source);
    let isFile = false;
    try {
      isFile = statSync(source).isFile();
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
    }
    if (!isFile) throw new Error(`${asset.id}: Blender source is missing or not a file: ${asset.source}`);
  }
  const blender = process.env.BLENDER_BIN || (process.platform === 'darwin'
    ? '/Applications/Blender.app/Contents/MacOS/Blender'
    : 'blender');
  for (const asset of selected) {
    console.log(`Exporting ${asset.id} from ${asset.source}`);
    const result = spawnSync(blender, [
      '--background', '--factory-startup', resolve(root, asset.source),
      '--python-exit-code', '1', '--python', resolve(root, 'scripts/export_assets.py'),
      '--', '--asset', asset.id,
    ], { cwd: root, stdio: 'inherit' });
    if (result.error) {
      throw new Error(`Cannot start Blender (${blender}): ${result.error.message}. Set BLENDER_BIN to its executable.`);
    }
    if (result.signal) throw new Error(`${asset.id}: Blender export terminated by ${result.signal}.`);
    if (result.status !== 0) {
      throw new Error(`${asset.id}: Blender export failed (exit ${result.status ?? 'unknown'}). Check the source scene and error above.`);
    }
  }
}

try {
  run();
} catch (error) {
  console.error(`Asset export: ${error.message}`);
  process.exitCode = 1;
}
