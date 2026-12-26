import { useState } from 'react'
import Icon from '../components/common/Icon'
import PageHeader from '../components/layout/PageHeader'

const transactions=[
  {id:'INV-2026-0928',title:'Root Canal • Session 2',date:'September 28, 2026',shortDate:'Sep 28',amount:'$100.00',method:'Cash',status:'Paid'},
  {id:'INV-2026-0914',title:'Root Canal • Session 1',date:'September 14, 2026',shortDate:'Sep 14',amount:'$100.00',method:'Cash',status:'Paid'},
  {id:'INV-2026-0820',title:'Dental Consultation',date:'August 20, 2026',shortDate:'Aug 20',amount:'$35.00',method:'Cash',status:'Paid'},
]

const receiptHtml=(items)=>`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>DentalCare Receipt</title><style>body{font-family:Roboto,Arial,sans-serif;color:#192C40;max-width:720px;margin:40px auto;padding:24px;background:#EFE8DE}header{border-bottom:3px solid #1664B0;padding-bottom:18px}h1{color:#1664B0;margin:0}article{border-bottom:1px solid #DCD3C7;padding:22px 0}.row{display:flex;justify-content:space-between;gap:24px;margin:8px 0}.paid{color:#1664B0;font-weight:700}footer{color:#536170;margin-top:28px;font-size:13px}@media print{body{margin:0}}</style></head><body><header><h1>DentalCare Central</h1><p>Patient: Suy Koemhong • PT-000125</p></header>${items.map(item=>`<article><h2>${item.title}</h2><div class="row"><span>Receipt number</span><strong>${item.id}</strong></div><div class="row"><span>Payment date</span><strong>${item.date}</strong></div><div class="row"><span>Payment method</span><strong>${item.method}</strong></div><div class="row"><span>Status</span><strong class="paid">${item.status}</strong></div><div class="row"><span>Amount</span><strong>${item.amount}</strong></div></article>`).join('')}<footer>This digital receipt was generated from the patient payment record maintained by DentalCare Central.</footer></body></html>`

const downloadFile=(items,filename)=>{
  const url=URL.createObjectURL(new Blob([receiptHtml(items)],{type:'text/html;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=url
  link.download=filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export default function BillingPage(){
  const [selected,setSelected]=useState(null)
  return <><main className="patient-dashboard subpage"><PageHeader title="Billing" subtitle="Payments and invoices"/><section className="balance-card"><small>Outstanding balance</small><strong>$50.00</strong><p>Due October 16, 2026</p></section><div className="billing-stats"><div className="card"><small>Total plan</small><strong>$250.00</strong></div><div className="card"><small>Paid</small><strong>$200.00</strong></div></div><h2 className="section-label">Payment History</h2><section className="card simple-list">{transactions.map(item=><button className="payment-row" type="button" key={item.id} onClick={()=>setSelected(item)}><span className="payment-icon"><Icon name="card" size={20}/></span><span><strong>{item.title}</strong><small>{item.shortDate} • {item.status}</small></span><b>{item.amount}</b><Icon name="chevron" size={17}/></button>)}</section><button className="secondary-button full-button download-all" type="button" onClick={()=>downloadFile(transactions,'dentalcare-payment-records.html')}>Download All Receipts</button></main>{selected&&<div className="dialog-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)setSelected(null)}}><section className="receipt-dialog" role="dialog" aria-modal="true" aria-labelledby="receipt-title"><div className="receipt-dialog-head"><span className="payment-icon"><Icon name="card" size={22}/></span><button type="button" onClick={()=>setSelected(null)} aria-label="Close receipt">×</button></div><span className="receipt-paid">Payment received</span><h2 id="receipt-title">{selected.title}</h2><div className="receipt-details"><p><span>Receipt number</span><strong>{selected.id}</strong></p><p><span>Payment date</span><strong>{selected.date}</strong></p><p><span>Payment method</span><strong>{selected.method}</strong></p><p><span>Status</span><strong className="paid-text">{selected.status}</strong></p></div><div className="receipt-amount"><span>Total paid</span><strong>{selected.amount}</strong></div><button className="receipt-download" type="button" onClick={()=>downloadFile([selected],`${selected.id.toLowerCase()}-receipt.html`)}>Save Digital Receipt</button></section></div>}</>
}
