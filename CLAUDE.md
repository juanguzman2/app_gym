# CLAUDE.md — App del gym (Juan)

## Qué es esta app

App personal de Juan, solo para su celular Android (Samsung Galaxy S23 FE), para:

1. **Registrar entrenamientos**: series, peso, repeticiones, cercanía al fallo (RIR) y dolor articular.
2. **Gestionar rutinas**: su upper/lower de 4 días (Upper A, Lower A, Upper B, Lower B) y un **programa de especialización por bloques** (alta frecuencia, inspirado en el experimento de brazos de Jeff Nippard).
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
- **Notificaciones locales**: `expo-notifications` (avisos del descanso; recordatorios de medición y de entreno). La cuenta regresiva del descanso en la barra de notificaciones es un módulo nativo local (`modules/rest-timer-notification`), porque `expo-notifications` no trae cronómetro.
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
  notifications/        # avisos del descanso (programa lo que decide domain/rest.ts)
modules/
  rest-timer-notification/   # módulo nativo Android: cronómetro del descanso en las notificaciones
```

**Regla de oro**: toda la lógica de recomendación vive en `src/domain/` como funciones puras con tests. Las pantallas solo muestran lo que devuelve el dominio.

---

## Modelo de datos (SQLite)

```
exercises
  id, name, muscle            -- 'hombro_lateral' | 'biceps' | 'triceps' | 'gemelos' | 'pecho' | 'espalda' | 'hombro'
                              -- | 'cuadriceps' | 'isquios' | 'gluteos' | 'abductores' | 'abdomen' | ...
  rep_min, rep_max            -- null si es "al fallo técnico" / "máx"
  technique_note
  load_increment_kg           -- 1 (mancuerna), 2.5 (polea), configurable
  is_bodyweight (bool)
  is_compound (bool)          -- en los bloques los compuestos restan 1 serie (la app lo pregunta al crear uno)
  home_ok                     -- 'si' | 'no' | 'con_banco': se puede hacer en casa con mancuernas
  equipment                   -- 'mancuerna' | 'polea' | 'maquina' | 'barra' | 'peso_corporal'

routines                      -- plantillas: Upper A, Lower A, Upper B, Lower B (el orden por id es el de la sugerencia)
  id, name
  weekdays                    -- ya no se usa desde v5 (antes: días fijos de cada plantilla)
  kind                        -- 'upper' | 'lower' (los ajustes del bloque se aplican por tipo)

routine_exercises
  id, routine_id, exercise_id, sort_order, target_sets
  rep_min, rep_max            -- reps en esta plantilla si no son las del ejercicio (null = las del ejercicio)
  notes                       -- nota en esta plantilla ("compuesto, RIR 2–3, descanso 2–3 min")

blocks                        -- bloques del programa de especialización
  id, number, name, start_date, end_date
  maint_start_date, maint_end_date
  muscles                     -- JSON: ['hombro_lateral','biceps']
  routine_adjustments         -- JSON: ver "Cómo queda cada sesión en cada fase"

block_rotation                -- ejercicios A–D por músculo
  id, muscle, letter ('A'|'B'|'C'|'D'), exercise_id

sessions
  id, date, type              -- 'especializacion' | 'upper' | 'lower' | 'mantenimiento'
  block_id (nullable), notes
  at_home (bool)              -- "Hoy entreno en casa"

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

day_routines                  -- la plantilla que Juan eligió cada día (sin fila = ese día no hay plantilla)
  date (PK), routine_id       -- se borra sola si se borra la plantilla

settings
  key, value                  -- ej. physio_ok_calves, measurement_reminder_time, diet_scenario, at_home_date
```

---

## Datos iniciales (seed)

### Rutina base actual (upper/lower)

**No hay días fijos**: cada día Juan elige en Hoy (o en Entrenar) qué plantilla hace, o ninguna. La app sugiere la que sigue en el orden **Upper A → Lower A → Upper B → Lower B**.

#### Upper A
| Ejercicio | Series×Reps | Músculo · nota |
|---|---|---|
| Press banca | 4×6–8 | Pecho · compuesto, RIR 2–3, descanso 2–3 min |
| Press inclinado mancuernas | 3×8–10 | Pecho · pecho superior |
| Dominadas | 4×8–10 | Espalda · anchura dorsal |
| Remo con barra | 3×8–10 | Espalda · grosor |
| Press militar | 3×8–10 | Hombros · deltoides anterior |
| Elevaciones laterales cable (dropset al final) | 3×12–15 | Hombros · punto débil, anchura |
| Curl bíceps mancuerna | 3×8–12 | Bíceps · RIR 1–2 |
| Extensión tríceps polea baja | 3×10–12 | Tríceps · RIR 1–2 |

#### Lower A
| Ejercicio | Series×Reps | Músculo · nota |
|---|---|---|
| Sentadilla | 4×6–8 | Cuádriceps · compuesto, descanso 2–3 min |
| Prensa | 3×10–12 | Cuádriceps · volumen |
| Extensión de cuádriceps | 3×12–15 | Cuádriceps · tensión en estiramiento |
| Abductores | 4×12–15 | — |
| Gemelo en prensa | 4×8–12 | Gemelos · punto débil |
| Gemelo sentado | 3×12–15 | Gemelos · segundo estímulo |
| Crunch | 4×12–15 | Abdomen · con carga |
| Plancha | 3×máx | Abdomen · antiflexión |
| Curl femoral sentado bilateral | 4×10–12 | Isquios |

#### Upper B
| Ejercicio | Series×Reps | Músculo · nota |
|---|---|---|
| Press inclinado barra | 4×6–8 | Pecho · superior, compuesto |
| Aperturas / pec deck | 3×12–15 | Pecho · estiramiento |
| Remo en máquina | 4×10–12 | Espalda · grosor |
| Pull-over | 3×10–12 | Espalda · estiramiento dorsal |
| Elevaciones laterales cable (dropset al final) | 3×15–20 | Hombros · punto débil, más reps |
| Deltoide posterior | 3×15–20 | Hombros · posterior |
| Curl martillo | 3×10–12 | Bíceps · brazo/antebrazo |
| Tríceps sobre hombro polea | 3×10–12 | Tríceps |

#### Lower B
| Ejercicio | Series×Reps | Músculo · nota |
|---|---|---|
| Peso muerto rumano | 4×8–10 | Isquios · cadera, estiramiento |
| Hip thrust | 3×10–12 | Glúteos |
| Curl femoral sentado | 4×10–12 | Isquios · aislamiento |
| Prensa pies altos | 3×12–15 | Isquios · glúteo/femoral |
| Extensión de cuádriceps | 3×12–15 | Cuádriceps |
| Gemelo sentado | 4×12–15 | Gemelos · punto débil |
| Gemelo de pie | 3×10–15 | Gemelos · gastrocnemio |
| Elevación de piernas | 4×12–15 | Abdomen inferior |

Se cargan con la migración v4 (`SEED_V4_ROUTINES` en `src/db/seedData.ts`). Juan los edita desde Programa.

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
- Bloque 2: en **días alternos** (~4 por semana) → 8 / 12 / 16 series por semana. *(Pendiente: el CLAUDE.md nuevo de Juan pide 4 / 5 / 6 series por sesión en días alternos ≈ 14 / 17 / 21 por semana, y en el bloque 4 a diario 2 / 3 / 4; ver `docs/decisiones.md` #24. No cambiar sin preguntarle.)*
- Bloque 4: a diario **solo si** el bloque 2 terminó sin molestias en el Aquiles (ver reglas). Si no, siguen en días alternos.
- Ningún bloque de gemelos empieza sin que `settings.physio_ok_calves = true` (Juan lo confirma en la app: "el fisio dio el visto bueno").

### Ejercicios por músculo (rotación A–D)

| Músculo | Letra | Ejercicio | Reps | En casa | Técnica |
|---|---|---|---|---|---|
| Hombro lateral | A | Elevación lateral en polea | 12–15 | no | Polea a la altura de la mano; sube hasta la altura del hombro |
| Hombro lateral | B | Elevación lateral con mancuernas | 15–20 | sí | Torso un poco inclinado al frente, sin balanceo |
| Hombro lateral | C | Elevación lateral en máquina | 10–15 | no | Pausa de 1 s arriba |
| Hombro lateral | D | Y-raise en banco inclinado (pecho apoyado) | 15–20 | con banco | Brazos en Y, peso muy ligero |
| Bíceps | A | Curl inclinado con mancuernas | 10–12 | con banco | Banco a 45–60°, codos atrás del torso |
| Bíceps | B | Curl Bayesian en polea | 12–15 | no | De espaldas a la polea, busca el estiramiento abajo |
| Bíceps | C | Curl martillo | 8–12 | sí | Sin balancear el torso |
| Bíceps | D | Curl predicador (barra Z o máquina) | 10–12 | no | Bajada de 2–3 s |
| Tríceps | A | Extensión sobre la cabeza en polea | 10–15 | no | Máximo estiramiento detrás de la cabeza |
| Tríceps | B | Pushdown con cuerda | 12–15 | no | Codos pegados, abre la cuerda abajo |
| Tríceps | C | Press francés con barra Z | 8–12 | no | Si molesta el codo, cambiar por B |
| Tríceps | D | Flexiones cerradas | Al fallo técnico (8–25) | sí | Codos pegados al cuerpo |
| Gemelos | A | Elevación de pie en máquina o Smith | 10–15 | no | Talón solo hasta la horizontal; 2 s abajo, 1 s pausa arriba |
| Gemelos | B | Elevación sentado (sóleo) | 15–20 | no | Sin bajar el talón por debajo de la horizontal |
| Gemelos | C | Elevación en prensa | 12–15 | no | Rodillas casi estiradas, recorrido controlado |
| Gemelos | D | Elevación a una pierna con mancuerna | 10–15 | sí | Apoyo con una mano; empezar por la pierna más débil |

Todos los ejercicios deben poder editarse o reemplazarse desde la app.

### Cómo queda cada sesión en cada fase

- **E1**: especialización de hombro lateral + bíceps (bloques 1 y 3). **E2**: tríceps + gemelos (bloques 2 y 4). **M**: mantenimiento = la rutina base sin cambios.
- En cada bloque se quita el trabajo directo de los músculos especializados, los **compuestos** restan 1 serie, y los aislamientos de otros músculos y el abdomen quedan igual. Las reps no cambian.
- Sin `physio_ok_calves`, en E2 los gemelos del Lower A/B se quedan como en la rutina base.

Series por fase ("—" = se quita; lo reemplaza la especialización del día):

| Upper A | M | E1 | E2 |
|---|---|---|---|
| Press banca | 4 | 3 | 3 |
| Press inclinado mancuernas | 3 | 2 | 2 |
| Dominadas | 4 | 3 | 3 |
| Remo con barra | 3 | 2 | 2 |
| Press militar | 3 | 2 | 2 |
| Elevaciones laterales cable | 3 | — | 3 |
| Curl bíceps mancuerna | 3 | — | 3 |
| Extensión tríceps polea baja | 3 | 3 | — |

| Lower A | M | E1 | E2 |
|---|---|---|---|
| Sentadilla | 4 | 3 | 3 |
| Prensa | 3 | 2 | 2 |
| Extensión de cuádriceps | 3 | 3 | 3 |
| Abductores | 4 | 4 | 4 |
| Gemelo en prensa | 4 | 4 | — |
| Gemelo sentado | 3 | 3 | — |
| Crunch | 4 | 4 | 4 |
| Plancha | 3 | 3 | 3 |
| Curl femoral sentado bilateral | 4 | 4 | 4 |

| Upper B | M | E1 | E2 |
|---|---|---|---|
| Press inclinado barra | 4 | 3 | 3 |
| Aperturas / pec deck | 3 | 3 | 3 |
| Remo en máquina | 4 | 3 | 3 |
| Pull-over | 3 | 3 | 3 |
| Elevaciones laterales cable | 3 | — | 3 |
| Deltoide posterior | 3 | 3 | 3 |
| Curl martillo | 3 | — | 3 |
| Tríceps sobre hombro polea | 3 | 3 | — |

| Lower B | M | E1 | E2 |
|---|---|---|---|
| Peso muerto rumano | 4 | 3 | 3 |
| Hip thrust | 3 | 2 | 2 |
| Curl femoral sentado | 4 | 4 | 4 |
| Prensa pies altos | 3 | 2 | 2 |
| Extensión de cuádriceps | 3 | 3 | 3 |
| Gemelo sentado | 4 | 4 | — |
| Gemelo de pie | 3 | 3 | — |
| Elevación de piernas | 4 | 4 | 4 |

Implementación: cada ejercicio tiene `muscle` e `is_compound`; el bloque guarda qué músculos se quitan y que los compuestos restan 1. Las tablas no se guardan: se calculan (`routinePhaseTable`) y un test las compara con estas.

### Cómo se arma el día

No hay plantilla por defecto: Juan la elige cada día (y puede cambiarla o quitarla).

| | E1 (hombro lateral + bíceps) | E2 (tríceps + gemelos) | Fuera de los bloques / mantenimiento |
|---|---|---|---|
| Con plantilla | Plantilla (E1) + especialización | Plantilla (E2) + tríceps (+ gemelos si toca) | La plantilla (M) |
| Sin plantilla | **Solo especialización** (10–15 min; sábado después de natación) | **Solo especialización** | Descanso |

- **Sugerencia**: la plantilla que sigue en el orden después de la última que eligió (sin historial, Upper A). Solo se muestra; no se elige sola.
- **Orden dentro de la sesión**: hombro lateral y gemelos al inicio, con energía; bíceps y tríceps en días de upper al final, para no restarle fuerza a dominadas, remos y presses. En lower y en días de solo especialización, en cualquier orden.
- **Días sin plantilla**: si Juan no va al gimnasio, marca «Hoy entreno en casa» en Hoy: la rotación salta a la siguiente letra que se hace en casa ("sí" o "con banco") y se anota en la sesión.

### Calendario de mediciones

Cada 2 semanas, **sábado en la mañana, en ayunas y antes de entrenar**:
2027-01-02 (medida inicial), 01-16, 01-30, 02-13 (fin bloque 1), 02-27, 03-13, 03-27 (fin bloque 2), 04-10, 04-24, 05-08 (fin bloque 3), 05-22, 06-05, 06-19 (medida final y evaluación).

---

## Motor de reglas (`src/domain/`)

Cada regla es una función pura con tests. Nombres sugeridos entre paréntesis.

### 1. Qué toca hoy (`getTodayPlan(date)`)
- Encuentra el bloque y la fase (especialización / mantenimiento / fuera del programa).
- Semana del bloque = `floor(días desde start_date / 7) + 1`.
- Especialización: para cada músculo del bloque, devuelve el ejercicio, las series y el RIR objetivo, todos los días del bloque (los días sin plantilla: "solo especialización").
- Si Juan eligió una plantilla para hoy, la agrega con los ajustes de la fase. No hay plantilla por defecto (`chosenRoutine`); la app sugiere la que sigue en el orden (`suggestedRoutine`).
- Gemelos en días alternos: toca si no se entrenaron ayer.
- Orden: hombro lateral y gemelos antes de la plantilla; bíceps y tríceps después en días de upper.

### 2. Rotación (`nextRotationLetter(muscle, blockId)`)
- A → B → C → D → A, avanzando por **sesiones completadas de ese músculo en el bloque**, no por días de calendario. Si Juan se salta un día, la rotación no se rompe.
- Con «Hoy entreno en casa», salta a la siguiente letra marcada "sí" o "con banco".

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
- Sin `physio_ok_calves` → los gemelos de especialización no aparecen en el plan; se muestra: "Pide el visto bueno de tu fisio para empezar los gemelos". En E2 los gemelos del Lower A/B se quedan como en la rutina base.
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

### 11. Descanso (`restAlerts`)
- Al guardar una serie empieza el descanso con la duración elegida (1:30 / 2:00 / 3:00).
- Dos avisos con sonido tipo alarma, también con la pantalla bloqueada: **«Prepárate»** cuando queda el 20 % del descanso (2:00 → quedan 24 s) y **«¡A entrenar!»** al terminar. Dicen qué sigue ("Press banca · serie 3 de 4").
- Si el 20 % da menos de 3 s, solo suena el aviso del final.
- Mientras tanto, la cuenta regresiva se ve en las notificaciones y en la pantalla de bloqueo (en Android 16, junto a la hora). En la app, la barra se pone naranja en el último 20 %.
- Parar o reiniciar el descanso cancela los avisos pendientes.

---

## Pantallas

1. **Hoy**: fecha, bloque y semana actual, «¿Qué plantilla haces hoy?» (ninguna por defecto; sugiere la que sigue), lo que toca (especialización + la plantilla elegida; sin plantilla, "solo especialización" con el interruptor «Hoy entreno en casa»), avisos del motor de reglas y el check de la mañana ("¿cómo amaneciste?" por articulación) si ayer hubo dolor registrado.
2. **Entrenar**: sesión en curso, con el mismo selector de plantilla del día. Por ejercicio: peso sugerido, rango de reps, RIR objetivo y nota de técnica; filas para cada serie (peso, reps, RIR, dolor 0–10). Muestra lo que hizo la vez anterior. Temporizador de descanso (ver regla 11). Guardar es instantáneo (offline).
3. **Programa**: las 4 plantillas, cómo se arma el día (orden de la sugerencia), los 4 bloques en una línea de tiempo con las fechas, la semana actual resaltada y los ajustes de cada bloque. Editor de plantillas (series, reps y nota por plantilla, y la tabla de series por fase M/E1/E2) y de la rotación A–D.
4. **Progreso**: por ejercicio, gráfica de peso × reps de la serie 1 en el tiempo; por músculo, series semanales hechas vs. objetivo.
5. **Cuerpo**: registrar peso y medidas; gráficas de cada medida con marcas de inicio y fin de cada bloque; próxima fecha de medición. Importar desde la báscula.
6. **Dieta**: escenario (déficit / mantenimiento / volumen) y barras fijas arriba de kcal, proteína, carbohidratos y grasa. Las comidas de hoy con porciones (de a media). Las recetas, filtrables por comida: al agregar una, las barras se llenan; las que ya no caben en las kcal que quedan se bloquean. Los macros no bloquean, solo avisan. Editor de recetas y de los objetivos de cada escenario.
7. **Ajustes**: confirmación del fisio para gemelos, avisos del descanso (estado del permiso y «Probar avisos»), hora del recordatorio de medición (por defecto sábado 6:00), incremento de carga por tipo de equipo, exportar/importar respaldo.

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
