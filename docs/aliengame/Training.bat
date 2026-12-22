@echo off
cd /d "%~dp0"
teeworlds_srv.exe "bindaddr 127.0.0.1" "sv_port 8303" "sv_register 0" "sv_gametype ctf" "sv_map alien_outpost"
if errorlevel 1 pause
