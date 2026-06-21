module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // react-native-worklets/plugin must be listed LAST. In Reanimated 4 the
    // worklet-transforming plugin lives in react-native-worklets (it replaces
    // the old react-native-reanimated/plugin).
    plugins: ['react-native-worklets/plugin'],
  };
};
