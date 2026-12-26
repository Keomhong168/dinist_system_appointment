import Icon from '../common/Icon'
import useLanguage from '../../i18n/useLanguage'

export default function PageHeader({ title, subtitle, onBack }) {
  const {t}=useLanguage()
  return <header className="page-header">{onBack&&<button type="button" className="back-button" onClick={onBack} aria-label="Go back"><Icon name="chevron" size={22}/></button>}<div><h1>{t(title)}</h1>{subtitle&&<p>{t(subtitle)}</p>}</div></header>
}
