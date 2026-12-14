# Qrew 🍑

Tu gente, tus planes, tus momentos. Red social web completa: feed mixto con
fotos, textos e hilos, actividades, reseñas de libros/películas/series/juegos y
eventos a los que apuntarse; historias de 24 horas y destacadas; mensajes
privados y grupos en tiempo real; notificaciones; explorar y buscador;
cuentas públicas o privadas; registro con confirmación por correo.

- **Diseño:** blanco limpio en modo claro, grafito suave en oscuro, melocotón
  pastel de acento y tema automático según el dispositivo (con ajuste manual).
  Logo minimalista: una Q de anillo abierto con la cola como punto de
  notificación.
- **PWA:** instalable en la pantalla de inicio de iOS y Android, responsive
  para móvil, tablet y PC.
- **Frontend:** Vite + React, iconos Lucide.
- **Backend:** Supabase (Auth + Postgres + Storage + Realtime), con seguridad
  por filas en todas las tablas: el contenido de una cuenta privada solo lo
  ven sus seguidores aprobados y los mensajes solo sus participantes.
- **Despliegue:** Vercel — https://joinqrew.vercel.app
- **Modo demo:** sin variables de Supabase funciona con datos de ejemplo en
  localStorage (`daniel@demo.local` / `demo1234`).

## Desarrollo

```bash
npm install
npm run dev
```

Variables de entorno (`.env`):

```bash
VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=tu-clave-anon-publica
```

## Base de datos

En Supabase → SQL Editor, ejecuta en orden:

1. `supabase/schema.sql` — esquema inicial.
2. `supabase/schema-v2.sql` — migración de Qrew (idempotente): tipos de
   publicación, privacidad, historias, destacadas, mensajes, eventos,
   notificaciones por triggers y tiempo real.

En Authentication → URL Configuration pon como Site URL
`https://joinqrew.vercel.app` y añade las Redirect URLs de tus dominios.
Activa «Confirm email» en Authentication → Providers → Email para exigir
confirmación al registrarse (ojo: el SMTP gratuito de Supabase limita los
correos por hora; para crecer, configura un SMTP propio).

## Estructura

- `src/App.jsx` — interfaz completa (feed, explorar, mensajes, perfil…).
- `src/store.js` — capa de datos unificada (Supabase o demo local).
- `src/styles.css` — sistema de diseño con variables para claro/oscuro.
- `public/` — logo, iconos PWA, manifest y service worker.
