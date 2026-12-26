import useLanguage from '../../i18n/useLanguage'
export default function BillingOverview({ billing }) {
  const {t}=useLanguage()
  return <section className="card billing-card" aria-labelledby="billing-title"><div className="billing-heading"><h2 id="billing-title">{t('Billing Overview')}</h2><span>{t('Remaining:')} {billing.remaining}</span></div><div className="billing-total"><p>{t('Latest invoice')}</p><strong>{billing.latestInvoice}</strong></div></section>
}
