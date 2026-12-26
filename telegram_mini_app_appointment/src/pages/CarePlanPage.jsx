import { useState } from 'react'
import Icon from '../components/common/Icon'
import PageHeader from '../components/layout/PageHeader'
import useLanguage from '../i18n/useLanguage'

const filters=['All','Pending','Cancelled','Confirmed']
const appointments=[
  {id:1,date:'16',month:'OCT',title:'Dental Cleaning',doctor:'Dr. Sokha Lim',room:'Room 204',time:'10:30 AM',duration:'45 min',status:'Confirmed'},
  {id:2,date:'22',month:'OCT',title:'Root Canal • Session 3',doctor:'Dr. Dara Kim',room:'Room 108',time:'02:00 PM',duration:'60 min',status:'Pending'},
  {id:3,date:'05',month:'NOV',title:'Dental Check-up',doctor:'Dr. Sokha Lim',room:'Room 204',time:'09:00 AM',duration:'30 min',status:'Pending'},
  {id:4,date:'03',month:'OCT',title:'Teeth Whitening',doctor:'Dr. Lina Phan',room:'Room 302',time:'01:30 PM',duration:'60 min',status:'Cancelled'},
  {id:5,date:'28',month:'SEP',title:'Root Canal • Session 2',doctor:'Dr. Dara Kim',room:'Room 108',time:'02:00 PM',duration:'60 min',status:'Confirmed'},
]

export default function CarePlanPage({ onDetail, assignedAppointment }) {
  const {t}=useLanguage()
  const [activeFilter,setActiveFilter]=useState('All')
  const allAppointments=assignedAppointment?[{...assignedAppointment,date:assignedAppointment.day,month:assignedAppointment.month},...appointments]:appointments
  const visibleAppointments=activeFilter==='All'?allAppointments:allAppointments.filter((item)=>item.status===activeFilter)

  return <main className="patient-dashboard subpage"><PageHeader title="Appointments" subtitle="Track all your appointment requests"/><div className="appointment-filters" role="tablist" aria-label="Filter appointments">{filters.map((filter)=><button key={filter} type="button" role="tab" aria-selected={activeFilter===filter} className={activeFilter===filter?'active':''} onClick={()=>setActiveFilter(filter)}>{t(filter)}{filter==='Pending'&&<span>{allAppointments.filter((item)=>item.status==='Pending').length}</span>}</button>)}</div><section className="appointment-list" aria-live="polite">{visibleAppointments.map((item)=><article className="card appointment-list-card" key={item.id}><div className="appointment-list-top"><span className="date-tile"><b>{item.date}</b><small>{item.month}</small></span><div className="appointment-list-copy"><span className={`appointment-status ${item.status.toLowerCase()}`}>{t(item.status)}</span><h2>{t(item.title)}</h2><p>{item.doctor} • {item.room}</p></div></div><div className="appointment-list-meta"><span><Icon name="clock" size={18}/>{item.time}</span><span>{item.duration}</span></div><button type="button" className="appointment-list-action" onClick={onDetail}>{t('View appointment')} <Icon name="chevron" size={17}/></button></article>)}</section></main>
}
