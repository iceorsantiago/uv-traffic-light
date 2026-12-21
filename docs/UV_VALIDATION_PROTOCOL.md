# Validación del UV (Open-Meteo es un modelo, no una medición del campus)

## Qué encontramos (reproducible con `python analysis/uv_analysis.py`)

| Evidencia | Valor |
|---|---|
| Máximo horario de Open-Meteo en el campus, 2023-2025 | **10.45** (nunca llegó a 11) |
| Techo de cielo despejado del propio modelo | 10.5 |
| Techo físico de cielo despejado (0.4° N, 2297 m, O₃ = 260 DU) | **16.9** (media del máximo diario: 15.3) |
| Registros de UVI de Quito 2010-2014 (Parra et al., 2019) | UVI > 11 en el **40-76 %** de los días de cada mes; > 16 en 0.7-32 %. **El resumen no dice qué instrumento los produjo** y los llama *congruentes* con los valores de TEMIS (un producto satelital de cielo despejado): no los llamamos «mediciones de superficie» hasta leer el artículo completo. |

Conclusión: el modelo alcanza ~63 % del techo físico y **probablemente subestima los picos reales**. Subestimar es el error peligroso
(mostrar amarillo cuando es rojo), así que el backend aplica una corrección conservadora:

```
UVI servido = max( UVI_modelo ,  UVI_físico_cielo_despejado × (UVI_modelo / UVI_cielo_despejado_modelo) )
```

- Conserva la información de nubes del modelo (la razón UVI / cielo despejado) y **nunca baja** el valor del modelo.
- Fórmula: UVI = 12.5·μ₀^2.42·(O₃/300)^-1.23 · (1 + 0.06·altitud_km) · factor distancia Tierra-Sol (Madronich, 1993; ver `backend/app/domain/clearsky.py`).
- La API devuelve `uvi_model`, `correction` y `validated: false`; la app lo muestra bajo el semáforo.
- Se desactiva con `UV_CORRECTION=none`; se calibra con `UV_CALIBRATION_FACTOR` (ver abajo).
- **Sigue siendo una estimación**: ignora aerosoles y el realce por nubes. Hay que medir.

## Protocolo de medición con medidor UV portátil (≈ 1 hora, 2 personas)

1. Equipo: medidor UVI portátil (idealmente con certificado de calibración; anotar marca, modelo e incertidumbre) y un celular con la hora.
2. Lugar: punto abierto del campus, sensor **horizontal, apuntando al cielo**, sin sombras de edificios ni personas.
3. Días: al menos 3, mejor con cielo despejado, medio nublado y nublado. Horas: 09:00 a 15:00, **una lectura cada 15 min** (tomar 3 y promediar).
4. Registrar en un CSV (hora local): `time,uvi_meter,sky`, con `sky` = `clear`, `partly` u `overcast`.
   Ejemplo de formato (los valores deben ser lecturas reales): `2026-10-22T12:05,<lectura>,clear`
5. Ejecutar `python analysis/validate_uv.py lecturas.csv`. Entrega sesgo, RMSE y un `UV_CALIBRATION_FACTOR` sugerido.
6. Decidir:
   - Medidor ≈ techo físico (factor 0.9-1.1): dejar la corrección como está.
   - Medidor sistemáticamente distinto: fijar `UV_CALIBRATION_FACTOR` en el entorno de despliegue.
   - Medidor ≈ modelo bruto (y el techo físico lo sobrestima): `UV_CORRECTION=none`.
7. Reportar en el documento técnico (Resultados, `\TODO` de validación): **n, fechas, instrumento, sesgo, RMSE, factor elegido**. No reportar nada que no se haya medido.

> Alternativa o complemento: pedir a Yachay Tech los datos de la estación del campus y añadirla como otro `UVProvider`
> (`backend/app/services/uv_provider.py`). El script acepta lecturas de la estación en el mismo formato CSV.

## Cómo decirlo con honestidad

"El modelo de Open-Meteo no fue validado con mediciones locales; contrastamos su techo de cielo despejado con una estimación física y con
registros de Quito, y aplicamos una corrección conservadora marcada como estimación." Si se mide: "…validada con N lecturas el DD/MM, sesgo X, RMSE Y."

## Hallazgo del 2026-10-21: la corrección podría sobreestimar

Recalculado con `python analysis/uv_analysis.py` (2023-2025, 1096 días), con el rojo desde UVI 6:

| | Modelo Open-Meteo crudo | Serie corregida (la que sirve la app) |
|---|---|---|
| Días que alcanzan rojo (UVI ≥ 6) | 94.6 % | 97.0 % |
| Días que alcanzan UVI ≥ 11 | **0.0 %** | **89.8 %** |
| Máximo diario medio / máximo | 8.85 / 10.45 | 13.9 / 16.9 |
| Horas de luz en rojo | 42.0 % | 49.0 % |

Lo único que ambos escenarios afirman con la misma fuerza: casi todos los días llegan a rojo, entre las 10:00 y las 15:00.
**En el nivel «extremo» difieren de 0 % a 89.8 %**, y 89.8 % supera lo que Parra et al. reportan para Quito (40-76 % de los días por mes, a mayor altitud):
la corrección usa un techo físico de cielo despejado multiplicado por la nubosidad del modelo, y ese techo ignora aerosoles y otras pérdidas.
Hasta tener un medidor, **no se puede afirmar cuál escenario está más cerca de la realidad**; se muestran ambos y la lectura sigue marcada «sin validar».
Esto también es la base de la pregunta abierta Q-02 sobre qué nivel «extremo» usar (Parra et al. proponen > 16 para Sudamérica frente a ≥ 11 de la OMS).
