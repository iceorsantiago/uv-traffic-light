# UV Willak — App móvil (Android primero)

> Antes «Semáforo UV». El nombre del reto y del concepto sigue siendo Semáforo UV; la marca de la app es **UV Willak**. «Willak» es una palabra en kichwa cuyo significado y ortografía (¿«Billak» en Imbabura?) **aún no confirmó un hablante nativo**; hasta entonces la app no afirma qué significa.

App nativa en **React Native + Expo (SDK 58) + TypeScript** que complementa la PWA y el modelo SMS del proyecto.
Diseño y justificación: [`docs/mobile/MOBILE_APP_PLAN.md`](../docs/mobile/MOBILE_APP_PLAN.md).

**La idea:** *abra la app, vea un color, sepa si conviene estar al sol, incluso sin señal.*

## Qué hace (y qué no)

| Función | Estado | Notas |
|---|---|---|
| **Ahora**: en la primera pantalla (sin desplazarse) el sol, el número, la palabra de riesgo y **una línea de acción**; debajo, el semáforo con la barra OMS de 5 niveles, el consejo de salud y el tiempo hasta quemadura | ✅ | El color nunca es la única señal: siempre hay número, palabra (VERDE/AMARILLO/ROJO) y nivel |
| **Horas**: barras por hora, mejores franjas verdes, franjas del día | ✅ | Calculadas en el teléfono con el pronóstico guardado |
| **Mi campo**: cultivo + etapa, consejo con insignia de evidencia y referencias | ✅ | Base de conocimiento incluida en la app; marcada «heurística» |
| **Perfil**: tipo de piel, idioma, avisos | ✅ | Todo se guarda **solo en el teléfono** |
| **Modo sin conexión**: UV de ahora estimado desde el pronóstico guardado | ✅ | Siempre etiquetado «ESTIMADO SIN CONEXIÓN» + antigüedad. Sin datos confiables **no muestra ningún número** |
| **Avisos locales** (el UV sube a amarillo/rojo, resumen de la mañana) | ✅ en código y pruebas · ⚠️ **sin probar en un teléfono real** | Se programan con el pronóstico guardado; funcionan sin internet |
| **Respaldo por SMS** (abre el compositor con «UV») | ✅ en código · se **oculta** si no hay número de pasarela | Hoy nada responde ese SMS (ver riesgo #6 del plan) |
| Actualización en segundo plano | ⚠️ implementada, **sin probar en dispositivo** | El sistema decide cuándo corre; no dependemos de ella |
| GPS opcional + mapa (OpenStreetMap), mapa en vivo con rastro, botón de ubicar, marca de agua «Actualizado/Reubicado», hora de Ecuador, «actualizar» sin caché | ✅ **hecho** (2026-10-22) | Permiso solo con la app abierta; ver la regla 5 de [Reglas de seguridad de la interfaz](#reglas-de-seguridad-de-la-interfaz) |
| Push remoto (FCM), widget, vincular con el perfil SMS | ❌ **no iniciado** (Fases 3-4 del plan) | |
| Kichwa | ❌ oculto hasta que lo revise un hablante nativo | Lee `kichwa_enabled` de `/api/meta` |

## Diseño: tema vino, inspirado en Compufest

La app usa el mismo lenguaje visual del sitio del hackathon de Compufest, con **arte vectorial original** (no se reutilizan sus ilustraciones):
paleta vino (`#7F1D43` primario) con los colores del semáforo siempre puros; Inter + Anton **incluidas en la app** (funcionan sin internet);
rótulos `— SECCIÓN —`, tarjetas claras y botones redondeados; el wordmark **`UV WILLAK`** (UV en blanco pesado y WILLAK en dorado). La barra superior lleva el ícono de **cuenta** en la esquina izquierda y el de **actualizar** en la derecha.

**La escena animada de «Ahora»** (`src/art/`): una isla flotante con volcán y campus; un **sol que cruza el cielo según la hora local de Ecuador**
y brilla con el color del semáforo (de noche aparece la luna y las estrellas); nubes a la deriva y 5 objetos flotantes (medidor UV, protector,
lentes, sombrero, cultivo) que se **arrastran con el dedo y vuelven con resorte**; al tocar uno aparece un consejo. El medidor refleja el UV real.

**Interactividad:** cifras que cuentan hacia arriba, **«¿Y si el UV fuera…?»** (deslizador táctil con las bandas OMS que cambia el semáforo, el consejo y los
minutos hasta quemarse por tipo de piel; es una simulación rotulada), **gráfico de horas que se explora con el dedo**, filas de «tiempo hasta quemadura»
que guardan el tipo de piel al tocarlas. Con «reducir animaciones» activado en el sistema, la escena queda estática.

Los íconos y el logotipo de la app (adaptive icon, splash, favicon) son un sol dorado sobre vino, generados con un script sencillo (sin dependencias).

## Cómo ejecutarla

Requisitos: Node 20+, el backend en marcha ([README raíz](../README.md)).

```bash
cd mobile
npm install
cp .env.example .env        # ajusta EXPO_PUBLIC_API_URL (ver abajo)
npx expo start              # luego 'a' para el emulador Android, o escanea el QR
```

| Dónde corre la app | `EXPO_PUBLIC_API_URL` |
|---|---|
| Emulador Android | `http://10.0.2.2:8000` (alias de tu PC) |
| Teléfono real en la misma Wi-Fi | `http://<IP-de-tu-PC>:8000` y el backend con `--host 0.0.0.0` |
| Backend desplegado | `https://<servicio>.onrender.com` |

> **Importante:** Android bloquea HTTP sin cifrar en las apps compiladas (release). Para un APK usa un backend **HTTPS** desplegado.
> Para las notificaciones y la tarea en segundo plano se recomienda un *development build* (`eas build --profile development`) en vez de Expo Go
> (no se verificó qué soporta Expo Go en SDK 58).

### Generar el APK (instalación directa, sin Play Store)

```bash
npm i -g eas-cli && eas login            # requiere una cuenta de Expo (gratuita)
# edita eas.json -> build.preview.env.EXPO_PUBLIC_API_URL con tu backend HTTPS
eas build -p android --profile preview   # genera un .apk descargable
```

> No se pudo ejecutar EAS aquí (necesita tu cuenta). Lo que **sí** se verificó está en [Verificación](#verificación).

## Estructura

```
app/                 pantallas (expo-router): (tabs)/index, hours, field, profile, about + sms (modal)
src/domain/          lógica pura TS: classification, exposure, planner, advice, nowEstimate, nowState, schedule, smsLink, time
src/api, sync.ts     cliente HTTP con timeout, sincronización + caché
src/notifications    programación de avisos locales
src/background       tarea en segundo plano
src/state            estado global (perfil, preferencias, caché, estado «Ahora»)
assets/knowledge.json copia de backend/app/data/knowledge.json (npm run sync:knowledge)
__tests__/           pruebas Jest
```

## Cómo evitamos que Python y TypeScript se desalineen

La app repite en TypeScript la clasificación, el tiempo de quemadura, el planificador y los consejos para funcionar sin conexión.
Para que **no se separen**, ambos lados prueban contra el mismo archivo, [`contract/contract-fixtures.json`](../contract/contract-fixtures.json),
generado desde Python:

```bash
python backend/tests/gen_contract_fixtures.py   # tras cambiar la lógica del backend
pytest -q                                       # falla si el JSON quedó desactualizado
cd mobile && npm run sync:knowledge && npm test # falla si el TS o la base de conocimiento difieren
```

Incluye los valores límite (2.9, 2.95, 3, 5.95, 6, 7.95, 8, 10.95, 11).

## Reglas de seguridad de la interfaz

1. Nunca se muestra un UV sin decir **cómo se obtuvo** (en vivo / estimado / última lectura) y **de cuándo es**.
2. «Sin validar con medidor local» se muestra mientras `validated` no sea `true`.
3. Tiempo de quemadura y reglas agrícolas se presentan como estimaciones educativas.
4. Sin número de pasarela configurado, el botón de SMS se oculta.
5. **GPS opcional** (apagado por defecto; se activa en «Mapa y ubicación»): permiso solo con la app abierta, sin seguimiento en segundo plano; al servidor solo llegan coordenadas redondeadas a una celda de 0.1° (≈ 11 km); la última posición se guarda únicamente en el teléfono. Sin número de teléfono y sin analítica. El ID de instalación es un UUID anónimo que no sale del teléfono. Nota: los registros de acceso de un servidor web pueden incluir la consulta (`?lat=…&lon=…`).

## Verificación

Hecho en esta rama (no hay emulador ni teléfono en el equipo de desarrollo):

- `npm test`: **223 pruebas** (paridad Python↔TS, estimación sin conexión, máquina de estados, avisos, enlace SMS, accesibilidad del semáforo, posición del sol, deslizador, selección del gráfico y firma del APK de release).
- `npx tsc --noEmit`: sin errores · `npx expo-doctor`: 19/20 (19 paquetes van una versión menor por detrás de lo que espera el SDK 58).
- `npx expo export --platform android`: el bundle Hermes (3.0 MB) compila. (Se sustituyó una librería de íconos por 6 íconos SVG propios: la librería sumaba ~2 MB.)
- Vista web (react-native-web) de **Ahora**, **Horas** y **Perfil** con datos de día, revisada con capturas.

**Pendiente de probar en un teléfono Android real** (lista de la sección 10 del plan): modo avión, notificación en la hora de la transición,
compositor SMS, tarea en segundo plano, arranque en un equipo de gama baja.

**Pendiente específico del rediseño** (solo se vio en la vista web, no en nativo): que el arrastre de los objetos no compita con el desplazamiento de la pantalla, que el texto punteado `</UV>`
(texto SVG con trazo discontinuo y fuente propia) se dibuje igual en Android, la fluidez de las animaciones en un equipo de gama baja y el contraste con la luz del sol.

## Umbrales y color (decisión D-01 a D-03)

El semáforo es **rojo desde UVI 6** (nivel «alto» de la OMS), amarillo de 3 a 5.9 y verde por debajo de 3; debajo del titular se ve la barra de 5 niveles de la OMS.
Color, palabra y titular salen de **una sola tabla** (`LIGHTS` en `src/domain/classification.ts`), comprobada contra el backend con `contract/contract-fixtures.json`.
El sol de la escena sigue el **reloj del teléfono** y la posición solar real (misma fórmula que el backend, verificada contra una librería independiente), así que sigue avanzando sin conexión.
Cambios por versión: [`CHANGELOG.md`](../CHANGELOG.md).
