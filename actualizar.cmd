@echo off
rem Actualiza la app del gym en el celular: baja lo ultimo de GitHub, instala,
rem actualiza el proyecto Android (icono, version) y compila por USB.
rem Uso: doble clic, o en la terminal (dentro de la carpeta):  .\actualizar.cmd
setlocal
cd /d "%~dp0"

echo.
echo === 1/4 Bajando la ultima version de GitHub ===
rem En Windows, npm a veces reescribe package-lock.json y eso bloquea el pull.
git checkout -- package-lock.json 2>nul
git pull --ff-only
if errorlevel 1 goto :fallo

echo.
echo === 2/4 Instalando dependencias ===
call npm install
if errorlevel 1 goto :fallo
git checkout -- package-lock.json 2>nul

echo.
echo === 3/4 Actualizando el proyecto Android (icono, nombre, version) ===
call npx expo prebuild --platform android --no-install
if errorlevel 1 goto :fallo

echo.
echo === 4/4 Compilando e instalando en el celular ===
call npx expo run:android --variant release --device
if errorlevel 1 goto :fallo

echo.
echo Listo. Ultimo cambio instalado:
git log -1 --oneline
echo En la app, abajo en Hoy, debe salir la version de app.json.
pause
exit /b 0

:fallo
echo.
echo *** Algo fallo en el paso de arriba. Copia el mensaje de error y mandamelo. ***
pause
exit /b 1
