import Icon from '../common/Icon'
import useLanguage from '../../i18n/useLanguage'
export default function TreatmentProgress({ treatment }) {
  const {t}=useLanguage()
  return <section className="card treatment-card" aria-labelledby="treatment-title"><div className="treatment-eyebrow"><span>{t('In Progress')}</span><span className="session-pill">{t('Session 3 Upcoming')}</span></div><div className="treatment-heading"><div><h2 id="treatment-title">{t(treatment.name)}</h2><p>{treatment.tooth} <span>•</span> {treatment.doctor}</p></div><button type="button" className="text-button">{t('View')} <Icon name="chevron" size={17}/></button></div><div className="progress-copy"><strong>{treatment.completedSessions} / {treatment.totalSessions} {t('sessions completed')}</strong><strong>{treatment.progress}%</strong></div><div className="progress-track" role="progressbar" aria-label="Treatment progress" aria-valuenow={treatment.progress} aria-valuemin="0" aria-valuemax="100"><span style={{width:`${treatment.progress}%`}}/></div><div className="next-session"><span>{t('Next Session:')}</span><strong>{treatment.nextSession} <i>•</i> {treatment.nextSessionTime}</strong></div></section>
}
