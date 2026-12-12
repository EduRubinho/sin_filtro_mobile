# SinFiltro · Mobile

App de SinFiltro: Expo SDK 58, React Native, TypeScript y Expo Router. Mapas nativos (Apple Maps en iOS, Google Maps en Android).

## Puesta en marcha (desarrollo)

Requiere el [backend](../backend/README.md) corriendo en tu Mac.

```sh
npm ci
cp .env.example .env      # poner la IP de tu Mac
npx expo start -c         # i = simulador iOS · QR = Expo Go en el teléfono
```

`.env` (solo desarrollo):

```env
EXPO_PUBLIC_API_URL=http://IP_DE_TU_MAC:3000   # ipconfig getifaddr en0
```

| Dónde pruebas | URL |
| --- | --- |
| Simulador iOS | `http://localhost:3000` |
| Emulador Android | `http://10.0.2.2:3000` |
| Teléfono (misma Wi-Fi) | `http://IP_DE_TU_MAC:3000` |

Al cambiar `.env`, reiniciar con `npx expo start -c`. Las variables `EXPO_PUBLIC_*` quedan dentro de la app: nunca poner secretos.

## Comandos

| Comando | Para qué |
| --- | --- |
| `npx expo start -c` | Metro + Expo Go, limpiando caché |
| `npm run typecheck` · `npm run lint` · `npm test` | Tipos, ESLint y pruebas de servicios |

## Instalar fuera de Expo Go (producción)

**APK Android** (apunta a Render vía `eas.json`; la clave de Maps está en Expo → entorno `preview`):

```sh
npx eas-cli build --profile preview --platform android
```

**iPhone por cable** (cuenta Apple gratuita, dura 7 días):

```sh
npx expo prebuild --clean --platform ios    # solo si cambió app.json o el ícono
EXPO_PUBLIC_API_URL=https://sinfiltro-api.onrender.com npx expo run:ios --device --configuration Release
```

La primera vez: elegir *Personal Team* en Xcode (Signing & Capabilities) y, en el iPhone, Ajustes → General → VPN y gestión de dispositivos → Confiar.

`ios/` y `android/` se generan y están en `.gitignore`. El ícono sale de `assets/` (ver `app.json`).

## Estructura

```text
src/
├── app/          rutas (Expo Router) y protección por sesión/rol
├── components/   pantallas por tema: activities, memories, users, auth, admin, ui
├── hooks/        estado compartido (useAuth, ubicación, chat…)
├── services/     llamadas HTTP y validación de respuestas
├── types/        contratos con el backend
└── utils/        funciones puras (formato, distancia, imágenes)
```

Flujo: `app → components → hooks/services → backend`. La autorización la decide siempre el backend.

## Pantallas

- **Login / Registro / Onboarding:** un mismo login para usuarios y admin.
- **Mapa:** actividades activas en la zona visible o finalizadas por radio; tarjetas con distancia desde tu GPS.
- **＋ (centro de la barra):** publicar actividad.
- **Planes:** organizas / participas, chat, editar, cancelar, valorar.
- **Recuerdos:** álbumes propios o cercanos, subida de fotos.
- **Perfil:** foto de perfil, bio, reseñas recibidas y pendientes.
- **Admin:** usuarios y actividades (solo rol `admin`).

La sesión vive en memoria: cerrar la app o reiniciar el backend obliga a iniciar sesión de nuevo.
