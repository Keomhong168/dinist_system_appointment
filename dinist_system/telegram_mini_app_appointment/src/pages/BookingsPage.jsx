import Icon from '../components/common/Icon'
import PageHeader from '../components/layout/PageHeader'

const visits=[
  {date:'16',month:'OCT',title:'Dental Cleaning',doctor:'Dr. Sokha Lim',time:'10:30 AM',status:'Confirmed'},
  {date:'22',month:'OCT',title:'Root Canal • Session 3',doctor:'Dr. Dara Kim',time:'02:00 PM',status:'Upcoming'},
]
const history=[{date:'Sep 28',title:'Root Canal • Session 2',doctor:'Dr. Dara Kim'},{date:'Sep 14',title:'Root Canal • Session 1',doctor:'Dr. Dara Kim'}]

export default function BookingsPage({ onDetail }) {
  return <main className="patient-dashboard subpage bookings-page"><PageHeader title="My Bookings" subtitle="Your upcoming visits"/><button className="primary-button full-button" type="button">+ Book New Visit</button><h2 className="section-label">Upcoming</h2><div className="stack-list">{visits.map((visit)=><button className="card visit-card" type="button" key={visit.date} onClick={onDetail}><span className="date-tile"><b>{visit.date}</b><small>{visit.month}</small></span><span className="visit-copy"><strong>{visit.title}</strong><span className="visit-meta"><small>{visit.doctor}</small><span><Icon name="clock" size={13}/>{visit.time}</span></span></span><span className="mini-status">{visit.status}</span></button>)}</div><h2 className="section-label">Visit History</h2><div className="card simple-list">{history.map((item)=><div className="history-row" key={item.date}><span><strong>{item.title}</strong><small>{item.doctor} • {item.date}</small></span><Icon name="chevron" size={18}/></div>)}</div></main>
}
