import Icon from '../common/Icon'
import useLanguage from '../../i18n/useLanguage'

export default function BrandBar({ onOpen }) {
  const { language, t, toggleLanguage } = useLanguage()
  return (
    <header className="brand-bar">
      <div className="brand-bar-inner">
        <span className="brand-mark" aria-hidden="true"><Icon name="tooth" size={23} /></span>
        <div className="brand-copy"><strong>{t('clinic')}</strong></div>
        <div className="brand-actions">
          <button className="language-button" type="button" onClick={toggleLanguage} aria-label={t('language')}>
            <img width="22" alt="" src={language === 'km' ? '/flags_language/khmer.png' : '/flags_language/uk.svg'} />
          </button>
          {onOpen && <>
            <button className="brand-schedule-button" onClick={() => onOpen('calendar')} aria-label={t('calendar')}><Icon name="calendar" size={21} /></button>
            <button className="notification-button" onClick={() => onOpen('updates')} aria-label={t('updates')}><Icon name="bell" size={21} /></button>
          </>}
        </div>
      </div>
    </header>
  )
}
