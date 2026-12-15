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

## Instalar en el celular

Igual que la app de finanzas: se compila en el PC y se instala por USB.

```powershell
cd C:\Users\sojua\Desktop\proyectos\app_gym
git pull
npx expo run:android --variant release --device
```

- Si `git pull` trajo cambios en `package.json`, corre `npm install` antes de compilar (y siempre la primera vez).
- Requisitos: Android Studio con el SDK de Android y el celular conectado por USB con la depuración USB activada.
- La versión *release* lleva el JS adentro: la app abre sin el PC.
- Siempre se firma con la misma llave (`debug.keystore` de la plantilla de Expo), así que cada instalación actualiza la anterior sin borrar los datos.
- En Windows hacen falta rutas largas y un `ninja` nuevo: son los mismos pasos de «Compilar en Windows» del README de la app de finanzas (si ya compilas finanzas en ese PC, no hay que repetirlos).
- Para que compile rápido (igual que finanzas): solo `arm64-v8a`, sin R8 ni compresión de PNG (`expo-build-properties` en `app.json`), y sin gesture-handler/reanimated/worklets (`expo.autolinking.exclude` en `package.json`), que `expo-router` trae pero la app no usa.

## Estado

- [x] 1. Proyecto Expo + TypeScript + expo-router + SQLite con migraciones
- [x] 2. Esquema y seed (bloques, rotación, ejercicios, calendario de mediciones)
- [x] 3. `src/domain/` con todas las reglas y sus tests
- [x] 4. Pantallas Hoy y Entrenar (registro de series, sugerencias, la vez anterior, agujetas y temporizador)
- [ ] 5. Pantalla Cuerpo: registro manual hecho; faltan las gráficas y el import de la báscula
- [ ] 6. Programa hecho (bloques, editor de plantillas, rotación A–D y ejercicios); falta Progreso
- [ ] 7. Notificaciones y respaldo (en Ajustes ya se editan el visto bueno del fisio y los incrementos)
- [x] Dieta: recetas con kcal y macros, comidas del día con barras, bloqueo por kcal y 3 escenarios
