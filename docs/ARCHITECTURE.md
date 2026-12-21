# Arquitectura y decisiones de diseño

Este documento registra qué se tomó de la **Arquitectura Propuesta** (octubre 2026), qué se cambió y por qué.
Sirve como base de las secciones "Diseño" y "Metodología" del documento técnico.

## Vista general

```mermaid
flowchart LR
  subgraph Online
    PWA["PWA React<br/>(semáforo, horas, campus, perfil)"]
  end
  subgraph Offline["Campo (sin internet)"]
    SMS["SMS / WhatsApp<br/>'UV'"]
  end
  SMS --> GW{"Pasarela<br/>(intercambiable)"}
  GW -->|"Demo: Twilio / simulador"| API
  GW -->|"Producción: ESP32 + SIM800L"| API
  PWA --> API["Backend FastAPI"]
  API --> NLP["Tolerancia a errores<br/>(Damerau-Levenshtein)"]
  API --> DB[("SQLite / Postgres")]
  API --> UV["Proveedor UV<br/>Open-Meteo (caché + stale)"]
  UV -.->|"adaptador futuro"| EST["Estación del campus"]
  API --> ALR["Alertas opt-in<br/>(app + WhatsApp)"]
```

## Qué se mantuvo (fiel a la propuesta)

| Elemento propuesto | Implementación |
|---|---|
| Modelo **PULL** (bajo demanda) para evitar costos de SMS masivo | Todos los mensajes del agricultor son respuestas a su consulta. |
| Configuración **online**, consulta **offline** | Perfil en la PWA; en campo basta enviar `UV` por SMS. |
| Tolerancia a errores (Levenshtein), p. ej. `UB` → `UV` | `backend/app/services/nlp.py`, con pruebas. |
| Backend FastAPI + SQLAlchemy | `backend/app/`. |
| Respuestas < 160 caracteres | Garantizado por `fit()`; pruebas en `tests/test_nlp_messaging.py`. |
| Pasarela ESP32 + SIM800L en producción, Twilio en la demo | Mismo manejador de mensajes para todos los canales: `/webhooks/twilio` (TwiML), `/api/gateway/sms` (ESP32, JSON + token) y `/api/messages/simulate`. |
| Frontend PWA React | `frontend/` (React + Vite + TypeScript, service worker propio). |

## Qué se cambió o añadió, y por qué

| Cambio | Justificación |
|---|---|
| **SQLite** en lugar de PostgreSQL | Suficiente para el MVP y sin servicios extra. SQLAlchemy permite migrar cambiando `DATABASE_URL`. |
| **Sin "NLP" pesado**: distancia de Damerau-Levenshtein ponderada | El vocabulario son ~8 comandos. El costo de sustitución por tecla adyacente (0.5) hace que `UB`→`UV` pase, pero una letra arbitraria en una palabra de 2 letras no. Es explicable y rápido. |
| **Saludos como alias exactos** (`hola`, `buenas`) | Las pruebas revelaron que `hola` se confundía con `HORA` (distancia 1). |
| **Mensajes solo ASCII (GSM-7)** | Una sola letra con tilde cambia el SMS a UCS-2 y baja el límite de 160 a 70 caracteres. `to_gsm_safe()` lo evita. |
| **Open-Meteo** como fuente en vivo (sin API key) + **adaptador** para la estación | La estación del campus puede no estar disponible (lo dice el reto). La interfaz `UVProvider` permite añadirla sin tocar el resto. |
| **Caché con dato "stale"** | Si la API externa falla, el usuario rural recibe la última lectura marcada como no actual en lugar de un error. |
| **Estimación de tiempo hasta quemadura** por tipo de piel (Fitzpatrick) | Valor de salud directo y con base científica (OMS 2002; Fitzpatrick 1988; Sayre 1981). Es estimación educativa, no consejo médico. |
| **Planificador de mejores horas** (`HORA`) | Convierte el UV horario en franjas verde/amarillo/rojo para planificar labores agrícolas. |
| **Semáforo de 3 colores + escala OMS de 5 niveles** | El titular es un semáforo real (verde 0-2.9, amarillo 3-5.9, **rojo desde UVI 6**, decisión D-01); la barra de 5 niveles de la OMS se muestra debajo (D-02). |
| **Alertas opt-in** (app + WhatsApp) solo cuando el nivel **sube** | Pedido del equipo. Se mantiene el espíritu de bajo costo: no hay envíos masivos, solo a quien activó alertas y solo al subir de nivel. |
| **Kichwa (borrador)** | Relevancia comunitaria en Imbabura. Marcado como **no revisado** por un hablante nativo. |
| **PWA offline-first** | Guarda la última lectura (service worker + localStorage). |
| **Un solo servicio desplegable** (FastAPI sirve la PWA) | Un contenedor, un URL, menos puntos de falla en la demo. |
| **Demo sin túnel local** | ngrok sobre un portátil es un punto único de falla; se despliega en la nube y se tiene el simulador como respaldo. |

## Privacidad (datos personales)

- El número telefónico se almacena como **HMAC-SHA256** con un secreto del servidor (`PHONE_HASH_SECRET`).
- El número real se guarda **solo mientras las alertas estén activas** (se necesita para enviarlas) y se borra al desactivarlas.
- No se registran ubicaciones del usuario.
- Las respuestas de Twilio se validan con `X-Twilio-Signature` cuando hay credenciales configuradas.

## Límites conocidos (documentar con honestidad)

1. **Open-Meteo es un modelo**, no una medición en el campus. En 2023-2025 su máximo fue 10.45 (nunca 11), frente a un techo físico de cielo
   despejado de ~16.9 y a registros de Quito con UVI > 11 en 40-76 % de los días (Parra et al., 2019). El backend aplica una corrección
   conservadora (`domain/clearsky.py`, `UV_CORRECTION`) que **sigue sin validar**: medir con un UV portátil (`docs/UV_VALIDATION_PROTOCOL.md`).
2. **NASA POWER** tiene resolución de ~1° y su celda está a 2676 m (el campus ~2300 m). Su `ALLSKY_SFC_UV_INDEX` diario no es
   comparable en escala con el máximo horario (media 1.73 vs 8.85; r = 0.27). Se usa solo como contraste, no como valor de alerta.
3. Las **reglas agronómicas** son heurísticas conservadoras con referencias generales sobre radiación UV-B en plantas. Están marcadas
   `evidence: heuristic` y requieren validación de un agrónomo antes de cualquier uso productivo.
4. La traducción al **Kichwa** es un borrador y está **desactivada** hasta su revisión (`ENABLE_KICHWA`).
5. **2G**: el SIM800L solo opera en 2G; hay que verificar la disponibilidad de 2G con las operadoras locales antes del despliegue real.
6. **WhatsApp proactivo** en producción requiere plantillas aprobadas y tiene costo; en el sandbox de Twilio solo funciona con quienes se unieron.

## API (resumen)

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/uv/current` | UV actual, nivel, consejo de salud, tiempos de quemadura. |
| GET | `/api/uv/forecast` | UV horario y franjas de color. |
| GET | `/api/advice?crop=&stage=` | Consejo agrícola con referencias. |
| GET | `/api/meta` | Cultivos, etapas, tipos de piel, ubicación. |
| PUT / POST | `/api/farmers`, `/api/farmers/lookup` | Perfil del usuario. |
| GET | `/api/uv/current?fresh=1` · `/api/uv/forecast?fresh=1` | `fresh` salta la caché de 10 min (máximo una consulta real cada 15 s por celda); `current` incluye `fetched_at` (UTC) y `cell`. |
| POST | `/api/messages/simulate` | Simulador de SMS (público; **20 mensajes por minuto por cliente**, responde 429 al pasarse; lo usa la pantalla SMS de la app). |
| POST | `/webhooks/twilio` | Webhook de Twilio (responde TwiML). |
| POST | `/api/gateway/sms` | Pasarela ESP32 (cabecera `X-Gateway-Token`). |
| GET | `/api/alerts/latest` | Alertas en la app. |

Documentación interactiva: `/docs` (Swagger) con el backend en marcha.

## Cambios de la revisión del 2026-10-21

- **Una sola tabla de color/palabra/titular** (`LIGHTS` en `backend/app/domain/classification.py`). La PWA y la app nativa tienen copias comprobadas
  contra `contract/contract-fixtures.json` (pruebas en pytest, vitest y jest); `/api/meta` expone `lights` y `levels`.
- **El rojo empieza en UVI 6.** Efectos: las alertas rojas llegan antes, las franjas del planificador y el comando `HORA` cambian, y los textos de SMS
  por nivel OMS distinguen «alto» (reducir el sol) de «muy alto/extremo» (evitarlo).
- **UV por punto** (`/api/uv/current?lat=&lon=`): se ajusta a celdas de 0.1° con una caché acotada (64 celdas) para que muchos usuarios compartan una
  llamada a Open-Meteo. Solo Ecuador continental; las coordenadas no se guardan (los registros del servidor web pueden incluir la consulta).
- **Sol del héroe con el reloj del dispositivo** y la posición solar real (misma fórmula NOAA de `clearsky.py`, verificada contra la librería independiente `astral`).

## Despliegue en Render (límites y decisiones)

Un solo servicio Docker (`render.yaml`, rama `main`, región Virginia): FastAPI sirve la API y la PWA. Lo que se verificó en la documentación de Render
el 2026-10-21: duerme a los 15 min sin tráfico y tarda ≈ 1 min en despertar; 750 h gratuitas al mes; disco efímero; Postgres gratuito expira a los 30 días;
`RENDER_EXTERNAL_URL` existe y trae la URL pública. Decisiones: URL pública y CORS salen de esa variable (sin comodín `*`); la caché de UV se calienta
antes de aceptar tráfico; respuestas con gzip y caché larga solo para `assets/` con hash; perfil de demo sembrado al arrancar porque el disco no persiste.
Costo: el plan gratuito basta para la demo; para uso real harían falta un plan de pago (siempre encendido) y una base de datos persistente.
