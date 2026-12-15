# App del gym

App personal para Android: registro de entrenamientos, programa de
especialización por bloques, medidas corporales y sugerencias de progresión.

Todo el detalle (reglas, datos, pantallas y orden de construcción) está en
[`CLAUDE.md`](CLAUDE.md).

## Desarrollo

```bash
npm install
npx expo start        # abre la app en Expo Go o en un development build
npm test              # tests del motor de reglas y de las migraciones
npm run typecheck
```

Los tests de migraciones usan `node:sqlite`, así que necesitan Node 22.13 o más nuevo.

## APK

```bash
npx eas-cli@latest build -p android --profile preview
```

## Estado

- [x] 1. Proyecto Expo + TypeScript + expo-router + SQLite con migraciones
- [x] 2. Esquema y seed (bloques, rotación, ejercicios, calendario de mediciones)
- [x] 3. `src/domain/` con todas las reglas y sus tests
- [ ] 4. Pantallas Hoy y Entrenar (Hoy ya muestra el plan y el check de la mañana)
- [ ] 5. Pantalla Cuerpo y el import de la báscula
- [ ] 6. Progreso y Programa
- [ ] 7. Notificaciones, respaldo y build del APK
