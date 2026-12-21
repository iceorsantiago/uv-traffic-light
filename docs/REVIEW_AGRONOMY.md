# Hoja de revisión agronómica (mentor / agrónomo)

**Estado: heurísticas SIN validar** (`evidence: "heuristic"` y `review.status: "unreviewed"` en `backend/app/data/knowledge.json`).
La API las devuelve con esa etiqueta. Mentor sugerido: Prof. Kevin Landázuri (lunes y miércoles 14:00-16:00) o un agrónomo local.

## Preguntas abiertas

1. Los horarios "antes de las 10:00 / después de las 15:00" (rojo): con la serie corregida (la que sirve la app) el rojo (UVI ≥ 6, desde la decisión D-01) ocupa ~09:00-16:00, y su franja central (percentiles 10-90) es 10:00-15:00. ¿Son adecuados en Urcuquí?
2. ¿Se evita aplicar agroquímicos al mediodía por UV, por temperatura/viento/evaporación o por ambos? ¿Hay una regla más importante (viento, humedad)?
3. ¿Las etapas y los 5 cultivos son los relevantes? ¿Faltan papa, quinua, cebolla, hortalizas, banano?
4. Las notas por cultivo (escaldado del tomate, corteza del aguacate…): ¿son correctas y útiles?
5. ¿Conviene reformular los mensajes como **protección del trabajador** (más defendible) en lugar de manejo del cultivo por UV-B?

## Reglas a revisar

| Etapa | Verde | Amarillo | Rojo | Aprobado / cambio | Revisor y fecha |
|---|---|---|---|---|---|
| Siembra / plántula | Buen momento para sembrar y trasplantar. | Trasplante temprano o por la tarde; proteja plántulas del sol directo. | Evite trasplantar al mediodía; use sombra y riegue. | | |
| Crecimiento | Labores normales. | Labores pesadas en la mañana; riegue temprano. | Labore antes de las 10:00 o después de las 15:00; riegue temprano. | | |
| Floración | Labores normales; polinización y manejo. | Evite agroquímicos al mediodía. | No aplique agroquímicos al mediodía; evite estrés. | | |
| Cosecha | Buen momento para cosechar. | Coseche temprano; fruta expuesta puede dañarse. | Coseche antes de las 10:00 o después de las 15:00. | | |

| Cultivo | Nota | Aprobado / cambio | Revisor y fecha |
|---|---|---|---|
| Maíz | Planifique labores fuera de horas pico. | | |
| Fréjol | Hojas jóvenes sensibles: evite aplicaciones al mediodía. | | |
| Tomate | Fruto expuesto puede escaldarse: mantenga follaje o use malla. | | |
| Aguacate | Fruto y corteza expuestos pueden dañarse: proteja ramas jóvenes. | | |
| Caña de azúcar | Largas jornadas al sol: priorice protección del trabajador. | | |

Al aprobar: poner `review.status` en `reviewed` (con revisor y fecha) en `knowledge.json` y editar el texto aprobado.
Las fuentes actuales (Jenkins 2009, Jansen y Bornman 2012, Robson et al. 2015) son generales sobre UV-B en plantas, no específicas de estos cultivos.
