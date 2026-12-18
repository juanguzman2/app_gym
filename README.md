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

Igual que la app de finanzas: se compila en el PC y se instala por USB. Lo más fácil es el script, que hace todos los pasos y se detiene con un mensaje claro si algo falla:

```powershell
cd C:\Users\sojua\Desktop\proyectos\app_gym
.\actualizar.cmd
```

Hace esto (también se puede a mano):

```powershell
git checkout -- package-lock.json   # npm en Windows a veces lo reescribe y eso bloquea el pull
git pull --ff-only
npm install
npx expo prebuild --platform android --no-install   # lleva a android/ el ícono, el nombre y la versión de app.json
npx expo run:android --variant release --device
```

- **Para saber qué versión quedó instalada**: abajo en Hoy dice «Gym v…» y en Ajustes también la versión de la base de datos. Debe coincidir con `version` de `app.json`.
- **Si el celular sigue mostrando lo de antes**, casi siempre es que `git pull` falló (mira si dijo *error* o *Aborting*) y se compiló el código viejo. `git log -1 --oneline` muestra el último cambio que tienes en el PC.
- `android/` no está en git: se genera la primera vez. Cambios de `app.json` (ícono, versión, plugins) solo llegan al celular con el paso de `prebuild`.
- **Avisos del descanso**: la primera vez que empieza un descanso, Android pide permiso de notificaciones (dile que sí). Para probarlos sin esperar 2 minutos: Ajustes → Avisos del descanso → «Probar avisos (15 s)». El cronómetro es un módulo nativo propio (`modules/rest-timer-notification`), por eso hay que compilar con `prebuild` (el script ya lo hace).
- Requisitos: Android Studio con el SDK de Android y el celular conectado por USB con la depuración USB activada.
- La versión *release* lleva el JS adentro: la app abre sin el PC.
- Siempre se firma con la misma llave (`debug.keystore` de la plantilla de Expo), así que cada instalación actualiza la anterior sin borrar los datos.
- En Windows hacen falta rutas largas y un `ninja` nuevo: son los mismos pasos de «Compilar en Windows» del README de la app de finanzas (si ya compilas finanzas en ese PC, no hay que repetirlos).
- Para que compile rápido (igual que finanzas): solo `arm64-v8a`, sin R8 ni compresión de PNG (`expo-build-properties` en `app.json`), y sin gesture-handler/reanimated/worklets (`expo.autolinking.exclude` en `package.json`), que `expo-router` trae pero la app no usa.

## Estado

- [x] 1. Proyecto Expo + TypeScript + expo-router + SQLite con migraciones
- [x] 2. Esquema y seed (bloques, rotación, ejercicios, calendario de mediciones)
- [x] 3. `src/domain/` con todas las reglas y sus tests
- [x] 4. Pantallas Hoy y Entrenar (plantilla del día a elección, registro de series, sugerencias, la vez anterior, agujetas y temporizador)
- [ ] 5. Pantalla Cuerpo: registro manual hecho; faltan las gráficas y el import de la báscula
- [ ] 6. Programa hecho (bloques, cómo se arma el día, plantillas Upper A/B y Lower A/B con series por fase, rotación A–D y ejercicios); falta Progreso
- [ ] 7. Notificaciones y respaldo: hechos los avisos del descanso (prepárate al 80 %, alarma al final y cuenta regresiva en las notificaciones); faltan el recordatorio de medición y el respaldo
- [x] Dieta: recetas con kcal y macros, comidas del día con barras, bloqueo por kcal y 3 escenarios
