// Static settings live in app.json.
// - Release builds are NOT minified: with R8 minification the APK crashed on start (androidx.work.impl.WorkDatabase, used by
//   expo-notifications / expo-background-task, was stripped). The APK is a few MB bigger; revisit with keep rules if size matters.
// - Plain-HTTP traffic is blocked on Android release builds, so it is only enabled for local test builds
//   (ALLOW_CLEARTEXT=1, e.g. the emulator or a phone talking to http://<LAN-IP>:8000). scripts/build-android.ps1 sets it.
// - Release signing comes from ANDROID_KEYSTORE_* environment variables (plugins/withReleaseSigning.js).
module.exports = ({ config }) => {
  const android = { enableMinifyInReleaseBuilds: false, enableShrinkResourcesInReleaseBuilds: false };
  if (process.env.ALLOW_CLEARTEXT === "1") android.usesCleartextTraffic = true;
  return {
    ...config,
    plugins: [...(config.plugins ?? []), ["expo-build-properties", { android }], "./plugins/withReleaseSigning"],
  };
};
