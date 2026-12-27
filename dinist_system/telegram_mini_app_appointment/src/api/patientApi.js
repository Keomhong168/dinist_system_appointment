export const telegram = window.Telegram?.WebApp

let demoToken

export async function loginSettings(language, signal) {
  const response = await fetch('/clinic/mini-app/settings', {
    signal, cache: 'no-store', headers: { Accept: 'application/json', 'Accept-Language': language },
  })
  if (!response.ok) throw new PatientApiError(response.status)
  const settings = await response.json()
  if (!telegram?.initData) demoToken = settings.demoToken
  return settings
}

export class PatientApiError extends Error {
  constructor(status) {
    super(String(status))
    this.status = status
  }
}

export async function patientApi(path, { method = 'GET', body, signal, language = 'km' } = {}) {
  const initData = telegram?.initData
  if (!initData && !demoToken) throw new PatientApiError(401)
  const response = await fetch((initData ? '/clinic/telegram' : '/clinic/demo') + path, {
    method,
    signal,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      'Accept-Language': language,
      ...(initData ? { 'X-Telegram-Init-Data': initData } : { 'X-CSRF-TOKEN': demoToken }),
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
