import { useEffect, useRef, useState } from 'react'
import BottomNavigation from './components/layout/BottomNavigation'
import BrandBar from './components/layout/BrandBar'
import { ErrorState, LoadingState } from './components/common/PatientStates'
import { telegram } from './api/patientApi'
import { usePatientQuery } from './hooks/usePatientApi'
import PatientHomePage from './pages/PatientHomePage'
import VisitDialog from './components/patient/VisitDialog'
import BillingPage from './pages/BillingPage'
import BookingsPage from './pages/BookingsPage'
import CarePlanPage from './pages/CarePlanPage'
import ProfilePage from './pages/ProfilePage'
import LoginPage from './pages/LoginPage'
import './App.css'

const navigation = [
  { label: 'Home', icon: 'home' },
  { label: 'Bookings', icon: 'calendar' },
  { label: 'Appointments', icon: 'clipboard' },
  { label: 'Billing', icon: 'card' },
  { label: 'Profile', icon: 'user' },
]
const pages = { Home: PatientHomePage, Bookings: BookingsPage, Appointments: CarePlanPage, Billing: BillingPage, Profile: ProfilePage }

export default function App() {
  const [page, setPage] = useState('Home')
  const [dialog, setDialog] = useState(null)
  const [initialForm, setInitialForm] = useState(null)
  const [preview, setPreview] = useState(false)
  const authenticated = Boolean(telegram?.initData || preview)
  const profile = usePatientQuery(authenticated ? '/profile' : null)
  const content = useRef(null)
  const Page = pages[page]

  useEffect(() => {
    telegram?.ready?.()
    telegram?.expand?.()
  }, [])

  function navigate(nextPage, form = null) {
    setDialog(null)
    setInitialForm(form)
    if (nextPage === 'Profile' || (nextPage === 'Home' && page === 'Profile')) profile.refresh()
    setPage(nextPage)
    content.current?.scrollTo(0, 0)
  }

  if (!authenticated || profile.error?.status === 403 || profile.error?.status === 419) {
    return <LoginPage onLogin={() => {
      if (!telegram?.initData) setPreview(true)
      profile.refresh()
    }} />
  }

  return (
    <div className="app-shell">
      <BrandBar onOpen={profile.data ? setDialog : null} />
      <main ref={content} className={page === 'Home' && profile.data ? 'patient-dashboard home-dashboard' : 'portal-main'}>
        {profile.loading && <LoadingState />}
        <ErrorState error={profile.error} retry={profile.refresh} />
        {profile.data && <Page key={page === 'Bookings' ? initialForm?.appointment?.id ?? page : page} profile={profile.data.data} onNavigate={navigate} onOpen={setDialog} initialForm={initialForm} />}
      </main>
      {dialog && <VisitDialog mode={dialog} onClose={() => setDialog(null)} onNavigate={navigate} />}
      {profile.data && <BottomNavigation items={navigation} activeItem={page} onNavigate={navigate} />}
    </div>
  )
}
