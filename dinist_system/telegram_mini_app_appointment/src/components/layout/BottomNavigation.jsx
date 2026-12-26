import Icon from '../common/Icon'
import useLanguage from '../../i18n/useLanguage'

export default function BottomNavigation({ items, activeItem, onNavigate }) {
  const { t } = useLanguage()
  const activeIndex = Math.max(0, items.findIndex((item) => item.label === activeItem))

  return (
    <nav className="bottom-nav" aria-label={t("patientNavigation")}>
      <div className="bottom-nav-track" style={{ '--nav-count': items.length, '--active-index': activeIndex }}>
        <span className="bottom-nav-indicator" aria-hidden="true" />
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            className={activeItem === item.label ? 'active' : ''}
            onClick={() => onNavigate(item.label)}
            aria-current={activeItem === item.label ? 'page' : undefined}
          >
            <span className="bottom-nav-icon"><Icon name={item.icon} size={21} /></span>
            <span className="bottom-nav-label">{t(item.label)}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}
