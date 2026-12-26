import { useState } from 'react'
import Icon from '../components/common/Icon'
import useLanguage from '../i18n/useLanguage'

const groups=[['Personal Information','user'],['Contact & Address','clipboard'],['Notifications','calendar'],['Privacy & Security','card']]

export default function ProfilePage({ onLogout }) {
  const {t}=useLanguage()
  const [showLogoutConfirm,setShowLogoutConfirm]=useState(false)

  return <><main className="patient-dashboard profile-page">
    <header className="profile-hero">
      <p className="profile-eyebrow">{t('Profile')}</p>
      <div className="profile-avatar"><Icon name="user" size={34}/></div>
      <h1>Suy Koemhong</h1>
      <p>{t('Patient ID')}: PT-000125</p>
      <span className="profile-active"><i aria-hidden="true"/>{t('Active Patient')}</span>
    </header>
    <section className="profile-sheet" aria-label={t('Profile')}>
      <div className="profile-menu">{groups.map(([label,icon])=><button type="button" key={label}><span className="info-icon"><Icon name={icon} size={20}/></span><strong>{t(label)}</strong><Icon name="chevron" size={17}/></button>)}</div>
      <div className="profile-clinic"><span className="info-icon"><Icon name="tooth" size={20}/></span><div><small>{t('Your clinic')}</small><strong>DentalCare Central</strong><p>123 Monivong Blvd, Phnom Penh</p><a href="tel:+855235550188">+855 23 555 0188</a></div></div>
      <button className="profile-signout" type="button" onClick={()=>setShowLogoutConfirm(true)}><span className="info-icon"><Icon name="logout" size={20}/></span><strong>{t('Sign Out')}</strong><Icon name="chevron" size={17}/></button>
      <p className="version-copy">DentalCare Patient • Version 1.0.0</p>
    </section>
  </main>{showLogoutConfirm&&<div className="dialog-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)setShowLogoutConfirm(false)}}><section className="logout-dialog" role="alertdialog" aria-modal="true" aria-labelledby="logout-title" aria-describedby="logout-description"><span className="dialog-icon"><Icon name="user" size={27}/></span><h2 id="logout-title">{t('Sign out?')}</h2><p id="logout-description">You will need your 6-digit access code to sign in again.</p><div className="dialog-actions"><button type="button" className="dialog-cancel" onClick={()=>setShowLogoutConfirm(false)} autoFocus>{t('Cancel')}</button><button type="button" className="dialog-confirm" onClick={onLogout}>{t('Sign Out')}</button></div></section></div>}</>
}
