# Guía de Deploy en Railway — GastoFácil

Esta guía explica cómo desplegar GastoFácil en Railway con independencia total de Manus. Al finalizar tendrás:

- **Backend propio** en Railway (Node.js + Express + tRPC)
- **Base de datos propia** PostgreSQL en Railway
- **Login con Google** via Firebase Authentication (sin Manus)
- **App móvil** apuntando a tu propio servidor

---

## Resumen de la arquitectura

```
iPhone (Expo Go / APK)
    │
    ├── Firebase SDK ──→ Google Sign-In ──→ Firebase ID Token
    │
    ├── EXPO_PUBLIC_API_BASE_URL ──→ Railway Server
    │       POST /api/auth/firebase (idToken)
    │       ← session JWT
    │
    └── Railway Server
            ├── Firebase Admin SDK (verifica ID tokens)
            ├── PostgreSQL (Railway)
            └── /uploads/ (archivos locales)
```

---

## Credenciales ya configuradas

Tu proyecto Firebase **GastoFacil** (`gastofacil-bd071`) ya está creado con:

- Google Sign-In habilitado en Firebase Authentication
- App web registrada con ID `1:1008028683172:web:68495abd85643ec3578f31`
- Firebase Admin SDK descargado

---

## Paso 1 — Obtener el Web Client ID de Firebase

Para que Google Sign-In funcione en la app móvil nativa (iOS/Android), necesitas el **Web Client ID** de Firebase.

1. Ve a [console.firebase.google.com](https://console.firebase.google.com/project/gastofacil-bd071/authentication/providers)
2. Haz clic en **"Google"** en la lista de proveedores
3. Copia el **"ID de cliente web (OAuth 2.0)"** — se ve como: `1008028683172-xxxx.apps.googleusercontent.com`

Este valor va en la variable `EXPO_PUBLIC_FIREBASE_WEB_CLIENT_ID`.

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

### 3.3 Obtener el dominio de Railway

1. En tu servicio de Railway → **"Settings"** → **"Networking"**
2. Haz clic en **"Generate Domain"**
3. Copia el dominio (ej. `gastofacil-production.up.railway.app`)

### 3.4 Configurar variables de entorno del servidor

En Railway, ve a tu servicio → **"Variables"** y agrega:

| Variable | Valor | Descripción |
|---|---|---|
| `DATABASE_URL` | *(automático desde PostgreSQL)* | Conexión a la base de datos |
| `JWT_SECRET` | *(genera uno aleatorio)* | Clave para firmar tokens JWT |
| `FIREBASE_PROJECT_ID` | `gastofacil-bd071` | ID del proyecto Firebase |
| `FIREBASE_CLIENT_EMAIL` | `firebase-adminsdk-fbsvc@gastofacil-bd071.iam.gserviceaccount.com` | Email del service account |
| `FIREBASE_PRIVATE_KEY` | *(ver abajo)* | Clave privada del Admin SDK |
| `RAILWAY_PUBLIC_DOMAIN` | `gastofacil-production.up.railway.app` | Dominio público de Railway |
| `NODE_ENV` | `production` | Modo producción |
| `PORT` | `3000` | Puerto del servidor |

**Generar JWT_SECRET aleatorio:**
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

**FIREBASE_PRIVATE_KEY** — Copia exactamente este valor (incluyendo los `\n`):
```
-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCyRwlq6RUwhinO\nJ/QghT6Fq0AD+FRqz8tr+lT6yLumTgyV9pJ25GSy0WdgeaCr1BwTkPlKNMbxDhV3\nOuj8vmGjjO4V1j+RYI2Ef134lnLcKjA78iDoeLjWyaqpKL3v9jwQeVMqaT48Gwgo\nkgNFCpPymGVc4Yep0G5sWVOvHQkvzCS2MbvGe6lJcrUlvEW5LVBmUwaVsvIFD4SP\n/PsyWq58DmCuOoCZjNGZcXSv0bEVLtPiDoXWT4Pvxg4ZkhQR77l33OzlNzOqSJwo\nvVW9TzdtHJru6eyIwltqL/UIUf74LIPiRrJlBWyr9S754OEjUIZt3RF9SoiQi4a+\nDk8cVzpNAgMBAAECggEAO0rF9pErs3ZDjCWcm35FQ4anpUpfpSCUCsb4oWnGgzKd\nG/kkUDd4yEI97Ae3qL5EUjuatZPlAIILIJrupzSYW6FBA/E8NhkTKBiGQ+mhrNi5\nLw7B5B9WdlUfFeCPfzH5Ww9G2imjgbEJ3xhkzv8MIpiNybzWdmN0fkOdQfXZutPP\n06O8PrNFuP4JzPd+dZeLvtd2WSpdfzsFND8M/Ezl+o8dLd1D5G03ntfcKiFVvWrr\ntv0YRrMEyYaZ+WigmAzGKTnipEMWbVMr+9Klve3lRlKejxx1bu9HL/RLkoLDFAXH\n+fZLI0RwximMMgzMx6nEy6M0/drBTBp5Y3tBRbM/7wKBgQDao3Hm4+wIfKmASkoS\nfZKMbTFs6DRXI3rQZxUHlS8WxLDEO65gJfXKGva39fdJLL8ZbuI5ETPovLzyagzT\nnEvM5Wls2N1AfotD2yO90jSVFk9nN7//fqFTOkubyA/rzemzQEjs66L9kCn1Og7Z\nqgUGFwLzpsm6hmjqxiaBZy+xlwKBgQDQvfYfzSBPU946AeDPQKGgYxqfHTjnAVtW\nBryiIPxf24cG7w0K9LaX6nIUv8FI6/JBP5XZYLDBl9+l9Z6P75cbmt2tNMBhuMRA\n1K8A+f6+RCDVbgQDNaLLlIL7c6l9FASB+sBBeKlJB7HCGg6usZmTpK4lyd5Vm6QQ\nEvteJHGnuwKBgH4LeCDaCTsjUzyol2dtiUz3rmTQwUvzIlx+8Pq8ILeJkTawCWlY\nuQhY3x9S58sBxvHMoRKxPjHQjUVbqiVcl756C3s60uLZkUP/U+2c/79raz9gPon2\n4N5wXyJiBfu1bCNwzhn4BrETqXy8ic8mW1sVbRg2cVndHyMqNQypBi/lAoGBAJk0\n44GBx5YRo0iF+l+DO12Bf5eLFimOeGASf76rYTBl6pvvNm51H9MuUt7hwtZnvp2f\nMreiXPkqJA8l0GQqYIj1SICI+C6BMyG2OGAKHKu/Sy37GlzUsBClhuFRifNwjsJr\nrVIgYndke1ZQU7hqR6LyupKnsFS68FaP6Ai3zOdjAoGARFWnsxWMr5sIL86Bkw6T\nHxVmqhVAdWBieiKHfggd06C9VaLOxiuOp8ZuT5vc3FYWrOtuCqYMtThJqgNB/hq0\nrhQ7HV2TxTjwZx5uUkez8yXrnGBV/ntxfiClDMDMKMgWqRdhaSgJ9AQUyWrxJcfJ\n3DQlaO5P40Qmw/HS+GD1Y10=\n-----END PRIVATE KEY-----
```

> **Importante**: En Railway, la clave privada debe tener `\n` literales (no saltos de línea reales). El servidor los convierte automáticamente.

---

## Paso 4 — Configurar variables de entorno de la app móvil

Estas variables van en el archivo `.env.local` del proyecto (para desarrollo) o en las variables de entorno de Expo/EAS (para producción).

### Variables para desarrollo local (`.env.local`)

```env
# URL del servidor (Railway en producción, localhost en desarrollo)
EXPO_PUBLIC_API_BASE_URL=https://gastofacil-production.up.railway.app

# Firebase Web Config (del firebaseConfig de la consola)
EXPO_PUBLIC_FIREBASE_API_KEY=AIzaSyCrUcaGjp11r1hip3t-jFBqvmR1uOaPVY4
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=gastofacil-bd071.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=gastofacil-bd071
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=gastofacil-bd071.firebasestorage.app
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1008028683172
EXPO_PUBLIC_FIREBASE_APP_ID=1:1008028683172:web:68495abd85643ec3578f31

# Web Client ID de Firebase (para Google Sign-In nativo en iOS/Android)
# Obtenerlo de: Firebase Console → Authentication → Google → Web Client ID
EXPO_PUBLIC_FIREBASE_WEB_CLIENT_ID=1008028683172-XXXX.apps.googleusercontent.com
```

---

## Paso 5 — Configurar Google Sign-In para iOS/Android (nativo)

Para que el Google Sign-In funcione en la app nativa (no web), necesitas configurar las plataformas en Firebase.

### 5.1 Agregar app iOS en Firebase

1. Ve a [Firebase Console → Configuración del proyecto](https://console.firebase.google.com/project/gastofacil-bd071/settings/general)
2. Haz clic en el ícono de iOS (🍎)
3. Bundle ID: copia el valor de `ios.bundleIdentifier` en `app.config.ts`
4. Descarga el archivo `GoogleService-Info.plist`
5. Colócalo en la raíz del proyecto

### 5.2 Agregar app Android en Firebase

1. En la misma página, haz clic en el ícono de Android
2. Package name: copia el valor de `android.package` en `app.config.ts`
3. Descarga el archivo `google-services.json`
4. Colócalo en la raíz del proyecto

### 5.3 Actualizar app.config.ts para los plugins

Agrega los plugins de Google Sign-In en `app.config.ts`:

```typescript
plugins: [
  "@react-native-google-signin/google-signin",
  // ... otros plugins existentes
]
```

---

## Paso 6 — Verificar el deploy

### 6.1 Verificar que el servidor funciona

```bash
curl https://gastofacil-production.up.railway.app/api/health
# Debe responder: {"ok":true,"timestamp":...}
```

### 6.2 Probar el login

1. Abre la app en Expo Go
2. Toca **"Activar nube"**
3. Se abrirá el diálogo de Google Sign-In
4. Inicia sesión con tu cuenta de Google
5. La app debería mostrar **"En la nube"** ✅

---

## Variables de entorno completas de referencia

### Servidor (Railway Variables)

```env
# Base de datos (Railway la genera automáticamente)
DATABASE_URL=postgresql://user:password@host:5432/railway

# Seguridad
JWT_SECRET=tu-clave-secreta-de-64-bytes-en-hex

# Firebase Admin SDK
FIREBASE_PROJECT_ID=gastofacil-bd071
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-fbsvc@gastofacil-bd071.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----

# Railway
RAILWAY_PUBLIC_DOMAIN=gastofacil-production.up.railway.app
NODE_ENV=production
PORT=3000
```

### App móvil (`.env.local` o EAS Secrets)

```env
EXPO_PUBLIC_API_BASE_URL=https://gastofacil-production.up.railway.app
EXPO_PUBLIC_FIREBASE_API_KEY=AIzaSyCrUcaGjp11r1hip3t-jFBqvmR1uOaPVY4
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=gastofacil-bd071.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=gastofacil-bd071
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=gastofacil-bd071.firebasestorage.app
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1008028683172
EXPO_PUBLIC_FIREBASE_APP_ID=1:1008028683172:web:68495abd85643ec3578f31
EXPO_PUBLIC_FIREBASE_WEB_CLIENT_ID=1008028683172-XXXX.apps.googleusercontent.com
```

---

## Solución de problemas

| Problema | Solución |
|---|---|
| `Firebase Admin SDK requires FIREBASE_PROJECT_ID...` | Verifica las 3 variables de Firebase en Railway Variables |
| `Invalid Firebase ID token` | Verifica que `FIREBASE_PRIVATE_KEY` tenga `\n` literales, no saltos de línea |
| `Error: DATABASE_URL is required` | Verifica que PostgreSQL esté conectado en Railway |
| `JWT_SECRET is not configured` | Agrega la variable en Railway Variables |
| La app no conecta al servidor | Verifica `EXPO_PUBLIC_API_BASE_URL` en la app |
| Google Sign-In falla en iOS/Android | Verifica `EXPO_PUBLIC_FIREBASE_WEB_CLIENT_ID` y que la app esté registrada en Firebase |
| Google Sign-In falla en web | Verifica que el dominio de Railway esté en los dominios autorizados de Firebase Auth |

---

## Publicar la app móvil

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
