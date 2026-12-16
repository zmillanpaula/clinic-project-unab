import cors from 'cors'

// Orígenes que pueden llamar a la API desde OTRO dominio (navegador o app híbrida).
// Se definen en la variable de entorno CORS_ORIGINS, separados por coma.
// Ej: CORS_ORIGINS=https://clinic-project-unab.onrender.com,capacitor://localhost,http://localhost
const DEFAULT_ORIGINS = ['http://localhost:5173']

export function allowedOrigins(value = process.env.CORS_ORIGINS) {
  const origins = (value ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean)
  return origins.length > 0 ? origins : DEFAULT_ORIGINS
}

export function corsMiddleware() {
  const whitelist = allowedOrigins()

  return cors({
    // Sin Origin (mismo dominio, curl, health checks) → se permite.
    // Origin en la lista blanca → se permite. Cualquier otro → sin cabeceras CORS:
    // el navegador bloquea la respuesta.
    origin(origin, callback) {
      callback(null, !origin || whitelist.includes(origin))
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false, // la sesión viaja en el token Bearer, no en cookies
    maxAge: 600, // el navegador recuerda el permiso 10 minutos
  })
}
