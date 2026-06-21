// Metro config — extend the Expo defaults for react-three-fiber / three.
//
// THE CRITICAL BIT: pin every bare `three` import to ONE resolved file. three
// ships both an ESM (`three.module.js`) and a CJS build; without this, Metro
// can resolve r3f's `three` to one and our `three` imports to the other, so two
// copies of three execute ("Multiple instances of Three.js" warning). When that
// happens r3f's WebGLRenderer and our scene objects come from different three
// instances and the renderer silently draws nothing but the clear color.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

const THREE_ENTRY = require.resolve('three');

const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'three') {
    return { type: 'sourceFile', filePath: THREE_ENTRY };
  }
  return (defaultResolveRequest ?? context.resolveRequest)(context, moduleName, platform);
};

// 3D model asset extensions (harmless even if unused).
config.resolver.assetExts = [...config.resolver.assetExts, 'glb', 'gltf', 'obj', 'mtl', 'hdr'];

module.exports = config;
