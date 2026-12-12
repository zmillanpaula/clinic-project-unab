import axios from 'axios'

const baseURL = typeof window === 'undefined' ? 'http://localhost' : window.location.origin

export class ApiRequestError extends Error {
  readonly status: number | undefined

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
  }
}

export const axiosInstance = axios.create({
  baseURL,
  timeout: 10_000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Guarda (o borra) el token de sesión: desde aquí, cada pedido lo envía solo
export function setAuthToken(token: string | null) {
  if (token) {
    axiosInstance.defaults.headers.common.Authorization = `Bearer ${token}`
  } else {
    delete axiosInstance.defaults.headers.common.Authorization
  }
}

axiosInstance.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (!axios.isAxiosError(error)) return Promise.reject(error)

    const responseData = error.response?.data as { error?: unknown } | undefined
    if (typeof responseData?.error === 'string') {
      return Promise.reject(new ApiRequestError(responseData.error, error.response?.status))
    }

    if (error.response) {
      return Promise.reject(
        new ApiRequestError(
          `El servicio de acceso respondió con HTTP ${error.response.status} y un cuerpo vacío o no válido.`,
          error.response.status,
        ),
      )
    }

    return Promise.reject(
      new ApiRequestError('No se pudo conectar con el servicio. Inténtalo nuevamente.'),
    )
  },
)