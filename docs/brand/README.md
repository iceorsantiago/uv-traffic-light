# Logo «UV Chiki» (propuesta, versión 4: animada)

> **Estado (2026-10-22): implementado en la app y en la web.** La app se llama «UV Chiki» y el logotipo animado está en la pantalla de inicio de sesión y en «Acerca de» (GIF, ver «Dónde se usa»), con el icono y el splash nuevos. **Siguen pendientes** el permiso de la ilustración de Compufest y la confirmación del significado de «chiki» (ver «Antes de usarlo»).
> **Versión 4 (animada):** el sol **baja como en un atardecer** detrás de las montañas del campus, el cielo pasa de día a crepúsculo con el resplandor naranja en la cordillera, la ilustración se oscurece y el semáforo cambia de **rojo → amarillo → verde** (al caer el sol baja el UV). Dura 7 s en bajar y 7 s en subir, en bucle, con una pausa al principio y otra al final. Las versiones estáticas (v3) se conservan para los usos sin animación.
> **Cambios de la versión 3:** el paisaje es **la ilustración original del campus de Yachay** de la web del hackathon de Compufest (las letras YACHAY en la loma, el volcán nevado, la cordillera y los edificios), usada **sin modificar** (solo recortada y reducida de tamaño). Nuestro sol sale detrás de las montañas. Sin signo de alerta. El semáforo pasa a ser un semáforo vertical junto a «UV».

## ⚠️ Arte de terceros: leer antes de publicar

La ilustración (`campus_volcan.webp`, 2172 × 724 px, 176 KB) se tomó de `hackthefest.yachaytech.edu.ec/illustrations/`. **No es nuestra**: pertenece al evento Compufest / a Yachay Tech (autoría exacta y licencia: **no encontré ninguna indicación** en la web). Está **incrustada en los SVG** de esta carpeta (recortada y reducida a 900 px de ancho, 256 colores).

- Para el **Ideatón** (uso dentro de Yachay Tech, repositorio privado) es razonable, pero **pidan permiso por escrito a la organización de Compufest** (`compufest@yachaytech.edu.ec`, el contacto que muestra su web) antes de usarla en la app publicada, en tiendas, en redes sociales o en cualquier material fuera de la universidad.
- Si no hay permiso, hay que volver a la **versión 2** (paisaje propio, dibujado desde cero): está en el historial de esta carpeta si se hizo commit, o se puede regenerar.
- No presentar la ilustración como obra del equipo. En el documento técnico y en el pie de la app, citar: «Ilustración del campus: Compufest, Yachay Tech».
- Declararlo también en `docs/AI_USE_LOG.md` y en el documento: la ilustración **no** fue generada por nosotros ni por la IA del proyecto; solo se recortó y se compuso.

## Archivos

| Archivo | Uso |
|---|---|
| `uv-chiki-logo-animated.svg` | **Logotipo animado** sobre fondo claro (la animación va dentro del SVG con CSS: funciona en navegadores y en la mayoría de visores web) |
| `uv-chiki-logo-reversed-animated.svg` | El animado sobre fondo oscuro |
| `uv-chiki-icon-animated.svg` | El icono animado (512 × 512) |
| `uv-chiki-logo-animado.gif` | El mismo atardecer en GIF (660 × 315, 21 cuadros, ≈ 585 KB) para diapositivas, WhatsApp o redes. Los colores del GIF están reducidos a 128 |
| `uv-chiki-logo.svg` | Logotipo horizontal estático sobre fondo claro (documento técnico, diapositivas) |
| `uv-chiki-logo-reversed.svg` | El mismo sobre fondo oscuro |
| `uv-chiki-icon.svg` | Icono con esquinas redondeadas (512 × 512) |
| `uv-chiki-icon-square.svg` | Icono a sangre, sin esquinas redondeadas, para generar los iconos de la app (el sistema los recorta) |
| `uv-chiki-icon-1024.png` | El icono en PNG de 1024 px con esquinas transparentes (para revisar o exportar) |
| `uv-chiki-preview.png` | Vista previa con tamaños de 128 a 24 px |

El texto del logotipo está **convertido a trazos** (tipografía Anton, licencia SIL OFL 1.1). La ilustración va como imagen incrustada: cada SVG pesa unos 110–120 KB.

## Dónde se usa (2026-10-22)

| Lugar | Archivo | Formato |
|---|---|---|
| App: pantalla de inicio de sesión y tarjeta «Sobre UV Chiki» de «Acerca de» | `mobile/assets/brand/uv-chiki-logo.gif` (animado) y `uv-chiki-logo-static.png` (primer cuadro, para «reducir animaciones») · componente `mobile/src/art/BrandLogo.tsx` | GIF (React Native no ejecuta la animación CSS del SVG). Verificado en el emulador: el sol baja, el cielo pasa a crepúsculo y el semáforo llega a verde |
| App: icono, icono adaptable (primer plano al 66 % para la zona segura), splash y favicon | `mobile/assets/icon.png`, `android-icon-foreground.png`, `splash-icon.png`, `favicon.png` (generados desde `uv-chiki-icon-1024.png`) | PNG |
| Web: portada (escritorio) y pie de página | `frontend/public/brand/uv-chiki-logo-reversed-animated.svg` (portada, fondo vino) y `uv-chiki-logo-animated.svg` (pie, fondo claro) | SVG animado en `<img>`: la animación CSS sí funciona |
| Barra superior de la app | Sin cambio: sol + texto «UV CHIKI» (el logotipo completo no se lee a 28 px) | |

**Limitaciones:** el GIF dura ≈ 4,9 s por ciclo (es una versión simplificada del SVG, que dura 14 s); su fondo es blanco, por eso va sobre una tarjeta clara. El icono adaptable de Android lleva un marco vino alrededor del arte; el icono monocromo (`android-icon-monochrome.png`) sigue siendo el anterior. El nombre «Semáforo UV» aparece como subtítulo del logotipo.

## La animación: cómo funciona y límites

- **Qué se mueve:** el sol (con su resplandor) baja 132 unidades; los rayos se apagan; el cielo cambia de día a crepúsculo; sale un resplandor naranja en la línea de la cordillera; la ilustración se oscurece un 50 %; el semáforo cambia de luz.
- **Ritmo:** 7 s hacia abajo y 7 s hacia arriba (`alternate`), con pausas de ≈ 10 % en cada extremo.
- **Accesibilidad:** con «reducir animaciones» activado en el sistema, el SVG queda en el cuadro estático del mediodía (sol arriba, semáforo en rojo).
- **Dónde NO funciona:** la animación es CSS dentro del SVG. Se ve bien en navegadores y en el visor de muchas diapositivas, pero **no** en React Native (la app) ni en los visores que quitan los estilos del SVG; allí se ve el cuadro inicial. Para la app, la pantalla «Ahora» ya tiene su propio sol animado que sigue la hora del teléfono; llevar este logo animado a la pantalla de arranque requeriría reanimarlo con `react-native-reanimated` (ya instalado) o exportarlo como Lottie.
- **Cómo se verificó:** no puedo ver el movimiento, así que revisé seis cuadros fijos (0, 2, 3.5, 4.5, 5.5 y 7 s) y armé el GIF con once; el movimiento continuo entre cuadros **no** se probó en un navegador real.

## Idea del diseño

- **El sol sale (y se pone) detrás de las montañas de Yachay**: nuestro sol dorado, con rayos, asoma tras la cordillera y el volcán nevado del campus, y al animarse se oculta como en un atardecer. Como el reto es en el campus, el paisaje es el propio campus.
- **Las letras YACHAY** de la loma y los edificios son los de la ilustración original.
- **Semáforo vertical** junto a «UV» (rojo encendido): recuerda el nombre del proyecto y funciona como aviso («chiki») sin símbolo de alerta.
- **Palabra apilada y gruesa** (UV / CHIKI), como las marcas de Compufest y de Yachay Tech, y una línea fina con el nombre del proyecto.

## Paleta

| Color | Hex |
|---|---|
| Vino (primario) | `#7F1D43` |
| Vino oscuro | `#2B0A16` |
| Dorado solar | `#F5B335` |
| Cielo (de arriba a abajo) | `#2B0A16` → `#7F1D43` → `#C8507A` → `#F3A07A` |
| Rojo de la ilustración | el de Compufest (ronda `#C00000`–`#E00000`) |
| Semáforo | `#D90011` · `#F7B500` · `#299501` |

El rojo de la ilustración es el rojo de marca de Compufest. Como el rojo del semáforo significa «peligro», hay que cuidar que no se confundan: el semáforo del logotipo va siempre dentro de su caja oscura.

## Reglas de uso

- Tamaño mínimo del icono: **32 px**. A 24 px se distingue el sol sobre un paisaje rojo, pero ya no las letras ni los edificios.
- Las letras YACHAY son legibles desde unos **200 px**.
- Dejar alrededor del logotipo un margen igual al grosor de la «U».
- No recolorear, estirar ni cambiar el orden de las luces del semáforo; no poner texto encima.
- **No añadir** el logotipo oficial de Yachay Tech dentro del emblema. Si hace falta mostrarlo, va aparte y con su versión oficial.

## Antes de usarlo (pendiente del equipo)

1. **Permiso de uso de la ilustración** (ver arriba). Es el punto más importante.
2. **Confirmar el significado y la escritura de «chiki»** con una persona hablante nativa de kichwa. No lo pude verificar, y el proyecto ya tiene una regla para esto: los textos en kichwa están **apagados** hasta que los revise un hablante (`docs/REVIEW_KICHWA.md`). Conviene comprobar también que no tenga otro sentido en español de Ecuador.
3. **Decidir el nombre**: «UV Chiki» como nombre de la app, o solo como lema/alias de «Semáforo UV». Cambiar el nombre toca `mobile/app.json`, los textos de la app, el README y el documento técnico.
4. **Si se adopta como icono de la app**: sustituir `mobile/assets/icon.png`, `android-icon-*.png` y `splash-icon.png` (hoy son un sol dorado sobre vino) y volver a compilar. El PNG de 1024 px de esta carpeta sirve de base; el icono adaptable de Android necesita además un primer plano con margen de seguridad, que no está hecho.
5. Declarar en `docs/AI_USE_LOG.md` qué partes del logo generó la IA (el sol, el cielo, el semáforo y la composición) y que la ilustración es de terceros.

## Cómo se hizo

Los SVG se generaron con un script de Python (fontTools + Pillow) que compone el sol, el cielo y la ilustración recortada y convierte el texto a trazos. El script no está en el repositorio; si se quiere versionar, hay que quitarle las rutas locales.
