import { useEffect } from 'react'
import i18n from 'i18next'
import { initReactI18next, useTranslation } from 'react-i18next'
import { LanguageContext } from './language-context'
import km from './km.json'
import en from './en.json'

const preference = 'dinist-patient-language'

function preferredLanguage() {
  const requested = new URLSearchParams(location.search).get('lang')
  if (['en', 'km'].includes(requested)) return requested
  try {
    return localStorage.getItem(preference) === 'en' ? 'en' : 'km'
  } catch {
    return 'km'
  }
}

i18n.use(initReactI18next).init({
  lng: preferredLanguage(),
  fallbackLng: 'km',
  resources: { km: { translation: km }, en: { translation: en } },
  interpolation: { escapeValue: false },
  initAsync: false,
})

export function LanguageProvider({ children }) {
  const { t, i18n: translations } = useTranslation()
  const language = translations.resolvedLanguage ?? 'km'
  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dataset.language = language
    document.title = t('clinic')
    try {
      localStorage.setItem(preference, language)
    } catch {
      // Some WebViews disable local storage.
    }
  }, [language, t])
  return (
    <LanguageContext.Provider value={{
      language, t, toggleLanguage: () => translations.changeLanguage(language === 'km' ? 'en' : 'km'),
    }}>
      {children}
    </LanguageContext.Provider>
  )
}
