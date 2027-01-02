@echo off
rem MatPilot for a room, on Windows (README.txt): runs serve.py with the Python in this folder.
rem The window stays open when something fails, so that the reason can be read.
setlocal
title MatPilot
if not exist "%~dp0python\python.exe" goto unpack
if not exist "%~dp0serve.py" goto unpack
"%~dp0python\python.exe" "%~dp0serve.py" %*
rem 0: it was stopped. 3: serve.py has said why it stopped, and waited for Enter.
if %errorlevel% equ 0 exit /b 0
if %errorlevel% equ 3 exit /b 3
echo.
echo MatPilot could not start. README.txt says what to try.
echo MatPilot no pudo iniciar. Mira README.txt.
echo.
pause
exit /b 1

:unpack
echo.
echo Unpack the whole zip first: right-click it, then Extract All.
echo Primero descomprime todo el zip: clic derecho, luego Extraer todo.
echo.
pause
exit /b 1
