#!/bin/bash
ADRESSE="http://127.0.0.1:8090/bruecke/?dauer=1&nurfilm=1"
LOG="$HOME/bruecke/bruecke.log"
sleep 8
( while true; do
    python3 "$HOME/bruecke/fest/bruecke_server.py" >/dev/null 2>&1
    echo "$(date '+%F %T') Bruecken-Server beendet - Neustart in 3 s" >> "$LOG"; sleep 3
  done ) &
sleep 2
pkill -f "bruecke/speicherwache.sh" 2>/dev/null
"$HOME/bruecke/speicherwache.sh" >/dev/null 2>&1 &
sleep 2
while true; do
  xset s off -dpms s noblank 2>/dev/null
  pkill -x firefox 2>/dev/null; pkill -x firefox-bin 2>/dev/null; sleep 2
  rm -f "$HOME"/.cache/sessions/xfce4-session-* 2>/dev/null
  echo "$(date '+%F %T') Firefox startet" >> "$LOG"
  timeout 24h firefox --kiosk "$ADRESSE" >/dev/null 2>&1
  echo "$(date '+%F %T') Firefox beendet (Code $?) - Neustart in 5 s" >> "$LOG"
  tail -n 500 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"
  sleep 5
done
