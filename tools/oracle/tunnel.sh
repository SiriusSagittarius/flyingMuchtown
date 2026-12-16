#!/usr/bin/env bash
# Legt den Cloudflare-Tunnel "flyingmuch" an und startet ihn als Dienst. Als root auf dem Oracle-Server, NACH
#   1. tools/oracle/einrichten.sh
#   2. revotronic.de ist bei Cloudflare aktiv (Nameserver umgestellt)
#   3. einmal "cloudflared tunnel login" (zeigt einen Link, Sven öffnet ihn und wählt revotronic.de)
# Aufruf:  ssh -i ~/.ssh/oracle_vps ubuntu@<IP> 'sudo bash -s' < tools/oracle/tunnel.sh
#
# Adressen:
#   flyingmuch-server.revotronic.de -> Spielserver (127.0.0.1:2569), siehe src/spielserver.js
#   flyingmuch-ersatz.revotronic.de -> Ersatzkopie der Spieldateien (nginx 127.0.0.1:8081)
#   flyingmuch.revotronic.de        -> steht schon in der Liste. Zeigt aber erst hierher, wenn man im Notfall
#                                      den DNS-Eintrag umstellt:
#                                      cloudflared tunnel route dns -f flyingmuch flyingmuch.revotronic.de
set -euo pipefail

NAME=flyingmuch
[ -f /root/.cloudflared/cert.pem ] || { echo 'Erst "cloudflared tunnel login" ausführen.'; exit 1; }

if ! cloudflared tunnel info "$NAME" >/dev/null 2>&1; then
  cloudflared tunnel create "$NAME"
fi
ID=$(cloudflared tunnel list --name "$NAME" --output json | python3 -c 'import json,sys; print(json.load(sys.stdin)[0]["id"])')

install -d -m 700 /etc/cloudflared
install -m 600 "/root/.cloudflared/$ID.json" "/etc/cloudflared/$ID.json"
cat > /etc/cloudflared/config.yml <<YML
tunnel: $ID
credentials-file: /etc/cloudflared/$ID.json
ingress:
  - hostname: flyingmuch-server.revotronic.de
    service: http://127.0.0.1:2569
  - hostname: flyingmuch-ersatz.revotronic.de
    service: http://127.0.0.1:8081
  - hostname: flyingmuch.revotronic.de
    service: http://127.0.0.1:8081
  - service: http_status:404
YML
cloudflared tunnel ingress validate --config /etc/cloudflared/config.yml

cloudflared tunnel route dns "$NAME" flyingmuch-server.revotronic.de
cloudflared tunnel route dns "$NAME" flyingmuch-ersatz.revotronic.de

if ! systemctl list-unit-files cloudflared.service >/dev/null 2>&1 || ! systemctl is-enabled cloudflared >/dev/null 2>&1; then
  cloudflared service install
fi
systemctl restart cloudflared
systemctl --no-pager status cloudflared | head -5
