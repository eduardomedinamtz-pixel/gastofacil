# Variables de entorno — GastoFácil

Este archivo documenta todas las variables de entorno necesarias para desplegar GastoFácil.

## Servidor (Railway Variables)

| Variable | Descripción | Ejemplo |
|---|---|---|
| `DATABASE_URL` | Conexión PostgreSQL (Railway la genera automáticamente) | `postgresql://user:pass@host:5432/railway` |
| `JWT_SECRET` | Clave para firmar tokens JWT (64 bytes hex) | `a1b2c3...` |
| `FIREBASE_PROJECT_ID` | ID del proyecto Firebase | `gastofacil-bd071` |
| `FIREBASE_CLIENT_EMAIL` | Email del service account | `firebase-adminsdk-fbsvc@gastofacil-bd071.iam.gserviceaccount.com` |
| `FIREBASE_PRIVATE_KEY` | Clave privada del Admin SDK (con `\n` literales) | `-----BEGIN PRIVATE KEY-----\n...` |
| `RAILWAY_PUBLIC_DOMAIN` | Dominio público de Railway | `gastofacil-production.up.railway.app` |
| `NODE_ENV` | Modo de ejecución | `production` |
| `PORT` | Puerto del servidor | `3000` |

## App Móvil (EXPO_PUBLIC_*)

| Variable | Descripción | Valor |
|---|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | URL del servidor backend | `https://gastofacil-production.up.railway.app` |
| `EXPO_PUBLIC_FIREBASE_API_KEY` | Firebase Web API Key | `AIzaSyCrUcaGjp11r1hip3t-jFBqvmR1uOaPVY4` |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase Auth Domain | `gastofacil-bd071.firebaseapp.com` |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | Firebase Project ID | `gastofacil-bd071` |
| `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` | Firebase Storage Bucket | `gastofacil-bd071.firebasestorage.app` |
| `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase Messaging Sender ID | `1008028683172` |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | Firebase App ID | `1:1008028683172:web:68495abd85643ec3578f31` |
| `EXPO_PUBLIC_FIREBASE_WEB_CLIENT_ID` | Web Client ID para Google Sign-In nativo | `1008028683172-XXXX.apps.googleusercontent.com` |

## Generar JWT_SECRET

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

## Obtener EXPO_PUBLIC_FIREBASE_WEB_CLIENT_ID

1. Ve a [Firebase Console → Authentication → Proveedores de inicio de sesión](https://console.firebase.google.com/project/gastofacil-bd071/authentication/providers)
2. Haz clic en **Google**
3. Copia el **"ID de cliente web (OAuth 2.0)"**
