// Persist clinic modules while reusing the existing admin cards, forms, and table styles.
export class AdminClinic {
  constructor({root, request, render, navigate, translate, escape, icon, language = () => 'en'}) {
    Object.assign(this, {root, request, rerender: render, navigate, tr: translate, esc: escape, icon, language});
    this.meta = null; this.page = ''; this.module = ''; this.data = []; this.result = {}; this.error = ''; this.loading = false; this.busy = false; this.generation = 0; this.mode = 'list'; this.draft = {}; this.pageNumber = 1; this.search = ''; this.status = ''; this.from = ''; this.to = ''; this.date = ''; this.calendarMode = 'day'; this.notice = ''; this.summary = {}; this.pending = 0;
    this.aliases = {'patient-registration':'patients','service-prices':'services','add-patient':'patients'};
    this.special = ['dashboard','today-summary','appointments','pending-requests','dashboard-pending','calendar','doctor-schedule','cancellation-requests','reschedule-requests','notification-logs','doctors'];
    root.addEventListener('click', event => this.click(event), true);
    root.addEventListener('submit', event => this.submit(event), true);
    root.addEventListener('change', event => this.change(event), true);
    root.addEventListener('input', event => {
      if(event.target.dataset?.chargeKey) {
        const {chargeKey,index}=event.target.dataset;
        this.draft.charges[index][chargeKey]=event.target.value;
        this.invoiceTotal();return;
      }
      if (event.target.closest('#business-form') && event.target.name) this.draft[event.target.name] = event.target.value;
      if (event.target.id==='business-search') this.savedPatient=null;
      if (event.target.id !== 'business-search' || event.isComposing) return;
      this.queuePages = {}; this.search = event.target.value; clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => { this.pageNumber = 1; this.load(true); }, 300);
    });
  }

  handles(page) { return !['employees','add-employee'].includes(page); }
  async init() {
    if (this.meta) return;
    if (!this.initializing) this.initializing = this.request('GET','/admin/clinic/bootstrap').then(meta => { this.meta = meta; this.pending = meta.pending_count || 0; this.date ||= meta.today; this.from ||= meta.today.slice(0,7)+'-01'; this.to ||= meta.today; }).finally(() => { this.initializing = null; });
    await this.initializing;
  }
  moduleFor(page) { return this.aliases[page] || page; }
  heading(text, detail = '', actions = '') { return `<div class="page-heading"><div><h1>${this.esc(this.tr(text))}</h1><p>${this.esc(this.tr(detail))}</p></div><div class="business-actions">${actions}</div></div>`; }
  button(action,label,extra='',primary=false) { return `<button type="button" class="btn ${primary?'btn-primary':'btn-outline'}" data-business="${action}" ${extra} ${this.busy?'disabled':''}>${this.esc(this.tr(label))}</button>`; }
  // Icon-only row actions retain translated tooltips and screen-reader names.
  actionButton(action,label,extra='') {
    const symbols={book:'calendar',code:'key',view:'eye',edit:'pencil',archive:'archive',restore:'undo',approve:'check',decline:'x',complete:'clipboardCheck',cancellation:'calendarX',reschedule:'calendarClock',reverse:'undo',void:'fileX',revoke:'keyOff',unlink:'unlink',retry:'refresh',history:'history',inherit:'undo'};
    return `<button type="button" class="btn btn-outline business-icon-action action-${action}" data-business="${action}" title="${this.esc(this.tr(label))}" aria-label="${this.esc(this.tr(label))}" ${extra} ${this.busy?'disabled':''}>${this.icon(symbols[action]||'list',18)}</button>`;
  }
  canonical() { return this.moduleFor(this.page); }
  html(page) {
    if (page !== this.page) {
      this.slots=null;
      this.slotLoading=false;
      this.slotVersion=(this.slotVersion||0)+1;
      if(this.related?.page!==page) this.related=null;
      this.patientFilters = {};
      this.photoRemoved=false;
      if (page !== 'patients') this.savedPatient = null;
      if (page !== this.patientTask?.page) this.patientTask = null;
      this.meta = null; this.data = []; this.result = {}; this.queuePages = {}; this.page = page; this.module = this.moduleFor(page); this.mode = page === 'add-patient' ? 'create' : 'list'; this.pageNumber = 1; this.search = ''; this.status = ''; this.error = ''; this.notice = ''; this.draft = {}; this.load();
    }
    if (this.loading) return this.pageLoading(page);
    if (page === 'dashboard' && this.error) return `<section class="card form-card" role="alert">${this.esc(this.error)} ${this.button('reload','Try again')}</section>`;
    if (!this.meta && this.error) return `<section class="card form-card"><p role="alert">${this.esc(this.error)}</p>${this.button('reload','Try again')}</section>`;
    if (!this.meta) return this.pageLoading(page);
    const message = this.error ? `<div class="employee-form-errors" role="alert">${this.esc(this.error)} ${this.button('reload','Try again')}</div>` : '';
    const saved = this.savedPatient;
    const notice = saved && this.mode==='list' && this.module==='patients'
      ? `<div class="employee-form-note" role="status">${this.esc(this.tr('Patient registered.'))} ${this.esc(saved.last_name)} ${this.esc(saved.first_name)} ${this.patientTasks(saved,true)}</div>`
      : this.notice ? `<div class="employee-form-note" role="status">${this.esc(this.notice)}</div>` : '';
    if(this.mode==='visit-detail') return this.heading('Appointment details','',this.button('back','Back to list'))+`<section class="card form-card"><dl>${this.columns().map(key=>`<dt>${this.esc(this.label(key))}</dt><dd>${this.cell(this.draft,key)}</dd>`).join('')}</dl>${this.actions(this.draft)}</section>`;
    if (this.mode === 'history') return message + this.heading('Delivery history','',this.button('back','Back to list')) + `<section class="card form-card"><pre class="business-history">${this.esc((this.history||[]).map(row=>`${row.created_at} · ${row.status} · ${row.error||('Telegram message '+(row.telegram_message_id||'—'))}`).join('\n'))}</pre></section>`;
    if (this.mode !== 'list') return message + notice + this.form();
    if (this.error && !this.meta.modules[this.module] && !this.special.includes(page)) return message;
    if (['dashboard','today-summary'].includes(page)) return message+notice+this.dashboard();
    return message + notice + (['calendar','doctor-schedule'].includes(page) ? this.calendar() : this.list());
  }
  title() { return this.meta?.titles?.[this.page] || ({'visit-report':'Appointment report','registration-report':'Patient registrations','treatment-report':'Treatment report','payment-report':'Payment report','balance-report':'Outstanding balances report','stock-report':'Inventory report',closures:'Schedule exceptions','service-dentists':'Eligible dentists',dashboard:'Clinic overview','today-summary':"Today's Summary",appointments:'All Appointments','pending-requests':'Pending Requests','dashboard-pending':'Pending Requests',calendar:'Calendar','doctor-schedule':'Doctor Schedule','cancellation-requests':'Cancellation Requests','reschedule-requests':'Reschedule Requests','notification-logs':'Notification Logs',doctors:'Doctor List',patients:'Patient List','patient-registration':'Patient Details','add-patient':'Add Patient',services:'Service List','service-prices':'Prices & Duration','service-categories':'Categories','patient-medical-history':'Medical History','patient-history':'Treatment History','working-hours':'Working Hours','outstanding-balances':'Outstanding Balances',payments:'Payment Records','doctor-commission':'Doctor Commission','commission-reports':'Commission Reports','material-stock':'Material Stock','material-usage':'Material Usage',expenses:'Expenses','cost-summary':'Cost Summary','access-codes':'Access Codes','notification-templates':'Notification Templates','notification-rules':'Notification Rules','telegram-bot':'Telegram Bot Setup','booking-rules':'Booking Rules','clinic-settings':'Clinic Settings','audit-logs':'Audit Logs',roles:'Roles & Permissions','staff-permissions':'Staff Permissions'})[this.page] || this.module; }
  group() { return this.meta?.modules[this.module]?.group || (this.page==='doctors'?'staff':this.page==='notification-logs'?'settings':['dashboard','today-summary'].includes(this.page)?'dashboard':'appointments'); }
  writable() {
    if(this.mode==='complete' && !this.isAppointments()) return !!this.meta?.permissions.appointments?.write && !!this.meta?.permissions.patients?.write && this.meta.role!=='receptionist';
    if(this.meta?.dentist_id && ['patients','access-codes'].includes(this.module)) return false;
    if(this.module==='patient-history' && this.meta?.role==='receptionist') return false;
    return !!this.meta?.permissions[this.group()]?.write && (!['roles','staff-permissions'].includes(this.module) || this.meta.super_admin); }
  isAppointments() { return ['appointments','pending-requests','dashboard-pending','cancellation-requests','reschedule-requests','calendar','doctor-schedule'].includes(this.page); }
  async load(keepFocus=false) {
    const generation = ++this.generation;
    this.loading = true;
    if (this.meta) this.rerender();
    try {
      // The summary endpoint defaults to the same clinic month as bootstrap.
      if (this.page === 'dashboard') {
        const query = new URLSearchParams(this.from && this.to ? {from:this.from, to:this.to} : {});
        if (this.search) query.set('search',this.search);
        for (const [key,value] of Object.entries(this.queuePages || {})) query.set(key+'_page',value);
        const range = query.size ? '?'+query : '';
        const [, result] = await Promise.all([
          this.init(),
          this.request('GET', '/admin/clinic/summary' + range),
        ]);
        if (generation !== this.generation || this.page !== 'dashboard') return;
        this.result = result;
        this.summary = result.data;
        this.pending = result.data.pending;
        this.error = '';
        return;
      }
      await this.init();
      if (generation !== this.generation || !this.page) return;
      const module = this.module;
      if (this.patientTask || (this.page==='add-patient' && this.mode==='create')) {
        const task=this.patientTask;
        this.patientTask=null;
        this.mode='create';
        this.draft={...this.defaults(), ...this.draft};
        if(task?.visitDate) Object.assign(this.draft,{appointment_date:task.visitDate,patient_id:task.patient,doctor_id:task.doctor});
        else if(task?.invoice) Object.assign(this.draft,{invoice_id:String(task.invoice),amount_cents:task.amount});
        else if (task) this.draft.patient_id=String(task.id);
        this.error='';
        return;
      }
      const params = new URLSearchParams({page:this.pageNumber,per_page:15,search:this.search});
      if(this.related?.page===this.page) params.set(this.related.field,this.related.id);
      if (module==='patients') {
        for (const [key,value] of Object.entries(this.patientFilters||{})) if(value) params.set(key,value);
      }
      if (this.status) params.set('status',this.status);
      if(this.meta.modules[module]?.mode==='report') params.set('period',this.period||'day');
      if (this.meta.modules[module]?.mode==='report'||['dashboard','today-summary'].includes(this.page)) { params.set('from',this.page==='today-summary'?this.meta.today:this.from); params.set('to',this.page==='today-summary'?this.meta.today:this.to); }
      let path = `/admin/clinic/modules/${module}`;
      if (['dashboard','today-summary'].includes(this.page)) path='/admin/clinic/summary';
      else if (this.page==='doctors') path='/admin/employees';
      else if (this.page==='notification-logs') path='/admin/notification-logs';
      else if (this.isAppointments()) {
        path='/admin/appointments';
        if (['pending-requests','dashboard-pending'].includes(this.page)) params.set('status','pending');
        if (this.page==='cancellation-requests') params.set('request_type','cancellation');
        if (this.page==='reschedule-requests') params.set('request_type','reschedule');
        if (['calendar','doctor-schedule'].includes(this.page)) {
          const date = new Date(`${this.date}T00:00:00Z`); const end = new Date(date);
          if (this.calendarMode==='week') end.setUTCDate(end.getUTCDate()+6);
          if (this.calendarMode==='month') { end.setUTCMonth(end.getUTCMonth()+1,0); }
          params.set('from',this.calendarMode==='month'?this.date.slice(0,7)+'-01':this.date); params.set('to',end.toISOString().slice(0,10)); params.set('per_page','100');
        }
      }
      const result = await this.request('GET',path+'?'+params);
      if (generation !== this.generation) return;
      this.result = result; this.data = result.data || [];
      if (['dashboard','today-summary'].includes(this.page)) { this.summary=result.data; this.pending=result.data.pending; this.data=[]; }
      if (this.page==='doctors') this.data=this.data.filter(row=>row.role==='dentist');
      
      if (this.meta.modules[module]?.mode==='settings') { this.mode='edit'; this.draft={...this.data[0],bot_token:''}; }

      this.error='';
    } catch (error) { if (generation===this.generation) this.error=this.errorText(error); }
    finally {
      if (generation===this.generation) {
        this.loading=false; this.rerender();
        if (keepFocus) { const input=this.root.querySelector('#business-search'); input?.focus(); input?.setSelectionRange(this.search.length,this.search.length); }
      }
    }
  }
  filters(reports=false) {
    if (this.module==='patients') {
      const label=key=>this.esc(this.tr(key));
      const filter=(key,title,options)=>`<label>${label(title)}<select data-patient-filter="${key}"><option value="">${label('All')}</option>${options.map(([value,text])=>`<option value="${value}" ${this.patientFilters?.[key]===value?'selected':''}>${label(text)}</option>`).join('')}</select></label>`;
      return `<section class="filter-card card"><div class="filter-grid">
        <label class="search-field">${label('Search')}<input id="business-search" type="search" placeholder="${label('Patient ID, name or phone')}" value="${this.esc(this.search)}"></label>
        ${filter('status','Status',['active','inactive','archived'].map(v=>[v,v]))}
        ${filter('gender','Gender',['Male','Female','Other'].map(v=>[v,v]))}
        ${filter('telegram','Telegram',[['linked','Connected'],['unlinked','Not connected']])}
      </div></section>`;
    }
    return `<section class="filter-card card"><div class="filter-grid">${reports?`<label>${this.esc(this.tr('From date'))}<input id="business-from" type="date" value="${this.esc(this.from)}"></label><label>${this.esc(this.tr('To date'))}<input id="business-to" type="date" value="${this.esc(this.to)}"></label>`:`<label class="search-field">${this.esc(this.tr('Search'))}<input id="business-search" type="search" value="${this.esc(this.search)}"></label>`}</div></section>`;
  }
  columns() {
    if(this.isAppointments()) return ['id','patient_name','doctor_name','service','appointment_date','start_time','end_time','source','status','request_type','requested_date','requested_start_time','requested_end_time'];
    if(this.page==='doctors') return ['id','name','specialization','email','phone','status'];
    if(this.page==='notification-logs') return ['id','appointment_id','event','recipient','status','error','sent_at'];
    if(this.module==='audit-logs') return ['id','user_name','action','module','record_id','ip_address','created_at'];
    if(this.meta.modules[this.module]?.mode==='report') return this.data.length ? Object.keys(this.data[0]) : [];
    const fields = this.meta.modules[this.module]?.fields || [];
    let columns=['id',...fields.filter(f=>!['photo','password','textarea'].includes(f.type)&&f.key!=='expires_hours').map(f=>f.key)];
    if(this.module==='patients') columns=['patient_name','gender','age','phone','last_visit','telegram','status'];
    if(this.module==='payments') columns.unshift('receipt_number');
    if(this.module==='outstanding-balances') columns.unshift('invoice_number');
    if(this.module==='outstanding-balances') columns.push('commission_bps','paid_cents','balance_cents','payment_status','status');
    if(this.module==='material-stock') columns.push('quantity','stock_status');
    if(this.module==='material-usage') columns.push('unit_cost_cents','cost_cents','status');
    if(['payments','expenses'].includes(this.module)) columns.push('status','reversal_reason');
    if(this.module==='access-codes') columns.push('expires_at','used_at','status');
    return [...new Set(columns)];
  }
  label(key) {
    const labels={records:'Records',period:'Period',total_cents:'Total',invoice_number:'Invoice number',receipt_number:'Receipt number',material_id:'Material',issued_on:'Invoice Date',balance_cents:'Balance',quantity:'Quantity',method:'Payment Method',type:'Movement Type',specialization:'Specialization'};
    if(labels[key]) return this.tr(labels[key]);
    if(this.module==='patients' && ['age','last_visit','telegram'].includes(key)) return this.tr({age:'Age',last_visit:'Last visit',telegram:'Telegram'}[key]);
    const meta=this.meta.modules[this.module]?.fields.find(f=>f.key===key);
    return this.tr(meta?.label || ({id:'ID',patient_name:'Patient Name',doctor_name:'Doctor',appointment_date:'Date',start_time:'Start Time',end_time:'End Time',source:'Source',status:'Status',request_type:'Requested Change',appointment_id:'Appointment ID',event:'Event',recipient:'Recipient',error:'Error',sent_at:'Sent At',patient_id:'Patient',service_id:'Service',doctor_id:'Doctor',paid_cents:'Paid',balance_cents:'Balance',amount_cents:'Amount',commission_cents:'Commission',payments_cents:'Payments',commission_bps:'Commission Rate (%)',material_cost_cents:'Material Cost',expenses_cents:'Expenses',total_cents:'Total',stock_status:'Stock Status',quantity:'Quantity',expires_at:'Expiry Date',used_at:'Used At',telegram_user_id:'Telegram User ID'})[key] || key.replaceAll('_',' '));
  }
  cell(row,key) {
    if(this.module==='patients') {
      if(key==='age') return this.patientAge(row.date_of_birth);
      if(key==='last_visit') return row.last_visit ? new Date(row.last_visit+'T00:00:00Z').toLocaleDateString(this.language(),{timeZone:'UTC'}) : '—';
      if(key==='telegram') return this.esc(this.tr(row.telegram_user_id?'Connected':'Not connected'));
    }
    if(key==='patient_name' && this.module==='patients') {
      const photo=row.has_photo?`<img src="/admin/clinic/patient-photo/${Number(row.id)}" alt="" loading="lazy">`:this.icon('profile',25);
      return `<div class="patient-name-cell"><span class="patient-list-avatar">${photo}</span><span class="patient-identity"><strong>${this.esc(this.language()==='km'&&row.khmer_name?row.khmer_name:row.first_name+' '+row.last_name)}</strong><small>PAT-${String(row.id).padStart(3,'0')}</small></span></div>`;
    }
    if(key==='status'&&this.isAppointments()&&row.status==='confirmed'&&row.checked_in_at) return this.esc(this.tr(row.started_at?'In treatment':'Checked in'));
    if(this.meta.modules[this.module]?.mode==='report'){
      const lookup={patient_id:'patients',invoice_id:'invoices',doctor_id:'doctors',material_id:'materials'}[key];
      if(lookup) return this.esc(this.meta.lookups[lookup]?.find(opt=>Number(opt.value)===Number(row[key]))?.label||row[key]);
    }
    const field=this.meta.modules[this.module]?.fields.find(f=>f.key===key);
    let value=row[key];
    if(field?.lookup) value=this.meta.lookups[field.lookup]?.find(option=>String(option.value)===String(value))?.label||value;
    if(key==='reminder_hours'&&row.event!=='reminder') value='—';
    if(key==='weekday') value=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][Number(value)];
    if(['can_read','can_write','enabled','require_working_hours'].includes(key)) value=Number(value)?'Yes':'No';
    if(key==='status'||key==='payment_status'||key==='stock_status') return `<span class="badge ${['active','confirmed','sent','posted','paid','in_stock','completed'].includes(value)?'success':['failed','declined','void','low_stock','reversed'].includes(value)?'danger':'warning'}">${this.esc(this.tr(value||'—'))}</span>`;
    return this.esc(this.tr(value==='financial-reports'?'Financial reports':String(value??'—')));
  }
  patientAge(birth) {
    const today=this.meta.today;
    if(!birth || birth>today) return '—';
    const years=Number(today.slice(0,4))-Number(birth.slice(0,4))-Number(today.slice(5)<birth.slice(5));
    return years.toLocaleString(this.language());
  }
  patientTasks(row,full=false) {
    if(row.status!=='active') return '';
    const button=(action,label)=>this[full?'button':'actionButton'](action,label,`data-id="${Number(row.id)}"`);
    return (this.meta.permissions.appointments?.write?button('book','Add appointment'):'')
      + (this.writable()&&!row.telegram_user_id?button('code','Generate access code'):'');
  }
  treatmentAction(row) {
    if(this.meta.role==='receptionist'||!this.meta.permissions.patients?.write) return '';
    return this.button(row.started_at?'complete':'start',row.started_at?'Complete visit':'Start treatment',`data-id="${Number(row.id)}"`,true);
  }
  relatedActions(){
    if(this.mode!=='view'||this.module!=='patients') return '';
    return [['appointments','Appointments','appointments'],['patient-medical-history','Medical History','patients'],['patient-history','Treatment History','patients'],['outstanding-balances','Outstanding Balances','finance']]
      .filter(([, ,group])=>this.meta.permissions[group]?.read)
      .map(([page,label])=>this.button('related',label,`data-page="${page}" data-id="${Number(this.draft.id)}"`)).join('')+this.patientTasks(this.draft,true);
  }
  actions(row) {
    if(this.page==='notification-logs') return this.actionButton('history','Delivery history',`data-id="${Number(row.id)}"`)+(this.writable()&&row.status==='failed'?this.actionButton('retry','Retry send',`data-id="${Number(row.id)}"`):'');
    const attrId=`data-id="${Number(row.id)}"`;
    const print=this.button('print-record',this.module==='payments'?'Receipt':'Print invoice',attrId);
    if(this.module==='payments') return print+(this.writable()&&row.status==='posted'?this.actionButton('reverse','Reverse',attrId):'');
    if(this.module==='outstanding-balances'&&!this.writable())return print;
    const view=this.actionButton('view','View',`data-id="${Number(row.id)}"`);
    if(!this.writable()) return this.isAppointments()||['crud','invoice'].includes(this.meta.modules[this.module]?.mode)?view:'';
    const attr=`data-id="${Number(row.id)}"`;
    if(this.isAppointments()) {
      const details=this.mode==='visit-detail'?'':view;
      if(row.status==='pending'||row.request_type) return details+this.actionButton('approve','Approve',attr)+this.actionButton('decline','Decline',attr);
      if(row.status!=='confirmed') return details;
      if(row.checked_in_at) return details+this.treatmentAction(row);
      const today=row.appointment_date===this.meta.today;
      const ended=row.appointment_date<this.meta.today || (today && row.end_time?.slice(0,5)<=this.meta.clinic_time);
      return details+(today?this.button('check-in','Check in',attr):'')+(ended?this.button('no-show','No show',attr):'')+
        this.actionButton('cancellation','Request cancellation',attr)+(ended?'':this.actionButton('reschedule','Request reschedule',attr));
    }
    if(this.page==='notification-logs') return row.status==='failed'?this.actionButton('retry','Retry send',attr):'';
    const mode=this.meta.modules[this.module]?.mode;
    if(['readonly','report'].includes(mode)||this.page==='doctors') return '';
    if(this.module==='staff-permissions') return this.actionButton('edit','Edit',attr)+this.actionButton('inherit','Use role defaults',attr);
    if(mode==='code') return row.status==='active'?this.actionButton('revoke','Revoke',attr):'';
    if(mode==='ledger') return row.status==='posted'?this.actionButton('reverse','Reverse',attr):'';
    let actions=this.actionButton('view','View',attr)+this.actionButton('edit','Edit',attr);
    if(this.module==='patient-history'&&row.follow_up && row.status==='active' && this.meta.permissions.appointments?.write) actions+=this.button('follow-up','Book follow-up',attr);
    if(this.module==='patients') actions+=this.patientTasks(row);
    if(mode==='invoice') return print+this.button('related','Payment history',attr+' data-page="payments"')+(Number(row.balance_cents)>0&&row.status==='active'?this.button('pay','Record payment',attr,true):'')+actions+(row.status==='active'?this.actionButton('void','Void invoice',attr):'');
    if(mode==='crud') actions+=this.actionButton(row.status==='archived'?'restore':'archive',row.status==='archived'?'Restore':'Archive',attr);
    if(this.module==='patients'&&row.telegram_user_id) actions+=this.actionButton('unlink','Unlink Telegram',attr);
    return actions;
  }
  list() {
    const definition=this.meta.modules[this.module]; const report=definition?.mode==='report';
    const create=this.writable()&&((['crud','ledger','invoice','code'].includes(definition?.mode)||this.module==='staff-permissions')||this.page==='appointments');
    const columns=this.columns();
    const heading=this.heading(this.title(),this.module==='patients'?'':['roles','staff-permissions'].includes(this.module)?'Staff overrides take priority over role defaults. Super Admin always has full access.':'Changes are saved to the clinic database.',(create?this.button('create',this.module==='patients'?'Add Patient':this.page==='appointments'?'Add appointment':this.module==='access-codes'?'Generate access code':'Add','',true):'')+this.button('reload','Refresh'));
    const table=`<section class="table-card card"><div class="table-heading"><h2>${this.esc(this.tr(this.title()))}</h2><span>${this.result.total??this.data.length} ${this.esc(this.tr('records'))}</span></div><div class="table-scroll"><table><thead><tr>${columns.map(c=>`<th>${this.esc(this.label(c))}</th>`).join('')}<th>${this.esc(this.tr('Actions'))}</th></tr></thead><tbody>${this.data.length?this.data.map(row=>`<tr>${columns.map(key=>`<td>${this.cell(row,key)}</td>`).join('')}<td><div class="business-row-actions">${this.actions(row)}</div></td></tr>`).join(''):`<tr><td colspan="${columns.length+1}" class="empty-state"><b>${this.esc(this.tr('No records found'))}</b></td></tr>`}</tbody></table></div><div class="table-footer"><span>${this.pageNumber} / ${this.result.last_page||1}</span><div class="pagination">${this.button('previous','Previous',this.pageNumber<=1?'disabled':'')}${this.button('next','Next',this.pageNumber>=(this.result.last_page||1)?'disabled':'')}</div></div></section>`;
    const tools=report?`<div class="business-actions">${this.module==='balance-report'?'':`<label>${this.esc(this.tr('Period'))} <select id="report-period"><option value="day">${this.esc(this.tr('Daily'))}</option><option value="month" ${this.period==='month'?'selected':''}>${this.esc(this.tr('Monthly'))}</option></select></label>`}${this.button('print-report','Print')}${this.button('export','Export CSV')}</div>`:'';
    return heading+tools+(this.related?this.button('clear-related','View all'):'')+this.filters(report)+table;
  }
  defaults() {
    const draft={status:'active',price_cents:'0.00',unit_cost_cents:'0.00',discount_cents:'0.00',amount_cents:'0.00',commission_bps:'0.00',duration_minutes:30,minimum_stock:'0',expires_hours:24,gender:'Male',blood_group:'Unknown',weekday:1,method:'cash',type:'usage'};
    for(const f of this.fields()) if(f.type==='date'&&f.key!=='follow_up') draft[f.key]=this.meta.today;
    if(this.meta.dentist_id) draft.doctor_id=this.meta.dentist_id;
    if(this.module==='outstanding-balances') draft.quantity=1;
    if(this.module==='payments') this.paymentKey=globalThis.crypto?.randomUUID?.();
    if(this.module==='patients') Object.assign(draft,{gender:'',date_of_birth:''});
    return draft;
  }
  fields() {
    if(this.isAppointments()&&this.mode==='create') return [
      {key:'patient_id',label:'Patient',type:'select',lookup:'patients',required:true},
      {key:'doctor_id',label:'Doctor',type:'select',lookup:'doctors',required:true},
      {key:'service_id',label:'Service',type:'select',lookup:'services',required:true},
      {key:'appointment_date',label:'Date',type:'date',required:true},
      {key:'start_time',label:'Start Time',type:'time',required:true},
      {key:'end_time',label:'End Time',type:'time',required:true},
    ];
    if(this.mode==='reschedule') return [{key:'requested_date',label:'New date',type:'date',required:true},{key:'requested_start_time',label:'Start Time',type:'time',required:true},{key:'requested_end_time',label:'End Time',type:'time',required:true}];
    if(this.mode==='complete') return [{key:'examination',label:'Examination',type:'textarea'},{key:'diagnosis',label:'Diagnosis',type:'textarea'},{key:'performed',label:'Treatment performed',type:'textarea'},{key:'follow_up',label:'Follow-up date',type:'date'},{key:'notes',label:'Treatment notes',type:'textarea'}];
    if(this.mode==='reverse') return [{key:'reason',label:'Reversal reason',type:'textarea',required:true}];
    const fields=this.meta.modules[this.module]?.fields||[];
    if(this.module==='patients' && this.mode==='create') {
      return fields.filter(field=>!['khmer_name','registered_on'].includes(field.key));
    }
    return fields;
  }
  invoiceTotal(){
    const cents=[this.draft,...(this.draft.charges||[])].reduce((sum,item)=>sum+Math.round(Number(item.unit_price_cents||0)*100)*Number(item.quantity||0),0);
    this.draft.amount_cents=(cents/100).toFixed(2);
    const field=this.root.querySelector('[name="amount_cents"]');
    if(field)field.value=this.draft.amount_cents;
  }
  chargeFields(readonly){
    if(this.module!=='outstanding-balances'||!['view','edit','create'].includes(this.mode))return '';
    const rows=(this.draft.charges||[]).map((line,index)=>{
      const inputs=[['description','Description','text'],['quantity','Quantity','number'],['unit_price_cents','Unit price','number']].map(([key,label,type])=>`<label class="form-field">${this.esc(this.tr(label))}<input data-charge-key="${key}" data-index="${index}" type="${type}" ${type==='text'?'maxlength="255"':key==='quantity'?'min="1" max="1000" step="1"':'min="0" step="0.01"'} required ${readonly?'disabled':''} value="${this.esc(line[key])}"></label>`).join('');
      return `<div class="form-grid">${inputs}${readonly?'':this.button('remove-charge','Remove item',`data-id="${index}"`)}</div>`;
    });
    return rows.join('')+(readonly||rows.length>=30?'':this.button('add-charge','Add invoice item'));
  }
  form() {
    const viewing=this.mode==='view'; const settings=this.meta.modules[this.module]?.mode==='settings';
    const readonly=viewing||!this.writable();
    let hint=settings?'Changes are saved to the clinic database.':this.isAppointments()?'Booking requests require clinic approval.':'Fields marked * are required';
    if(this.module==='notification-templates') hint='Available placeholders: {patient}, {service}, {date}, {time}, {doctor}, {clinic}, {timezone}, {status}';
    if(this.module==='access-codes') hint='The six-digit code is shown once. Give it directly to the patient. Generating a new code revokes older unused codes.';
    if(this.module==='material-stock') hint='Use Material Usage to record receipts and usage. Stock quantities are calculated from posted movements.';
    const registration=this.module==='patients'&&this.mode==='create';
    const side=registration?'':`<aside class="card form-side"><div class="form-side-icon">${this.icon('tooth',28)}</div><h3>${this.esc(this.tr('Clinic database'))}</h3><p>${this.esc(this.tr(hint))}</p></aside>`;
    return this.heading(registration?'Add Patient':this.title(),hint,this.button('back','Back to list'))+`<div class="${registration?'patient-registration':'form-layout'}"><section class="card form-card"><form id="business-form">${this.module==='patients'?this.patientPhoto(readonly):''}<div class="form-grid">${this.fields().filter(field=>this.module!=='patients'||field.type!=='photo').map(field=>this.field(field,readonly)).join('')}</div>${this.chargeFields(readonly)}${settings&&this.module==='telegram-bot'?`<p class="muted-note">${this.esc(this.tr(this.draft.token_configured?'Bot token is configured. Blank keeps the current token.':'Bot token is not configured.'))}</p>`:''}<div class="form-actions">${this.relatedActions()}${this.button('back','Cancel')}${readonly?'':`<button class="btn btn-primary" type="submit" ${this.busy?'disabled':''}>${this.esc(this.tr(this.busy?'Saving...':'Save changes'))}</button>`}${settings&&this.module==='telegram-bot'&&this.writable()?this.button('test-bot','Test connection')+this.button('configure-bot','Apply Mini App menu'):''}</div></form></section>${side}</div>`;
  }
  // Preserve the original patient photo header within the persisted form.
  patientPhoto(readonly) {
    const draftPhoto=typeof this.draft.photo_data==='string'&&this.draft.photo_data.startsWith('data:image/')?this.draft.photo_data:'';
    const storedPhoto=this.draft.has_photo&&!this.photoRemoved?`/admin/clinic/patient-photo/${Number(this.draft.id)}`:'';
    const photo=draftPhoto||storedPhoto;
    return `<div class="patient-profile"><div class="patient-photo-preview">${photo?`<img src="${this.esc(photo)}" alt="">`:this.icon('profile',42)}</div><div class="patient-profile-details"><h3>${this.esc(this.tr('Profile Photo'))}</h3><p>JPG, PNG, WebP · 2 MB</p>${readonly?'':`<div class="patient-photo-actions"><label class="btn btn-outline patient-photo-upload">${this.esc(this.tr(photo?'Change photo':'Upload photo'))}<input id="business-photo" type="file" accept="image/jpeg,image/png,image/webp"></label>${photo?this.button('remove-photo','Remove photo'):''}</div>`}</div></div>`;
  }
  async loadSlots(){
    const draft=this.draft;
    const version=this.slotVersion=(this.slotVersion||0)+1;
    const change=this.mode==='reschedule';
    const {doctor_id,service_id}=draft;
    const appointment_date=change?draft.requested_date:draft.appointment_date;
    const prefix=change?'requested_':'';
    draft[prefix+'start_time']='';draft[prefix+'end_time']='';
    this.slots=null;this.error='';this.slotLoading=false;
    if(!doctor_id||!service_id||!appointment_date){this.rerender();return;}
    const params=new URLSearchParams({doctor_id,service_id,appointment_date});
    if(change)params.set('appointment_id',draft.id);
    this.slotLoading=true;this.rerender();
    try {
      const result=await this.request('GET','/admin/appointments/availability?'+params);
      if(version===this.slotVersion) this.slots=result.data;
    } catch(error) {
      if(version===this.slotVersion) this.error=this.errorText(error);
    } finally {
      if(version===this.slotVersion){this.slotLoading=false;this.rerender();}
    }
  }
  field(field,readonly) {
    const e=this.esc; const key=field.key; const raw=this.draft[key]??''; const value=raw===true?'1':raw===false?'0':raw;
    const immutable=(this.meta.modules[this.module]?.mode==='fixed'&&key==='event')||(this.module==='roles'&&['role','module'].includes(key));
    const disabled=readonly||immutable||(this.module==='notification-rules'&&key==='reminder_hours'&&this.draft.event!=='reminder');
    const computed=(this.isAppointments() && ['end_time','requested_end_time'].includes(key)&&!!this.draft.service_id)||(this.module==='outstanding-balances'&&key==='amount_cents');
    const common=`${computed?'readonly ':''}name="${e(key)}" ${disabled?'disabled':''} ${field.required&&!disabled?'required':''}`;
    const birth=this.module==='patients'&&key==='date_of_birth'?`max="${e(this.meta.today)}"`:'';
    let input='';
    if(this.isAppointments()&&['create','reschedule'].includes(this.mode)&&['start_time','requested_start_time'].includes(key)&&!(this.mode==='reschedule'&&!this.draft.service_id)){
      const hint=this.slotLoading?'Loading availability':this.slots===null?'Select dentist, service and date':this.slots.length?'Available times':'No available times';
      return `<label class="form-field">${e(this.tr(field.label))}<select ${common}><option value="">${e(this.tr(hint))}</option>${(this.slots||[]).map(row=>`<option value="${e(row.start_time)}" ${value===row.start_time?'selected':''}>${e(row.start_time)} – ${e(row.end_time)}</option>`).join('')}</select></label>`;
    }
    if(field.type==='select') {
      const options=field.lookup?(this.meta.lookups[field.lookup]||[]).filter(option=>option.active!==false||String(option.value)===String(value)):(field.options||[]).map(v=>({value:String(v),label:key==='weekday'?['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][Number(v)]:['can_read','can_write','enabled','require_working_hours'].includes(key)?(Number(v)?'Yes':'No'):String(v)}));
      if(value!==''&&!options.some(option=>String(option.value)===String(value))) options.unshift({value:String(value),label:String(value)});
      input=`<select ${common} data-searchable><option value="">${e(this.tr('Select'))} ${e(this.tr(field.label))}</option>${options.map(option=>`<option value="${e(option.value)}" ${String(option.value)===String(value)?'selected':''}>${e(this.tr(option.label))}</option>`).join('')}</select>`;
    } else if(field.type==='textarea') input=`<textarea ${common} rows="3">${e(value)}</textarea>`;
    else if(field.type==='photo') input=`${this.draft.has_photo&&!this.photoRemoved?`<img class="business-photo" src="/admin/clinic/patient-photo/${Number(this.draft.id)}" alt="">`:''}${typeof value==='string'&&value.startsWith('data:image/')?`<img class="business-photo" src="${e(value)}" alt="">`:''}<input id="business-photo" type="file" accept="image/jpeg,image/png,image/webp" ${readonly?'disabled':''}>${!readonly?this.button('remove-photo','Remove photo'):''}`;
    else input=`<input type="${e(field.type)}" ${birth} ${common} value="${e(field.type==='password'?'':value)}" ${field.type==='number'?`min="0" step="${key==='quantity'||key==='minimum_stock'?'0.001':field.scale===100?'0.01':'1'}"`:''}>`;
    return `<label class="form-field ${['textarea','photo'].includes(field.type)?'wide':''}"><span>${e(this.tr(field.label))}${field.required?' <em>*</em>':''}</span>${input}</label>`;
  }
  printRows(rows,columns) {
    const sheet=document.createElement('section');
    sheet.className='clinic-print';
    const clinic=this.root.dataset.clinic||this.tr('Dinist system');
    const title=this.module==='payments'?'Receipt':this.module==='outstanding-balances'?'Invoice':this.title();
    sheet.innerHTML=`<h1>${this.esc(clinic)}</h1><h2>${this.esc(this.tr(title))}</h2>`+
      (this.meta.modules[this.module]?.mode==='report'
       ?`<p>${this.esc(this.from)} — ${this.esc(this.to)}</p><table><thead><tr>${columns.map(k=>`<th>${this.esc(this.label(k))}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${columns.map(k=>`<td>${this.cell(r,k)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
       :`<dl>${columns.filter(k=>!['id','commission_bps','reversal_reason'].includes(k)).map(k=>`<dt>${this.esc(this.label(k))}</dt><dd>${this.cell(rows[0],k)}</dd>`).join('')}</dl>`);
    if(this.module==='outstanding-balances') for(const line of rows[0].charges||[]){
      const item=document.createElement('p');
      item.textContent=`${line.description} · ${line.quantity} × USD ${line.unit_price_cents}`;
      sheet.append(item);
    }
    document.body.append(sheet);
    try {window.print();} finally {sheet.remove();}
  }
  exportReport() {
    const columns=this.columns();
    const quote=value=>{
      let text=String(value??'');
      if(/^[\s]*[=+@-]/.test(text)) text="'"+text;
      return '"'+text.replaceAll('"','""')+'"';
    };
    const lines=[columns.map(k=>this.label(k)),...this.data.map(r=>columns.map(k=>r[k]))];
    const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=`${this.module}-${this.from}-${this.to}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async confirmAction(message) {
    if(typeof HTMLDialogElement==='undefined')return confirm(message);
    if(this.confirming)return false;
    this.confirming=true;
    const dialog=document.createElement('dialog');
    dialog.className='clinic-confirm';
    dialog.setAttribute('aria-labelledby','clinic-question');
    dialog.innerHTML=`<form method="dialog"><h2 id="clinic-question">${this.esc(message)}</h2>
      <div class="business-actions"><button class="btn btn-outline" value="cancel" autofocus>${this.esc(this.tr('Cancel'))}</button>
      <button class="btn btn-primary" value="yes">${this.esc(this.tr('Confirm'))}</button></div></form>`;
    document.body.append(dialog);
    const page=this.page;
    try {
      const closed=new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}));
      dialog.showModal();
      await closed;
      return dialog.returnValue==='yes' && this.page===page;
    } finally { dialog.remove();this.confirming=false; }
  }
  async click(event) {
    const button=event.target.closest('[data-business]'); if(!button) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if(this.busy||button.disabled) return;
    const action=button.dataset.business; const id=Number(button.dataset.id); const row=this.data.find(r=>Number(r.id)===id)||this.summary?.schedule?.find(r=>Number(r.id)===id);
    if(action==='add-charge'||action==='remove-charge'){
      this.capture();this.draft.charges??=[];
      if(action==='add-charge')this.draft.charges.push({description:'',quantity:1,unit_price_cents:'0.00'});
      else if(await this.confirmAction(this.tr('Remove item?')))this.draft.charges.splice(id,1);
      this.invoiceTotal();this.rerender();return;
    }
    if(action==='print-record'||action==='print-report'){this.printRows(row?[row]:this.data,this.columns());return;}
    if(action==='export'){this.exportReport();return;}
    if(action==='follow-up'){
      this.patientTask={page:'appointments',patient:row.patient_id,doctor:row.doctor_id,visitDate:row.follow_up};
      this.navigate('appointments');return;
    }
    if(action==='pay'){this.patientTask={page:'payments',invoice:id,amount:row.balance_cents};this.navigate('payments');return;}
    if(action==='related') {
      this.related={page:button.dataset.page,id,field:button.dataset.page==='payments'?'invoice_id':'patient_id'};
      this.navigate(this.related.page);return;
    }
    if(action==='clear-related') {this.related=null;this.pageNumber=1;await this.load();return;}
    if(action==='view'&&this.isAppointments()){this.mode='visit-detail';this.draft=row;this.rerender();return;}
    if(this.module==='patients' && ['book','code'].includes(action)) {
      const page=action==='book'?'appointments':'access-codes';
      this.patientTask={page,id};
      this.navigate(page);
      return;
    }
    if(this.module==='patients' && ['create','view','edit','archive','unlink','restore'].includes(action)) this.savedPatient=null;
    if(action==='history') {try {this.history=(await this.request('GET',`/admin/notification-logs/${id}/attempts`)).data;this.mode='history';this.error='';}catch(error){this.error=this.errorText(error);}this.rerender();return;}
    if(action==='configure-bot') {await this.mutate(()=>this.request('POST','/admin/clinic/configure-bot'),result=>{this.notice=result.message;});return;}
    if(action==='queue-page') {
      this.queuePages = {...this.queuePages,[button.dataset.queue]:Number(button.dataset.page)};
      await this.load();
      return;
    }
    if(action==='reload') { this.meta=null; await this.load(); return; }
    if(action==='previous'||action==='next') { this.pageNumber+=action==='next'?1:-1; this.load(); return; }
    if(action==='back') { this.error=''; this.notice='';this.draft={};this.photoRemoved=false; if(this.page==='add-patient') this.navigate('patients'); else {this.mode='list';this.load();} return; }
    if(action==='create') { this.mode='create';this.slots=null;this.draft=this.defaults();if(this.related)this.draft[this.related.field]=this.related.id;this.photoRemoved=false;this.error='';this.rerender();return; }
    if(['view','edit'].includes(action)) { this.mode=action;this.draft={...row};this.photoRemoved=false;this.error='';this.rerender();return; }
    if(['reschedule','complete','reverse'].includes(action)) { this.slots=null; this.mode=action;this.draft={id,...(action==='reschedule'?{doctor_id:row.doctor_id,service_id:row.service_id,requested_date:row.appointment_date,requested_start_time:row.start_time?.slice(0,5),requested_end_time:row.end_time?.slice(0,5)}:{})};this.error='';if(action==='reschedule'&&row.service_id)await this.loadSlots();else this.rerender();return; }
    if(action==='remove-photo') { this.capture();this.draft[this.module==='clinic-settings'?'logo':'photo_data']=null;this.draft.has_photo=false;this.photoRemoved=true;this.rerender();return; }
    if(action==='test-bot') { await this.mutate(()=>this.request('POST','/admin/clinic/test-bot'),result=>{this.notice='Connected to @'+result.username;});return; }
    if(['start','no-show'].includes(action)){
      if(await this.confirmAction(this.tr(action==='start'?'Start treatment?':'Mark as no show?'))) await this.mutate(()=>this.request('POST',`/admin/appointments/${id}/${action}`,{}),()=>{this.notice=this.tr('Saved successfully.');});
      return;
    }
    if(action==='check-in') {
      if(await this.confirmAction(this.tr('Confirm check-in?'))) await this.mutate(()=>this.request('POST', '/admin/appointments/'+id+'/check-in',{}),()=>{this.notice=this.tr('Checked in');});
      return;
    }
    if(!await this.confirmAction(this.tr(action==='retry'?'Retry this failed delivery? An unconfirmed network send may already have arrived.':`Confirm ${action}?`))) return;
    if(['approve','decline'].includes(action)) await this.mutate(()=>this.request('POST',`/admin/appointments/${id}/decision`,{decision:action}),()=>{this.notice=this.tr('Saved successfully.');});
    else if(action==='cancellation') await this.mutate(()=>this.request('POST',`/admin/appointments/${id}/requests`,{type:'cancellation'}));
    else if(action==='retry') await this.mutate(()=>this.request('POST',`/admin/notification-logs/${id}/retry`,{confirm_unconfirmed:true}));
    else await this.mutate(()=>this.request('POST',`/admin/clinic/modules/${this.module}/${id}/actions`,{action}));
  }
  capture() {
    const form=this.root.querySelector('#business-form'); if(!form) return;
    this.draft={...this.draft,...Object.fromEntries(new FormData(form).entries())};
  }
  async submit(event) {
    if(event.target.id!=='business-form') return;
    event.preventDefault();event.stopImmediatePropagation(); if(this.busy) return;
    this.capture();
    const payload={};
    if(this.module==='outstanding-balances'){this.invoiceTotal();payload.charges=this.draft.charges||[];}
    for(const f of this.fields()) if(f.key in this.draft) payload[f.key]=this.draft[f.key];
    if(['payments','expenses','outstanding-balances','material-usage'].includes(this.module)&&this.mode!=='reverse'&&!await this.confirmAction(this.tr('Confirm this entry?')))return;
    if(this.module==='payments'&&this.mode==='create'&&!payload.reference?.trim()&&this.paymentKey) payload.reference='DINIST-'+this.paymentKey;
    if(this.module==='patients'&&this.photoRemoved) payload.photo_data=null;
    let path=`/admin/clinic/modules/${this.module}`; let method=this.draft.id?'PUT':'POST';
    if(this.meta.modules[this.module]?.mode==='settings') {method='PUT';path+='/1';}
    else if(this.draft.id) path+='/'+this.draft.id;
    if(this.mode==='reverse') { path=`/admin/clinic/modules/${this.module}/${this.draft.id}/actions`;method='POST';payload.action='reverse'; }
    if(this.mode==='reschedule') {path=`/admin/appointments/${this.draft.id}/requests`;method='POST';payload.type='reschedule';}
    if(this.mode==='complete') {path=`/admin/appointments/${this.draft.id}/complete`;method='POST';}
    if(this.isAppointments()&&this.mode==='create') {
      path='/admin/appointments';method='POST';payload.patient_name='Patient';payload.service='Service';payload.source='clinic';
    }
    if(this.module==='patients' && this.mode==='create') {
      payload.registered_on=this.meta.today;
      await this.mutate(async()=>{
        try {
          return await this.request(method,path,{...payload,check_duplicate:true});
        } catch(error) {
          const matches=error.errors?.matching_patients;
          if(!matches) throw error;
          const patients=matches.map(code=>this.meta.lookups.patients.find(option=>Number(option.value)===Number(code.slice(4)))?.label||code);
          if(!await this.confirmAction(patients.join('\n')+'\n'+this.tr('Possible duplicate. Register a different patient anyway?'))) return null;
          return this.request(method,path,payload);
        }
      },result=>{
        this.savedPatient=result.data;
        this.pageNumber=1;
        this.search='';
        this.patientFilters={};
      });
      return;
    }
    await this.mutate(()=>this.request(method,path,payload),result=>{
      if(result.data?.activation_code) this.notice=`Activation code: ${result.data.activation_code} · expires ${result.data.expires_at}. Copy it now; it will not be shown again.`;
      else this.notice=this.tr('Saved successfully.');
    });
  }
  async mutate(operation,callback) {
    const savedPage=this.page;
    this.busy=true;this.error='';this.rerender();
    try {
      const result=await operation(); if(this.page!==savedPage || (result===null && this.module==='patients' && this.mode==='create')) return; if(callback) callback(result);
      const keepForm=this.meta.modules[this.module]?.mode==='settings'||this.mode==='view';
      this.mode=keepForm?'edit':'list';
      if(this.page==='add-patient') {this.busy=false;this.navigate('patients');return;}
      this.meta=null;await this.init();
      await this.load();
    } catch(error) {if(this.page===savedPage) this.error=this.errorText(error);}
    finally {this.busy=false;this.rerender();}
  }
  errorText(error) {return error.errors?Object.entries(error.errors).flatMap(([key,values])=>values.map(value=>`${this.label(key)}: ${this.tr(value)}`)).join(' '):this.tr(error.message||'Unable to save.');}
  async change(event) {
    const id=event.target.id;
    if(id==='report-period'){this.period=event.target.value;await this.load();return;}
    if(event.target.dataset?.patientFilter) {
      this.savedPatient=null;
      this.patientFilters[event.target.dataset.patientFilter]=event.target.value;
      this.pageNumber=1;
      this.load();
      return;
    }
    if(event.target.closest('#business-form') && event.target.name) this.capture();
    if(['business-from','business-to','business-date','business-calendar-mode'].includes(id)) {
      if(id==='business-from') this.from=event.target.value;
      if(id==='business-to') this.to=event.target.value;
      if(id==='business-date') this.date=event.target.value;
      if(id==='business-calendar-mode') this.calendarMode=event.target.value;
      if(this.from&&this.to&&this.date) {this.pageNumber=1;this.load();} return;
    }
    const name=event.target.name;
    if(this.isAppointments() && ['create','reschedule'].includes(this.mode)){
      if(['doctor_id','service_id','appointment_date','requested_date'].includes(name)) await this.loadSlots();
      if(['start_time','requested_start_time'].includes(name)&&this.slots){
        const selected=this.slots.find(slot=>slot.start_time===event.target.value);
        this.draft[name.replace('start_time','end_time')]=selected?.end_time||'';
        this.rerender();
      }
      return;
    }
    if(this.module==='outstanding-balances' && ['service_id','unit_price_cents','quantity'].includes(name)){
      const service=this.meta.lookups.services.find(row=>String(row.value)===String(this.draft.service_id));
      if(name==='service_id'&&service){
        this.draft.unit_price_cents=service.price;
        this.draft.description=service.label;
      }
      this.invoiceTotal();
      if(name==='service_id')this.rerender();
    }
    if(id!=='business-photo') return;
    const file=event.target.files?.[0];if(!file) return;
    this.capture();
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2097152) {this.error='Use a JPG, PNG, or WebP photo up to 2 MB.';this.rerender();return;}
    const photoPage=this.page;const photoId=this.draft.id;
    try {
      const photo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Unable to read photo.'));reader.readAsDataURL(file);});
      if(this.page!==photoPage||this.draft.id!==photoId) return;
      this.draft[this.module==='clinic-settings'?'logo':'photo_data']=photo;this.draft.has_photo=false;this.photoRemoved=false;this.error='';this.rerender();
    } catch(error) {this.error=error.message;this.rerender();}
  }
  // Share the loading state while matching overview cards or list rows.
  pageLoading(page, label = 'Loading clinic data...') {
    const overview = ['dashboard', 'today-summary'].includes(page);
    const placeholders = overview
      ? `<div class="stat-grid">${'<div class="stat-card"></div>'.repeat(8)}</div><div class="card quick-section"></div>`
      : `<div class="card loading-rows">${'<span></span>'.repeat(5)}</div>`;
    return `<section class="admin-page-loading" role="status" aria-label="${this.esc(this.tr(label))}">
      <div aria-hidden="true">
        <div class="loading-title"></div>
        <div class="card filter-card"><span></span><span></span></div>
        ${placeholders}
      </div>
    </section>`;
  }
  dashboard() {
    const s = this.summary, permissions = this.meta.permissions;
    const t = key => this.esc(this.tr(key));
    const number = value => Number(value).toLocaleString(this.language());
    const money = value => Number(value).toLocaleString(this.language(), {style:'currency', currency:'USD'});
    const date = day => new Date(day+'T00:00:00').toLocaleDateString(this.language(), {day:'numeric',month:'short',year:'numeric'});
    const empty = '<p class="queue-empty">'+t('No records found')+'</p>';
    const link = (page,label) => `<button class="btn btn-outline" data-go="${page}">${t(label)}</button>`;
    const panel = (title,body,action='') => `<section class="card desk-panel"><header><h2>${t(title)}</h2>${action}</header>${body||empty}</section>`;
    const queue = (rows,requests) => {
      if (!rows) return '';
      const items = rows.map(row => {
        const attr = `data-id="${Number(row.id)}"`;
        let actions = '';
        if (permissions.appointments?.write) {
          if (row.request_type) {
            actions = link(row.request_type==='cancellation'?'cancellation-requests':'reschedule-requests','View');
          } else if (row.status==='pending') {
            actions = this.button('approve','Approve',attr,true)+this.button('decline','Decline',attr);
          } else if(row.checked_in_at) actions=this.treatmentAction(row);
          else if (!row.checked_in_at) actions = this.button('check-in','Check in',attr,true);
        }
        const time = new Date('2000-01-01T'+row.start_time.slice(0,5)).toLocaleTimeString(this.language(),{hour:'2-digit',minute:'2-digit',hour12:false});
        return `<article><time>${requests?date(row.appointment_date)+' · ':''}${time}</time>
          <div><strong>${this.esc(row.patient_name)}</strong><small>${this.esc(row.service)} · ${this.esc(row.dentist)}</small></div>
          <span class="desk-state">${t(row.started_at?'In treatment':row.checked_in_at?'Checked in':row.request_type||row.status)}</span><div class="desk-actions">${actions}</div></article>`;
      }).join('');
      const key = requests?'requests':'schedule';
      const {page,pages} = s[key+'_pagination'] || {page:1,pages:1};
      const move = (label,index) => this.button('queue-page',label,'data-queue="'+key+'" data-page="'+index+'"');
      const pager = pages>1 ? '<div class="desk-actions">'+(page>1?move('Previous',page-1):'')+number(page)+' / '+number(pages)+(page<pages?move('Next',page+1):'')+'</div>' : '';
      return panel(requests?'Pending Requests':"Today's Appointments",items?`<div class="desk-queue" tabindex="0">${items}</div>`+pager:empty,link(requests?'pending-requests':'appointments','View all'));
    };
    const chart = (days,title,cash=false) => {
      if (!days) return '';
      const peak = days.reduce((max,row)=>Math.max(max,Number(row.total)),1);
      return panel(title,days.length?`<div class="desk-chart" tabindex="0">${days.map(row=>`<div><time>${date(row.day)}</time><i style="width:${100*row.total/peak}%"></i><b>${cash?money(row.total/100):number(row.total)}</b></div>`).join('')}</div>`:'');
    };
    const metrics = [['Total Patients',s.patients],['Appointments in range',s.appointments],['Completed Treatments',s.completed],['Completed today',s.completed_today],['Upcoming appointments',s.upcoming],['Revenue today',s.revenue_today],['Outstanding Balances',s.outstanding],['Payments in range',s.payments]]
      .filter(([,value])=>value!=null).map(([label,value])=>`<div class="card"><span>${t(label)}</span><strong>${['Payments in range','Revenue today','Outstanding Balances'].includes(label)?money(value):number(value)}</strong></div>`).join('');
    const stock = s.materials?.map(item=>`<article><strong>${this.esc(item.name)}</strong><span>${number(item.quantity)} / ${number(item.minimum_stock)}</span></article>`).join('');
    const shortcuts = [['patients','add-patient','Register patient'],['appointments','appointments','Appointments'],['finance','outstanding-balances','Outstanding Balances']]
      .filter(([group])=>permissions[group]?.read && permissions[group]?.write).map(([,page,label])=>link(page,label)).join('');
    return this.heading(this.title(), 'Live clinic data', this.button('reload','Refresh'))+
      `<div class="clinic-desk"><div class="desk-actions">${shortcuts}</div>
      ${s.schedule && this.page==='dashboard'?`<label class="desk-search">${t('Search appointments')}<input type="search" id="business-search" maxlength="100" value="${this.esc(this.search)}"></label>`:''}
      ${queue(s.schedule,false)}${queue(s.requests,true)}
      ${this.page==='today-summary'?'':this.filters(true)}
      <div class="stat-grid desk-metrics">${metrics}</div>
      <div class="desk-plots">${chart(s.visit_days,'Appointments per day')}${chart(s.payment_days,'Payments per day',true)}</div>
      ${s.recent_visits?panel('Recent appointments',s.recent_visits.map(r=>`<article><time>${date(r.appointment_date)}</time><strong>${this.esc(r.patient_name)}</strong>${this.cell(r,'status')}</article>`).join('')):''}
      ${s.materials?panel('Low stock materials',stock,link('material-stock','View all')):''}</div>`;
  }
  calendar() {
    const grouped=new Map();for(const row of this.data){if(!grouped.has(row.appointment_date))grouped.set(row.appointment_date,[]);grouped.get(row.appointment_date).push(row);}
    const base=new Date(`${this.calendarMode==='month'?this.date.slice(0,7)+'-01':this.date}T00:00:00Z`);
    const count=this.calendarMode==='day'?1:this.calendarMode==='week'?7:new Date(base.getUTCFullYear(),base.getUTCMonth()+1,0).getDate();
    return this.heading(this.title(),'Doctor working hours are managed under Doctors & Staff.',this.button('reload','Refresh'))+`<section class="filter-card card"><div class="filter-grid"><label>${this.esc(this.tr('Date'))}<input id="business-date" type="date" value="${this.esc(this.date)}"></label><label>${this.esc(this.tr('View'))}<select id="business-calendar-mode">${['day','week','month'].map(mode=>`<option ${this.calendarMode===mode?'selected':''} value="${mode}">${this.esc(this.tr(mode))}</option>`).join('')}</select></label><a class="btn btn-outline" href="/admin?page=working-hours">${this.esc(this.tr('Working Hours'))}</a></div></section><div class="business-calendar ${this.calendarMode==='day'?'business-calendar-day':''}">${Array.from({length:count},(_,index)=>{const date=new Date(base);date.setUTCDate(date.getUTCDate()+index);const key=date.toISOString().slice(0,10);return `<section class="card business-calendar-cell"><h3>${this.esc(key)}</h3>${(grouped.get(key)||[]).map(row=>`<div class="business-calendar-booking"><strong>${this.esc(row.start_time.slice(0,5))}–${this.esc(row.end_time.slice(0,5))}</strong><p>${this.esc(row.patient_name)}</p><small>${this.esc(row.doctor_name)} · ${this.esc(this.tr(row.status))}</small><div class="business-row-actions">${this.actions(row)}</div></div>`).join('')||`<p class="muted-note">${this.esc(this.tr('No appointments'))}</p>`}</section>`;}).join('')}</div>${this.result.last_page>1?`<p class="employee-form-note">${this.esc(this.tr('More appointments'))}: ${this.pageNumber}/${this.result.last_page} ${this.button('previous','Previous',this.pageNumber<=1?'disabled':'')}${this.button('next','Next',this.pageNumber>=this.result.last_page?'disabled':'')}</p>`:''}`;
  }
}
