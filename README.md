# KaiGram 📸

Una red social sencilla estilo Instagram: registro e inicio de sesión, perfiles,
feed de fotos, publicaciones con pie de foto, me gusta, comentarios, seguir a
otros usuarios, buscador y página de perfil con rejilla de fotos.

- **Frontend:** Vite + React (JavaScript), diseño responsive para móvil, tablet y PC.
- **Backend:** Supabase (Auth + Postgres + Storage).
- **Despliegue:** Vercel.
- **Modo demo:** si no configuras Supabase, la app funciona sola con datos de
  ejemplo guardados en el navegador (localStorage). Perfecto para probarla ya.

---

## 1. Probarla en local (sin cuentas, modo demo)

Necesitas [Node.js](https://nodejs.org) instalado.

```bash
cd social-app
npm install
npm run dev
```

Abre la dirección que muestra la terminal (normalmente `http://localhost:5173`).

En modo demo puedes entrar con **daniel@demo.local / demo1234** o registrarte
con cualquier email y contraseña. Todo lo que hagas se guarda en ese navegador.

---

## 2. Conectar Supabase (base de datos real)

1. Entra en [supabase.com](https://supabase.com) y crea una cuenta (gratis).
2. Pulsa **New project**, ponle un nombre (p. ej. `kaigram`), elige una
   contraseña para la base de datos y una región cercana (p. ej. West EU).
   Espera a que el proyecto termine de crearse (1-2 minutos).
3. En el menú lateral, entra en **SQL Editor** → **New query**.
4. Copia **todo** el contenido del archivo `supabase/schema.sql` de este
   proyecto, pégalo en el editor y pulsa **Run**. Debe decir que se ejecutó
   sin errores. Esto crea las tablas (`profiles`, `posts`, `likes`,
   `comments`, `follows`), las políticas de seguridad (RLS) y el bucket de
   imágenes `post-images`.
5. (Opcional, recomendado para probar rápido) En **Authentication → Sign In /
   Providers → Email**, desactiva **Confirm email** si no quieres tener que
   confirmar cada registro por correo.
6. Ve a **Settings → API** (o **Project Settings → API**) y copia:
   - **Project URL** → será `VITE_SUPABASE_URL`
   - **anon public** key → será `VITE_SUPABASE_ANON_KEY`
     (es la clave pública, pensada para usarse en el navegador; la seguridad
     la ponen las políticas RLS. Nunca uses la `service_role` en el frontend.)

Para usar Supabase en local, crea un archivo `.env` en la raíz del proyecto
(copia `.env.example`) con esos dos valores y reinicia `npm run dev`.
La app detecta las variables y pasa automáticamente de modo demo a Supabase.

---

## 3. Desplegar en Vercel

### Opción A: desde la web de Vercel (la más fácil)

1. Sube este proyecto a un repositorio de GitHub (o usa la opción B).
2. Entra en [vercel.com](https://vercel.com), crea tu cuenta y pulsa
   **Add New → Project**.
3. Importa el repositorio. Vercel detecta Vite automáticamente:
   - Build command: `npm run build`
   - Output directory: `dist`
4. Antes de desplegar, abre **Environment Variables** y añade:
   - `VITE_SUPABASE_URL` = la Project URL de Supabase
   - `VITE_SUPABASE_ANON_KEY` = la clave anon public
5. Pulsa **Deploy**. En un minuto tendrás una URL pública tipo
   `https://kaigram.vercel.app` que funciona en PC, tablet y móvil.

### Opción B: con la CLI de Vercel (sin GitHub)

```bash
npm install -g vercel
cd social-app
vercel          # primera vez: inicia sesión y acepta los valores por defecto
vercel env add VITE_SUPABASE_URL production
vercel env add VITE_SUPABASE_ANON_KEY production
vercel --prod   # despliegue final
```

> El archivo `vercel.json` ya incluye la reescritura necesaria para que la
> app de una sola página (SPA) funcione al recargar en cualquier ruta.

**Importante tras desplegar:** en Supabase ve a **Authentication → URL
Configuration** y añade tu dominio de producción de Vercel
(p. ej. `https://kaigram.vercel.app`) como **Site URL** y en
**Redirect URLs** (`https://kaigram.vercel.app/**`). Sin esto, los enlaces
de confirmación de email y recuperación de contraseña apuntarán a localhost.

Si despliegas **sin** variables de entorno, la web funcionará en modo demo
(cada visitante verá sus propios datos de ejemplo en su navegador). Con las
variables de Supabase, todos comparten la misma base de datos real.

---

## Estructura del proyecto

```
social-app/
├── index.html
├── package.json
├── vite.config.js
├── vercel.json          # reescritura SPA para Vercel
├── .env.example         # plantilla de variables de entorno
├── supabase/
│   └── schema.sql       # tablas + RLS + bucket (pegar en SQL Editor)
└── src/
    ├── main.jsx
    ├── App.jsx          # interfaz completa (feed, perfil, buscar, crear…)
    ├── store.js         # capa de datos: Supabase o modo demo local
    └── styles.css       # diseño responsive estilo Instagram
```

## Notas

- Las fotos se pueden subir desde el dispositivo (se reducen a 1080px antes
  de subir) o pegar por URL. Con Supabase se guardan en el bucket público
  `post-images`; en modo demo se guardan en el navegador.
- Doble toque/clic en una foto = me gusta.
- Seguridad: lectura pública de perfiles y publicaciones; cada usuario solo
  puede publicar, comentar, dar me gusta y seguir como sí mismo, y solo
  puede borrar lo suyo (políticas RLS en `schema.sql`).
