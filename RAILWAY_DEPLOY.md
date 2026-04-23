# Guía de Deploy en Railway — GastoFácil

Esta guía explica cómo desplegar GastoFácil en Railway con independencia total de Manus. Al finalizar tendrás:

- **Backend propio** en Railway (Node.js + Express + tRPC)
- **Base de datos propia** PostgreSQL en Railway
- **Login con Google** directamente (sin Manus)
- **App móvil** apuntando a tu propio servidor

---

## Paso 1 — Crear credenciales de Google OAuth

Necesitas crear un proyecto en Google Cloud Console para obtener el `Client ID` y `Client Secret`.

### 1.1 Crear proyecto en Google Cloud Console

1. Ve a [console.cloud.google.com](https://console.cloud.google.com)
2. Haz clic en **"Nuevo proyecto"** → ponle nombre (ej. `GastoFacil`)
3. Selecciona el proyecto recién creado

### 1.2 Habilitar Google+ API

1. Ve a **APIs y servicios → Biblioteca**
2. Busca **"Google+ API"** o **"Google Identity"** → habilítala

### 1.3 Crear credenciales OAuth 2.0

1. Ve a **APIs y servicios → Credenciales**
2. Haz clic en **"Crear credenciales" → "ID de cliente de OAuth 2.0"**
3. Tipo de aplicación: **"Aplicación web"**
4. Nombre: `GastoFácil Railway`
5. En **"Orígenes autorizados de JavaScript"** agrega:
   - `https://TU-DOMINIO.up.railway.app` *(lo obtienes en el Paso 3)*
6. En **"URIs de redireccionamiento autorizados"** agrega:
   - `https://TU-DOMINIO.up.railway.app/api/oauth/callback`
7. Haz clic en **"Crear"**
8. Copia el **Client ID** y **Client Secret** — los necesitarás en el Paso 3

### 1.4 Configurar pantalla de consentimiento OAuth

1. Ve a **APIs y servicios → Pantalla de consentimiento de OAuth**
2. Tipo de usuario: **Externo** → Crear
3. Nombre de la app: `GastoFácil`
4. Correo de soporte: tu correo
5. Guarda y continúa (puedes omitir los campos opcionales)
6. En **"Usuarios de prueba"** agrega tu correo de Google (mientras la app esté en modo prueba)

---

## Paso 2 — Subir el código a GitHub

Railway se conecta a un repositorio de GitHub para hacer el deploy automático.

### 2.1 Crear repositorio en GitHub

1. Ve a [github.com/new](https://github.com/new)
2. Nombre: `gastofacil` (o el que prefieras)
3. Visibilidad: **Privado** (recomendado)
4. **No** inicialices con README

### 2.2 Subir el código

Desde la carpeta del proyecto en tu computadora (después de descargar el ZIP desde Manus):

```bash
cd gastofacil
git init
git add .
git commit -m "Initial commit - GastoFácil"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/gastofacil.git
git push -u origin main
```

---

## Paso 3 — Crear proyecto en Railway

### 3.1 Crear proyecto

1. Ve a [railway.app](https://railway.app) → **"New Project"**
2. Selecciona **"Deploy from GitHub repo"**
3. Conecta tu cuenta de GitHub si no lo has hecho
4. Selecciona el repositorio `gastofacil`
5. Railway detectará automáticamente el `nixpacks.toml` y configurará el build

### 3.2 Agregar PostgreSQL

1. En tu proyecto de Railway, haz clic en **"New"** → **"Database"** → **"Add PostgreSQL"**
2. Railway creará la base de datos y la variable `DATABASE_URL` automáticamente

### 3.3 Configurar variables de entorno

En Railway, ve a tu servicio → **"Variables"** y agrega:

| Variable | Valor | Descripción |
|---|---|---|
| `DATABASE_URL` | *(automático desde PostgreSQL)* | Conexión a la base de datos |
| `JWT_SECRET` | *(genera uno aleatorio)* | Clave para firmar tokens JWT |
| `GOOGLE_CLIENT_ID` | *(del Paso 1.3)* | Client ID de Google OAuth |
| `GOOGLE_CLIENT_SECRET` | *(del Paso 1.3)* | Client Secret de Google OAuth |
| `RAILWAY_PUBLIC_DOMAIN` | `TU-DOMINIO.up.railway.app` | Dominio público de Railway |
| `OWNER_OPEN_ID` | *(tu Google sub)* | Tu ID de Google (ver nota abajo) |
| `NODE_ENV` | `production` | Modo producción |
| `PORT` | `3000` | Puerto del servidor |

**Generar JWT_SECRET aleatorio:**
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

**Obtener tu Google sub (OWNER_OPEN_ID):**
Después del primer login, el servidor lo mostrará en los logs. También puedes obtenerlo desde [myaccount.google.com](https://myaccount.google.com) → tu perfil.

### 3.4 Obtener el dominio de Railway

1. En tu servicio de Railway → **"Settings"** → **"Networking"**
2. Haz clic en **"Generate Domain"**
3. Copia el dominio (ej. `gastofacil-production.up.railway.app`)
4. Actualiza la variable `RAILWAY_PUBLIC_DOMAIN` con ese dominio
5. Vuelve al Paso 1.3 y agrega ese dominio en Google Cloud Console

---

## Paso 4 — Configurar la app móvil para Railway

Una vez que el servidor esté desplegado en Railway, necesitas actualizar la app móvil para que apunte al nuevo servidor.

### 4.1 Actualizar EXPO_PUBLIC_API_BASE_URL

En el archivo `.env.local` del proyecto (o en Manus Secrets):

```
EXPO_PUBLIC_API_BASE_URL=https://TU-DOMINIO.up.railway.app
```

### 4.2 Publicar la app móvil

Para que la app móvil funcione de forma permanente (sin depender del sandbox de Manus):

**Opción A — Expo Go (desarrollo):**
La app ya funciona en Expo Go escaneando el QR. Solo necesitas que el servidor de Railway esté activo.

**Opción B — APK para Android (producción):**
1. Instala EAS CLI: `npm install -g eas-cli`
2. Inicia sesión: `eas login`
3. Configura: `eas build:configure`
4. Genera APK: `eas build --platform android --profile preview`
5. Descarga el APK e instálalo en tu Android

**Opción C — App Store / Play Store:**
Requiere cuentas de desarrollador de Apple ($99/año) o Google ($25 único). Consulta la [documentación de EAS](https://docs.expo.dev/build/introduction/).

---

## Paso 5 — Verificar el deploy

### 5.1 Verificar que el servidor funciona

```bash
curl https://TU-DOMINIO.up.railway.app/api/health
# Debe responder: {"ok":true,"timestamp":...}
```

### 5.2 Probar el login

1. Abre la app en Expo Go
2. Toca **"Activar nube"**
3. Se abrirá el navegador con el login de Google
4. Inicia sesión con tu cuenta de Google
5. La app debería mostrar **"En la nube"** ✅

---

## Variables de entorno de referencia

```env
# Base de datos (Railway la genera automáticamente)
DATABASE_URL=postgresql://user:password@host:5432/railway

# Seguridad
JWT_SECRET=tu-clave-secreta-de-64-bytes-en-hex

# Google OAuth
GOOGLE_CLIENT_ID=362133815767-xxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxx

# Railway
RAILWAY_PUBLIC_DOMAIN=gastofacil-production.up.railway.app
NODE_ENV=production
PORT=3000

# Opcional: tu Google sub para rol de admin
OWNER_OPEN_ID=123456789012345678901
```

---

## Solución de problemas

| Problema | Solución |
|---|---|
| `Error: DATABASE_URL is required` | Verifica que PostgreSQL esté conectado en Railway |
| `Google OAuth: redirect_uri_mismatch` | Agrega la URL de Railway en Google Cloud Console |
| `JWT_SECRET is not configured` | Agrega la variable en Railway Variables |
| La app no conecta al servidor | Verifica `EXPO_PUBLIC_API_BASE_URL` en la app |
| Login falla en producción | Verifica que el dominio de Railway esté en Google Cloud Console |

---

## Arquitectura final

```
iPhone (Expo Go / APK)
    │
    ├── EXPO_PUBLIC_API_BASE_URL ──→ Railway Server
    │                                    │
    │                                    ├── PostgreSQL (Railway)
    │                                    ├── Google OAuth (Google Cloud)
    │                                    └── /uploads/ (archivos locales)
    │
    └── Login: Google OAuth via Railway
```

Con esta configuración, GastoFácil funciona completamente independiente de Manus.
