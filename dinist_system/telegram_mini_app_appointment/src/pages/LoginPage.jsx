import useLanguage from '../i18n/useLanguage'
import { usePatientMutation } from '../hooks/usePatientApi'
import { MutationState } from '../components/common/PatientStates'

export default function LoginPage({ onLogin }) {
  const { t } = useLanguage()
  const mutation = usePatientMutation()

  function activate(event) {
    event.preventDefault()
    const code = new FormData(event.currentTarget).get('code')
    mutation.submit('/activate', 'POST', { code }, onLogin)
  }

  return (
    <section className="portal-card">
      <h1>{t('activate')}</h1>
      <p>{t('accessHelp')}</p>
      <form className="portal-form" onSubmit={activate} aria-busy={mutation.loading}>
        <label>{t('accessCode')}<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required /></label>
        <MutationState mutation={mutation} validation="invalidCode" />
        <button className="portal-primary" disabled={mutation.loading}>{t(mutation.loading ? 'saving' : 'activate')}</button>
      </form>
    </section>
  )
}
