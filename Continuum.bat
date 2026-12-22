@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Continuum v1.2.2
pushd "%~dp0" || goto :folder
where node.exe >nul 2>&1 || goto :missing
where npm.cmd >nul 2>&1 || goto :missing
node.exe -e "const [m,n]=process.versions.node.split('.').map(Number);process.exit(m>22||m===22&&n>=12?0:1)" || goto :missing
if not exist "package-lock.json" goto :incomplete
if not exist "tools\launch.mjs" goto :incomplete
echo Continuum - Comprobando dependencias locales...
if not exist "node_modules\.bin\vite.cmd" goto :install
call npm.cmd ls --depth=0 --silent >nul 2>&1
if not errorlevel 1 goto :run
:install
echo Instalando dependencias del proyecto. Se necesita acceso a npm.
call npm.cmd install --include=dev --no-save --no-audit --no-fund
if errorlevel 1 goto :installerror
:run
node.exe tools\launch.mjs
if errorlevel 1 goto :failed
popd
exit /b 0
:missing
echo Se necesita Node.js 22.12 o posterior con npm disponible en PATH.
goto :failed
:incomplete
echo Faltan archivos del proyecto. Comprueba la carpeta de Continuum.
goto :failed
:installerror
echo No se pudieron instalar las dependencias. Comprueba la conexion y los permisos de la carpeta.
:failed
popd
pause
exit /b 1
:folder
echo No se pudo abrir la carpeta del proyecto.
pause
exit /b 1
