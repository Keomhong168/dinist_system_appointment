import { useEffect, useRef } from 'react'
import useLanguage from '../i18n/useLanguage'
import { mountAccessCode } from '../accessCode'
import { loginSettings, patientApi, telegram } from '../api/patientApi'

export default function LoginPage({ onLogin }) {
  const { language, t, toggleLanguage } = useLanguage()
  const settings = useRef(null)
  const container = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    settings.current = loginSettings(language, controller.signal)
    settings.current.then(({ demoToken, contact }) => {
      if (controller.signal.aborted) return
      const tip = container.current.querySelector('.code-tip')
      tip.hidden = Boolean(demoToken)
      tip.querySelector('a')?.remove()
      if (contact) {
        const link = document.createElement('a')
        link.href = contact
        link.textContent = t(contact.startsWith('tel:') ? 'callClinic' : 'openTelegram')
        tip.append(' ', link)
      }
    }).catch(() => { /* Keep the translated help text if contact details are unavailable. */ })
    return () => controller.abort()
  }, [language, t])

  // Reuse the login controls across language changes.
  const update = useRef(null)
  useEffect(() => {
    const labels = t('codeScreen', { returnObjects: true })
    const activate = async code => {
      if (!telegram?.initData) await settings.current
      await patientApi('/activate', { method: 'POST', body: { code }, language })
      onLogin()
    }
    const change = next => {
      if (next !== language) toggleLanguage()
    }
    if (update.current) update.current(labels, language, activate, change)
    else update.current = mountAccessCode(container.current, labels, activate, change, language)
  }, [language, t, toggleLanguage, onLogin])

  return <main ref={container} />
}
