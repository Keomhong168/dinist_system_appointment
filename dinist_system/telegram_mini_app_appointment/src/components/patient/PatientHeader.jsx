import Icon from '../common/Icon'
import useLanguage from '../../i18n/useLanguage'
export default function PatientHeader({ patient, onOpenProfile }) {
  const {t}=useLanguage()
  return <header className="patient-header"><span className="avatar" aria-hidden="true"><Icon name="user" size={26}/></span><span className="patient-copy"><button className="patient-name-link" type="button" onClick={onOpenProfile} aria-label={`Open ${patient.name}'s profile`}>{patient.name}</button><span className="patient-id">{t('Patient ID')}: {patient.id}</span></span></header>
}
