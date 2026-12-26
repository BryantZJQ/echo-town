@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1 || goto :missing
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||a===22&&b>=13?0:1)"
if errorlevel 1 goto :missing
if exist dist\server.mjs if exist dist\www\index.html goto :ready
if not exist node_modules\esbuild\package.json (
  call npm.cmd ci --no-audit --no-fund
  if errorlevel 1 goto :error
)
call npm.cmd run build
if errorlevel 1 goto :error
:ready
node dist\server.mjs --open %*
if errorlevel 1 goto :error
exit /b 0
:missing
echo Please install Node.js 22.13+ or open EchoTown.html for offline play.
:error
pause
exit /b 1
