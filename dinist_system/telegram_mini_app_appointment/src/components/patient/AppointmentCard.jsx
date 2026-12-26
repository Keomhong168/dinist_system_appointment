import Icon from '../common/Icon'
import useLanguage from '../../i18n/useLanguage'
export default function AppointmentCard({ appointment, onViewDetails, onReschedule }) {
  const {t}=useLanguage()
  return <section className="card appointment-card" aria-labelledby="next-appointment"><div className="card-topline"><span className="status-pill"><i/> {t(appointment.status)}</span><span className="days-away">{t(appointment.daysAway)}</span></div><div className="appointment-title-row"><div><h2 id="next-appointment">{t(appointment.treatment)}</h2><p>{appointment.doctor} ({appointment.room})</p></div><div className="tooth-badge"><Icon name="tooth" size={29}/></div></div><div className="schedule-strip"><span><Icon name="calendar" size={21}/> {appointment.date}</span><span><Icon name="clock" size={21}/> {appointment.time}</span></div><div className="appointment-actions"><button className="primary-button" type="button" onClick={onViewDetails}>{t('View Details')} <Icon name="arrow" size={20}/></button><button className="secondary-button" type="button" onClick={onReschedule}>{t('Reschedule')}</button></div></section>
}
