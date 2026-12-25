const { withAppBuildGradle } = require('expo/config-plugins');

// Expo's template signs release builds with a debug key that everyone has. This leaves them
// unsigned, so Android refuses to install one until scripts/android.mjs signs it with the real key.
module.exports = (config) =>
  withAppBuildGradle(config, (c) => {
    const release = /(\n\s*release \{[^}]*?)\n\s*signingConfig signingConfigs\.debug/;
    if (!release.test(c.modResults.contents)) throw new Error('with-unsigned-release: the release signing line has moved. Update the plugin before building.');
    c.modResults.contents = c.modResults.contents.replace(release, '$1');
    return c;
  });
