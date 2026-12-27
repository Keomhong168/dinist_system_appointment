import Icon from '../common/Icon'
import useLanguage from '../../i18n/useLanguage'
export default function QuickServices({ services, onSelect }) {
  const {t}=useLanguage()
  return <section className="quick-services" aria-labelledby="quick-services-title"><h2 id="quick-services-title">{t('Quick Services')}</h2><div className="service-grid">{services.map((service)=><button className="service-card" type="button" key={service.label} onClick={()=>onSelect(service.label)}><span className={`service-icon ${service.tone}`}><Icon name={service.icon} size={36}/></span><strong>{t(service.label)}</strong></button>)}</div></section>
}
