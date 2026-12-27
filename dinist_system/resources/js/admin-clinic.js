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
      if (event.target.closest('#business-form') && event.target.name) this.draft[event.target.name] = event.target.value;
      if (event.target.id !== 'business-search' || event.isComposing) return;
      this.search = event.target.value; clearTimeout(this.searchTimer);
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
    const symbols={view:'eye',edit:'pencil',archive:'archive',restore:'undo',approve:'check',decline:'x',complete:'clipboardCheck',cancellation:'calendarX',reschedule:'calendarClock',reverse:'undo',void:'fileX',revoke:'keyOff',unlink:'unlink',retry:'refresh',history:'history',inherit:'undo'};
    return `<button type="button" class="btn btn-outline business-icon-action action-${action}" data-business="${action}" title="${this.esc(this.tr(label))}" aria-label="${this.esc(this.tr(label))}" ${extra} ${this.busy?'disabled':''}>${this.icon(symbols[action]||'list',18)}</button>`;
  }
  canonical() { return this.moduleFor(this.page); }
  html(page) {
    if (page !== this.page) {
      this.meta = null; this.data = []; this.result = {}; this.page = page; this.module = this.moduleFor(page); this.mode = page === 'add-patient' ? 'create' : 'list'; this.pageNumber = 1; this.search = ''; this.status = ''; this.error = ''; this.notice = ''; this.draft = {}; this.load();
    }
    if (this.loading) return this.pageLoading(page);
    if (page === 'dashboard' && this.error) return `<section class="card form-card" role="alert">${this.esc(this.error)} ${this.button('reload','Try again')}</section>`;
    if (!this.meta && this.error) return `<section class="card form-card"><p role="alert">${this.esc(this.error)}</p>${this.button('reload','Try again')}</section>`;
    if (!this.meta) return this.pageLoading(page);
    const message = this.error ? `<div class="employee-form-errors" role="alert">${this.esc(this.error)} ${this.button('reload','Try again')}</div>` : '';
    const notice = this.notice ? `<div class="employee-form-note" role="status">${this.esc(this.notice)}</div>` : '';
    if (this.mode === 'history') return message + this.heading('Delivery history','',this.button('back','Back to list')) + `<section class="card form-card"><pre class="business-history">${this.esc((this.history||[]).map(row=>`${row.created_at} · ${row.status} · ${row.error||('Telegram message '+(row.telegram_message_id||'—'))}`).join('\n'))}</pre></section>`;
    if (this.mode !== 'list') return message + notice + this.form();
    if (this.error && !this.meta.modules[this.module] && !this.special.includes(page)) return message;
    if (['dashboard','today-summary'].includes(page)) return message+notice+this.dashboard();
    return message + notice + (['calendar','doctor-schedule'].includes(page) ? this.calendar() : this.list());
  }
  title() { return this.meta?.titles?.[this.page] || ({dashboard:'Clinic overview','today-summary':"Today's Summary",appointments:'All Appointments','pending-requests':'Pending Requests','dashboard-pending':'Pending Requests',calendar:'Calendar','doctor-schedule':'Doctor Schedule','cancellation-requests':'Cancellation Requests','reschedule-requests':'Reschedule Requests','notification-logs':'Notification Logs',doctors:'Doctor List',patients:'Patient List','patient-registration':'Patient Details','add-patient':'Add Patient',services:'Service List','service-prices':'Prices & Duration','service-categories':'Categories','patient-medical-history':'Medical History','patient-history':'Treatment History','working-hours':'Working Hours','outstanding-balances':'Outstanding Balances',payments:'Payment Records','doctor-commission':'Doctor Commission','commission-reports':'Commission Reports','material-stock':'Material Stock','material-usage':'Material Usage',expenses:'Expenses','cost-summary':'Cost Summary','access-codes':'Access Codes','notification-templates':'Notification Templates','notification-rules':'Notification Rules','telegram-bot':'Telegram Bot Setup','booking-rules':'Booking Rules','clinic-settings':'Clinic Settings','audit-logs':'Audit Logs',roles:'Roles & Permissions','staff-permissions':'Staff Permissions'})[this.page] || this.module; }
  group() { return this.meta?.modules[this.module]?.group || (this.page==='doctors'?'staff':this.page==='notification-logs'?'settings':['dashboard','today-summary'].includes(this.page)?'dashboard':'appointments'); }
  writable() { return !!this.meta?.permissions[this.group()]?.write && (!['roles','staff-permissions'].includes(this.module) || this.meta.super_admin); }
  isAppointments() { return ['appointments','pending-requests','dashboard-pending','cancellation-requests','reschedule-requests','calendar','doctor-schedule'].includes(this.page); }
  async load(keepFocus=false) {
    const generation = ++this.generation;
    this.loading = true;
    if (this.meta) this.rerender();
    try {
      // The summary endpoint defaults to the same clinic month as bootstrap.
      if (this.page === 'dashboard') {
        const range = this.from && this.to ? '?' + new URLSearchParams({from:this.from, to:this.to}) : '';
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
      const params = new URLSearchParams({page:this.pageNumber,per_page:15,search:this.search});
      if (this.status) params.set('status',this.status);
      if (['doctor-commission','commission-reports','cost-summary','dashboard','today-summary'].includes(this.page)) { params.set('from',this.page==='today-summary'?this.meta.today:this.from); params.set('to',this.page==='today-summary'?this.meta.today:this.to); }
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
      if (this.page==='add-patient' && !this.draft.id) this.draft=this.defaults();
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
    return `<section class="filter-card card"><div class="filter-grid">${reports?`<label>${this.esc(this.tr('From date'))}<input id="business-from" type="date" value="${this.esc(this.from)}"></label><label>${this.esc(this.tr('To date'))}<input id="business-to" type="date" value="${this.esc(this.to)}"></label>`:`<label class="search-field">${this.esc(this.tr('Search'))}<input id="business-search" type="search" value="${this.esc(this.search)}"></label>`}</div></section>`;
  }
  columns() {
    if(this.isAppointments()) return ['id','patient_name','doctor_name','service','appointment_date','start_time','end_time','source','status','request_type','requested_date','requested_start_time','requested_end_time'];
    if(this.page==='doctors') return ['id','name','email','phone','status'];
    if(this.page==='notification-logs') return ['id','appointment_id','event','recipient','status','error','sent_at'];
    if(this.module==='audit-logs') return ['id','user_name','action','module','record_id','ip_address','created_at'];
    if(this.meta.modules[this.module]?.mode==='report') return this.data.length ? Object.keys(this.data[0]) : [];
    const fields = this.meta.modules[this.module]?.fields || [];
    let columns=['id',...fields.filter(f=>!['photo','password','textarea'].includes(f.type)&&f.key!=='expires_hours').map(f=>f.key)];
    if(this.module==='patients') columns=['id','patient_name','gender','date_of_birth','phone','email','registered_on','status','telegram_user_id'];
    if(this.module==='outstanding-balances') columns.push('commission_bps','paid_cents','balance_cents','payment_status','status');
    if(this.module==='material-stock') columns.push('quantity','stock_status');
    if(this.module==='material-usage') columns.push('unit_cost_cents','cost_cents','status');
    if(['payments','expenses'].includes(this.module)) columns.push('status','reversal_reason');
    if(this.module==='access-codes') columns.push('expires_at','used_at','status');
    return [...new Set(columns)];
  }
  label(key) {
    const meta=this.meta.modules[this.module]?.fields.find(f=>f.key===key);
    return this.tr(meta?.label || ({id:'ID',patient_name:'Patient Name',doctor_name:'Doctor',appointment_date:'Date',start_time:'Start Time',end_time:'End Time',source:'Source',status:'Status',request_type:'Requested Change',appointment_id:'Appointment ID',event:'Event',recipient:'Recipient',error:'Error',sent_at:'Sent At',patient_id:'Patient',service_id:'Service',doctor_id:'Doctor',paid_cents:'Paid',balance_cents:'Balance',amount_cents:'Amount',commission_cents:'Commission',payments_cents:'Payments',commission_bps:'Commission Rate (%)',material_cost_cents:'Material Cost',expenses_cents:'Expenses',total_cents:'Total',stock_status:'Stock Status',quantity:'Quantity',expires_at:'Expiry Date',used_at:'Used At',telegram_user_id:'Telegram User ID'})[key] || key.replaceAll('_',' '));
  }
  cell(row,key) {
    if(key==='patient_name' && this.module==='patients') {
      const photo=row.has_photo?`<img src="/admin/clinic/patient-photo/${Number(row.id)}" alt="" loading="lazy">`:this.icon('profile',25);
      return `<div class="patient-name-cell"><span class="patient-list-avatar">${photo}</span><span class="patient-identity"><strong>${this.esc(this.language()==='km'&&row.khmer_name?row.khmer_name:row.first_name+' '+row.last_name)}</strong><small>PAT-${String(row.id).padStart(3,'0')}</small></span></div>`;
    }
    const field=this.meta.modules[this.module]?.fields.find(f=>f.key===key);
    let value=row[key];
    if(field?.lookup) value=this.meta.lookups[field.lookup]?.find(option=>String(option.value)===String(value))?.label||value;
    if(key==='reminder_hours'&&row.event!=='reminder') value='—';
    if(key==='weekday') value=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][Number(value)];
    if(['can_read','can_write','enabled','require_working_hours'].includes(key)) value=Number(value)?'Yes':'No';
    if(key==='status'||key==='payment_status'||key==='stock_status') return `<span class="badge ${['active','confirmed','sent','posted','paid','in_stock','completed'].includes(value)?'success':['failed','declined','void','low_stock','reversed'].includes(value)?'danger':'warning'}">${this.esc(this.tr(value||'—'))}</span>`;
    return this.esc(this.tr(String(value??'—')));
  }
  actions(row) {
    if(this.page==='notification-logs') return this.actionButton('history','Delivery history',`data-id="${Number(row.id)}"`)+(this.writable()&&row.status==='failed'?this.actionButton('retry','Retry send',`data-id="${Number(row.id)}"`):'');
    if(!this.writable()) return '';
    const attr=`data-id="${Number(row.id)}"`;
    if(this.isAppointments()) {
      if(row.status==='pending'||row.request_type) return this.actionButton('approve','Approve',attr)+this.actionButton('decline','Decline',attr);
      if(row.status==='confirmed') return this.actionButton('complete','Complete visit',attr)+this.actionButton('cancellation','Request cancellation',attr)+this.actionButton('reschedule','Request reschedule',attr);
      return '';
    }
    if(this.page==='notification-logs') return row.status==='failed'?this.actionButton('retry','Retry send',attr):'';
    const mode=this.meta.modules[this.module]?.mode;
    if(['readonly','report'].includes(mode)||this.page==='doctors') return '';
    if(this.module==='staff-permissions') return this.actionButton('edit','Edit',attr)+this.actionButton('inherit','Use role defaults',attr);
    if(mode==='code') return row.status==='active'?this.actionButton('revoke','Revoke',attr):'';
    if(mode==='ledger') return row.status==='posted'?this.actionButton('reverse','Reverse',attr):'';
    let actions=this.actionButton('view','View',attr)+this.actionButton('edit','Edit',attr);
    if(mode==='invoice') return actions+(row.status==='active'?this.actionButton('void','Void invoice',attr):'');
    if(mode==='crud') actions+=this.actionButton(row.status==='archived'?'restore':'archive',row.status==='archived'?'Restore':'Archive',attr);
    if(this.module==='patients'&&row.telegram_user_id) actions+=this.actionButton('unlink','Unlink Telegram',attr);
    return actions;
  }
  list() {
    const definition=this.meta.modules[this.module]; const report=definition?.mode==='report';
    const create=this.writable()&&((['crud','ledger','invoice','code'].includes(definition?.mode)||this.module==='staff-permissions')||this.page==='appointments');
    const columns=this.columns();
    const heading=this.heading(this.title(),['roles','staff-permissions'].includes(this.module)?'Staff overrides take priority over role defaults. Super Admin always has full access.':'Changes are saved to the clinic database.',(create?this.button('create',this.page==='appointments'?'Add appointment':this.module==='access-codes'?'Generate access code':'Add','',true):'')+this.button('reload','Refresh'));
    const table=`<section class="table-card card"><div class="table-heading"><h2>${this.esc(this.tr(this.title()))}</h2><span>${this.result.total??this.data.length} ${this.esc(this.tr('records'))}</span></div><div class="table-scroll"><table><thead><tr>${columns.map(c=>`<th>${this.esc(this.label(c))}</th>`).join('')}<th>${this.esc(this.tr('Actions'))}</th></tr></thead><tbody>${this.data.length?this.data.map(row=>`<tr>${columns.map(key=>`<td>${this.cell(row,key)}</td>`).join('')}<td><div class="business-row-actions">${this.actions(row)}</div></td></tr>`).join(''):`<tr><td colspan="${columns.length+1}" class="empty-state"><b>${this.esc(this.tr('No records found'))}</b></td></tr>`}</tbody></table></div><div class="table-footer"><span>${this.pageNumber} / ${this.result.last_page||1}</span><div class="pagination">${this.button('previous','Previous',this.pageNumber<=1?'disabled':'')}${this.button('next','Next',this.pageNumber>=(this.result.last_page||1)?'disabled':'')}</div></div></section>`;
    return heading+this.filters(report)+table;
  }
  defaults() {
    const draft={status:'active',price_cents:'0.00',unit_cost_cents:'0.00',discount_cents:'0.00',amount_cents:'0.00',commission_bps:'0.00',duration_minutes:30,minimum_stock:'0',expires_hours:24,gender:'Male',blood_group:'Unknown',weekday:1,method:'cash',type:'usage'};
    for(const f of this.fields()) if(f.type==='date') draft[f.key]=this.meta.today;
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
    if(this.mode==='complete') return [{key:'notes',label:'Treatment notes',type:'textarea'}];
    if(this.mode==='reverse') return [{key:'reason',label:'Reversal reason',type:'textarea',required:true}];
    return this.meta.modules[this.module]?.fields||[];
  }
  form() {
    const viewing=this.mode==='view'; const settings=this.meta.modules[this.module]?.mode==='settings';
    const readonly=viewing||!this.writable();
    let hint=settings?'Changes are saved to the clinic database.':this.isAppointments()?'Booking requests require clinic approval.':'Fields marked * are required';
    if(this.module==='notification-templates') hint='Available placeholders: {patient}, {service}, {date}, {time}, {doctor}, {clinic}, {timezone}, {status}';
    if(this.module==='access-codes') hint='The six-digit code is shown once. Give it directly to the patient. Generating a new code revokes older unused codes.';
    if(this.module==='material-stock') hint='Use Material Usage to record receipts and usage. Stock quantities are calculated from posted movements.';
    return this.heading(this.title(),hint,this.button('back','Back to list'))+`<div class="form-layout"><section class="card form-card"><form id="business-form">${this.module==='patients'?this.patientPhoto(readonly):''}<div class="form-grid">${this.fields().filter(field=>this.module!=='patients'||field.type!=='photo').map(field=>this.field(field,readonly)).join('')}</div>${settings&&this.module==='telegram-bot'?`<p class="muted-note">${this.esc(this.tr(this.draft.token_configured?'Bot token is configured. Blank keeps the current token.':'Bot token is not configured.'))}</p>`:''}<div class="form-actions">${this.button('back','Cancel')}${readonly?'':`<button class="btn btn-primary" type="submit" ${this.busy?'disabled':''}>${this.esc(this.tr(this.busy?'Saving...':'Save changes'))}</button>`}${settings&&this.module==='telegram-bot'&&this.writable()?this.button('test-bot','Test connection')+this.button('configure-bot','Apply Mini App menu'):''}</div></form></section><aside class="card form-side"><div class="form-side-icon">${this.icon('tooth',28)}</div><h3>${this.esc(this.tr('Clinic database'))}</h3><p>${this.esc(this.tr(hint))}</p></aside></div>`;
  }
  // Preserve the original patient photo header within the persisted form.
  patientPhoto(readonly) {
    const draftPhoto=typeof this.draft.photo_data==='string'&&this.draft.photo_data.startsWith('data:image/')?this.draft.photo_data:'';
    const storedPhoto=this.draft.has_photo&&!this.photoRemoved?`/admin/clinic/patient-photo/${Number(this.draft.id)}`:'';
    const photo=draftPhoto||storedPhoto;
    return `<div class="patient-profile"><div class="patient-photo-preview">${photo?`<img src="${this.esc(photo)}" alt="">`:this.icon('profile',42)}</div><div class="patient-profile-details"><h3>${this.esc(this.tr('Profile Photo'))}</h3><p>JPG, PNG, WebP · 2 MB</p>${readonly?'':`<div class="patient-photo-actions"><label class="btn btn-outline patient-photo-upload">${this.esc(this.tr(photo?'Change photo':'Upload photo'))}<input id="business-photo" type="file" accept="image/jpeg,image/png,image/webp"></label>${photo?this.button('remove-photo','Remove photo'):''}</div>`}</div></div>`;
  }
  field(field,readonly) {
    const e=this.esc; const key=field.key; const raw=this.draft[key]??''; const value=raw===true?'1':raw===false?'0':raw;
    const immutable=(this.meta.modules[this.module]?.mode==='fixed'&&key==='event')||(this.module==='roles'&&['role','module'].includes(key));
    const disabled=readonly||immutable||(this.module==='notification-rules'&&key==='reminder_hours'&&this.draft.event!=='reminder');
    const common=`name="${e(key)}" ${disabled?'disabled':''} ${field.required&&!disabled?'required':''}`;
    let input='';
    if(field.type==='select') {
      const options=field.lookup?(this.meta.lookups[field.lookup]||[]).filter(option=>option.active!==false||String(option.value)===String(value)):(field.options||[]).map(v=>({value:String(v),label:key==='weekday'?['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][Number(v)]:['can_read','can_write','enabled','require_working_hours'].includes(key)?(Number(v)?'Yes':'No'):String(v)}));
      if(value!==''&&!options.some(option=>String(option.value)===String(value))) options.unshift({value:String(value),label:String(value)});
      input=`<select ${common} data-searchable><option value="">${e(this.tr('Select'))} ${e(this.tr(field.label))}</option>${options.map(option=>`<option value="${e(option.value)}" ${String(option.value)===String(value)?'selected':''}>${e(this.tr(option.label))}</option>`).join('')}</select>`;
    } else if(field.type==='textarea') input=`<textarea ${common} rows="3">${e(value)}</textarea>`;
    else if(field.type==='photo') input=`${this.draft.has_photo&&!this.photoRemoved?`<img class="business-photo" src="/admin/clinic/patient-photo/${Number(this.draft.id)}" alt="">`:''}${typeof value==='string'&&value.startsWith('data:image/')?`<img class="business-photo" src="${e(value)}" alt="">`:''}<input id="business-photo" type="file" accept="image/jpeg,image/png,image/webp" ${readonly?'disabled':''}>${!readonly?this.button('remove-photo','Remove photo'):''}`;
    else input=`<input type="${e(field.type)}" ${common} value="${e(field.type==='password'?'':value)}" ${field.type==='number'?`min="0" step="${key==='quantity'||key==='minimum_stock'?'0.001':field.scale===100?'0.01':'1'}"`:''}>`;
    return `<label class="form-field ${['textarea','photo'].includes(field.type)?'wide':''}"><span>${e(this.tr(field.label))}${field.required?' <em>*</em>':''}</span>${input}</label>`;
  }
  async click(event) {
    const button=event.target.closest('[data-business]'); if(!button) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if(this.busy||button.disabled) return;
    const action=button.dataset.business; const id=Number(button.dataset.id); const row=this.data.find(r=>Number(r.id)===id);
    if(action==='history') {try {this.history=(await this.request('GET',`/admin/notification-logs/${id}/attempts`)).data;this.mode='history';this.error='';}catch(error){this.error=this.errorText(error);}this.rerender();return;}
    if(action==='configure-bot') {await this.mutate(()=>this.request('POST','/admin/clinic/configure-bot'),result=>{this.notice=result.message;});return;}
    if(action==='reload') { this.meta=null; await this.load(); return; }
    if(action==='previous'||action==='next') { this.pageNumber+=action==='next'?1:-1; this.load(); return; }
    if(action==='back') { this.error=''; this.notice='';this.draft={};this.photoRemoved=false; if(this.page==='add-patient') this.navigate('patients'); else {this.mode='list';this.load();} return; }
    if(action==='create') { this.mode='create';this.draft=this.defaults();this.photoRemoved=false;this.error='';this.rerender();return; }
    if(['view','edit'].includes(action)) { this.mode=action;this.draft={...row};this.photoRemoved=false;this.error='';this.rerender();return; }
    if(['reschedule','complete','reverse'].includes(action)) { this.mode=action;this.draft={id,...(action==='reschedule'?{requested_date:row.appointment_date,requested_start_time:row.start_time?.slice(0,5),requested_end_time:row.end_time?.slice(0,5)}:{})};this.error='';this.rerender();return; }
    if(action==='remove-photo') { this.capture();this.draft.photo_data=null;this.draft.has_photo=false;this.photoRemoved=true;this.rerender();return; }
    if(action==='test-bot') { await this.mutate(()=>this.request('POST','/admin/clinic/test-bot'),result=>{this.notice='Connected to @'+result.username;});return; }
    if(!confirm(this.tr(action==='retry'?'Retry this failed delivery? An unconfirmed network send may already have arrived.':`Confirm ${action}?`))) return;
    if(['approve','decline'].includes(action)) await this.mutate(()=>this.request('POST',`/admin/appointments/${id}/decision`,{decision:action}));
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
    this.capture(); const payload={};for(const f of this.fields()) if(f.key in this.draft) payload[f.key]=this.draft[f.key];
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
    await this.mutate(()=>this.request(method,path,payload),result=>{
      if(result.data?.activation_code) this.notice=`Activation code: ${result.data.activation_code} · expires ${result.data.expires_at}. Copy it now; it will not be shown again.`;
      else this.notice=this.tr('Saved successfully.');
    });
  }
  async mutate(operation,callback) {
    const savedPage=this.page;
    this.busy=true;this.error='';this.rerender();
    try {
      const result=await operation(); if(this.page!==savedPage) return; if(callback) callback(result);
      const keepForm=this.meta.modules[this.module]?.mode==='settings'||this.mode==='view';
      this.mode=keepForm?'edit':'list';
      this.meta=null;await this.init();
      if(this.page==='add-patient') {this.busy=false;this.navigate('patients');return;}
      await this.load();
    } catch(error) {if(this.page===savedPage) this.error=this.errorText(error);}
    finally {this.busy=false;this.rerender();}
  }
  errorText(error) {return error.errors?Object.entries(error.errors).flatMap(([key,values])=>values.map(value=>`${this.label(key)}: ${this.tr(value)}`)).join(' '):this.tr(error.message||'Unable to save.');}
  async change(event) {
    const id=event.target.id;
    if(event.target.closest('#business-form') && event.target.name) this.capture();
    if(['business-from','business-to','business-date','business-calendar-mode'].includes(id)) {
      if(id==='business-from') this.from=event.target.value;
      if(id==='business-to') this.to=event.target.value;
      if(id==='business-date') this.date=event.target.value;
      if(id==='business-calendar-mode') this.calendarMode=event.target.value;
      if(this.from&&this.to&&this.date) {this.pageNumber=1;this.load();} return;
    }
    if(event.target.name==='service_id'||event.target.name==='start_time') {
      this.capture();
      const service=this.meta.lookups.services.find(row=>String(row.value)===String(this.draft.service_id));
      if(service&&this.mode==='create'&&this.module==='outstanding-balances') {this.draft.amount_cents=service.price;this.draft.description=service.label;this.rerender();}
      if(service&&this.mode==='create'&&this.isAppointments()&&this.draft.start_time) {
        const [h,m]=this.draft.start_time.split(':').map(Number);const end=h*60+m+Number(service.duration);
        if(end>=1440) this.error='The service must end on the same day.';
        else {this.draft.end_time=`${String(Math.floor(end/60)).padStart(2,'0')}:${String(end%60).padStart(2,'0')}`;this.error='';}
        this.rerender();
      }
    }
    if(id!=='business-photo') return;
    const file=event.target.files?.[0];if(!file) return;
    this.capture();
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2097152) {this.error='Use a JPG, PNG, or WebP photo up to 2 MB.';this.rerender();return;}
    const photoPage=this.page;const photoId=this.draft.id;
    try {
      const photo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Unable to read photo.'));reader.readAsDataURL(file);});
      if(this.page!==photoPage||this.draft.id!==photoId) return;
      this.draft.photo_data=photo;this.draft.has_photo=false;this.photoRemoved=false;this.error='';this.rerender();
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
    const s=this.summary;
    const cards=[['Total Patients',s.patients,'blue','patients','patients'],['Active Patients',s.active_patients,'green','patients','patients'],['Total Dentists',s.doctors,'purple','staff','doctors'],['Clinic Staff',s.staff,'orange','staff','employees'],['Appointments in range',s.appointments,'cyan','calendarClock','appointments'],['Completed Treatments',s.completed,'pink','tooth','patient-history'],['Payments in range',`USD ${s.payments??'0.00'}`,'blue','wallet','payments'],['Pending Appointments',s.pending,'red','clock','pending-requests']];
    return this.heading(this.title(),'Live clinic data',this.button('reload','Refresh'))+(this.page==='today-summary'?'':this.filters(true))+`<div class="stat-grid">${cards.map(([label,value,tone,icon,page])=>`<button class="stat-card ${tone}" data-go="${page}"><span class="stat-icon">${this.icon(icon,24)}</span><span class="stat-copy"><span>${this.esc(this.tr(label))}</span><strong>${this.esc(value??0)}</strong><small>${this.esc(this.tr('View'))} →</small></span></button>`).join('')}</div><section class="card quick-section"><div class="section-title"><h2>${this.esc(this.tr('Quick access'))}</h2></div><div class="quick-links">${[['Patients','patients','patients'],['Appointments','appointments','calendarClock'],['Services','services','tooth'],['Payments','payments','wallet'],['Material Stock','material-stock','layers'],['Notification Logs','notification-logs','announcements']].map(([label,page,symbol])=>`<button data-go="${page}"><span>${this.icon(symbol,22)}</span>${this.esc(this.tr(label))}</button>`).join('')}</div></section><div class="dashboard-bottom"><section class="card form-card"><h2>${this.esc(this.tr("Today's Summary"))}</h2><p>${this.esc(this.tr('Appointments'))}: <strong>${Number(s.today||0)}</strong></p><p>${this.esc(this.tr('Low stock materials'))}: <strong>${Number(s.low_stock||0)}</strong></p></section><section class="card form-card"><h2>${this.esc(this.tr('Recent appointments'))}</h2><div class="recent-list">${(s.recent||[]).map(row=>`<div><span><b>${this.esc(row.patient_name)}</b><small>${this.esc(row.appointment_date)} ${this.esc(row.start_time)}</small></span><span class="badge">${this.esc(this.tr(row.status))}</span></div>`).join('')||this.esc(this.tr('No records found'))}</div></section></div>`;
  }
  calendar() {
    const grouped=new Map();for(const row of this.data){if(!grouped.has(row.appointment_date))grouped.set(row.appointment_date,[]);grouped.get(row.appointment_date).push(row);}
    const base=new Date(`${this.calendarMode==='month'?this.date.slice(0,7)+'-01':this.date}T00:00:00Z`);
    const count=this.calendarMode==='day'?1:this.calendarMode==='week'?7:new Date(base.getUTCFullYear(),base.getUTCMonth()+1,0).getDate();
    return this.heading(this.title(),'Doctor working hours are managed under Doctors & Staff.',this.button('reload','Refresh'))+`<section class="filter-card card"><div class="filter-grid"><label>${this.esc(this.tr('Date'))}<input id="business-date" type="date" value="${this.esc(this.date)}"></label><label>${this.esc(this.tr('View'))}<select id="business-calendar-mode">${['day','week','month'].map(mode=>`<option ${this.calendarMode===mode?'selected':''} value="${mode}">${this.esc(this.tr(mode))}</option>`).join('')}</select></label><a class="btn btn-outline" href="/admin?page=working-hours">${this.esc(this.tr('Working Hours'))}</a></div></section><div class="business-calendar ${this.calendarMode==='day'?'business-calendar-day':''}">${Array.from({length:count},(_,index)=>{const date=new Date(base);date.setUTCDate(date.getUTCDate()+index);const key=date.toISOString().slice(0,10);return `<section class="card business-calendar-cell"><h3>${this.esc(key)}</h3>${(grouped.get(key)||[]).map(row=>`<div class="business-calendar-booking"><strong>${this.esc(row.start_time.slice(0,5))}–${this.esc(row.end_time.slice(0,5))}</strong><p>${this.esc(row.patient_name)}</p><small>${this.esc(row.doctor_name)} · ${this.esc(this.tr(row.status))}</small><div class="business-row-actions">${this.actions(row)}</div></div>`).join('')||`<p class="muted-note">${this.esc(this.tr('No appointments'))}</p>`}</section>`;}).join('')}</div>${this.result.last_page>1?`<p class="employee-form-note">${this.esc(this.tr('More appointments'))}: ${this.pageNumber}/${this.result.last_page} ${this.button('previous','Previous',this.pageNumber<=1?'disabled':'')}${this.button('next','Next',this.pageNumber>=this.result.last_page?'disabled':'')}</p>`:''}`;
  }
}
