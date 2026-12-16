#!/usr/bin/env bash
# Richtet den neuen Oracle-Server (Ubuntu 24.04, ARM) für Flying Muchtown ein. Einmal als root ausführen:
#   ssh -i ~/.ssh/oracle_vps ubuntu@<IP> 'sudo bash -s' < tools/oracle/einrichten.sh
#
# Danach läuft:
#   - Spielserver (Colyseus, Bestenliste, Pinnwand, Chat) als Dienst flyingmuch-game auf 127.0.0.1:2569,
#     Quellen in /home/flyingmuch/server, Daten in /home/flyingmuch/server/data, Umgebung /etc/flyingmuch-game.env
#   - nginx mit der Ersatzkopie der Spieldateien aus /var/www/flyingmuch auf 127.0.0.1:8081
#   - cloudflared (installiert, der Tunnel kommt mit tools/oracle/tunnel.sh)
# Von außen ist nichts offen außer SSH: alles läuft über den Cloudflare-Tunnel.
# Quellen, Daten und Spieldateien kopiert dieses Skript nicht, das passiert beim Umzug.
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get -y upgrade
apt-get -y install nginx curl ca-certificates gnupg

# Node 22 (wie auf netcup)
if ! command -v node >/dev/null || ! node -v | grep -q '^v22\.'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get -y install nodejs
fi

# cloudflared aus dem Paketarchiv von Cloudflare
if ! command -v cloudflared >/dev/null; then
  mkdir -p --mode=0755 /usr/share/keyrings
  curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg -o /usr/share/keyrings/cloudflare-main.gpg
  echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' \
    > /etc/apt/sources.list.d/cloudflared.list
  apt-get update
  apt-get -y install cloudflared
fi

# Benutzer und Ordner wie auf netcup
id flyingmuch >/dev/null 2>&1 || useradd --create-home --shell /usr/sbin/nologin flyingmuch
install -d -o flyingmuch -g flyingmuch -m 755 /home/flyingmuch/server /home/flyingmuch/server/data
install -d -o root -g root -m 755 /var/www/flyingmuch
[ -f /etc/flyingmuch-game.env ] || install -o root -g root -m 600 /dev/null /etc/flyingmuch-game.env

# Spielserver-Dienst (wie flyingmuch-game.service auf netcup)
cat > /etc/systemd/system/flyingmuch-game.service <<'UNIT'
[Unit]
Description=Flying Much Spielserver (Colyseus, Bestenliste, Pinnwand, Chat) - von aussen ueber den Cloudflare-Tunnel
After=network.target

[Service]
User=flyingmuch
Group=flyingmuch
WorkingDirectory=/home/flyingmuch/server
Environment=PORT=2569
Environment=HOST=127.0.0.1
Environment=HOME=/home/flyingmuch
Environment=IP_HEADER=cf-connecting-ip
EnvironmentFile=/etc/flyingmuch-game.env
ExecStart=/usr/bin/node --import tsx src/index.ts
Restart=always
RestartSec=3
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable flyingmuch-game.service   # startet erst, wenn die Quellen da sind (beim Umzug)

# nginx: nur die Ersatzkopie, nur auf diesem Rechner (der Tunnel holt sie ab)
rm -f /etc/nginx/sites-enabled/default
cat > /etc/nginx/sites-available/flyingmuch <<'NGINX'
# Ersatzkopie der Spieldateien. Erreichbar über den Cloudflare-Tunnel (flyingmuch-ersatz.revotronic.de,
# im Notfall auch flyingmuch.revotronic.de). Wie bei netcup: Browser fragt jedes Mal nach (ETag).
server {
    listen 127.0.0.1:8081 default_server;
    server_name _;
    root /var/www/flyingmuch;
    index index.html;
    add_header Cache-Control "no-cache" always;
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types application/javascript text/javascript application/json text/css image/svg+xml application/wasm text/plain application/octet-stream model/gltf-binary;
    location / {
        try_files $uri $uri/ =404;
    }
    location ~ /\. {
        deny all;
    }
    location = /_headers {
        deny all;
    }
}
NGINX
ln -sf /etc/nginx/sites-available/flyingmuch /etc/nginx/sites-enabled/flyingmuch
nginx -t
systemctl reload nginx

echo
echo "Fertig. node $(node -v), $(cloudflared --version 2>&1 | head -1)"
