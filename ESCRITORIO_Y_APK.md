# PixelAnim Studio v0.79 — Escritorio (Windows / macOS / Linux) y Android (.apk)

Todo el código de la app (interfaz, Pixel Art, Normal HD, Keyframes y Estudio 3D) **se mantiene idéntico** y ahora está listo en tres formatos a la vez:

1. **Web / App instalable (PWA)** — funciona aquí mismo y cualquier usuario puede instalarla desde Chrome, Edge o Safari (**Menú → Instalar app**).
2. **Archivo único sin conexión** — `PixelAnim_0.79.html` (abre con doble clic sin servidor).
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

Sube el proyecto a **GitHub** y ejecuta cualquiera de los 4 flujos independientes incluidos en `.github/workflows/`:
- `build-windows.yml` — Instaladores Windows (`.exe` y `.msi`)
- `build-android.yml` — APK de Android (`.apk`)
- `build-linux.yml` — Linux (`.AppImage` y `.deb`)
- `build-macos.yml` — macOS (`.dmg`)

Desde la pestaña **Actions** podrás ejecutar cada plataforma por separado (o publicar un tag `v*` para compilar las 4 a la vez).

## Cómo avisar a los usuarios que hay una actualización pendiente

La app ya revisa automáticamente si hay una versión nueva cuando el usuario tiene internet (y también permite comprobarlo en **Menú → Buscar actualizaciones**).

Cuando lances una actualización (por ejemplo `v0.80`):
1. En tu repositorio de GitHub ve a **Releases → Create a new release**.
2. Crea el tag **`v0.80`** y escribe un resumen breve en la descripción (esa primera línea sale en el aviso dentro de la app).
3. Adjunta tu enlace de **itch.io** o los archivos **`.exe` / `.apk`** y publica el release.
4. Automáticamente, todos los usuarios con una versión anterior verán el aviso **"Actualización pendiente · v0.80"** con botón **Descargar**.

