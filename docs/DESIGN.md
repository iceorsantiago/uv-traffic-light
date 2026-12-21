# Diseño web: tema vino, inspirado en Compufest

Rama `design-wine-compufest`. Rediseño de la PWA (`frontend/`) para que se parezca al sitio del hackathon de Compufest
(compufest.yachaytech.edu.ec / hackthefest) sin copiar su material: **todo el arte es vectorial y original** (no se reutilizan
las ilustraciones del evento). La lógica, la API y el modo sin conexión no cambiaron.

## Qué se tomó de Compufest

| Elemento de Compufest | Versión Semáforo UV |
|---|---|
| Wordmark rojo `COMPUFEST </2026>` con la etiqueta en trazo punteado | **`UV CHIKI`**: «UV» pesado en blanco + «CHIKI» en dorado sólido (`src/art/Brand.tsx`); el trazo punteado se probó y era ilegible con 5 letras |
| Hero con isla/campus flotante, objetos que orbitan y se arrastran, nubes a la deriva | Isla con volcán en tonos vino (`Island.tsx`), **sol que viaja por el cielo según la hora local** y brilla con el color del semáforo (`Sun.tsx`), 5 objetos arrastrables con regreso elástico (`HeroScene.tsx`) |
| Cápsula de fecha, tarjetas del contador, botones | Cápsula «En vivo», 4 tarjetas con cifras que cuentan hacia arriba, botones claro/fantasma |
| Rótulos `— SECCIÓN —` y títulos grandes | `Section.tsx` |
| Barra superior blanca fija con desenfoque | `Nav.tsx` (con chip del UV en vivo y resaltado de la sección activa) |
| Inter + Anton para cifras | Fuentes **incluidas en la app** (`@fontsource`), por lo que funcionan sin internet |
| Tema claro único | Igual: claro, con hero en degradado vino |

## Paleta

`--wine-950 #2b0a16` · `--wine-800 #661534` · **`--wine-700 #7f1d43` (primario)** · `--wine-500 #b8426f` · `--wine-100 #f6e6ec` · dorado solar `#f5b335`.
Los colores del **semáforo** (verde `#299501`, amarillo `#f7b500`, rojo `#d90011`) se mantienen puros y **no** se mezclan con el vino,
para que el color de marca nunca se confunda con una alerta.

## Interactividad nueva

- **Sol vivo:** su posición sigue la hora local de la lectura; de noche aparece la luna y las estrellas. Tocarlo lleva al semáforo.
- **Objetos arrastrables:** se pueden mover y vuelven con resorte; al tocarlos muestran un consejo. El medidor refleja el UV real.
- **Parallax** con el cursor, nubes a la deriva, ventanas del campus que parpadean.
- **Explora (`Explorer.tsx`):** un deslizador 0-14 sobre una pista con las bandas OMS; cambia el semáforo, el consejo y los minutos hasta quemarse
  para los 6 tipos de piel. Es una **simulación** y está rotulada así.
- **Horas (`Hours.tsx`):** al pasar el cursor/dedo sobre el gráfico se ve la hora, el UV, el color y los minutos hasta quemarse.
- **Tipo de piel:** tocar una fila de «Tiempo hasta quemadura» lo guarda en el perfil.
- **SMS:** teléfono con indicador «escribiendo…» y burbujas animadas.
- Aparición al desplazar, cifras animadas, navegación inferior en móvil.

## Accesibilidad y rendimiento

- El color nunca es la única señal (siempre número, palabra y nivel); etiquetas `aria` en el sol, el gráfico y el semáforo.
- `prefers-reduced-motion` desactiva animaciones y transiciones.
- El mapa (Leaflet) se carga solo al llegar a esa sección (`React.lazy`).

## Dónde cambiar cosas

Colores y medidas: variables al inicio de `src/styles.css`. Objetos del hero: `ORBITERS` en `src/art/HeroScene.tsx`.
Textos de los consejos de los objetos: el campo `tip` de cada uno.

## Pendiente / límites

- Verificado con capturas en Edge (escritorio y móvil) contra datos reales y simulados de día; **no probado en un teléfono real** ni con lector de pantalla.
- El arrastre se implementó con eventos de puntero pero no se pudo probar de forma automática en el navegador sin interfaz.
- La **app móvil nativa** (`mobile/`) ya usa este mismo diseño; ver `mobile/README.md`.
