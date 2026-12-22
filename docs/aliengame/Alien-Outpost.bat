@echo off
cd /d "%~dp0"
start "Alien Outpost - serveur local" teeworlds_srv.exe "bindaddr 127.0.0.1" "sv_register 0" "sv_gametype ctf" "sv_map alien_outpost"
timeout /t 2 /nobreak >nul
start "" teeworlds.exe "connect 127.0.0.1:8303"
