# Portail clients · Functional Body Method (v1)

Portal web para que los clientes de Andrés vean sus ejercicios con video, los marquen como hechos y anoten su dolor (0–10). Andrés gestiona clientes, biblioteca de ejercicios y progreso desde `coach.html`. Las reservas siguen en Setmore.

- **Sin servidor propio:** páginas estáticas (GitHub Pages) + Supabase (base de datos, cuentas, videos) en la región **Canada (Central)**.
- **Acceso solo por invitación:** nadie puede crear cuenta si Andrés no ha añadido su correo.
- **Seguridad en la base de datos (RLS):** cada cliente ve solo lo suyo; solo el coach ve todo y sube videos. Probado con usuarios de prueba.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html`, `app.js` | Portal del cliente (FR/EN) |
| `coach.html`, `coach.js` | Panel de Andrés (FR) |
| `privacy.html` | Política de confidentialité / Privacy policy (Loi 25) |
| `config.js` | **Las 2 claves de Supabase van aquí** |
| `supabase/schema.sql` | Tablas, reglas de seguridad y espacio de videos |
| `lib.js`, `styles.css`, iconos, `manifest.webmanifest` | Comunes |

## Puesta en marcha (una sola vez)

### 1. Supabase
1. Crea el proyecto `fbm-portal` en la región **Canada (Central)**, plan Free.
2. **SQL Editor → New query**: pega todo `supabase/schema.sql`. **Antes de ejecutar**, en la última línea cambia `courriel.andres@exemple.com` por tu correo (en minúsculas). Pulsa **Run**.
3. **Authentication → URL Configuration**:
   - Site URL: `https://app.functionalbodymethod.com`
   - Redirect URLs: añade `https://app.functionalbodymethod.com/**`
4. **Authentication → Sign In / Providers → Email**: desactiva **Confirm email** y guarda. Así el cliente entra en cuanto crea su cuenta (solo pueden crearla los correos que invitaste).
   El acceso es con **correo + contraseña**. « Mot de passe oublié » envía un enlace por correo para elegir una nueva.
5. **Project Settings → API**: copia la *Project URL* y la clave *anon / publishable* en `config.js`.

### 1b. Notas y sesiones (migración 002)
En **SQL Editor → New query**, pega `supabase/migration-002-notes-seances.sql` y pulsa **Run**. Activa las notas (visibles o privadas) y el registro de sesiones.

### 1c. Entrenamientos (migración 003)
En **SQL Editor → New query**, pega `supabase/migration-003-entrainements.sql` y pulsa **Run**. Activa los entrenamientos (series o circuitos), los planes por semanas y el registro de tiempos.

### 1d. Circuitos minuteur (migración 004)
En **SQL Editor → New query**, pega `supabase/migration-004-circuit-timer.sql` y pulsa **Run**. Añade el color por línea y las líneas de descanso.

### 1e. Entrenamientos por cliente (migración 005)
En **SQL Editor → New query**, pega `supabase/migration-005-entrainements-par-client.sql` y pulsa **Run**. Cada cliente tiene sus propios entrenamientos; la biblioteca guarda modelos que se copian.

### 1f. Calendario y cargas (migración 006)
En **SQL Editor → New query**, pega `supabase/migration-006-calendrier-charges.sql` y pulsa **Run**. Añade la hora de las sesiones y las series (peso × repeticiones) por ejercicio.

### 1g. Repertorio de ejercicios y notas por ejercicio

En **SQL Editor → New query**, pega `supabase/migration-007-repertoire-notes.sql` y pulsa **Run**. Crea tu repertorio privado de ejercicios (Biblioteca → Répertoire, solo tú lo ves) y las notas por ejercicio en cada sesión (pública para el cliente o privada).

### 1h. Fichas de clientes sin cuenta

En **SQL Editor → New query**, pega `supabase/migration-008-fiches-sans-compte.sql` y pulsa **Run**. Permite crear la ficha de un cliente desde el panel (por ejemplo después de un masaje), escribir notas y sesiones, y enviarle la invitación después. Cuando crea su cuenta con ese correo, todo su historial se une automáticamente a su cuenta.

### 1i. Modificar correo y teléfono de los clientes

Después de la 1h, pega `supabase/migration-009-modifier-courriel.sql` y pulsa **Run**. Permite cambiar el correo y el teléfono de cualquier cliente desde Infos. Si el cliente ya tiene cuenta, su correo de conexión también cambia (mantiene su contraseña).

### 1j. Entrenamientos Posturo · Rehab

Pega `supabase/migration-010-posturo-rehab.sql` y pulsa **Run**. Activa el tercer tipo de entrenamiento (Posturo · Rehab) con lado (cada lado, izquierdo, derecho, alterno), tempo, mantenimiento y dolor antes / después de la sesión.

### 1k. Videos de los clientes

Pega `supabase/migration-011-videos-clients.sql` y pulsa **Run**. Crea el espacio privado « client-videos » (50 MB máx. por archivo) y la pestaña Vidéos del perfil: subes videos desde la galería del teléfono, el cliente ve solo los suyos marcados como visibles.

### 1l. Recordatorios (notificaciones push)

1. Pega `supabase/migration-012-rappels.sql` y pulsa **Run**.
2. En el panel: perfil de un cliente → **Rappels** → **Configurer les notifications** y sigue los 5 pasos (claves, función `notify`, secretos, programación cada 15 min, prueba).
3. El código de la función está en `supabase/functions/notify/index.ts` (generado por `sh tools/build-notify.sh` a partir de `webpush.js`, `core.js` y `handler.js`).

### 2. Publicar (GitHub Pages)
1. Sube estos archivos a un repositorio (p. ej. `FunctionACool/fbm-portal`).
2. **Settings → Pages**: Source = *Deploy from a branch*, rama `main`, carpeta `/ (root)`.
3. En **Squarespace → Dominios → DNS**, añade un registro **CNAME**: host `app` → `functionacool.github.io`.
4. Espera a que GitHub valide el dominio y activa **Enforce HTTPS**.

### 3. Primer uso
1. Abre `https://app.functionalbodymethod.com`, entra con tu correo y el código recibido, acepta la política.
2. Ve a **Panneau coach** → **Bibliothèque** → añade ejercicios y sube los videos (máx. 50 MB cada uno; exporta en 720p).
3. **Clients → + Nouveau client**: nombre y correo. Envía al cliente el enlace del portal.
4. Cuando el cliente se conecte por primera vez, aparece en tu lista: asígnale ejercicios y escribe su próxima cita.

## Publicar un cambio
Después de modificar archivos, ejecuta `sh tools/nouvelle-version.sh` antes de subirlos: así los teléfonos cargan la versión nueva.

## Antes de abrirlo a todos los clientes
- **Correos:** el servicio de correo incluido en Supabase solo envía unos pocos correos por hora y es para pruebas. Configura un SMTP propio (Authentication → SMTP Settings), p. ej. con Resend o el correo de tu dominio, para que los códigos lleguen siempre y desde tu dirección.
- **Política de privacidad:** completa en `privacy.html` los campos entre corchetes: `[COURRIEL DE CONTACT]`, `[DURÉE]`, `[DATE]`.
- **Plan gratuito:** 1 GB para videos y pausa del proyecto tras 1 semana sin actividad. Con clientes activos no debería pausarse; si se pausa, se reactiva desde el panel de Supabase.
- **Borrar un cliente (Loi 25):** botón « Supprimer ce client » en el panel, y luego borrar su cuenta en Supabase → Authentication → Users.
