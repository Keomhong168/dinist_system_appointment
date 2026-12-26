import AppointmentCard from '../components/patient/AppointmentCard'
import BillingOverview from '../components/patient/BillingOverview'
import PatientHeader from '../components/patient/PatientHeader'
import QuickServices from '../components/patient/QuickServices'
import TreatmentProgress from '../components/patient/TreatmentProgress'
import { appointment, billing, patient, services, treatment } from '../data/patientDashboard'

export default function PatientHomePage({ onNavigate, onDetail, onOpenSchedule, dashboardNotice, onDismissNotice }) {
  const handleService=(label)=>onNavigate(label==='Book Visit'?'Bookings':label==='Payments'?'Billing':'Appointments')
  return <main className="patient-dashboard home-dashboard"><PatientHeader patient={patient} onOpenProfile={()=>onNavigate('Profile')}/>{dashboardNotice&&<div className="dashboard-notice" role="status"><span>✓</span><p>{dashboardNotice}</p><button type="button" onClick={onDismissNotice} aria-label="Dismiss message">×</button></div>}<AppointmentCard appointment={appointment} onViewDetails={onDetail} onReschedule={onOpenSchedule}/><QuickServices services={services} onSelect={handleService}/><TreatmentProgress treatment={treatment}/><BillingOverview billing={billing}/></main>
}
