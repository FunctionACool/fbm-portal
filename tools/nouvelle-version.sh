#!/bin/sh
# Change le numéro de version dans tous les liens (?v=...) pour forcer
# les téléphones à charger la dernière version après chaque mise à jour.
cd "$(dirname "$0")/.." || exit 1
V=$(date +%Y%m%d%H%M)
sed -i -E "s/\?v=[0-9a-z]+/?v=$V/g" index.html coach.html privacy.html app.js coach.js lib.js video-tools.js push.js
echo "Version : $V"
