import { clinicDate } from '../../i18n/format'
import useLanguage from '../../i18n/useLanguage'
import Icon from '../common/Icon'

export default function Calendar({ date, dates, select }) {
  const { language, t } = useLanguage()
  // Calendar dates are already in clinic time. UTC keeps device offsets out of date arithmetic.
  const [year, month] = date.split('-').map(Number)
  const first = new Date(Date.UTC(year, month - 1, 1))
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const dayKey = (offset, day = 1) => new Date(Date.UTC(year, month - 1 + offset, day)).toISOString().slice(0, 10)
  const khmer = language === 'km'
  const monthTitle = khmer ? t('months.' + (month - 1)) + ' ' + year.toLocaleString(language, { useGrouping: false })
    : first.toLocaleDateString(language, { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const weekday = new Intl.DateTimeFormat(language, { weekday: 'short', timeZone: 'UTC' })

  return <>
    <div className="calendar-month">
      <button aria-label={t('prevMonth')} onClick={() => select(dayKey(-1))}><Icon name="chevron" size={18} /></button>
      <strong>{monthTitle}</strong>
      <button aria-label={t('nextMonth')} onClick={() => select(dayKey(1))}><Icon name="chevron" size={18} /></button>
    </div>
    <div className="calendar-weekdays">{Array.from({ length: 7 }, (_, i) =>
      <span key={i}>{khmer ? t('weekdays.' + i) : weekday.format(Date.UTC(2023, 0, 1 + i))}</span>)}</div>
    <div className="calendar-grid">
      {Array.from({ length: first.getUTCDay() }, (_, i) => <span key={i} />)}
      {Array.from({ length: count }, (_, i) => {
        const key = dayKey(0, i + 1)
        const booked = dates.includes(key)
        return <button key={key} className={key === date ? 'selected' : ''} aria-pressed={key === date}
          aria-label={[clinicDate(key, language), booked && t('myBookings')].filter(Boolean).join(', ')}
          onClick={() => select(key)}>{(i + 1).toLocaleString(language)}{booked && <i />}</button>
      })}
    </div>
  </>
}
