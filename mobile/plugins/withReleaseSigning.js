// Expo config plugin: sign release builds with the keystore named by environment variables.
//
// `expo prebuild` generates android/app/build.gradle with the release build type signed by the
// debug keystore. This plugin adds a `release` signing config that reads
//   ANDROID_KEYSTORE_PATH, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD
// and uses it when ANDROID_KEYSTORE_PATH is set (the release workflow sets them from GitHub Secrets).
// Without it, local release builds keep the debug signature, as before.
// The keystore and its passwords never live in the repo.
const { withAppBuildGradle } = require("expo/config-plugins");

const MARKER = "ANDROID_KEYSTORE_PATH";

const RELEASE_SIGNING = `
        release {
            def keystore = System.getenv('ANDROID_KEYSTORE_PATH')
            if (keystore) {
                storeFile file(keystore)
                storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
                keyAlias System.getenv('ANDROID_KEY_ALIAS')
                keyPassword System.getenv('ANDROID_KEY_PASSWORD')
            }
        }`;

function applyReleaseSigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;

  const signingConfigs = /signingConfigs\s*\{/;
  if (!signingConfigs.test(gradle)) throw new Error("withReleaseSigning: no signingConfigs block in app/build.gradle");
  let out = gradle.replace(signingConfigs, (m) => m + RELEASE_SIGNING);

  const buildTypesAt = out.search(/buildTypes\s*\{/);
  if (buildTypesAt < 0) throw new Error("withReleaseSigning: no buildTypes block in app/build.gradle");
  const head = out.slice(0, buildTypesAt);
  const tail = out.slice(buildTypesAt);
  const releaseDebug = /(release\s*\{[^}]*?)signingConfig signingConfigs\.debug/;
  if (!releaseDebug.test(tail)) {
    throw new Error("withReleaseSigning: release build type is not signed with signingConfigs.debug; update the plugin");
  }
  return head + tail.replace(
    releaseDebug,
    "$1signingConfig System.getenv('ANDROID_KEYSTORE_PATH') ? signingConfigs.release : signingConfigs.debug",
  );
}

const withReleaseSigning = (config) =>
  withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = applyReleaseSigning(cfg.modResults.contents);
    return cfg;
  });

module.exports = withReleaseSigning;
module.exports.applyReleaseSigning = applyReleaseSigning;
