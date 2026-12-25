const { getDefaultConfig } = require('expo/metro-config');

// NativeWind was wired in here but no component uses className, and its
// Tailwind watcher crashed Metro whenever a file was added.
const config = getDefaultConfig(__dirname);
config.resolver.sourceExts.push('cjs');
module.exports = config;
