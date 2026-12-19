# Ruta GPS — App móvil (Android, iOS y Web)

Reconstrucción limpia en **React + Vite + Tailwind CSS v4 + Leaflet (OpenStreetMap) + Capacitor 8** con soporte para:

- **Tracking GPS real en segundo plano** (Android Foreground Service + iOS Background Location mediante `@capacitor-community/background-geolocation`).
- **Filtrado GPS de alta precisión**: rechaza lecturas con precisión `> 40 m`, velocidades `> 54 km/h`, saltos `< 3 m`, señal perdida tras `15 s` y altitud cuando `altitudeAccuracy <= 50 m`.
- **Mapa gratuito sin API key**: Leaflet + OpenStreetMap / CARTO Positron con polilínea coloreada por zona de velocidad (`Rápido`, `Lento`, `Caminando`).
- **Historial offline-first**: guarda localmente la **ruta completa**, zonas, intervalos de `2 km/h`, altitud promedio y permite **exportar/compartir GPX**.
- **Ajustes persistentes**: los umbrales de velocidad (`10 / 6 / 1 km/h`) y el borrador de la sesión activa se guardan en el dispositivo (`@capacitor/preferences` / `localStorage`).
- **Preparada para Supabase (opcional)**: sincronización en la nube e inicio de sesión por correo/contraseña listos al agregar tus variables en `.env`.

## Desarrollo en navegador

```bash
npm install
npm run dev
```

## Compilar y sincronizar con Android e iOS

```bash
npm run build
npx cap sync
```

### Android (APK / AAB en Windows)
1. Instala **Android Studio** (incluye JDK 17/21 y Android SDK).
2. Ejecuta:
   ```bash
   npx cap open android
   ```
3. En Android Studio espera a que sincronice Gradle y elige **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

### iOS (IPA)
- Requiere **macOS + Xcode** (o un servicio de build en la nube como Codemagic o GitHub Actions con runner `macos-latest`).
- En macOS ejecuta `npx cap open ios`, selecciona tu equipo de firma (*Signing & Capabilities*) y compila.

## Activar Supabase (opcional)

1. Crea un proyecto en [Supabase](https://supabase.com/).
2. Ejecuta el archivo `supabase/schema.sql` en el **SQL Editor**.
3. Copia `.env.example` a `.env` y completa:
   ```env
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-anon-key
   ```
4. Vuelve a ejecutar `npm run build && npx cap sync`.
