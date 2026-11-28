@echo off
setlocal
title Compilador MHplay Taquilla (.NET Framework 4.x - Windows 7/8/10/11)

echo ============================================================
echo   MHplay Taquilla - Generador de Ejecutable Independiente
echo   Compatible con Windows 7 SP1, 8, 10 y 11 (32 y 64 bits)
echo ============================================================
echo.

set "CSC=%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" (
  set "CSC=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
)

if not exist "%CSC%" (
  echo [ERROR] No se encontro .NET Framework 4.x en esta PC.
  echo Instala Microsoft .NET Framework 4.8 (gratis) y vuelve a ejecutar este archivo.
  pause
  exit /b 1
)

echo Usando compilador nativo de Windows: %CSC%
echo Compilando MHplay-Taquilla.exe ...

"%CSC%" /nologo /target:winexe /optimize+ /platform:anycpu32bitpreferred ^
  /out:MHplay-Taquilla.exe ^
  /resource:logo.png,MHplayTaquilla.logo.png ^
  /r:System.dll ^
  /r:System.Core.dll ^
  /r:System.Drawing.dll ^
  /r:System.Windows.Forms.dll ^
  /r:System.Net.Http.dll ^
  /r:System.Web.Extensions.dll ^
  AssemblyInfo.cs Program.cs Models.cs Theme.cs ApiClient.cs ThermalPrinter.cs LoginForm.cs MainPosForm.cs

if errorlevel 1 (
  echo.
  echo [ERROR] La compilacion fallo. Revisa los mensajes anteriores.
  pause
  exit /b 1
)

copy /Y App.config MHplay-Taquilla.exe.config >nul

echo.
echo ============================================================
echo   EXITO! Archivo generado: MHplay-Taquilla.exe
echo   Peso aproximado: menos de 1 MB. No requiere navegador.
echo ============================================================
echo.
echo Puedes copiar estos 3 archivos a cualquier PC de agencia:
echo   1. MHplay-Taquilla.exe
echo   2. MHplay-Taquilla.exe.config
echo   3. mhplay-config.ini
echo.
pause
