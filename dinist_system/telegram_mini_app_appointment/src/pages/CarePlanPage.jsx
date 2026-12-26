import { useState } from 'react'
import { usePatientQuery } from '../hooks/usePatientApi'
import { ErrorState, LoadingState, Pagination } from '../components/common/PatientStates'
import { clinicDate } from '../i18n/format'
import useLanguage from '../i18n/useLanguage'

export default function CarePlanPage() {
  const { t, language } = useLanguage()
  const [page, setPage] = useState(1)
  const history = usePatientQuery('/treatments?page=' + page)
  return <>
    <h1>{t('treatmentHistory')}</h1>
    {history.loading && <LoadingState />}
    <ErrorState error={history.error} retry={history.refresh} />
    {history.data && <>
      {!history.data.data.length && <p className="portal-state" role="status">{t('noTreatments')}</p>}
      {history.data.data.map(record => <article className="portal-card" key={record.id}>
        <h2>{record.service}</h2><p>{record.doctor_name}</p><p>{clinicDate(record.performed_on, language)}</p>
      </article>)}
      <Pagination page={page} result={history.data} setPage={setPage} />
    </>}
  </>
}
