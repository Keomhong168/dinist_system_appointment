// Patient requests use fresh Telegram-signed initData and never trust client patient IDs.
const root=document.querySelector('#clinic-patient-app');
const telegram=window.Telegram?.WebApp;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state={loading:true,busy:false,error:'',notice:'',activation:false,options:null,appointments:[],draft:{},change:null,page:1,lastPage:1};
telegram?.ready();telegram?.expand();
async function api(method,path,body) {
  const response=await fetch('/clinic/telegram'+path,{method,credentials:'same-origin',headers:{'Accept':'application/json','Content-Type':'application/json','Accept-Language':document.documentElement.lang,'X-Telegram-Init-Data':telegram?.initData||''},...(body?{body:JSON.stringify(body)}:{})});
  const result=await response.json();
  if(!response.ok){const error=new Error(result.errors?Object.values(result.errors).flat().join(' '):result.message||'Request failed.');error.status=response.status;throw error;}
  return result;
}
const button=(action,label,extra='')=>`<button type="button" class="btn btn-outline" data-patient="${action}" ${extra} ${state.busy?'disabled':''}>${label}</button>`;
function option(items,value){return `<option value="">ជ្រើសរើស / Select</option>${items.map(item=>`<option value="${Number(item.id)}" ${String(item.id)===String(value)?'selected':''}>${esc(item.name)}</option>`).join('')}`;}
function form(change=false) {
  const draft=change?state.change:state.draft;
  return `<form id="${change?'patient-change-form':'patient-booking-form'}" class="employee-login-form"><div class="form-grid">${change?'':`<label class="form-field"><span>គ្រូពេទ្យ / Doctor *</span><select name="doctor_id" required>${option(state.options.doctors,draft.doctor_id)}</select></label><label class="form-field"><span>សេវាកម្ម / Service *</span><select name="service_id" required>${option(state.options.services,draft.service_id)}</select></label>`}<label class="form-field"><span>ថ្ងៃ / Date *</span><input name="appointment_date" type="date" min="${esc(state.options.today)}" value="${esc(draft.appointment_date||state.options.today)}" required></label><label class="form-field"><span>ម៉ោងចាប់ផ្តើម / Start time *</span><input name="start_time" type="time" value="${esc(draft.start_time||'')}" required></label><label class="form-field"><span>ម៉ោងបញ្ចប់ / End time *</span><input name="end_time" type="time" value="${esc(draft.end_time||'')}" required ${change?'':'readonly'}></label></div><button class="btn btn-primary" type="submit" ${state.busy?'disabled':''}>${change?'ស្នើប្ដូរពេលណាត់ / Request reschedule':'ដាក់សំណើណាត់ជួប / Request appointment'}</button>${change?button('close-change','បោះបង់ / Cancel'):''}</form>`;
}
function render(){
  root.innerHTML=`<header class="patient-app-header"><h1>Dinist Clinic</h1><p>ការណាត់ជួបគ្លីនិកធ្មេញ / Dental appointments</p></header>${state.error?`<p class="employee-form-errors" role="alert">${esc(state.error)}</p>`:''}${state.notice?`<p class="employee-form-note" role="status">${esc(state.notice)}</p>`:''}${state.loading?`<section class="card form-card patient-app-loading" role="status"><span class="patient-app-spinner" aria-hidden="true"></span>${esc(root.dataset.loadingLabel)}</section>`:state.activation?`<section class="card form-card"><h2>ភ្ជាប់គណនីអ្នកជំងឺ / Activate patient account</h2><p>សូមសុំលេខកូដ 6 ខ្ទង់ពីគ្លីនិក។ Ask clinic staff for your six-digit access code.</p><form id="patient-activation-form" class="employee-login-form"><label class="form-field"><span>Access code *</span><input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required></label><button class="btn btn-primary" ${state.busy?'disabled':''}>ភ្ជាប់គណនី / Activate</button></form></section>`:!state.options?`<section class="card form-card">${button('reload','ផ្ទុកឡើងវិញ / Try again')}</section>`:`<section class="card form-card"><h2>កក់ការណាត់ / Book appointment</h2><p class="muted-note">សំណើត្រូវការការអនុម័តពីគ្លីនិក។ Booking requests require clinic approval. Timezone: ${esc(state.options.timezone)}</p>${form()}</section>${state.change?`<section class="card form-card"><h2>ប្ដូរពេលណាត់ / Reschedule #${Number(state.change.id)}</h2>${form(true)}</section>`:''}<section class="card form-card"><div class="section-title"><h2>ការណាត់របស់ខ្ញុំ / My appointments</h2>${button('reload','ផ្ទុកឡើងវិញ / Refresh')}</div>${state.appointments.map(row=>`<article class="patient-app-booking"><strong>${esc(row.service)}</strong><p>${esc(row.appointment_date)} · ${esc(row.start_time.slice(0,5))}–${esc(row.end_time.slice(0,5))}</p><p><span class="badge">${esc(row.status)}</span>${row.request_type?` · ${esc(row.request_type)} request pending`:''}</p>${row.status==='confirmed'&&!row.request_type?`<div class="business-actions">${button('reschedule','ប្ដូរពេល / Reschedule',`data-id="${Number(row.id)}"`)}${button('cancel','ស្នើលុប / Cancel request',`data-id="${Number(row.id)}"`)}</div>`:''}</article>`).join('')||'<p>មិនទាន់មានការណាត់ជួប។ No appointments yet.</p>'}<div class="business-actions">${button('previous','មុន / Previous',state.page<=1?'disabled':'')}${button('next','បន្ទាប់ / Next',state.page>=state.lastPage?'disabled':'')}</div></section>`}`;
}
async function load(){
  state.loading=true;render();
  try {state.options=await api('GET','/options');const response=await api('GET','/appointments?page='+state.page);state.appointments=response.data;state.lastPage=response.last_page;state.activation=false;state.error='';}
  catch(error){state.activation=error.status===403;state.error=state.activation?'':error.message;}
  finally{state.loading=false;render();}
}
function capture(form){return Object.fromEntries(new FormData(form).entries());}
async function mutate(operation,notice){
  if(state.busy)return;state.busy=true;state.error='';render();
  try{await operation();state.notice=notice;state.change=null;await load();}
  catch(error){state.error=error.message;}
  finally{state.busy=false;render();}
}
root.addEventListener('input',event=>{
  const form=event.target.closest('form');if(!form||!event.target.name)return;
  if(form.id==='patient-booking-form')state.draft[event.target.name]=event.target.value;
  if(form.id==='patient-change-form'&&state.change)state.change[event.target.name]=event.target.value;
});
root.addEventListener('change',event=>{
  const form=event.target.closest('#patient-booking-form');if(!form)return;
  state.draft=capture(form);
  const service=state.options.services.find(row=>Number(row.id)===Number(state.draft.service_id));
  if(service&&state.draft.start_time){const [h,m]=state.draft.start_time.split(':').map(Number);const end=h*60+m+service.duration_minutes;state.draft.end_time=end<1440?`${String(Math.floor(end/60)).padStart(2,'0')}:${String(end%60).padStart(2,'0')}`:'';render();}
});
root.addEventListener('submit',event=>{
  const form=event.target;if(!['patient-activation-form','patient-booking-form','patient-change-form'].includes(form.id))return;event.preventDefault();const data=capture(form);
  if(form.id==='patient-activation-form')mutate(()=>api('POST','/activate',data),'បានភ្ជាប់គណនី។ Account activated.');
  if(form.id==='patient-booking-form'){state.draft=data;mutate(()=>api('POST','/appointments',data),'បានទទួលសំណើ។ Pending clinic approval.');}
  if(form.id==='patient-change-form')mutate(()=>api('POST',`/appointments/${state.change.id}/requests`,{type:'reschedule',requested_date:data.appointment_date,requested_start_time:data.start_time,requested_end_time:data.end_time}),'បានទទួលសំណើប្ដូរពេល។ Change request received.');
});
root.addEventListener('click',event=>{
  const element=event.target.closest('[data-patient]');if(!element||element.disabled||state.busy)return;const action=element.dataset.patient;const id=Number(element.dataset.id);
  if(action==='reload'){load();return;}if(action==='previous'||action==='next'){state.page+=action==='next'?1:-1;load();return;}
  if(action==='close-change'){state.change=null;render();return;}
  if(action==='reschedule'){const row=state.appointments.find(item=>Number(item.id)===id);state.change={id,appointment_date:row.appointment_date,start_time:row.start_time.slice(0,5),end_time:row.end_time.slice(0,5)};render();return;}
  if(action==='cancel'&&confirm('ស្នើលុបការណាត់នេះ? Request cancellation?'))mutate(()=>api('POST',`/appointments/${id}/requests`,{type:'cancellation'}),'បានទទួលសំណើលុប។ Cancellation request received.');
});
if (telegram?.initData) {
  root.classList.remove('patient-entry');
  root.setAttribute('aria-live', 'polite');
  load();
}
