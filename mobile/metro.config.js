const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const shared = path.resolve(__dirname, '../shared');
const config = getDefaultConfig(__dirname);

config.watchFolders = [...(config.watchFolders || []), shared];

// shared/ has no node_modules: its packages always come from this app, never from client/.
config.resolver.resolveRequest = (context, name, platform) => {
  const outside = context.originModulePath.startsWith(shared + path.sep) && !name.startsWith('.');
  return context.resolveRequest(outside ? { ...context, originModulePath: path.join(__dirname, 'package.json') } : context, name, platform);
};

module.exports = config;
