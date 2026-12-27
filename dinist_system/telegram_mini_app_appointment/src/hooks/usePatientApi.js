import { useCallback, useEffect, useState } from 'react'
import { patientApi } from '../api/patientApi'
import useLanguage from '../i18n/useLanguage'

export function usePatientQuery(path) {
  const { language } = useLanguage()
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)
  // Keep forms mounted while the same record refreshes in another language.
  const key = JSON.stringify([path, revision])
  const refresh = useCallback(() => setRevision(value => value + 1), [])

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    patientApi(path, { language, signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) setResult({ key, data })
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ key, error })
      })
    return () => controller.abort()
  }, [path, language, key])

  const current = result?.key === key ? result : null
  return { data: current?.data, error: current?.error, loading: Boolean(path && !current), refresh }
}

export function usePatientMutation() {
  const { language } = useLanguage()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(false)

  async function submit(path, method, body, onSuccess) {
    setLoading(true)
    setError(null)
    setSuccess(false)
    try {
      const data = await patientApi(path, { method, body, language })
      setSuccess(true)
      onSuccess?.(data)
    } catch (failure) {
      setError(failure)
    } finally {
      setLoading(false)
    }
  }

  return { submit, loading, error, success }
}
