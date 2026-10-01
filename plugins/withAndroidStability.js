const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Config plugin to configure Android manifest flags for low-end device stability:
 * 1. android:largeHeap="true" - Requests higher Dalvik/ART heap limit (up to 512MB)
 * 2. android:hardwareAccelerated="true" - Ensures GPU hardware acceleration is active
 * 3. android:requestLegacyExternalStorage="true" - Compatibility for storage access on older Androids
 */
module.exports = function withAndroidStability(config) {
  return withAndroidManifest(config, async (config) => {
    const androidManifest = config.modResults.manifest;
    if (androidManifest.application && androidManifest.application[0]) {
      const app = androidManifest.application[0];
      if (!app.$) {
        app.$ = {};
      }
      app.$['android:largeHeap'] = 'true';
      app.$['android:hardwareAccelerated'] = 'true';
      app.$['android:requestLegacyExternalStorage'] = 'true';
    }
    return config;
  });
};
