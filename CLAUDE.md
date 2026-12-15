# CLAUDE.md — App del gym (Juan)

## Qué es esta app

App personal de Juan, solo para su celular Android (Samsung Galaxy S23 FE), para:

1. **Registrar entrenamientos**: series, peso, repeticiones, cercanía al fallo (RIR) y dolor articular.
2. **Gestionar rutinas**: su upper/lower de 4 días y un **programa de especialización por bloques** (alta frecuencia, inspirado en el experimento de brazos de Jeff Nippard).
3. **Monitorear el cuerpo**: peso corporal y medidas (brazo, pantorrilla, hombros, etc.) con gráficas.
4. **Guiar la progresión**: la app sugiere qué ejercicio toca, cuántas series, qué peso usar y cuándo parar, siguiendo las reglas de este archivo.
5. **Dieta**: recetas propias con kcal y macros; al escoger las comidas del día se llenan las barras del objetivo del escenario elegido (déficit, mantenimiento o volumen).

Idioma de la interfaz: **español (Colombia)**. Unidades: **kg** y **cm**. Fechas: `d MMM yyyy` (ej. "3 ene 2027"). Zona horaria: `America/Bogota`.

---

## Decisiones técnicas

- **Expo + React Native + TypeScript** (modo estricto).
- **Navegación**: `expo-router` (tabs abajo).
- **Datos solo en el celular**: `expo-sqlite`. Sin login, sin backend, sin nube.
- **Estado**: `zustand` para el estado de la UI. SQLite es la fuente de verdad.
- **Fechas**: `date-fns` con locale `es`.
- **Gráficas**: `react-native-gifted-charts` (o `victory-native` si da problemas).
- **Notificaciones locales**: `expo-notifications` (recordatorios de medición y de entreno).
- **Importar/exportar**: `expo-document-picker`, `expo-file-system`, `expo-sharing`, `papaparse` (CSV) y `xlsx` (SheetJS) para Excel.
- **Tests**: `jest` para toda la lógica de dominio (motor de reglas).
- Solo Android. Se instala compilando en el PC con el celular por USB, igual que la app de finanzas: `actualizar.cmd` (hace `git pull`, `npm install`, `expo prebuild` y `npx expo run:android --variant release --device`). Si cambias `app.json` (ícono, versión), sube `version` para que Juan pueda ver en la app qué compilación tiene.

### Estructura de carpetas

```
app/                    # pantallas (expo-router)
  (tabs)/
    index.tsx           # Hoy
    entrenar.tsx        # Sesión en curso
    dieta.tsx           # Comidas del día y recetas
    programa.tsx        # Calendario de bloques
    progreso.tsx        # Gráficas
    cuerpo.tsx          # Peso y medidas
  ajustes.tsx
src/
  db/                   # esquema, migraciones, seed
  domain/               # reglas puras (sin React, sin SQLite) + tests
  repositories/         # acceso a datos
  hooks/                # hooks de React que unen repositorios y dominio
  components/
  store/
```

**Regla de oro**: toda la lógica de recomendación vive en `src/domain/` como funciones puras con tests. Las pantallas solo muestran lo que devuelve el dominio.

---

## Modelo de datos (SQLite)

```
exercises
  id, name, muscle            -- 'hombro_lateral' | 'biceps' | 'triceps' | 'gemelos' | 'pecho' | 'espalda' | 'hombro' | 'piernas' | ...
  rep_min, rep_max            -- null si es "al fallo técnico"
  technique_note
  load_increment_kg           -- 1 (mancuerna), 2.5 (polea), configurable
  is_bodyweight (bool)
  equipment                   -- 'mancuerna' | 'polea' | 'maquina' | 'barra' | 'peso_corporal'

routines                      -- plantillas: Upper, Lower
  id, name, weekdays          -- ej. Upper: lun y jue; Lower: mar y vie (editable); JSON de días ISO (1 = lunes)
  kind                        -- 'upper' | 'lower' (los ajustes del bloque se aplican por tipo)

routine_exercises
  id, routine_id, exercise_id, sort_order, target_sets

blocks                        -- bloques del programa de especialización
  id, number, name, start_date, end_date
  maint_start_date, maint_end_date
  muscles                     -- JSON: ['hombro_lateral','biceps']
  routine_adjustments         -- JSON: ver "Ajustes en el upper/lower"

block_rotation                -- ejercicios A–D por músculo
  id, muscle, letter ('A'|'B'|'C'|'D'), exercise_id

sessions
  id, date, type              -- 'especializacion' | 'upper' | 'lower' | 'mantenimiento'
  block_id (nullable), notes

session_sets
  id, session_id, exercise_id, set_number
  weight_kg, reps, rir        -- rir: repeticiones en reserva de esa serie
  pain_0_10                   -- dolor articular durante la serie (opcional)

morning_checks                -- "¿cómo amaneciste?" al día siguiente
  id, date, joint             -- 'codo' | 'hombro' | 'aquiles' | ...
  status                      -- 'mejor' | 'igual' | 'peor'

soreness_reports              -- "agujetas fuertes" marcadas ese día (regla 8)
  id, date, muscle

body_measurements
  id, date
  weight_kg, body_fat_pct
  arm_relaxed_cm, calf_cm, shoulders_cm
  waist_cm, chest_cm, thigh_cm   -- opcionales
  source                      -- 'manual' | 'bascula_import'
  notes

recipes                       -- recetas de Juan; valores por porción
  id, name, meal              -- 'desayuno' | 'almuerzo' | 'cena' | 'snack'
  kcal, protein_g, carbs_g, fat_g
  notes                       -- ingredientes y preparación

meal_log                      -- lo que comió cada día; copia los valores de la receta
  id, date, recipe_id (nullable; queda null si se borra la receta)
  name, meal, servings
  kcal, protein_g, carbs_g, fat_g   -- por porción, al momento de agregarla

diet_targets                  -- objetivo diario por escenario
  scenario                    -- 'deficit' | 'mantenimiento' | 'volumen'
  kcal, protein_g, carbs_g, fat_g

settings
  key, value                  -- ej. physio_ok_calves, measurement_reminder_time, diet_scenario
```

---

## Datos iniciales (seed)

### Upper/lower actual de Juan

- Días de gimnasio: **lunes, martes, jueves y viernes**.
- **Upper**: pecho (2 ejercicios, 7 series), espalda (2 ejercicios, 7 series), hombro (2 ejercicios, 7 series), bíceps (1 ejercicio, 3 series), tríceps (1 ejercicio, 1 serie).
- **Lower**: estructura similar. Juan cargará los ejercicios exactos desde la app.
- Los nombres concretos de los ejercicios del upper/lower **no están definidos aquí**: crea plantillas vacías y una pantalla para editarlas. No inventes ejercicios.

### Programa de especialización (6 meses)

Cada bloque: **5 semanas de especialización a diario + 1 semana de mantenimiento**.

| Bloque | Músculos | Especialización | Mantenimiento |
|---|---|---|---|
| 1 | Hombro lateral + Bíceps | 2027-01-03 → 2027-02-06 | 2027-02-07 → 2027-02-13 |
| 2 | Tríceps + Gemelos | 2027-02-14 → 2027-03-20 | 2027-03-21 → 2027-03-27 |
| 3 | Hombro lateral + Bíceps | 2027-03-28 → 2027-05-01 | 2027-05-02 → 2027-05-08 |
| 4 | Tríceps + Gemelos | 2027-05-09 → 2027-06-12 | 2027-06-13 → 2027-06-19 |

### Progresión semanal dentro de cada bloque

| Semana del bloque | Series por día (cada músculo) | Series por semana | Cercanía al fallo (RIR objetivo) |
|---|---|---|---|
| 1 | 2 | 14 | 2–3 en reserva, **nada al fallo** |
| 2 | 3 | 21 | Última serie al fallo |
| 3–5 | 4 | 28 | La mayoría al fallo (gemelos: 1 en reserva) |
| Mantenimiento | — | ≈6 (2 sesiones × 3, dentro del upper/lower) | 1–2 en reserva |

**Gemelos, excepciones**:
- Bloque 2: en **días alternos** (~4 por semana) → 8 / 12 / 16 series por semana.
- Bloque 4: a diario **solo si** el bloque 2 terminó sin molestias en el Aquiles (ver reglas). Si no, siguen en días alternos.
- Ningún bloque de gemelos empieza sin que `settings.physio_ok_calves = true` (Juan lo confirma en la app: "el fisio dio el visto bueno").

### Ejercicios por músculo (rotación A–D)

| Músculo | Letra | Ejercicio | Reps | Técnica |
|---|---|---|---|---|
| Hombro lateral | A | Elevación lateral en polea | 12–15 | Polea a la altura de la mano; sube hasta la altura del hombro |
| Hombro lateral | B | Elevación lateral con mancuernas | 15–20 | Torso un poco inclinado al frente, sin balanceo |
| Hombro lateral | C | Elevación lateral en máquina | 10–15 | Pausa de 1 s arriba |
| Hombro lateral | D | Y-raise en banco inclinado (pecho apoyado) | 15–20 | Brazos en Y, peso muy ligero |
| Bíceps | A | Curl inclinado con mancuernas | 10–12 | Banco a 45–60°, codos atrás del torso |
| Bíceps | B | Curl Bayesian en polea | 12–15 | De espaldas a la polea, busca el estiramiento abajo |
| Bíceps | C | Curl martillo | 8–12 | Sin balancear el torso |
| Bíceps | D | Curl predicador (barra Z o máquina) | 10–12 | Bajada de 2–3 s |
| Tríceps | A | Extensión sobre la cabeza en polea | 10–15 | Máximo estiramiento detrás de la cabeza |
| Tríceps | B | Pushdown con cuerda | 12–15 | Codos pegados, abre la cuerda abajo |
| Tríceps | C | Press francés con barra Z | 8–12 | Si molesta el codo, cambiar por B |
| Tríceps | D | Flexiones cerradas | Al fallo técnico (8–25) | Codos pegados al cuerpo |
| Gemelos | A | Elevación de pie en máquina o Smith | 10–15 | Talón solo hasta la horizontal; 2 s abajo, 1 s pausa arriba |
| Gemelos | B | Elevación sentado (sóleo) | 15–20 | Sin bajar el talón por debajo de la horizontal |
| Gemelos | C | Elevación en prensa | 12–15 | Rodillas casi estiradas, recorrido controlado |
| Gemelos | D | Elevación a una pierna con mancuerna | 10–15 | Apoyo con una mano; empezar por la pierna más débil |

Todos los ejercicios deben poder editarse o reemplazarse desde la app.

### Ajustes en el upper/lower durante cada bloque

- **Bloques de hombro lateral + bíceps (1 y 3)**: en Upper se quitan el curl y la elevación lateral (se deja el press). Pecho y espalda pasan de 7 a 5 series. En Lower, −1 serie por ejercicio.
- **Bloques de tríceps + gemelos (2 y 4)**: en Upper se quita el tríceps; en Lower se quitan los gemelos. En el resto, −1 serie por ejercicio.
- **Semanas de mantenimiento**: upper/lower normal; tríceps sube a 3 series.

Implementación: cada ejercicio de la plantilla tiene `muscle`. El bloque activo define qué músculos se ocultan y cuántas series se restan. La sesión de upper/lower del día se genera aplicando esos ajustes sobre la plantilla.

### Calendario de mediciones

Cada 2 semanas, **sábado en la mañana, en ayunas y antes de entrenar**:
2027-01-02 (medida inicial), 01-16, 01-30, 02-13 (fin bloque 1), 02-27, 03-13, 03-27 (fin bloque 2), 04-10, 04-24, 05-08 (fin bloque 3), 05-22, 06-05, 06-19 (medida final y evaluación).

---

## Motor de reglas (`src/domain/`)

Cada regla es una función pura con tests. Nombres sugeridos entre paréntesis.

### 1. Qué toca hoy (`getTodayPlan(date)`)
- Encuentra el bloque y la fase (especialización / mantenimiento / fuera del programa).
- Semana del bloque = `floor(días desde start_date / 7) + 1`.
- Especialización: para cada músculo del bloque, devuelve el ejercicio, las series y el RIR objetivo.
- Si el día es de gimnasio, agrega el upper o lower con los ajustes del bloque.
- Gemelos en días alternos: toca si no se entrenaron ayer.

### 2. Rotación (`nextRotationLetter(muscle, blockId)`)
- A → B → C → D → A, avanzando por **sesiones completadas de ese músculo en el bloque**, no por días de calendario. Si Juan se salta un día, la rotación no se rompe.

### 3. Peso inicial (`suggestStartingWeight`)
- Sin historial de ese ejercicio: no sugerir número. Mostrar: "Elige un peso con el que llegues a {rep_min} reps dejando 2–3 en reserva. Mejor quedarte corto que pasarte."

### 4. Doble progresión (`suggestNextWeight(exerciseHistory)`)
- Si en la última vez **todas** las series llegaron a `rep_max` → sugerir `peso + load_increment_kg`.
- Si la **serie 1** no llegó a `rep_min` → sugerir bajar 5–10 %, redondeado al incremento del ejercicio.
- En otro caso → mismo peso, con el objetivo de sumar repeticiones.
- Nunca sugerir subir peso en la semana 1 de un bloque.

### 5. Fatiga (`detectFatigue(muscle)`)
- Para cada sesión del músculo, compara la serie 1 contra la vez anterior del **mismo ejercicio con el mismo peso**.
- Si cae **2 o más reps** en **2 sesiones seguidas** de ese músculo → aviso: "Descansa {músculo} 1 día".
- Si vuelve a pasar después de ese descanso → aviso: "Termina el bloque aquí y pasa a mantenimiento". La app ofrece adelantar el mantenimiento (las fechas siguientes no se mueven solas; Juan decide).

### 6. Dolor articular (`evaluatePain`)
- Hasta 3/10 durante la serie es aceptable **si** al día siguiente el `morning_check` es "igual" o "mejor".
- Si pasa de 3/10 **o** amaneció "peor" → en la próxima sesión de ese músculo, sugerir otro ejercicio de la rotación y **la mitad de series**.
- Si se repite 2 días → ese músculo pasa a **días alternos** por el resto del bloque.

### 7. Aquiles (gemelos) (`evaluateCalves`)
- Sin `physio_ok_calves` → los gemelos no aparecen en el plan; se muestra: "Pide el visto bueno de tu fisio para empezar los gemelos".
- Si el dolor en gemelos supera 3/10 o el check de `aquiles` sale "peor" → quitar los gemelos del bloque y mostrar: "Coméntaselo a tu fisio".
- Al empezar el bloque 4: gemelos a diario solo si en el bloque 2 no hubo ninguna serie de gemelos con dolor > 3 ni ningún check de Aquiles "peor". Si no, días alternos.

### 8. Agujetas
- Si Juan marca "agujetas fuertes" y no logra el peso de la vez anterior → sugerir solo 1–2 series ligeras ese día.

### 9. Fin de bloque
- El bloque termina en su fecha aunque Juan se sienta bien. No hay opción de "alargar bloque" (alargarlo es donde aparecen las lesiones; Nippard tuvo dolor de codo cerca del día 28).
- Ver la regla de fatiga para terminar **antes**.

### 10. Evaluación final (`evaluateMuscleResponse`)
- Al terminar el programa, compara las medidas al final de cada mantenimiento contra la medida inicial.
- Si un músculo no cambió tras sus 2 bloques → mensaje: "La frecuencia no parece ser la palanca para {músculo}; prueba otros ejercicios o más trabajo en estiramiento".

---

## Pantallas

1. **Hoy**: fecha, bloque y semana actual, lo que toca (especialización + upper/lower si es día de gym), avisos del motor de reglas y el check de la mañana ("¿cómo amaneciste?" por articulación) si ayer hubo dolor registrado.
2. **Entrenar**: sesión en curso. Por ejercicio: peso sugerido, rango de reps, RIR objetivo y nota de técnica; filas para cada serie (peso, reps, RIR, dolor 0–10). Muestra lo que hizo la vez anterior. Temporizador de descanso simple. Guardar es instantáneo (offline).
3. **Programa**: los 4 bloques en una línea de tiempo con las fechas, la semana actual resaltada y los ajustes del upper/lower de cada bloque. Editor de plantillas de upper/lower y de la rotación A–D.
4. **Progreso**: por ejercicio, gráfica de peso × reps de la serie 1 en el tiempo; por músculo, series semanales hechas vs. objetivo.
5. **Cuerpo**: registrar peso y medidas; gráficas de cada medida con marcas de inicio y fin de cada bloque; próxima fecha de medición. Importar desde la báscula.
6. **Dieta**: escenario (déficit / mantenimiento / volumen) y barras fijas arriba de kcal, proteína, carbohidratos y grasa. Las comidas de hoy con porciones (de a media). Las recetas, filtrables por comida: al agregar una, las barras se llenan; las que ya no caben en las kcal que quedan se bloquean. Los macros no bloquean, solo avisan. Editor de recetas y de los objetivos de cada escenario.
7. **Ajustes**: confirmación del fisio para gemelos, hora del recordatorio de medición (por defecto sábado 6:00), incremento de carga por tipo de equipo, exportar/importar respaldo.

---

## Peso y medidas

- Registro manual en cualquier momento (peso, % grasa y medidas; todas opcionales salvo la fecha).
- **Importar de la báscula inteligente**: Juan exporta sus datos a Excel. El formato exacto **no se conoce**: implementa una pantalla de mapeo de columnas (fecha, peso, % grasa) para archivos `.xlsx` y `.csv`, con vista previa y detección de duplicados por fecha. No asumas nombres de columnas.
- Recordatorio local cada 2 semanas el sábado según el calendario de mediciones.
- Indicaciones fijas en la pantalla de medidas: "En ayunas, antes de entrenar. Cinta en el punto más ancho, brazo relajado colgando".

---

## Respaldo

- **Exportar**: toda la base a un JSON (y CSV por tabla), compartido con `expo-sharing`.
- **Importar**: restaurar desde ese JSON, con confirmación antes de reemplazar datos.
- Como los datos viven solo en el celular, la app recuerda hacer un respaldo una vez al mes.

---

## Fuera de alcance (v1)

- Login, nube o sincronización.
- iOS, tablets o web.
- Planes de nutrición automáticos o bases de datos de alimentos: la dieta usa solo las recetas y los objetivos que Juan escribe.
- Funciones sociales.

---

## Orden de construcción

1. Proyecto Expo + TypeScript + expo-router + SQLite con migraciones.
2. Esquema y seed (bloques, rotación, ejercicios y calendario de mediciones).
3. `src/domain/` con todas las reglas y sus tests (antes de cualquier pantalla).
4. Pantallas Hoy y Entrenar (el flujo diario).
5. Pantalla Cuerpo (registro manual y gráficas), luego el import de la báscula.
6. Progreso y Programa.
7. Notificaciones, respaldo y build del APK.

## Comandos

```bash
npx expo start            # desarrollo
npx jest                  # tests del dominio, repositorios y pantallas (con node:sqlite)
npx tsc --noEmit          # typecheck
npx expo run:android --variant release --device   # compila e instala en el celular (USB)
```

- Instala dependencias de Expo con `npx expo install <paquete>` (elige la versión compatible con el SDK).
- Las migraciones viven en `src/db/migrations.ts`: nunca edites una publicada, agrega una nueva al final.
- Interpretaciones de reglas pendientes de confirmar con Juan: `docs/decisiones.md`.
- Las pantallas tienen una prueba de humo con base real en `src/__tests__/screens.test.tsx` (Testing Library): si cambias un flujo de edición, actualízala.

## Convenciones

- Código y nombres de variables en inglés; textos de la interfaz en español.
- Nada de lógica de negocio en componentes.
- Cada regla nueva o cambio de regla debe tener su test.
- Antes de cambiar fechas, rangos o reglas del programa, pregúntale a Juan: este archivo es la fuente de verdad.
