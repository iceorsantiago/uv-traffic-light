/**
 * Agronomy explainer for the "Mi campo" tab. Every item carries an evidence tag so the app never presents an
 * assumption as a verified fact (RNF-04):
 *   source  - stated by one of the two reference pages (read on 2026-10-22); both are COMMERCIAL pages without
 *             scientific references, so they are cited as sources of the claim, not as proof of it.
 *   general - established, citable science (WHO 2002 for the UV index) or the text of the Ideathon challenge itself.
 *   assumed - a design decision or hypothesis of our team that nobody has validated yet.
 */
export type Evidence = "source" | "general" | "assumed";

export const EVIDENCE_TAG: Record<Evidence, { label: string; warn: boolean }> = {
  source: { label: "Dicho por la fuente (comercial, sin cifras)", warn: true },
  general: { label: "Conocimiento establecido", warn: false },
  assumed: { label: "Supuesto del equipo, sin validar", warn: true },
};

export interface AgroItem { text: string; evidence: Evidence }
export interface AgroSection { id: string; title: string; intro?: string; items: AgroItem[] }

export const PLANTAE_URL = "https://plantae.garden/informativos/sensor-de-radiacion-solar-para-agricultura-e-invernaderos/";
export const PRISMAB_URL = "https://prismab.com/blog/el-piranometro-en-la-agricultura-de-precision-por-que-es-util/";

export const AGRO_SECTIONS: AgroSection[] = [
  {
    id: "which-radiation",
    title: "Tres cosas que se llaman «radiación»",
    intro: "Para no confundirse: no todo lo que mide el sol es el índice UV.",
    items: [
      { text: "Radiación solar global: suma de la radiación directa, la difusa y la reflejada en un punto. La mide un piranómetro o un sensor de radiación solar.", evidence: "source" },
      { text: "PAR (radiación fotosintéticamente activa): la luz que la planta usa para la fotosíntesis. Sumando las lecturas del día se obtiene la «integral de luz diaria».", evidence: "source" },
      { text: "Índice UV (IUV): escala de la OMS que traduce la radiación ultravioleta que quema la piel en un número de 0 a 11+. Es lo que muestra el semáforo de esta app.", evidence: "general" },
      { text: "Esta app NO usa un piranómetro: el IUV viene de un modelo numérico (Open-Meteo) y todavía no se compara con un medidor local.", evidence: "general" },
    ],
  },
  {
    id: "uses",
    title: "Para qué sirve medir la radiación en el campo",
    intro: "Usos que describen las dos páginas de referencia. Ninguna da cifras ni umbrales por cultivo.",
    items: [
      { text: "Riego: la radiación y la temperatura permiten estimar la evapotranspiración (agua que pierden el suelo y la planta). Con solo temperatura y radiación se puede usar la ecuación de Hargreaves; con una estación completa, Penman-Monteith.", evidence: "source" },
      { text: "Invernaderos: las lecturas guían abrir o cerrar ventanas y mallas de sombra, o encalar el techo.", evidence: "source" },
      { text: "Cultivos a campo abierto: apoyan el uso de mallas de sombra contra el sol intenso del verano.", evidence: "source" },
      { text: "Planificación: elegir fechas de siembra y cosecha y estimar la demanda de nutrientes.", evidence: "source" },
      { text: "Decidir con datos propios y no solo con los de internet, para reducir pérdidas.", evidence: "source" },
    ],
  },
  {
    id: "local",
    title: "Por qué importa en Urcuquí",
    items: [
      { text: "Por estar en la línea ecuatorial, Ecuador recibe más UV que latitudes medias, y en general la radiación UV sube entre 10 % y 12 % por cada 1000 m de altitud (planteamiento del reto Semáforo UV).", evidence: "general" },
      { text: "Gran parte de la población de Urcuquí se dedica a la agricultura: el UV afecta a quien trabaja la tierra y a los cultivos (planteamiento del reto).", evidence: "general" },
      { text: "Los agricultores necesitan un insumo simple para planificar horarios de trabajo, riego y protección de cultivos sensibles (planteamiento del reto).", evidence: "general" },
    ],
  },
  {
    id: "app",
    title: "Cómo lo usa esta app",
    items: [
      { text: "El semáforo (verde, amarillo, rojo) se calcula con el IUV de la hora y se traduce a una acción para el trabajo agrícola en «Mi campo».", evidence: "general" },
      { text: "Priorizamos la protección de la persona que trabaja (sombrero, horarios, agua) antes que el manejo del cultivo por UV-B.", evidence: "assumed" },
      { text: "Las franjas «antes de las 10:00 o después de las 15:00» y las notas por cultivo son heurísticas nuestras. Un agrónomo aún no las ha revisado.", evidence: "assumed" },
      { text: "Un sensor de UV de bajo costo en un campo piloto podría validar el modelo y, junto con temperatura, apoyar el riego. Es una propuesta, no está construido.", evidence: "assumed" },
    ],
  },
  {
    id: "limits",
    title: "Lo que NO afirmamos",
    items: [
      { text: "El IUV no reemplaza a un piranómetro: no mide PAR ni sirve por sí solo para calcular riego o evapotranspiración.", evidence: "general" },
      { text: "No damos umbrales de radiación por cultivo: ninguna de las dos fuentes los publica.", evidence: "general" },
      { text: "No repetimos promesas comerciales (por ejemplo, «casi 100 % seguro» de una buena cosecha): no tienen datos que las respalden.", evidence: "general" },
      { text: "Una de las fuentes escribe el ángulo de incidencia en «ºC»: es un error de unidades (un ángulo se mide en grados, no en grados Celsius).", evidence: "general" },
    ],
  },
];
