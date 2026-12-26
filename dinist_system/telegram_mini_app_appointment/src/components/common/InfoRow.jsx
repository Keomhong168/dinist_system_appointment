import Icon from './Icon'

export default function InfoRow({ icon, label, value }) {
  return <div className="info-row"><span className="info-icon"><Icon name={icon} size={21}/></span><div><small>{label}</small><strong>{value}</strong></div></div>
}
