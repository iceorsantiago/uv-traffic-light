# Hoja de revisión del Kichwa (para hablante nativo)

**Estado: BORRADOR SIN REVISAR. En el sistema el Kichwa está APAGADO** (`ENABLE_KICHWA=false`): no aparece en la app y el comando `IDIOMA KI` responde
que no está disponible. Se activa solo con `ENABLE_KICHWA=true` **después** de que un hablante nativo apruebe esta hoja
(indicar la variante: Kichwa unificado o el de Imbabura/Otavalo).

Si no hay revisión antes del pitch: **no activarlo** y presentarlo como trabajo futuro (ya está así en el documento técnico).

| # | Dónde | Español (fuente) | Kichwa (borrador IA) | ¿Correcto? / corrección | Revisor y fecha |
|---|---|---|---|---|---|
| 0 | **Marca de la app** | alerta | **Chiki** (aportado por el equipo, no por la IA; sin verificar) | ¿«Chiki» significa «alerta»? ¿Es la ortografía correcta (Kichwa unificado) o hay una variante de Imbabura? | |
| 1 | Nivel Bajo | Bajo | Pishi | | |
| 2 | Nivel Moderado | Moderado | Chawpi | | |
| 3 | Nivel Alto | Alto | Sinchi | | |
| 4 | Nivel Muy alto / Extremo | Muy alto / Extremo | Ashtawan sinchi | | |
| 5 | SMS verde | UV bajo, sin riesgo. Use sombrero. | UV {n} VERDE: Alli. Sombrerota churakuy. | | |
| 6 | SMS amarillo | Cuidado. Sombrero y protector solar. | UV {n} AMARILLO: Cuidakuy. Sombrero, protector solar. | | |
| 7 | SMS rojo | No camine al sol de 10 a 16 h. Sombrero. | UV {n} ROJO: Ama intipi puriychu 10-16 horakama. Sombrero. | | |
| 8 | Etapa siembra | Siembra / plántula | Mallki / sacha | | |
| 9 | Etapa crecimiento | Crecimiento | Wiñay | | |
| 10 | Etapa floración | Floración | Sisay | | |
| 11 | Etapa cosecha | Fructificación / cosecha | Tarpuy tukuy | | |
| 12 | Cultivos | Maíz, Fréjol, Tomate, Aguacate, Caña | Sara, Purutu, Tomati, Palta, Kaña | | |

Notas para el revisor:

- Los SMS deben ser **ASCII** (sin tildes ni símbolos especiales) para no superar el límite de 160 caracteres; proponer una escritura que lo respete.
- La IA no está segura de `Sombrerota` ni de `Palta` (aguacate); confirmar ambos.
- Dónde están en el código: `backend/app/domain/classification.py`, `backend/app/services/messaging.py` (`QU_LIGHT`), `backend/app/data/knowledge.json`.
