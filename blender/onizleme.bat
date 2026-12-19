@echo off
cd /d "%~dp0"
if not exist out mkdir out
set HYDRO_Q=preview
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P "%~dp0render_all.py" > "out\log_preview.txt" 2>&1
