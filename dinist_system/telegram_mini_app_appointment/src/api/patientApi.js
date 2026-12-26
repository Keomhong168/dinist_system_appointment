export const telegram = window.Telegram?.WebApp

export class PatientApiError extends Error {
  constructor(status) {
    super(String(status))
    this.status = status
  }
}

export async function patientApi(path, { method = 'GET', body, signal, language = 'km' } = {}) {
  const initData = telegram?.initData
  if (!initData) throw new PatientApiError(401)
  const response = await fetch('/clinic/telegram' + path, {
    method,
    signal,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      'Accept-Language': language,
      'X-Telegram-Init-Data': initData,
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  })
  if (!response.ok) throw new PatientApiError(response.status)
  return response.json()
}

export function errorKey(error) {
  return ({
    401: 'telegramRequired',
    403: 'activationRequired',
    404: 'recordUnavailable',
    409: 'updateConflict',
    422: 'invalidDetails',
    429: 'slowDown',
    503: 'serviceUnavailable',
  })[error.status] ?? 'loadFailed'
}
