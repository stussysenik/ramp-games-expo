// Metro config — monorepo-aware + react-three-fiber friendly.
//
// MONOREPO: Metro must watch the workspace root (to see packages/engine) and
// resolve modules from both the app's and the root's node_modules (pnpm with
// node-linker=hoisted puts the hoisted deps at the workspace root).
//
// THREE PIN: force every bare `three` import to ONE resolved file. three ships
// both ESM and CJS builds; without this, Metro can load two copies ("Multiple
// instances of Three.js"), and r3f's renderer then silently draws nothing but
// the clear color because its three instance ≠ the scene objects' instance.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

const THREE_ENTRY = require.resolve('three');
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'three') {
    return { type: 'sourceFile', filePath: THREE_ENTRY };
  }
  return (defaultResolveRequest ?? context.resolveRequest)(context, moduleName, platform);
};

config.resolver.assetExts = [...config.resolver.assetExts, 'glb', 'gltf', 'obj', 'mtl', 'hdr'];

module.exports = config;
