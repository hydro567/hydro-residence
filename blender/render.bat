@echo off
cd /d "%~dp0"
if not exist out mkdir out
set HYDRO_Q=final
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P "%~dp0render_all.py" > "out\log_final.txt" 2>&1
