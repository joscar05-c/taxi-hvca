# Guía de Producción y Publicación en Google Play — Haku Ride

Esta guía resume los pasos finales de infraestructura para publicar **Haku Ride** (`com.joscar03.dev.apppasajero`) y **Haku Ride Conductor** (`com.joscar03.dev.appconductor`) en Google Play Store.

---

## 1. Compilación de producción (AAB firmado) con EAS Build

Ambas aplicaciones cuentan con `eas.json` configurado (`development`, `preview` APK y `production` AAB):

```powershell
# Haku Ride (Pasajero)
cd apps/app-pasajero
npx eas build --platform android --profile production

# Haku Ride Conductor
cd apps/app-conductor
npx eas build --platform android --profile production
```

## 2. Huellas SHA-1 y SHA-256 de producción (Google Play App Signing)

Para que **Google Sign-In**, **Firebase Phone Auth (verificación SMS silenciosa con Play Integrity)** y **Google Maps** funcionen en los builds de Google Play:

1. Obtén las huellas de **upload keystore** con `npx eas credentials --platform android`.
2. Después de subir el primer `.aab` a prueba interna en **Google Play Console**, copia las huellas de **Firma de apps de Google Play** (*Configuración → Integridad de la app*).
3. Registra **ambos juegos de huellas** (`SHA-1` y `SHA-256`) en:
   - **Firebase Console** → *Configuración del proyecto* → apps `com.joscar03.dev.apppasajero` y `com.joscar03.dev.appconductor` (y descarga el `google-services.json` actualizado).
   - **Google Cloud Console** → *APIs y servicios → Credenciales* → clave de Android Maps / Places.

## 3. Habilitar Firebase Storage y Cloud Functions v2 (Plan Blaze)

1. En **Firebase Console** (`taxi-hvca-app`), activa **Storage** para que las fotos KYC se almacenen directamente en el bucket `kyc_conductores/{uid}/` (mientras tanto, la app usa automáticamente respaldo comprimido en `perfiles/{uid}/documentos_kyc/`).
2. Despliega las reglas de Storage:
   ```powershell
   firebase deploy --only storage
   ```
3. Con el plan **Blaze** activo, instala y despliega las Cloud Functions v2 (notificaciones push FCM en segundo plano + expiración automática de viajes):
   ```powershell
   cd functions
   npm install
   npm run build
   firebase deploy --only functions
   ```
