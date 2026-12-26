# App de Android

Abre `https://conquistadores-pentecostales-3ra.vercel.app` a pantalla completa (Trusted Web Activity). Los cambios de la web aparecen sin volver a instalar el APK.

## Compilar

Requiere Java 17 o superior, Gradle 8.14 y el SDK de Android 36 (`ANDROID_HOME`).

1. Crea `android/keystore.properties` (no se sube al repositorio) con `storeFile`, `storePassword`, `keyAlias` y `keyPassword`.
2. Sube `versionCode` y `versionName` en `app/build.gradle`.
3. Dentro de `android/`, ejecuta `gradle assembleRelease`.

El APK queda en `app/build/outputs/apk/release/`.

## Si cambia el dominio o la firma

- Dominio: `app/src/main/res/values/strings.xml`.
- Firma: la huella SHA-256 en `public/.well-known/assetlinks.json`. Si no coincide, la app muestra la barra del navegador.
