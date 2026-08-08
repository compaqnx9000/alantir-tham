@echo off
cd /d D:\WORK\ZeroGLab\Devin-Projects\situation-awareness\backend
set AISSTREAM_API_KEY=695e656f6f773edd44795ec506c4e5d485334686
set AIS_PROBE_MS=45000
node ..\scripts\aisstream-official-probe.mjs
pause
