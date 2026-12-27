import Icon from '../components/common/Icon'
import { useState } from 'react'
import { usePatientMutation, usePatientQuery } from '../hooks/usePatientApi'
import { ErrorState, LoadingState, MutationState, Pagination } from '../components/common/PatientStates'
import { clinicDate, clinicTime } from '../i18n/format'
import useLanguage from '../i18n/useLanguage'

function BookingForm({ options, appointment, onSaved }) {
  const { t, language } = useLanguage()
  const [service, setService] = useState(appointment?.service_id ?? '')
  const [doctor, setDoctor] = useState(appointment?.doctor_id ?? '')
  const [date, setDate] = useState('')
  const mutation = usePatientMutation()
  const params = { service_id: service, doctor_id: doctor, appointment_date: date, ...(appointment && { appointment_id: appointment.id }) }
  const path = service && doctor && date ? '/availability?' + new URLSearchParams(params) : null
  const availability = usePatientQuery(path)
  const slots = availability.data?.data ?? []

  function send(event) {
    event.preventDefault()
    const time = new FormData(event.currentTarget).get('slot')
    const slot = slots.find(candidate => candidate.start_time === time)
    if (!slot) return
    const body = appointment
      ? { type: 'reschedule', requested_date: date, requested_start_time: slot.start_time, requested_end_time: slot.end_time }
      : { ...params, start_time: slot.start_time }
    mutation.submit(appointment ? '/appointments/' + appointment.id + '/requests' : '/appointments', 'POST', body, onSaved)
  }

  return (
    <form className="portal-form" onSubmit={send} aria-busy={mutation.loading}>
      <fieldset disabled={mutation.loading}>
        {!appointment && <>
          <label>{t('service')}<select required value={service} onChange={event => setService(event.target.value)}>
            <option value="">{t('pick')}</option>
            {options.services.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <label>{t('dentist')}<select required value={doctor} onChange={event => setDoctor(event.target.value)}>
            <option value="">{t('pick')}</option>
            {options.doctors.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
        </>}
        <label>{t('date')}<input type="date" required min={options.today} value={date} onChange={event => setDate(event.target.value)} /></label>
        {availability.loading && <LoadingState />}
        <ErrorState error={availability.error} retry={availability.refresh} />
        {availability.data && !slots.length && <p role="status">{t('noSlots')}</p>}
        {slots.length > 0 && <label>{t('slot')}<select key={path} name="slot" required defaultValue="">
          <option value="">{t('pick')}</option>
          {slots.map(slot => <option key={slot.start_time} value={slot.start_time}>
            {clinicTime(slot.start_time, language)} – {clinicTime(slot.end_time, language)}
          </option>)}
        </select></label>}
        <MutationState mutation={mutation} validation="bookingUnavailable" />
        {mutation.error && <button type="button" onClick={availability.refresh}>{t('refresh')}</button>}
        <button className="portal-primary" disabled={!slots.length || mutation.loading}>{t(mutation.loading ? 'saving' : appointment ? 'sendRequest' : 'book')}</button>
      </fieldset>
    </form>
  )
}

export function Appointment({ appointment, onReschedule, onUpdate }) {
  const { t, language } = useLanguage()
  const mutation = usePatientMutation()
  const canChange = appointment.status === 'confirmed' && !appointment.request_type
  function cancel() {
    if (window.confirm(t('confirmCancel'))) {
      mutation.submit('/appointments/' + appointment.id + '/requests', 'POST', { type: 'cancellation' }, onUpdate)
    }
  }
  return (
    <article className="portal-card">
      <h3>{appointment.service}</h3>
      {appointment.doctor_name && <p>{appointment.doctor_name}</p>}
      <div className="portal-visit-time">
        <span><Icon name="calendar" size={16} />{clinicDate(appointment.appointment_date, language)}</span>
        <span><Icon name="clock" size={16} />{clinicTime(appointment.start_time, language)} – {clinicTime(appointment.end_time, language)}</span>
      </div>
      <p className="portal-status" data-status={appointment.status}>{t('status.' + appointment.status)}</p>
      {appointment.request_type && <p>{t('requestPending')}</p>}
      {canChange && <div className="portal-actions">
        {appointment.service_id && <button disabled={mutation.loading} onClick={() => onReschedule(appointment)}>{t('reschedule')}</button>}
        <button className="cancel-request" disabled={mutation.loading} onClick={cancel}>{t(mutation.loading ? 'saving' : 'cancelVisit')}</button>
      </div>}
      <MutationState mutation={mutation} />
    </article>
  )
}

export default function BookingsPage({ initialForm = null }) {
  const { t } = useLanguage()
  const [page, setPage] = useState(1)
  const [form, setForm] = useState(initialForm)
  const [notice, setNotice] = useState('')
  const appointments = usePatientQuery('/appointments?page=' + page)
  const options = usePatientQuery(form ? '/options' : null)
  function showForm(value) {
    setNotice('')
    setForm(value)
  }
  function updated(text) {
    setNotice(text)
    setForm(null)
    setPage(1)
    appointments.refresh()
  }

  return (
    <>
      <div className="portal-heading">
        <h1>{t(form?.appointment ? 'reschedule' : form ? 'book' : 'myBookings')}</h1>
        {!form && <button type="button" className="portal-refresh" aria-label={t('refresh')} title={t('refresh')}
          disabled={appointments.loading} onClick={appointments.refresh}><Icon name="refresh" size={18} /></button>}
        <button type="button" onClick={() => showForm(form ? null : {})}>{t(form ? 'back' : 'book')}</button>
      </div>
      {notice && <p className="portal-state" role="status">{t(notice)}</p>}
      {form ? <div className="portal-card">
        {options.loading && <LoadingState />}
        <ErrorState error={options.error} retry={options.refresh} />
        {options.data && (form.appointment || (options.data.services.length && options.data.doctors.length)
          ? <BookingForm options={options.data} appointment={form.appointment} onSaved={() => updated(form.appointment ? 'requestSent' : 'booked')} />
          : <p role="status">{t('noOptions')}</p>)}
      </div> : <>
        {appointments.loading && <LoadingState />}
        <ErrorState error={appointments.error} retry={appointments.refresh} />
        {appointments.data && <>
          {!appointments.data.data.length && <p className="portal-state" role="status">{t('noBookings')}</p>}
          {appointments.data.data.map(appointment => <Appointment key={appointment.id} appointment={appointment}
            onReschedule={item => showForm({ appointment: item })} onUpdate={() => updated('requestSent')} />)}
          <Pagination page={page} result={appointments.data} setPage={setPage} />
        </>}
      </>}
    </>
  )
}
