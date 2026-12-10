# SinFiltro · Mobile

React Native + Expo SDK 58, TypeScript y Expo Router. Implementa login con roles, registro, perfil, mapa y flujo básico de actividades. Sesión de 30 minutos en memoria. Usa Apple Maps en iOS y Google Maps en Android; consulta actividades usando las coordenadas del centro del mapa, sin guardarlas como ubicación del usuario.

## Ejecutar

Requisitos: Node.js 24+, Expo Go, backend iniciado con el [esquema inicial de PostgreSQL](../backend/README.md#ejecutar) creado. Puedes crear tu cuenta desde la app.

Desde la raíz del proyecto:

```sh
cd mobile
npm ci
```

El repositorio fija `legacy-peer-deps=true` en `.npmrc` porque npm 11 intenta resolver una dependencia opcional de Windows de `@react-native-community/datetimepicker`; no cambia el comportamiento en iOS ni Android.

Si no existe `.env`, copiar `cp .env.example .env`. Configurar `EXPO_PUBLIC_API_URL` según el dispositivo:

| Dispositivo | URL del backend |
| --- | --- |
| Simulador iOS | `http://localhost:3000` |
| Emulador Android Studio | `http://10.0.2.2:3000` |
| Teléfono en la misma red que la Mac | `http://IP_LOCAL_DE_LA_MAC:3000` |

Ejemplo:

```env
EXPO_PUBLIC_API_URL=http://localhost:3000
```

Ejecutar `npm start` y escanear el QR con Expo Go en Android o la cámara del iPhone. Si cambia la red, revisar la IP. Al modificar `.env`, reiniciar con `npm start -- --clear`.

## Comandos

Desde `mobile`:

| Comando | Acción |
| --- | --- |
| `npm start` | Inicia Expo Go y muestra el QR. |
| `npm run ios` | Abre Expo Go en el simulador; requiere Xcode. |
| `npm run android` | Abre Expo Go en Android conectado o emulador; requiere dispositivo disponible. |
| `npm run typecheck` | Comprueba TypeScript. |
| `npm run lint` | Ejecuta ESLint. |
| `npm test` | Prueba los servicios de autenticación, administración y actividades. |

Los scripts iOS/Android usan `expo start --go`; no compilan una app propia. Web no está validado.

### Actualización a SDK 58

Usar Expo Go compatible con SDK 58. La ruta `/` queda fuera de `Stack.Protected` y decide el destino según la sesión; el login está en `/login` para evitar el bucle de navegación detectado al proteger la ruta raíz. Las dependencias nativas se alinearon con SDK 58 y los directorios ignorados `ios/` y `android/` se regeneraron con Expo Prebuild. Los builds propios anteriores deben recompilarse.

## Estructura y alcance

En el detalle de una actividad, la sección **Asistencia** permite al organizador generar/regenerar o revocar el PIN y consultar confirmados/pendientes. Los inscritos ingresan seis dígitos para validar. Abre 15 minutos antes y cierra al finalizar o cancelar; el backend controla horarios e intentos. El PIN del organizador solo se muestra al generarlo y se borra de la pantalla al salir o enviar la app al fondo. La información se refresca cada 15 segundos mientras el detalle está visible. No cambia el acceso al chat.

Mobile mantiene una estructura sencilla de Expo Router; no utiliza arquitectura hexagonal:

```text
src/
├── app/                   rutas y protección por sesión/rol
├── components/
│   ├── activities/        mapa y publicación de actividades
│   ├── admin/             panel y formularios administrativos
│   ├── auth/              login, registro, onboarding y perfil
│   └── ui/                controles visuales reutilizables
├── hooks/                 estado React y efectos compartidos
├── services/              peticiones HTTP y validación de respuestas
├── types/                 contratos TypeScript por concepto
└── utils/                 transformaciones puras, sin React ni red
```

El flujo permitido es `app → components → hooks/services → api → backend`. `services` puede usar `types`, pero no componentes. Los elementos reutilizables no dependen de `admin`: formularios de usuario y administrador comparten `components/ui`. Los archivos de `app` se mantienen pequeños y solo conectan una URL con su pantalla.

Flujo protegido según el rol devuelto por el backend:

- `/`: distribuye a la ruta correcta según la sesión, rol y estado del perfil.
- `/login`: mismo login para usuarios y administradores, sin selector de rol.
- `/register`: correo, contraseña de 8 a 64 caracteres y confirmación. Crea exclusivamente usuarios normales.
- `/onboarding`: nombre y biografía opcional; guarda el perfil antes de entrar al mapa.
- `/map`, `/plans`, `/publish`, `/activity/:id`, `/activity/:id/chat` y `/profile`: usuarios con perfil completo. Al entrar al mapa se solicita una lectura GPS y se centra la vista; si no está disponible, se usa Tacna como respaldo. El usuario publica una actividad, consulta su detalle y participantes, se une o se retira. «Mis planes» separa organizadas y participadas, muestra no leídos y abre el chat temporal. Si es organizador puede editarla o cancelarla. «Mi ubicación» vuelve a solicitar la lectura, sin seguimiento continuo.
- `/admin`: panel de administración con secciones Usuarios y Eventos; listados paginados, detalle, creación, edición, eliminación con confirmación y cierre de sesión. Asignar el rol desde el [backend](../backend/README.md#cuentas-y-roles).

No hay mascotas ni requisitos universitarios. El avatar muestra la inicial del nombre; la subida de fotos queda pendiente. El token se pierde al terminar el proceso de la app; el perfil permanece guardado en PostgreSQL. Una cuenta existente sin perfil completo pasa por onboarding al iniciar sesión.

Pendiente: recuperación de contraseña. Recuerdos y subida de fotos están implementados. Las actividades finalizadas accesibles se consultan desde el filtro del mapa. Ver [modelo de datos y reglas](../backend/docs/database/README.md).

## Variables y Git

Solo se versiona `.env.example`, con valores de referencia. `.env` y sus variantes locales están ignorados; cada desarrollador configura su archivo. Las variables `EXPO_PUBLIC_*` son públicas y no deben contener secretos.

## Panel administrativo

Después del login, una cuenta `admin` entra directamente al panel. Requiere el backend con los endpoints administrativos `/users` y `/events` actualizados.

- Usuarios: solo cuentas `user`; permite crear correo/contraseña, consultar perfil, editar correo/contraseña y eliminar. No modifica roles ni perfiles desde este CRUD.
- Eventos: permite consultar y gestionar los eventos de usuarios. Al crear se selecciona un organizador activo (las actividades ya no tienen categoría, dirección, punto de encuentro ni moneda: el precio es en soles); el administrador no se inscribe ni se convierte en organizador. La ubicación se confirma en un mapa completo y el horario usa selectores nativos de calendario y hora.
- Los listados muestran 20 registros por página. Los errores y restricciones del backend aparecen en pantalla; borrar un evento conserva su historial y borrar un usuario con relaciones puede ser rechazado.

La participación de usuarios utiliza rutas independientes del CRUD administrativo. Ver [contrato y ejemplos de la API](../backend/README.md#api).

## Actividades en el mapa

El mapa consulta `GET /activities/map` con la sesión y un radio de 5 km alrededor del centro. El círculo representa ese radio. Una nueva búsqueda se activa cuando el centro se desplaza al menos 750 m, con una espera de 450 ms tras terminar el movimiento. Los marcadores anteriores permanecen visibles durante la actualización. También se actualiza al volver a la pantalla/app, cada minuto en primer plano y con «Actualizar».

El filtro **Activas** muestra próximas y en curso con círculo coral. **Finalizadas** muestra eventos terminados accesibles según privacidad/asistencia; el círculo es blanco con borde e ícono negros y la foto ilustrativa conserva sus colores. Tocando el marcador circular coral se abre una tarjeta y al pulsarla se entra al detalle completo. Allí se muestran organizador, descripción, horario, lugar, cupo y participantes. El usuario puede unirse o retirarse; el organizador obtiene controles para editar o cancelar. El marcador azul indica la ubicación obtenida del dispositivo.

Para probar: publica una actividad desde la cuenta de usuario o crea un evento **Publicado** desde el panel administrativo, eligiendo un punto cercano en el mapa. Al volver al mapa principal se actualiza la búsqueda. Los borradores no aparecen. Se muestran hasta 100 actividades por búsqueda; si hay más, el mapa lo indica. Esta versión requiere aplicar `backend/docs/database/album-privacy.sql` a la base existente.

La publicación (usuario o administrador) permite elegir **Álbum público/privado**. La elección queda bloqueada después de publicar y se muestra en el detalle antes de inscribirse. Unirse durante la actividad no confirma asistencia. El organizador también puede ingresar su PIN para confirmar su presencia, sin ocupar cupo. El detalle muestra si el álbum está habilitado y si requiere asistencia; el álbum permite ver fotos, subirlas y gestionar las propias.

## Recuerdos

“Mis recuerdos” lista actividades finalizadas con asistencia validada; “Cercanos” busca desde GPS o un punto del mapa, con radios de 500 m, 1 km y 5 km. Cada álbum muestra fotos paginadas y su privacidad fija. El detalle de actividad abre el mismo álbum.

Un asistente validado puede seleccionar hasta 5 fotos, revisar la vista previa, escribir descripciones y subirlas. También puede usar la cámara. Se comprimen a JPEG de hasta 1600 px; hay progreso y reintento por foto sin duplicar las subidas completadas. El autor puede editar la descripción o eliminar su foto. Sin asistencia, un álbum público solo se puede leer.

Usa `expo-image-picker` y `expo-image-manipulator`, compatibles con Expo Go SDK 58. Reiniciar Metro tras instalar dependencias. Probar cámara en dispositivo físico; el simulador iOS no tiene cámara. Los builds propios requieren recompilar para incorporar módulos/permisos. La API debe estar accesible por la red desde el teléfono y el backend debe conservar su carpeta privada de fotos.

Las imágenes de álbumes se descargan con `fetch` y Bearer antes de mostrarse. `AlbumImage` mantiene la imagen en memoria, cancela al desmontarse y ofrece carga/error/reintento; el visor nativo no realiza solicitudes autenticadas remotas. Esto evita los errores 401 observados en Android.

El detalle resume cuatro participantes y permite abrir `activity/[id]/participants`: lista virtualizada con búsqueda por nombre, filtros de asistencia y actualización al deslizar. Los estados individuales se consultan solo para organizador e inscritos; el organizador se muestra separado y no ocupa cupo. La privacidad del álbum aparece bajo el título y no se puede modificar.

`UserIdentity` centraliza avatar/nombre y navegación a `/users/:id` en detalle, participantes y chat. El perfil se consulta al abrirlo mediante `GET /profiles/:id`; muestra nombre, biografía, valoración promedio y reseñas como organizador. No consulta la API por cada avatar.

## APK de prueba conectado a Render

`eas.json` define `preview`: APK instalable sin Expo Go ni Metro y API HTTPS de Render.
`app.config.js` incorpora `GOOGLE_MAPS_ANDROID_API_KEY` al plugin de mapas Android.
`.easignore` excluye archivos .env y carpetas nativas generadas; Expo las genera en la nube.

1. Desde mobile: `npx eas-cli@latest login` y `npx eas-cli@latest init` para vincular el proyecto.
2. En Expo, entorno `preview`, crear `GOOGLE_MAPS_ANDROID_API_KEY` con visibilidad Sensitive.
3. Habilitar Maps SDK for Android en Google Cloud. Restringir la clave a ese SDK y a
   `com.edusito.sinfiltro` con el SHA-1 del certificado de firma de Expo (no el debug local).
   Consultar/generar credenciales con `npx eas-cli@latest credentials --platform android`.
4. Compilar: `npx eas-cli@latest build --platform android --profile preview`.
5. Descargar el APK e instalarlo en Android. Probar mapa, login, chat y fotos.

La clave de mapas se incorpora al APK: sus restricciones son necesarias. Nunca configurar
claves de Supabase ni ATTENDANCE_PIN_SECRET en mobile. iOS conserva Apple Maps.
