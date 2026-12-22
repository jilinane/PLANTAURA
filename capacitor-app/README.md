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

## Plant catalog attribution

The app includes an adapted subset of 500 entries from **Plantfolio Common Plants** by Luminoid, version 1.11.0. The source dataset is licensed under **CC BY-NC-SA 4.0**. This catalog adaptation must be attributed, shared under the same license, and is not permitted for commercial use under that license.

Source: https://github.com/Luminoid/plantfolio-common-plants  
License: https://creativecommons.org/licenses/by-nc-sa/4.0/

The catalog includes common/scientific names and general care fields. Watering intervals are reminders only; always check soil moisture and the needs of the individual plant.
