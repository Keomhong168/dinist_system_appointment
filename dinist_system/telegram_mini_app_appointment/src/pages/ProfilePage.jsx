import { usePatientMutation } from '../hooks/usePatientApi'
import { MutationState } from '../components/common/PatientStates'
import useLanguage from '../i18n/useLanguage'

export default function ProfilePage({ profile }) {
  const { t, language } = useLanguage()
  const mutation = usePatientMutation()
  function save(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    mutation.submit('/profile', 'PATCH', fields)
  }
  return <>
    <h1>{t('profile')}</h1>
    <section className="portal-card">
      <h2>{language === 'km' && profile.khmer_name ? profile.khmer_name : [profile.first_name, profile.last_name].join(' ')}</h2>
      <form className="portal-form" onSubmit={save} aria-busy={mutation.loading}>
        <fieldset disabled={mutation.loading}>
          <label>{t('phone')}<input name="phone" type="tel" autoComplete="tel" defaultValue={profile.phone} maxLength={30} required /></label>
          <label>{t('email')}<input name="email" type="email" autoComplete="email" defaultValue={profile.email ?? ''} maxLength={255} /></label>
          <label>{t('address')}<textarea name="address" autoComplete="street-address" defaultValue={profile.address ?? ''} maxLength={1000} /></label>
          <MutationState mutation={mutation} success="saved" />
          <button className="portal-primary" disabled={mutation.loading}>{t(mutation.loading ? 'saving' : 'save')}</button>
        </fieldset>
      </form>
    </section>
  </>
}
