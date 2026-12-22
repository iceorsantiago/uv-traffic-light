// The config plugin rewrites the build.gradle that `expo prebuild` generates; these tests pin that rewrite.
const { applyReleaseSigning } = require("../plugins/withReleaseSigning");

const GRADLE = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }
}
`;

describe("withReleaseSigning", () => {
  it("adds a release signing config read from the environment", () => {
    const out: string = applyReleaseSigning(GRADLE);
    expect(out).toContain("storeFile file(keystore)");
    expect(out).toContain("System.getenv('ANDROID_KEYSTORE_PASSWORD')");
    expect(out).toContain("System.getenv('ANDROID_KEY_ALIAS')");
    expect(out).toContain("System.getenv('ANDROID_KEY_PASSWORD')");
  });

  it("signs release with it only when ANDROID_KEYSTORE_PATH is set, and leaves debug alone", () => {
    const out: string = applyReleaseSigning(GRADLE);
    const buildTypes = out.slice(out.indexOf("buildTypes"));
    expect(buildTypes).toMatch(/debug \{\s*signingConfig signingConfigs\.debug\s*\}/);
    expect(buildTypes).toContain(
      "signingConfig System.getenv('ANDROID_KEYSTORE_PATH') ? signingConfigs.release : signingConfigs.debug",
    );
  });

  it("is idempotent", () => {
    const once: string = applyReleaseSigning(GRADLE);
    expect(applyReleaseSigning(once)).toBe(once);
  });

  it("fails loudly when the generated gradle file changes shape", () => {
    expect(() => applyReleaseSigning("android {}")).toThrow(/signingConfigs/);
    const noDebugRelease = GRADLE.replace(/(release \{[^}]*?)signingConfig signingConfigs\.debug/, "$1");
    expect(() => applyReleaseSigning(noDebugRelease)).toThrow(/release build type/);
  });
});
