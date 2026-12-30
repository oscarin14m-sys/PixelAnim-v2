# PixelAnim Studio v0.75 — Escritorio (Windows / macOS / Linux) y Android (.apk)

Todo el código de la app (interfaz, Pixel Art, Normal HD, Keyframes y Estudio 3D) **se mantiene idéntico** y ahora está listo en tres formatos a la vez:

1. **Web / App instalable (PWA)** — funciona aquí mismo y cualquier usuario puede instalarla desde Chrome, Edge o Safari (**Menú → Instalar app**).
2. **Archivo único sin conexión** — `PixelAnim_0.75.html` (abre con doble clic sin servidor).
3. **App nativa con Tauri v2 + Rust** (`src-tauri/`) — genera instaladores `.exe`/`.msi`, `.dmg`, `.AppImage`/`.deb` y **`.apk` para Android**, con soporte nativo de caché de bloques (*tiles*) en disco SSD para lienzos gigantes.

## Cómo compilar los instaladores en tu PC

Requisitos previos: **Node.js 20+**, **Rust** (`rustup.rs`) y, solo si quieres compilar el `.apk`, **Android Studio** (SDK + NDK).

```bash
npm install
npm install -D @tauri-apps/cli@2

# Probar en escritorio en modo desarrollo
npx tauri dev

# Generar instalador de escritorio (.exe / .msi / .dmg / .AppImage / .deb)
npx tauri build

# Inicializar y generar APK para Android
npx tauri android init
npx tauri android build --apk
```

El archivo `.apk` quedará en:
`src-tauri/gen/android/app/build/outputs/apk/`

## Compilar en la nube sin instalar Rust ni Android Studio

Sube el proyecto a **GitHub** y ejecuta el workflow incluido en:
`.github/workflows/build-desktop-android.yml`

Desde la pestaña **Actions** podrás descargar los instaladores de Windows, macOS, Linux y el **APK de Android** ya compilados.
