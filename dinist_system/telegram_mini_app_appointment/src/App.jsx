import { useEffect, useState } from 'react'
import BottomNavigation from './components/layout/BottomNavigation'
import BrandBar from './components/layout/BrandBar'
import { ErrorState, LoadingState } from './components/common/PatientStates'
import { telegram } from './api/patientApi'
import { usePatientQuery } from './hooks/usePatientApi'
import useLanguage from './i18n/useLanguage'
import BillingPage from './pages/BillingPage'
import BookingsPage from './pages/BookingsPage'
import CarePlanPage from './pages/CarePlanPage'
import ProfilePage from './pages/ProfilePage'
import LoginPage from './pages/LoginPage'
import './App.css'

const navigation = [
  { label: 'Bookings', icon: 'calendar' },
  { label: 'Appointments', icon: 'tooth' },
  { label: 'Billing', icon: 'wallet' },
  { label: 'Profile', icon: 'user' },
]
const pages = { Bookings: BookingsPage, Appointments: CarePlanPage, Billing: BillingPage, Profile: ProfilePage }

export default function App() {
  const { t } = useLanguage()
  const [page, setPage] = useState('Bookings')
  const profile = usePatientQuery(telegram?.initData ? '/profile' : null)
  const Page = pages[page]

  useEffect(() => {
    telegram?.ready?.()
    telegram?.expand?.()
  }, [])

  function navigate(nextPage) {
    if (nextPage === 'Profile') profile.refresh()
    setPage(nextPage)
    window.scrollTo(0, 0)
  }

  return (
    <div className="app-shell">
      <BrandBar />
      <main className="portal-main">
        {!telegram?.initData && <p className="portal-state portal-error" role="alert">{t('telegramRequired')}</p>}
        {profile.loading && <LoadingState />}
        {profile.error?.status === 403
          ? <LoginPage onLogin={profile.refresh} />
          : <ErrorState error={profile.error} retry={profile.refresh} />}
        {profile.data && <Page profile={profile.data.data} />}
      </main>
      {profile.data && <BottomNavigation items={navigation} activeItem={page} onNavigate={navigate} />}
    </div>
  )
}
