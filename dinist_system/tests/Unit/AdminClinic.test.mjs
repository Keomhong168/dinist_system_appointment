import test from 'node:test';
import assert from 'node:assert/strict';
import { AdminClinic } from '../../resources/js/admin-clinic.js';

// Exercise UI behavior independently of the database feature tests and browser plugins.
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const metadata=()=>({today:'2026-10-24',pending_count:2,timezone:'Asia/Phnom_Penh',super_admin:true,permissions:Object.fromEntries(['patients','finance','inventory','appointments','settings','staff'].map(key=>[key,{read:true,write:true}])),lookups:{patients:[],doctors:[],services:[],categories:[],materials:[],appointments:[],invoices:[]},modules:{
  patients:{group:'patients',mode:'crud',fields:[{key:'first_name',label:'First Name',type:'text',required:true},{key:'last_name',label:'Last Name',type:'text',required:true}]},
  payments:{group:'finance',mode:'ledger',fields:[{key:'invoice_id',label:'Invoice',type:'select',lookup:'invoices'},{key:'amount_cents',label:'Amount',type:'number',scale:100}]},
  'material-stock':{group:'inventory',mode:'crud',fields:[{key:'name',label:'Material',type:'text'}]},
  'telegram-bot':{group:'settings',mode:'settings',fields:[{key:'enabled',label:'Enabled',type:'select',options:[0,1]},{key:'bot_token',label:'Bot token',type:'password'}]},
  'access-codes':{group:'patients',mode:'code',fields:[{key:'patient_id',label:'Patient',type:'select',lookup:'patients'},{key:'expires_hours',label:'Hours',type:'number'}]},
}});
function ui(request) {
  return new AdminClinic({root:{addEventListener(){},querySelector(){return null;}},request,render(){},navigate(){},translate:value=>value,escape:esc,icon:()=>'<svg></svg>'});
}
const click=dataset=>({preventDefault(){},stopImmediatePropagation(){},target:{closest(){return {dataset,disabled:false};}}});
const submit=()=>({target:{id:'business-form'},preventDefault(){},stopImmediatePropagation(){}});

test('patient list renders persisted records with escaped names and paginated API queries',async()=>{
  const calls=[];const app=ui(async(method,path)=>{calls.push(path);return path==='/admin/clinic/bootstrap'?metadata():{data:[{id:1,first_name:'<script>alert(1)</script>',last_name:'Patient',status:'active'}],total:16,last_page:2};});
  app.page='patients';app.module='patients';app.pageNumber=2;
  await app.load();
  const html=app.html('patients');
  assert.match(calls[1],/page=2/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);assert.match(html,/2 \/ 2/);
});

test('save validation retains form values and shows the server field error',async()=>{
  const app=ui(async()=>{const error=new Error('Invalid input');error.errors={first_name:['This field is required.']};throw error;});
  app.meta=metadata();app.page='patients';app.module='patients';app.mode='create';app.draft={first_name:'Sok',last_name:'Dara'};
  await app.submit(submit());
  assert.equal(app.mode,'create');assert.equal(app.draft.first_name,'Sok');assert.match(app.error,/First Name: This field is required/);assert.equal(app.busy,false);
});

test('successful patient creation posts to the live API and reloads stored rows',async()=>{
  const calls=[];const app=ui(async(method,path,body)=>{calls.push({method,path,body});if(path==='/admin/clinic/bootstrap')return metadata();if(method==='POST')return {data:{id:7}};return {data:[{id:7,first_name:'Sok',last_name:'Dara',status:'active'}],last_page:1};});
  app.meta=metadata();app.page='patients';app.module='patients';app.mode='create';app.draft={first_name:'Sok',last_name:'Dara'};
  await app.submit(submit());
  assert.equal(calls[0].path,'/admin/clinic/modules/patients');assert.equal(calls[0].body.first_name,'Sok');assert.equal(app.mode,'list');assert.equal(app.data[0].id,7);
});

test('ledger entries offer reversal, not editing, and submit a reversal reason',async()=>{
  const calls=[];const app=ui(async(method,path,body)=>{calls.push({method,path,body});if(path==='/admin/clinic/bootstrap')return metadata();return {data:[],last_page:1};});
  app.meta=metadata();app.page='payments';app.module='payments';app.data=[{id:9,status:'posted'}];
  assert.match(app.actions(app.data[0]),/data-business="reverse"/);assert.doesNotMatch(app.actions(app.data[0]),/data-business="edit"/);
  await app.click(click({business:'reverse',id:'9'}));app.draft.reason='Duplicate entry';await app.submit(submit());
  assert.equal(calls[0].path,'/admin/clinic/modules/payments/9/actions');assert.deepEqual(calls[0].body,{reason:'Duplicate entry',action:'reverse'});
});

test('activation code is shown from the creation response and is absent from list records',async()=>{
  const app=ui(async(method,path)=>path==='/admin/clinic/bootstrap'?metadata():method==='POST'?{data:{id:2,activation_code:'123456',expires_at:'2026-10-25 10:00:00'}}:{data:[{id:2,patient_id:1,status:'active'}],last_page:1});
  app.meta=metadata();app.page='access-codes';app.module='access-codes';app.mode='create';app.draft={patient_id:1,expires_hours:24};
  await app.submit(submit());assert.match(app.notice,/123456/);assert.equal(app.data[0].activation_code,undefined);assert.equal(app.data[0].code_hash,undefined);
});

test('boolean settings render a valid enabled option and never display stored tokens',()=>{
  const app=ui(async()=>({}));app.meta=metadata();app.page='telegram-bot';app.module='telegram-bot';app.mode='edit';app.draft={enabled:true,token_configured:true,bot_token:''};
  const html=app.form();assert.match(html,/<option value="1" selected>/);assert.doesNotMatch(html,/<option value="true"/);assert.match(html,/type="password"/);
});

test('a delayed result from an earlier page cannot overwrite the latest page',async()=>{
  let resolveFirst;const app=ui(async(method,path)=>path.includes('/patients?')?new Promise(resolve=>{resolveFirst=resolve;}):{data:[{id:4,name:'Gloves',status:'active'}],last_page:1});
  app.meta=metadata();app.page='patients';app.module='patients';const first=app.load();await Promise.resolve();
  app.page='material-stock';app.module='material-stock';const second=app.load();await second;
  resolveFirst({data:[{id:1,first_name:'Old page'}]});await first;assert.equal(app.data[0].name,'Gloves');assert.equal(app.page,'material-stock');
});

test('patients with read-only access cannot see edit or archive controls',()=>{
  const app=ui(async()=>({}));app.meta=metadata();app.meta.permissions.patients.write=false;app.page='patients';app.module='patients';
  assert.equal(app.actions({id:1,status:'active'}),'');
});

test('row actions use icons with accessible translated names and no visible words',()=>{
  const app=ui(async()=>({}));app.meta=metadata();app.page='patients';app.module='patients';
  const html=app.actions({id:1,status:'active'});
  assert.match(html,/aria-label="View"/);assert.match(html,/title="Edit"/);assert.match(html,/<svg>/);assert.doesNotMatch(html,/>View<|>Edit<|>Archive</);
});

// The overview should start both requests before either one finishes.
test('dashboard loads in parallel and preserves selected dates', async () => {
  const calls = [];
  const app = ui(async (_, path) => {
    calls.push(path);
    return path.endsWith('/bootstrap') ? metadata() : {data:{patients:12, pending:1}};
  });
  app.page = app.module = 'dashboard';
  const pending = app.load();
  assert.deepEqual(calls, ['/admin/clinic/bootstrap', '/admin/clinic/summary']);
  assert.match(app.html('dashboard'), /admin-page-loading/);
  await pending;
  assert.match(app.html('dashboard'), /<strong>12<\/strong>/);
  app.from = '2026-10-10';
  await app.load();
  assert.equal(calls.at(-1), '/admin/clinic/summary?from=2026-10-10&to=2026-10-24');
});

// All module types use one accessible loader, including pending requests.
test('admin modules share the page skeleton', () => {
  const app = ui(() => new Promise(() => {}));
  for (const page of ['dashboard-pending', 'patients', 'calendar', 'services', 'payments', 'today-summary']) {
    const html = app.html(page);
    assert.match(html, /admin-page-loading/);
    assert.match(html, /role="status"/);
    assert.match(html, page === 'today-summary' ? /stat-grid/ : /loading-rows/);
  }
});
