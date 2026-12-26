import { useState } from 'react'
import { usePatientQuery } from '../hooks/usePatientApi'
import { ErrorState, LoadingState, Pagination } from '../components/common/PatientStates'
import { clinicDate, currency } from '../i18n/format'
import useLanguage from '../i18n/useLanguage'

export default function BillingPage() {
  const { t, language } = useLanguage()
  const [page, setPage] = useState(1)
  const invoices = usePatientQuery('/invoices?page=' + page)
  return <>
    <h1>{t('invoices')}</h1>
    {invoices.loading && <LoadingState />}
    <ErrorState error={invoices.error} retry={invoices.refresh} />
    {invoices.data && <>
      {!invoices.data.data.length && <p className="portal-state" role="status">{t('noInvoices')}</p>}
      {invoices.data.balances.map(balance => <div className="portal-card portal-balance" key={balance.currency}>
        <p>{t('balance')}</p><strong>{currency(balance.balance_cents, balance.currency, language)}</strong>
      </div>)}
      {invoices.data.data.map(invoice => <article className="portal-card" key={invoice.id}>
        <h2>{invoice.description}</h2>
        <dl className="portal-details">
          <dt>{t('total')}</dt><dd>{currency(invoice.amount_cents - invoice.discount_cents, invoice.currency, language)}</dd>
          <dt>{t('paid')}</dt><dd>{currency(invoice.paid_cents, invoice.currency, language)}</dd>
          <dt>{t('balance')}</dt><dd>{currency(invoice.balance_cents, invoice.currency, language)}</dd>
          <dt>{t('due')}</dt><dd>{clinicDate(invoice.due_on, language)}</dd>
        </dl>
      </article>)}
      <Pagination page={page} result={invoices.data} setPage={setPage} />
    </>}
  </>
}
