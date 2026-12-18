const { withAppBuildGradle } = require('expo/config-plugins');

const BASIC = 'getDefaultProguardFile("proguard-android.txt")';
const OPTIMIZED = 'getDefaultProguardFile("proguard-android-optimize.txt")';

/**
 * Lets R8 optimize the Android code as well as shrink and rename it. Expo's template uses the basic rules file, which
 * turns optimization off, and Google Play asks for a share of all three. Only matters together with
 * `enableMinifyInReleaseBuilds` of expo-build-properties.
 */
module.exports = function withR8Optimization(config) {
  return withAppBuildGradle(config, (gradle) => {
    const { contents } = gradle.modResults;
    if (contents.includes(OPTIMIZED)) return gradle;
    // Stops the build rather than quietly sending Google Play an app without the optimization.
    if (!contents.includes(BASIC)) throw new Error('with-r8-optimization: the Android template has changed. Check which rules file its release build uses.');
    gradle.modResults.contents = contents.replace(BASIC, OPTIMIZED);
    return gradle;
  });
};
