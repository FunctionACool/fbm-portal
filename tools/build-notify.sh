#!/bin/sh
# Assemble la fonction Supabase « notify » en un seul fichier (à coller dans l'éditeur Supabase).
cd "$(dirname "$0")/../supabase/functions/notify" || exit 1
{
  echo "// Fonction Supabase « notify » · Functional Body Method"
  echo "// Fichier assemblé par tools/build-notify.sh : modifiez webpush.js, core.js ou handler.js puis relancez le script."
  grep -v "^import .* from './\(webpush\|core\)\.js';" handler.js | sed -n '1,/^const env/{/^import/p}'
  sed 's/^export //' webpush.js
  sed 's/^export //' core.js
  grep -v "^import " handler.js
} > index.ts
echo "index.ts : $(wc -l < index.ts) lignes"
