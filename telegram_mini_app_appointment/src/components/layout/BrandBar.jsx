import Icon from '../common/Icon'
import useLanguage from '../../i18n/useLanguage'

export default function BrandBar({ notificationCount=0, onOpenNotifications, onOpenSchedule }) {
  const {language,t,toggleLanguage}=useLanguage()
  return <header className="brand-bar"><div className="brand-bar-inner"><span className="brand-mark"><Icon name="tooth" size={23}/></span><div className="brand-copy"><strong>DentalCare</strong><small>{t('Central Clinic')}</small></div><div className="brand-actions"><button className="language-button" type="button" onClick={toggleLanguage} aria-label={`Current language: ${language==='km'?'Khmer':'English'}. Switch language`} title={language==='km'?'Khmer':'English'}><span aria-hidden="true">{language==='km'?'🇰🇭':'🇺🇸'}</span></button><button className="brand-schedule-button" type="button" onClick={onOpenSchedule} aria-label="Open appointment calendar"><Icon name="calendar" size={21}/></button><button className="notification-button" type="button" onClick={onOpenNotifications} aria-label={`Open notifications${notificationCount?`, ${notificationCount} unread`:''}`}><Icon name="bell" size={21}/>{notificationCount>0&&<span>{notificationCount}</span>}</button></div></div></header>
}
