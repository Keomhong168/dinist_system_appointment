import { useState } from 'react'
import BottomNavigation from './components/layout/BottomNavigation'
import BrandBar from './components/layout/BrandBar'
import NotificationCenter from './components/patient/NotificationCenter'
import ScheduleCalendarModal from './components/patient/ScheduleCalendarModal'
import AppointmentDetailPage from './pages/AppointmentDetailPage'
import BillingPage from './pages/BillingPage'
import BookingsPage from './pages/BookingsPage'
import CarePlanPage from './pages/CarePlanPage'
import PatientHomePage from './pages/PatientHomePage'
import ProfilePage from './pages/ProfilePage'
import LoginPage from './pages/LoginPage'
import { navigationItems } from './data/patientDashboard'
import './App.css'

const pages = { Bookings: BookingsPage, Appointments: CarePlanPage, Billing: BillingPage, Profile: ProfilePage }
const assignedAppointment={id:6,day:'27',month:'OCT',fullDate:'Tuesday, October 27, 2026',title:'Tooth Extraction Consultation',doctor:'Dr. Lina Phan',room:'Room 302',time:'11:00 AM',duration:'30 min',status:'Pending',assignedBy:'Malis Chenda',assignedRole:'Receptionist',cancelReason:''}

export default function App() {
  const [isAuthenticated,setIsAuthenticated]=useState(false)
  const [currentPage,setCurrentPage]=useState('Home')
  const [showDetail,setShowDetail]=useState(false)
  const [showNotifications,setShowNotifications]=useState(false)
  const [showSchedule,setShowSchedule]=useState(false)
  const [appointmentRequest,setAppointmentRequest]=useState(assignedAppointment)
  const [dashboardNotice,setDashboardNotice]=useState('')
  const navigate=(page)=>{setCurrentPage(page);setShowDetail(false);window.scrollTo({top:0,behavior:'smooth'})}
  const logout=()=>{setIsAuthenticated(false);setCurrentPage('Home');setShowDetail(false);window.scrollTo({top:0})}
  const resolveAppointment=(status,cancelReason)=>{setAppointmentRequest(current=>({...current,status,cancelReason}));setShowNotifications(false);setCurrentPage('Home');setShowDetail(false);setDashboardNotice(status==='Confirmed'?'Appointment confirmed successfully. The clinic has been notified.':'Appointment cancelled successfully. Your reason was sent to the clinic.');window.scrollTo({top:0,behavior:'smooth'})}

  if(!isAuthenticated) return <div className="app-shell"><LoginPage onLogin={()=>setIsAuthenticated(true)}/></div>
  if(showDetail) return <div className="app-shell"><BrandBar notificationCount={appointmentRequest.status==='Pending'?1:0} onOpenNotifications={()=>setShowNotifications(true)} onOpenSchedule={()=>setShowSchedule(true)}/><AppointmentDetailPage onBack={()=>setShowDetail(false)}/>{showSchedule&&<ScheduleCalendarModal onClose={()=>setShowSchedule(false)}/>}</div>
  const Page=pages[currentPage]
  return <div className="app-shell"><BrandBar notificationCount={appointmentRequest.status==='Pending'?1:0} onOpenNotifications={()=>setShowNotifications(true)} onOpenSchedule={()=>setShowSchedule(true)}/>{currentPage==='Home'?<PatientHomePage onNavigate={navigate} onDetail={()=>setShowDetail(true)} onOpenSchedule={()=>setShowSchedule(true)} dashboardNotice={dashboardNotice} onDismissNotice={()=>setDashboardNotice('')}/>:<Page onDetail={()=>setShowDetail(true)} onLogout={logout} assignedAppointment={appointmentRequest}/>}<BottomNavigation items={navigationItems} activeItem={currentPage} onNavigate={navigate}/>{showNotifications&&<NotificationCenter appointment={appointmentRequest} onClose={()=>setShowNotifications(false)} onResolve={resolveAppointment}/>} {showSchedule&&<ScheduleCalendarModal onClose={()=>setShowSchedule(false)}/>}</div>
}
