# Interpretaciones pendientes de confirmar

El `CLAUDE.md` es la fuente de verdad. Donde una regla admitía más de una
lectura, el código usa la interpretación de abajo. Si Juan decide otra cosa,
cambia la constante o la función indicada **y su test**, y borra la línea de aquí.

| # | Regla | Interpretación actual | Dónde |
|---|---|---|---|
| 1 | Fatiga (5) | Solo se compara dentro del mismo bloque. "Si vuelve a pasar" = otra vez **2 sesiones seguidas** con caída de ≥2 reps después del descanso. El aviso de descanso sale solo el día siguiente a la sesión que lo disparó. | `src/domain/fatigue.ts` |
| 2 | Dolor (6) | "Si se repite 2 días" = **2 días con dolor problemático en el bloque**, no necesariamente seguidos. "La mitad de series" redondea hacia abajo con mínimo 1 (4→2, 3→1, 2→1). | `src/domain/pain.ts`, `halveSets` en `program.ts` |
| 3 | Dolor (6) | Articulación del check por músculo: hombro lateral y hombro → hombro; bíceps y tríceps → codo; gemelos → Aquiles. Otros músculos no piden check. | `src/domain/muscles.ts` |
| 4 | Aquiles (7) | El bloque 4 va a diario solo si en el bloque 2 **se entrenaron gemelos** y no hubo molestias. Si el fisio no dio el visto bueno a tiempo y no se hicieron, siguen en días alternos. Los checks de Aquiles cuentan hasta el fin del mantenimiento del bloque 2. | `src/domain/calves.ts` |
| 5 | Doble progresión (4) | Bajar 5–10 %: se usa el múltiplo del incremento justo por debajo de −5 %. Con polea y pesos bajos el salto puede pasar del 10 % (ej. 10 → 7,5 kg). El peso de referencia es el de la serie 1. La pantalla Entrenar pasará la semana del bloque también en el upper/lower, así que en la semana 1 tampoco se sugiere subir ahí. | `src/domain/progression.ts` |
| 6 | Agujetas (8) | "No logra el peso de la vez anterior" = tuvo que bajar el peso de la serie 1, o con el mismo peso hizo menos reps. Las agujetas se guardan en la tabla `soreness_reports`. | `src/domain/soreness.ts` |
| 7 | Evaluación final (10) | "No cambió" = menos de **0,5 cm** (ruido de la cinta). El brazo se reparte por bloques: lo que cambió durante los bloques de bíceps cuenta para bíceps y lo de los bloques de tríceps para tríceps. También se guarda la comparación de cada fin de mantenimiento contra la medida inicial. | `MIN_MEANINGFUL_CHANGE_CM` en `src/domain/measurements.ts` |
| 8 | Incrementos | Máquina y barra: 2,5 kg (el CLAUDE.md solo fija mancuerna 1 y polea 2,5). Se editan en Ajustes: al cambiar el de un equipo se actualizan los ejercicios de ese equipo que tenían el valor anterior; los ajustados a mano no cambian. | `DEFAULT_LOAD_INCREMENTS` en `src/db/seedData.ts`, `setLoadIncrement` en `src/repositories/exerciseRepository.ts` |
| 9 | Mantenimiento | Además de "tríceps a 3 series", el resto del upper/lower va como la plantilla. El RIR 1–2 se muestra solo en los ejercicios de los músculos del bloque. | `programRoutineAdjustments` en `src/domain/routineAdjustments.ts` |
| 10 | Adelantar mantenimiento (5) | Si Juan acepta, la especialización termina el día anterior y el mantenimiento empieza ese día y dura hasta la fecha original de fin (más de 1 semana). Los bloques siguientes no se mueven. | `advanceMaintenance` en `src/domain/blocks.ts` |
| 11 | Entrenar | Se guarda una sesión por día y tipo: la especialización va en su propia sesión aunque se haga en la misma visita al gym que el upper/lower. Por ahora solo se registra el día de hoy. Si la serie 1 de hoy se borra, las demás se renumeran. | `src/repositories/sessionRepository.ts` |
| 12 | Dolor al guardar (6 y 7) | El aviso de "más de 3/10" sale al guardar la serie solo en los músculos de la especialización, que son los que vigila el motor. En el upper/lower el dolor se guarda pero no cambia el plan. | `painWarning` en `src/domain/workout.ts` |
| 13 | Plantillas | Un ejercicio nuevo entra a la plantilla con 3 series; se cambian con − / +. | `DEFAULT_TEMPLATE_SETS` en `app/elegir-ejercicio.tsx` |
