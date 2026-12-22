# PlantAura

Standalone Vite + Capacitor Android app. This initial build includes a local plant collection, watering intervals, and local-device storage.

## Build locally
```sh
npm install
npm run build
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```

The first version does not yet include AI model downloads or on-device inference. Plant records are stored locally on the device.
