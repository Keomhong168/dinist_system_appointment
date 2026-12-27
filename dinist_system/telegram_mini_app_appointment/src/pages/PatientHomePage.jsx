import Icon from '../components/common/Icon'
import { ErrorState, LoadingState } from '../components/common/PatientStates'
import QuickServices from '../components/patient/QuickServices'
import { usePatientQuery } from '../hooks/usePatientApi'
import { clinicDate, clinicTime, currency } from '../i18n/format'
import useLanguage from '../i18n/useLanguage'

const services = [
  { icon: 'clipboard', label: 'book', tone: 'green' },
  { icon: 'kit', label: 'Appointments', tone: 'blue' },
  { icon: 'wallet', label: 'Billing', tone: 'amber' },
]

function State({ query }) {
  return query.loading ? <LoadingState /> : <ErrorState error={query.error} retry={query.refresh} />
}

export default function PatientHomePage({ profile, onNavigate, onOpen }) {
  const { language, t } = useLanguage()
  const visits = usePatientQuery('/appointments?upcoming=1')
  const history = usePatientQuery('/treatments')
  const bills = usePatientQuery('/invoices')
  const visit = visits.data?.data[0]
  const record = history.data?.data[0]
  const invoice = bills.data?.data[0]
  const name = language === 'km' && profile.khmer_name
    ? profile.khmer_name : [profile.first_name, profile.last_name].join(' ')
  const book = () => onNavigate('Bookings', {})

  return <>
    <header className="patient-header">
      <span className="avatar"><Icon name="user" size={26} /></span>
      <div className="patient-copy">
        <h1><button className="patient-name-link" onClick={() => onNavigate('Profile')}>{name}</button></h1>
        <span className="patient-id">{t('patientId')} {profile.id}</span>
      </div>
    </header>
    <section className="card appointment-card" aria-label={t('nextVisit')}>
      <State query={visits} />
      {visits.data && (visit ? <>
        <div className="card-topline">
          <span className="status-pill"><i />{t('status.' + visit.status)}</span>
          <span className="days-away">{t('nextVisit')}</span>
        </div>
        <div className="appointment-title-row">
          <div><h2>{visit.service}</h2><p>{visit.doctor_name}</p></div>
          <div className="tooth-badge"><Icon name="tooth" size={29} /></div>
        </div>
        <div className="schedule-strip">
          <span><Icon name="calendar" size={21} />{clinicDate(visit.appointment_date, language)}</span>
          <span><Icon name="clock" size={21} />{clinicTime(visit.start_time, language)}</span>
        </div>
        <div className="appointment-actions">
          <button className="primary-button" onClick={() => onOpen(visit)}>{t('details')} <Icon name="arrow" size={20} /></button>
          {visit.status === 'confirmed' && visit.service_id && !visit.request_type &&
            <button className="secondary-button" onClick={() => onNavigate('Bookings', { appointment: visit })}>{t('reschedule')}</button>}
        </div>
      </> : <>
        <div className="appointment-title-row">
          <div><h2>{t('nextVisit')}</h2><p>{t('noUpcoming')}</p></div>
          <div className="tooth-badge"><Icon name="tooth" size={29} /></div>
        </div>
        <button className="primary-button" onClick={book}>{t('book')} <Icon name="arrow" size={20} /></button>
      </>)}
    </section>
    <QuickServices services={services} onSelect={key => key === 'book' ? book() : onNavigate(key)} />
    <section className="card treatment-card">
      <div className="treatment-heading">
        <h2>{t('treatmentHistory')}</h2>
        <button className="text-button" onClick={() => onNavigate('Appointments')}>{t('view')} <Icon name="chevron" size={17} /></button>
      </div>
      <State query={history} />
      {history.data && (record ? <>
        <strong>{record.service}</strong>
        <div className="next-session"><span>{record.doctor_name}</span><strong>{clinicDate(record.performed_on, language)}</strong></div>
      </> : <p>{t('noTreatments')}</p>)}
    </section>
    <section className="card billing-card">
      <div className="billing-heading">
        <h2>{t('billingOverview')}</h2>
        <button className="text-button" onClick={() => onNavigate('Billing')}>{t('view')} <Icon name="chevron" size={17} /></button>
      </div>
      <State query={bills} />
      {bills.data && (invoice ? <>
        {bills.data.balances.map(row => <div className="billing-total" key={row.currency}>
          <p>{t('balance')}</p><strong>{currency(row.balance_cents, row.currency, language)}</strong>
        </div>)}
        <div className="billing-total"><p>{t('lastInvoice')}</p>
          <strong>{currency(invoice.amount_cents - invoice.discount_cents, invoice.currency, language)}</strong>
        </div>
      </> : <p>{t('noInvoices')}</p>)}
    </section>
  </>
}
