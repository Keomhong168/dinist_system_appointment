import { useEffect, useState } from 'react'
import Icon from '../common/Icon'

const scheduleEvents={
  16:{title:'Dental Cleaning',doctor:'Dr. Sokha Lim',room:'Room 204',time:'10:30 AM',duration:'45 min',status:'Confirmed'},
  22:{title:'Root Canal • Session 3',doctor:'Dr. Dara Kim',room:'Room 108',time:'02:00 PM',duration:'60 min',status:'Pending'},
}

const calendarDays=[null,null,null,null,1,2,3,...Array.from({length:28},(_,index)=>index+4)]

export default function ScheduleCalendarModal({ onClose }) {
  const [selectedDay,setSelectedDay]=useState(16)
  const selectedEvent=scheduleEvents[selectedDay]

  useEffect(()=>{
    const closeOnEscape=(event)=>{if(event.key==='Escape')onClose()}
    window.addEventListener('keydown',closeOnEscape)
    return ()=>window.removeEventListener('keydown',closeOnEscape)
  },[onClose])

  return <div className="schedule-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)onClose()}}><section className="schedule-modal" role="dialog" aria-modal="true" aria-labelledby="schedule-title"><header className="schedule-modal-header"><div><span>Your schedule</span><h2 id="schedule-title">Appointment Calendar</h2></div><button type="button" onClick={onClose} aria-label="Close calendar">×</button></header><div className="calendar-month"><button type="button" aria-label="Previous month" disabled><Icon name="chevron" size={18}/></button><strong>October 2026</strong><button type="button" aria-label="Next month" disabled><Icon name="chevron" size={18}/></button></div><div className="calendar-weekdays" aria-hidden="true">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(day=><span key={day}>{day}</span>)}</div><div className="calendar-grid">{calendarDays.map((day,index)=>day?<button type="button" key={day} className={`${selectedDay===day?'selected ':''}${scheduleEvents[day]?`has-event ${scheduleEvents[day].status.toLowerCase()}`:''}`} onClick={()=>setSelectedDay(day)} aria-label={`October ${day}${scheduleEvents[day]?`, ${scheduleEvents[day].title}`:''}`}><span>{day}</span>{scheduleEvents[day]&&<i/>}</button>:<span key={`empty-${index}`}/>)}</div><div className="calendar-legend"><span><i className="confirmed-dot"/>Confirmed</span><span><i className="pending-dot"/>Pending</span></div><section className={`selected-schedule ${selectedEvent?'has-appointment':''}`} aria-live="polite">{selectedEvent?<><div className="selected-schedule-top"><span className={`appointment-status ${selectedEvent.status.toLowerCase()}`}>{selectedEvent.status}</span><small>October {selectedDay}, 2026</small></div><h3>{selectedEvent.title}</h3><p>{selectedEvent.doctor} • {selectedEvent.room}</p><div className="selected-schedule-time"><span><Icon name="clock" size={18}/>{selectedEvent.time}</span><strong>{selectedEvent.duration}</strong></div></>:<><span className="empty-calendar-icon"><Icon name="calendar" size={24}/></span><div><h3>No appointment</h3><p>There is no appointment scheduled for October {selectedDay}.</p></div></>}</section><button className="schedule-close-button" type="button" onClick={onClose}>Done</button></section></div>
}
