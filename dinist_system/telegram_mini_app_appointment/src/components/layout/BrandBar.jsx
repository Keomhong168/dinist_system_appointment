import Icon from '../common/Icon'
import useLanguage from '../../i18n/useLanguage'

export default function BrandBar() {
  const { language, t, toggleLanguage } = useLanguage()
  return (
    <header className="brand-bar">
      <div className="brand-bar-inner">
        <span className="brand-mark" aria-hidden="true"><Icon name="tooth" size={23} /></span>
        <div className="brand-copy"><strong>{t('clinic')}</strong></div>
        <div className="brand-actions">
          <button className="language-button" type="button" onClick={toggleLanguage} aria-label={t('language')}>
            <span lang={language === 'km' ? 'en' : 'km'}>{t(language === 'km' ? 'english' : 'khmer')}</span>
          </button>
        </div>
      </div>
    </header>
  )
}
