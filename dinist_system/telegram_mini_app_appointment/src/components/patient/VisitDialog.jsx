import { useEffect, useRef, useState } from 'react'
import { ErrorState, LoadingState, Pagination } from '../common/PatientStates'
import Calendar from './Calendar'
import { Appointment } from '../../pages/BookingsPage'
import { usePatientQuery } from '../../hooks/usePatientApi'
import useLanguage from '../../i18n/useLanguage'

export default function VisitDialog({ mode, onClose, onNavigate }) {
  const dialog = useRef(null)
  const { t } = useLanguage()
  const [date, setDate] = useState('')
  const [page, setPage] = useState(1)
  const detail = typeof mode === 'object'
  const calendar = mode === 'calendar'
  const filter = calendar ? '&calendar=1' + (date ? '&date=' + date : '') : ''
  const visits = usePatientQuery(detail ? null : '/appointments?page=' + page + filter)
  const rows = detail ? [mode] : visits.data?.data

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  return <dialog ref={dialog} className="schedule-modal portal-main visit-dialog" onCancel={onClose} aria-labelledby="visit-title">
    <div className="schedule-modal-header">
      <h2 id="visit-title">{t(detail ? 'details' : mode)}</h2>
      <button aria-label={t('close')} onClick={onClose}>×</button>
    </div>
    {calendar && (date || visits.data) && <Calendar date={date || visits.data.selected}
      dates={visits.data?.dates ?? []} select={value => {
        setDate(value)
        setPage(1)
      }} />}
    {visits.loading && <LoadingState />}
    <ErrorState error={visits.error} retry={visits.refresh} />
    {rows?.length === 0 && <p>{t(calendar ? 'noDayVisits' : 'noBookings')}</p>}
    {rows?.map(appointment => <Appointment key={appointment.id} appointment={appointment}
      onReschedule={item => onNavigate('Bookings', { appointment: item })}
      onUpdate={() => onNavigate('Bookings')} />)}
    <Pagination page={page} result={visits.data} setPage={setPage} />
  </dialog>
}
