import { errorKey } from '../../api/patientApi'
import useLanguage from '../../i18n/useLanguage'

export function LoadingState() {
  const { t } = useLanguage()
  return <p className="portal-state" role="status"><span className="portal-spinner" aria-hidden="true" />{t('load')}</p>
}

export function ErrorState({ error, retry, message }) {
  const { t } = useLanguage()
  if (!error) return null
  return (
    <div className="portal-state portal-error" role="alert">
      <span>{t(message ?? errorKey(error))}</span>
      {retry && <button type="button" onClick={retry}>{t('retry')}</button>}
    </div>
  )
}

export function MutationState({ mutation, success, validation }) {
  const { t } = useLanguage()
  return <>
    <ErrorState error={mutation.error} message={mutation.error?.status === 422 ? validation : undefined} />
    {mutation.success && success && <p className="portal-state" role="status">{t(success)}</p>}
  </>
}

export function Pagination({ page, result, setPage }) {
  const { t } = useLanguage()
  const lastPage = result?.meta?.last_page ?? result?.last_page ?? 1
  if (lastPage <= 1) return null
  return (
    <div className="portal-actions">
      <button disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('previous')}</button>
      <button disabled={page >= lastPage} onClick={() => setPage(page + 1)}>{t('next')}</button>
    </div>
  )
}
