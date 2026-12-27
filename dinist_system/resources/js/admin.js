import { welcomeSlides } from '../../telegram_mini_app_appointment/src/welcomeSlides.js';
import { allPages, getSchema, groups, seedRecords } from './admin-data';
import { translate } from './admin-i18n';
import { employeePayload, employeeRecord, employeeRequest } from './admin-employees';
import TomSelect from 'tom-select';
import { initializeSidebarResize } from './admin-sidebar';
import { AdminClinic } from './admin-clinic';

// Preserve bookmarked student URLs while routing this group to patient pages.
const patientPageAliases = { students: 'patients', 'add-student': 'add-patient', 'student-enrollment': 'patient-registration', 'student-promotion': 'patient-medical-history', 'student-transfer': 'patient-referrals', 'student-history': 'patient-history' };
// Old teacher and account bookmarks now reach the shared employee account screens.
const employeePageAliases = {teachers: 'employees', 'add-teacher': 'add-employee', 'teacher-assignments': 'employees', 'teacher-attendance': 'employees', users: 'employees', 'add-user': 'add-employee'};
const resolvePage = id => employeePageAliases[id] || patientPageAliases[id] || id;

// Keep unconverted modules in memory; employee accounts use the authenticated API.
const records = structuredClone(seedRecords);
const state = { page: resolvePage(new URLSearchParams(location.search).get('page') || 'welcome'), mode: 'list', editIndex: null, search: '', status: '', pageNumber: 1, perPage: 8, selected: new Set(), openGroup: 'Dashboard', collapsed: localStorage.getItem('school-sidebar-collapsed') === 'yes', language: document.documentElement.lang, languageOpen: false, mobileOpen: false, menuIndex: null, toast: '', dashboardFrom: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Phnom_Penh' }), dashboardTo: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Phnom_Penh' }) };
const root = document.querySelector('#school-admin');
let currentEmployee = JSON.parse(root.dataset?.user || 'null');
let employeeLoading = false;
let employeeLoadError = '';
let enhancedSelects = [];
// Keep an unsaved photo separate from the patient until the form is saved.
let patientPhotoDraft = { context: null, value: undefined, error: '', loading: false, version: 0 };
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
// Draw matching navigation icons directly in code so no icon package is needed.
const iconPaths = {
  // Make patient row actions recognizable without opening a menu.
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  archive: '<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v13h14V8m-10 4h6"/>',
  // Use a single-person silhouette for patients who have no profile photo.
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  // Use a dental symbol only for the clinic brand and Overview.
  tooth: '<path d="M12 4C8 1 3 3 3 8c0 4 2 6 3 11 .5 3 3 3 3-1v-3c0-3 6-3 6 0v3c0 4 2.5 4 3 1 1-5 3-7 3-11 0-5-5-7-9-4Z"/>',
  dashboard: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  students: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2zM17 5a3 3 0 0 1 0 6m1 4a5 5 0 0 1 3 5"/>',
  teachers: '<path d="m2 7 10-4 10 4-10 4zM5 10v6c4 3 10 3 14 0v-6M22 8v8"/>',
  guardians: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20v-2a6 6 0 0 1 12 0v2zM15 16a5 5 0 0 1 7 4h-6"/>',
  academic: '<path d="M3 21V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v16zM8 3v18M3 10h18M12 15h5"/>',
  attendance: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 6 2 2 4-4"/>',
  exams: '<path d="M6 3h9l4 4v14H6zM15 3v5h4M9 12h7m-7 4h5"/>',
  fees: '<rect x="3" y="6" width="18" height="15" rx="2"/><path d="M3 10h18M7 3h11m-3 11h3"/>',
  staff: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M6 16c0-2 6-2 6 0m3-7h3m-3 4h3"/>',
  library: '<path d="M4 4h5v16H4zM10 4h5v16h-5zM17 5l4-1 2 16-4 1z"/>',
  announcements: '<path d="M3 10v4h4l9 5V5L7 10zM7 14l2 7h3M19 9a4 4 0 0 1 0 6"/>',
  reports: '<path d="M3 20V4m0 16h18M7 15l4-5 3 2 5-7"/>',
  users: '<circle cx="8" cy="8" r="3"/><path d="M2 20v-2a6 6 0 0 1 10-4m5-8 1 2 2 1-1 2 1 2-2 1-1 2-2-1-2 1-1-2-2-1 1-2-1-2 2-1z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M10 2h4l1 3 2 1 3-1 2 4-2 2v2l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-2L2 9l2-4 3 1 2-1z"/>',
  userPlus: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M19 8v6m-3-3h6"/>',
  enrollment: '<rect x="4" y="4" width="16" height="18" rx="2"/><path d="M9 4V2h6v2m-7 9 3 3 5-6"/>',
  promotion: '<path d="M4 19h16M6 15l5-5 3 3 5-7m-5 0h5v5"/>',
  transfer: '<path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-7M3 3v5h5m4-1v5l4 2"/>',
  assignment: '<rect x="4" y="4" width="16" height="18" rx="2"/><path d="M9 4V2h6v2m-7 6h8m-8 5h8m-8 4h5"/>',
  relationships: '<path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-2 2m4 5a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l2-2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 5h2m3 0h2"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  gradeLevels: '<path d="M3 20h18M5 20v-5h5v5m0-5v-5h5v10m0-10V5h5v15"/>',
  classroom: '<rect x="3" y="4" width="18" height="13" rx="1"/><path d="M8 21v-4m8 4v-4M7 9h10m-7 4h4"/>',
  sections: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  bookOpen: '<path d="M12 6c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v15"/>',
  bookPlus: '<path d="M12 6C9 4 6 4 3 5v15c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v15m3-10h4m-2-2v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  examType: '<path d="M6 3h9l4 4v14H6zM15 3v5h4m-9 5a2 2 0 1 1 3 2c-1 .5-1 1-1 2m0 2h.01"/>',
  calendarClock: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m9 3v4l2 1"/>',
  pencil: '<path d="m4 20 4-.8L20 7a2 2 0 0 0-3-3L5 16l-1 4Zm11-14 3 3"/>',
  trophy: '<path d="M7 3h10v8a5 5 0 0 1-10 0V3ZM7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4m-5 4v4m-4 0h8"/>',
  reportCard: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h5m-5 5 2 2 4-4"/>',
  sliders: '<path d="M4 7h16M4 17h16M9 4v6m6 4v6"/>',
  tag: '<path d="M3 4h9l9 9-8 8-10-10V4Zm5 4h.01"/>',
  receipt: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Zm4 5h6m-6 4h6m-6 4h4"/>',
  invoice: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Zm4 6h6m-6 4h6"/>',
  wallet: '<rect x="3" y="6" width="18" height="15" rx="2"/><path d="M3 9V5a2 2 0 0 1 2-2h13m-2 10h5m-5 0h.01"/>',
  percent: '<circle cx="7" cy="7" r="2"/><circle cx="17" cy="17" r="2"/><path d="M5 19 19 5"/>',
  award: '<circle cx="12" cy="8" r="5"/><path d="m8 12-2 9 6-3 6 3-2-9"/>',
  undo: '<path d="M9 8 4 12l5 4m-5-4h11a5 5 0 0 1 0 10"/>',
  building: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M9 7h2m4 0h2M9 11h2m4 0h2M9 15h2m4 0h2m-5 6v-3h4v3"/>',
  badge: '<path d="M7 3h10l4 9-4 9H7l-4-9 4-9Zm2 9h6"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  bookUp: '<path d="M12 6C9 4 6 4 3 5v15c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v15m3-9 2-2 2 2m-2-2v6"/>',
  bookDown: '<path d="M12 6C9 4 6 4 3 5v15c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v15m3-3 2 2 2-2m-2 2v-6"/>',
  announcementPlus: '<path d="M3 10v4h4l9 5V5l-9 5zM7 14l2 7h3M20 8v6m-3-3h6"/>',
  shield: '<path d="m12 2 8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5l8-3Zm-3 9 2 2 4-4"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  activity: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};
// Use clinic and appointment symbols for all active navigation and row actions.
Object.assign(iconPaths, {
  dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  staff:'<path d="M6 3v5a4 4 0 0 0 8 0V3M4 3h4m4 0h4m-6 9v3a5 5 0 0 0 10 0v-2"/><circle cx="20" cy="10" r="2"/>',
  check:'<path d="m5 12 4 4L19 6"/>', x:'<path d="m6 6 12 12M18 6 6 18"/>',
  clipboardCheck:'<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="2" width="6" height="5" rx="1"/><path d="m8 13 3 3 5-6"/>',
  calendarX:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 3 6 6m0-6-6 6"/>',
  fileX:'<path d="M5 3h9l5 5v13H5zM14 3v6h5m-10 3 6 6m0-6-6 6"/>',
  keyOff:'<circle cx="8" cy="9" r="4"/><path d="m11 12 9 9m-5-5 2-2m0 4 2-2M3 3l18 18"/>',
  key:'<circle cx="8" cy="9" r="4"/><path d="m11 12 9 9m-5-5 2-2m0 4 2-2"/>',
  unlink:'<path d="m8 8-3 3a4 4 0 0 0 6 6l3-3m-4-4 3-3a4 4 0 0 1 6 6l-1 1M3 3l18 18"/>',
  refresh:'<path d="M20 7v5h-5M4 17v-5h5M5 8a8 8 0 0 1 13-3l2 2M4 17l2 2a8 8 0 0 0 13-3"/>',
  telegram:'<path d="m22 3-7 18-4-8-9-4 20-6ZM11 13 22 3"/>',
  medical:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 7v8m-4-4h8m-8 7h8"/>',
  box:'<path d="m12 2 10 5-10 5L2 7l10-5Zm-10 5v10l10 5 10-5V7M12 12v10M7 4.5l10 5"/>',
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
});
iconPaths.fees = iconPaths.wallet;
iconPaths.layers = iconPaths.box;
// Reuse the people icon to preserve the existing patient navigation style.
iconPaths.patients = iconPaths.students;

// Match each submenu to an icon that describes its action or record.
const childIcons = {
  employees: 'staff', 'add-employee': 'userPlus',
  // Match the replacement patient pages to their existing action icons.
  patients: 'patients', 'add-patient': 'userPlus', 'patient-registration': 'enrollment', 'patient-medical-history': 'reportCard', 'patient-referrals': 'transfer', 'patient-history': 'history',
  dashboard: 'dashboard', students: 'students', 'add-student': 'userPlus', 'student-enrollment': 'enrollment', 'student-promotion': 'promotion', 'student-transfer': 'transfer', 'student-history': 'history',
  teachers: 'teachers', 'add-teacher': 'userPlus', 'teacher-assignments': 'assignment', 'teacher-attendance': 'attendance',
  guardians: 'guardians', 'add-guardian': 'userPlus', 'student-relationships': 'relationships',
  'academic-years': 'calendar', terms: 'layers', 'grade-levels': 'gradeLevels', classes: 'classroom', sections: 'sections', subjects: 'bookOpen', 'class-subjects': 'bookPlus', 'academic-teacher-assignments': 'assignment', timetable: 'clock',
  'student-attendance': 'attendance', 'attendance-teachers': 'attendance', 'attendance-reports': 'reportCard',
  'exam-types': 'examType', 'exam-schedule': 'calendarClock', 'enter-marks': 'pencil', 'exam-results': 'trophy', 'report-cards': 'reportCard', 'grade-settings': 'sliders',
  'fee-categories': 'tag', 'fee-structures': 'layers', 'student-fees': 'receipt', invoices: 'invoice', payments: 'wallet', discounts: 'percent', scholarships: 'award', 'payment-reversals': 'undo',
  staff: 'staff', 'add-staff': 'userPlus', departments: 'building', designations: 'badge', 'staff-attendance': 'attendance',
  books: 'bookOpen', 'book-categories': 'tag', 'book-copies': 'copy', 'issue-books': 'bookUp', 'return-books': 'bookDown', 'borrowing-history': 'history',
  announcements: 'announcements', 'create-announcement': 'announcementPlus', 'notice-categories': 'tag',
  'student-reports': 'students', 'enrollment-reports': 'enrollment', 'teacher-reports': 'teachers', 'report-attendance': 'attendance', 'examination-reports': 'exams', 'fee-reports': 'fees', 'outstanding-reports': 'alert', 'library-reports': 'library',
  users: 'users', 'add-user': 'userPlus', roles: 'shield', permissions: 'lock', 'activity-logs': 'activity',
  'school-information': 'building', 'academic-settings': 'academic', 'attendance-settings': 'attendance', 'examination-settings': 'exams', 'fee-settings': 'fees', 'system-settings': 'settings',
};
// Map clinic pages explicitly instead of falling back to school submenu icons.
Object.assign(childIcons, {
  'today-summary':'calendarClock','dashboard-pending':'clock',appointments:'calendarClock','pending-requests':'clock',calendar:'attendance','doctor-schedule':'calendarClock','cancellation-requests':'calendarX','reschedule-requests':'refresh',
  'patient-registration':'profile','patient-medical-history':'medical','patient-history':'clipboardCheck','access-codes':'key',doctors:'staff','working-hours':'clock','staff-permissions':'shield',
  services:'tooth','service-categories':'tag','service-prices':'percent','outstanding-balances':'invoice','doctor-commission':'percent','commission-reports':'reports',
  'material-stock':'box','material-usage':'transfer',expenses:'wallet','cost-summary':'reports','telegram-bot':'telegram','notification-templates':'receipt','notification-rules':'sliders','notification-logs':'bell','booking-rules':'calendarClock','clinic-settings':'building','audit-logs':'activity',
});
const icon = (name, size = 20) => `<svg class="ui-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.list}</svg>`;
const tr = value => translate(value, state.language);
const page = () => state.page === 'welcome' ? { group: '', label: 'Welcome' } : allPages[state.page] || allPages.dashboard;
const title = () => tr(page().label);
const rows = () => records[state.page] || [];
const isFormPage = () => /^(add-|create-)/.test(state.page) || state.page.endsWith('-settings') || state.page === 'school-information';
// Use the shared form/list flow for the replacement patient group.
const isEmployeePage = () => basePage() === 'employees';
const isFixedRolePage = () => ['roles', 'permissions'].includes(state.page);
const isPatientPage = () => page().group === 'Patients';
const basePage = () => ({ 'add-employee': 'employees', 'add-patient': 'patients', 'add-student': 'students', 'add-teacher': 'teachers', 'add-guardian': 'guardians', 'add-staff': 'staff', 'add-user': 'users', 'create-announcement': 'announcements' })[state.page] || state.page;

// Fill remaining module tables with clearly labeled sample rows for the UI preview.
const sampleValue = (column, index) => {
  const number = index + 1;
  if (column === 'Status') return index === 2 ? 'Inactive' : 'Active';
  if (column === 'Gender') return index === 1 ? 'Female' : 'Male';
  if (column === 'Academic Year' || column === 'Current Academic Year') return '2026–2027';
  if (column === 'Class' || column === 'Grade Level' || column === 'From Class') return `Grade ${9 + number}`;
  if (column === 'Section') return ['A', 'B', 'C'][index];
  if (/Date|Last Login/.test(column)) return `2026-10-0${number}`;
  if (/Time/.test(column)) return `0${8 + index}:00`;
  if (/Student/.test(column) && /Name|^Student$/.test(column)) return ['Sok Dara', 'Srey Lin', 'Chan Vanna'][index];
  if (/Teacher/.test(column)) return ['Dara Vichea', 'Srey Neang', 'Kosal Meas'][index];
  if (/Guardian|Borrower|Staff Name/.test(column)) return ['Sokha Chan', 'Dara Kim', 'Srey Mom'][index];
  if (/Subject/.test(column)) return ['Mathematics', 'Biology', 'Khmer'][index];
  if (/Book/.test(column)) return ['Khmer Literature', 'Science Essentials', 'World Atlas'][index];
  if (/Amount|Total|Balance|Paid|Price|Value/.test(column)) return ['$120.00', '$85.00', '$60.00'][index];
  if (/Code|Number|Barcode|^ID$/.test(column)) return `DEMO-${String(number).padStart(3, '0')}`;
  if (/Phone|Contact/.test(column)) return `012 000 00${number}`;
  if (/Email/.test(column)) return `sample${number}@example.test`;
  if (/Capacity|Periods|Copies|Users|Students|Marks|Percentage|Grade Point/.test(column)) return String([30, 25, 20][index]);
  if (/Name|Title|Category|Department|Designation|Exam|Role|Term/.test(column)) return `Sample ${column.replace(/ Name$| Title$/, '')} ${number}`;
  return ['Sample entry 1', 'Sample entry 2', 'Sample entry 3'][index];
};
Object.keys(allPages).forEach(id => {
  if (id === 'dashboard' || /^(add-|create-)/.test(id) || id.endsWith('-settings') || id === 'school-information' || records[id]) return;
  records[id] = Array.from({ length: 3 }, (_, index) => Object.fromEntries(getSchema(id).columns.map(column => [column, sampleValue(column, index)])));
});

// Render the shared header and responsive navigation from the requested module list.
function layout(content) {
  const current = page();
  const collapseLabel = state.collapsed ? (state.language === 'km' ? 'បង្ហាញរបារចំហៀង' : 'Show sidebar') : (state.language === 'km' ? 'លាក់របារចំហៀង' : 'Hide sidebar');
  root.innerHTML = `<div class="admin-shell lang-${state.language} ${state.collapsed ? 'is-collapsed' : ''} ${state.mobileOpen ? 'mobile-open' : ''}">
    <header class="topbar"><div class="brand"><button class="top-icon menu-toggle" data-action="toggle-sidebar" aria-label="${esc(tr('Toggle sidebar'))}" data-tooltip="${esc(tr('Toggle sidebar'))}">${icon('menu')}</button><span class="brand-mark">${icon('tooth', 17)}</span><span class="brand-text">${esc(tr('Dinist system'))}</span></div><div class="top-actions"><span class="demo-pill">● ${esc(tr('Live clinic data'))}</span><button class="top-icon" data-go="dashboard" data-tooltip="${esc(tr('Dashboard'))}" aria-label="${esc(tr('Dashboard'))}">${icon('dashboard', 17)}</button><button class="top-icon" data-go="patients" data-tooltip="${esc(tr('Patients'))}" aria-label="${esc(tr('Patients'))}">${icon('students', 17)}</button><button class="top-icon" data-go="employees" data-tooltip="${esc(tr('Employees'))}" aria-label="${esc(tr('Employees'))}">${icon('staff', 17)}</button><button class="top-icon" data-go="notification-logs" data-tooltip="${esc(tr('Notification Logs'))}" aria-label="${esc(tr('Notification Logs'))}">${icon('announcements', 17)}</button><span class="top-divider"></span><div class="language-control"><button class="language-button" data-action="toggle-language" aria-label="${esc(tr('Language'))}" data-tooltip="${esc(tr('Language'))}" aria-expanded="${state.languageOpen}"><img src="/flags_language/${state.language === 'km' ? 'khmer.png' : 'uk.svg'}" alt=""><span>${state.language === 'km' ? 'ខ្មែរ' : 'English'}</span>${icon('chevron', 14)}</button><div class="language-menu ${state.languageOpen ? 'open' : ''}"><button data-language="km" lang="km"><img src="/flags_language/khmer.png" alt="">ខ្មែរ</button><button data-language="en" lang="en"><img src="/flags_language/uk.svg" alt="">English</button></div></div><button class="profile" data-tooltip="${esc(tr('Employee profile'))}" aria-label="${esc(tr('Employee profile'))}"><span class="avatar">${esc(currentEmployee?.name?.split(' ').map(word => word[0]).join('').slice(0, 2) || 'DA')}</span><span>${esc(currentEmployee?.name || tr('Clinic Admin'))}</span></button>${currentEmployee ? `<button class="top-icon" data-action="logout" title="${esc(tr('Sign out'))}" aria-label="${esc(tr('Sign out'))}">${icon('transfer', 18)}</button>` : ''}</div></header>
    <div class="mobile-scrim" data-action="close-sidebar"></div><aside class="sidebar" aria-label="Admin navigation"><div class="sidebar-scroll">${groups.map(group => `<div class="nav-group ${group.label === current.group ? 'group-active' : ''}"><button class="nav-parent" data-group="${esc(group.label)}" aria-controls="nav-${group.icon}" aria-expanded="${state.openGroup === group.label}" title="${esc(tr(group.label))}"><span class="nav-icon">${icon(group.icon)}</span><span class="nav-text">${esc(tr(group.label))}${group.label === 'Appointments' && business.pending > 0 ? ` <small class="page-badge">${business.pending}</small>` : ''}</span><span class="chevron">${icon('chevron', 16)}</span></button><div id="nav-${group.icon}" class="nav-children ${state.openGroup === group.label ? 'expanded' : ''}" aria-hidden="${state.openGroup !== group.label}"><div class="nav-children-inner">${group.items.map(([id, label]) => `<button class="nav-child ${id === state.page ? 'active' : ''}" data-go="${id}" title="${esc(tr(label))}" ${state.openGroup === group.label ? '' : 'tabindex="-1"'}><span class="child-icon">${icon(childIcons[id], 15)}</span><span>${esc(tr(label))}</span></button>`).join('')}</div></div></div>`).join('')}</div><button class="collapse-bottom" data-action="toggle-sidebar" aria-label="${collapseLabel}" title="${collapseLabel}"><span class="collapse-arrow">${icon('chevron', 24)}</span></button><div class="sidebar-resize-handle" data-sidebar-resize role="separator" tabindex="0" aria-orientation="vertical" aria-label="${esc(tr('Resize sidebar'))}" title="${esc(tr('Drag to resize sidebar'))}" aria-valuemin="220" aria-valuemax="420" aria-valuenow="242"></div></aside>
    <main class="main ${state.page === 'welcome' ? 'welcome-main' : ''}">${state.page === 'welcome' ? '' : `<div class="breadcrumb">${esc(tr('Dashboard'))} <span>›</span> ${esc(tr(current.group))} <span>›</span> <strong>${esc(tr(current.label))}</strong></div>`}${content}</main>${state.toast ? `<div class="toast" role="status">${esc(tr(state.toast))}</div>` : ''}</div>`;
  applySidebarWidth();
  // Keep browser branding synchronized with the selected interface language.
  document.title = `${tr('Dinist system')} — ${tr('Clinic Admin')}`;
  document.documentElement.lang = state.language;
}

// Keep patient prototype data separate from live appointment records.
const clinicOverview = {
  // Keep Overview patient counts and names synchronized with the patient demo list.
  get patients() {
    return records.patients.map(patient => ({ id: patient['Patient ID'], name: patient['Full Name'], khmerName: patient['Full Name (Khmer)'] || patient['Full Name'], status: patient.Status }));
  },
  dentists: ['Dara Vichea', 'Srey Neang'],
  staff: ['Sokha Chan'],
  get appointments() {
    return clinicAppointments.map(item => ({ patientId: '', name: item.patient_name, date: item.appointment_date, time: item.start_time, treatment: item.service, status: item.status === 'pending' ? 'Pending' : item.status.charAt(0).toUpperCase() + item.status.slice(1) }));
  },
  payments: [{ date: '2026-10-02', amount: 40 }, { date: '2026-10-05', amount: 60 }],
};

// Reuse the existing Overview layout with date-filtered dental clinic demo content.
function dashboard() {
  const dashboardTo = state.dashboardTo || '9999-12-31';
  const inRange = item => item.date >= state.dashboardFrom && item.date <= dashboardTo;
  const appointments = clinicOverview.appointments.filter(state.page === 'today-summary' ? item => item.date === new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Phnom_Penh' }) : inRange);
  const recent = [...appointments].sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  const activeCount = clinicOverview.patients.filter(item => item.status === 'Active').length;
  const activePercent = clinicOverview.patients.length ? Math.round(activeCount / clinicOverview.patients.length * 100) : 0;
  const payments = clinicOverview.payments.filter(inRange).reduce((total, item) => total + item.amount, 0);
  const currency = new Intl.NumberFormat(state.language === 'km' ? 'km-KH' : 'en-US', { style: 'currency', currency: 'USD' }).format(payments);
  const cards = [
    ['Total Patients', clinicOverview.patients.length, 'blue', 'students'],
    ['Active Patients', activeCount, 'green', 'students'],
    ['Total Dentists', records.employees.filter(row => row.Role === 'Dentist' && row.Status === 'Active').length, 'purple', 'staff'],
    ['Clinic Staff', records.employees.filter(row => row.Role !== 'Dentist' && row.Status === 'Active').length, 'orange', 'staff'],
    ['Appointments in range', appointments.length, 'cyan', 'calendarClock'],
    ['Completed Treatments', appointments.filter(item => item.status === 'Completed').length, 'pink', 'tooth'],
    ['Payments in range', currency, 'blue', 'wallet'],
    ['Pending Appointments', appointments.filter(item => item.status === 'Pending').length, 'red', 'clock'],
  ];
  return `<div class="page-heading"><div><h1>${esc(tr('Clinic overview'))} <span class="english-title">${esc(tr('Dashboard'))}</span></h1><p>${esc(tr('Dental clinic overview from sample records'))}</p></div><span class="page-badge">${esc(tr('UI preview · Mock data'))}</span></div>
    <div class="dashboard-filter card"><label>${esc(tr('From date'))}<input id="dashboard-from" type="date" value="${state.dashboardFrom}" aria-label="${esc(tr('From date'))}"></label><label>${esc(tr('To date'))}<input id="dashboard-to" type="date" value="${state.dashboardTo}" aria-label="${esc(tr('To date'))}"></label></div>
    <div class="stat-grid">${cards.map(([label, value, tone, symbol]) => `<button class="stat-card ${tone}" data-dashboard-preview="${esc(label)}"><span class="stat-icon">${icon(symbol, 24)}</span><span class="stat-copy"><span>${esc(tr(label))}</span><strong>${esc(value)}</strong><small>${esc(tr('Preview records'))} →</small></span></button>`).join('')}</div>
    <section class="card quick-section"><div class="section-title"><h2>${esc(tr('Quick access'))}</h2><p>${esc(tr('Open dental clinic previews'))}</p></div><div class="quick-links">${[['Patients', 'students'], ['Dentists', 'staff'], ['Appointments', 'calendarClock'], ['Treatments', 'tooth'], ['Invoices', 'invoice'], ['Payments', 'wallet']].map(([label, symbol]) => `<button data-dashboard-preview="${esc(label)}"><span>${icon(symbol, 22)}</span>${esc(tr(label))}</button>`).join('')}</div></section>
    <div class="dashboard-bottom"><section class="card"><div class="section-title"><h2>${esc(tr('Patient status'))}</h2><p>${esc(tr('Distribution in sample patient records'))}</p></div><div class="status-chart"><div class="donut" style="background:conic-gradient(#45aa64 0 ${activePercent}%,#f3a23c ${activePercent}% 100%)"><span>${clinicOverview.patients.length}<small>${esc(tr('Patients'))}</small></span></div><div class="chart-legend"><span><i class="legend-dot green-dot"></i> ${esc(tr('Active'))} <b>${activeCount}</b></span><span><i class="legend-dot orange-dot"></i> ${esc(tr('Inactive'))} <b>${clinicOverview.patients.length - activeCount}</b></span></div></div></section><section class="card"><div class="section-title"><h2>${esc(tr('Recent appointments'))}</h2><p>${esc(tr('Live appointments in selected date range'))}</p></div><div class="recent-list">${recent.length ? recent.slice(0, 3).map(item => {
      const patient = clinicOverview.patients.find(patient => patient.id === item.patientId);
      const name = patient ? (state.language === 'km' ? patient.khmerName : patient.name) : item.name;
      const tone = ['Completed', 'Confirmed'].includes(item.status) ? 'success' : item.status === 'Pending' ? 'warning' : 'neutral';
      return `<div><span class="initial">${esc(name.split(' ').map(word => word[0]).join(''))}</span><span><b>${esc(name)}</b><small>${esc(tr(item.treatment))} · ${esc(item.date)} ${esc(item.time)}</small></span><span class="badge ${tone}">${esc(tr(item.status))}</span></div>`;
    }).join('') : `<p class="muted-note">${esc(tr('No appointments in this date range.'))}</p>`}</div><button class="text-link" data-dashboard-preview="Appointments">${esc(tr('View appointment preview'))} →</button></section></div>`;
}

// Keep list filtering, selection, and pagination within the current mock page.
function listPage() {
  const schema = getSchema(state.page);
  // Hide patient list status controls while retaining status for archive/restore behavior.
  const isPatientList = state.page === 'patients';
  const inlineActions = isPatientList || isEmployeePage();
  // Combine the patient name and ID for display while leaving form schemas unchanged.
  const patientColumn = isPatientPage() ? schema.columns.find(column => ['Full Name', 'Patient Name'].includes(column)) : null;
  const columns = patientColumn ? schema.columns.filter(column => column !== 'Patient ID' && (!isPatientList || column !== 'Status')) : schema.columns;
  // Resolve names from patient IDs so list edits do not leave stale related labels.
  const data = isPatientPage() ? rows().map(row => ({ ...row, ...(row['Patient Name'] !== undefined ? { 'Patient Name': records.patients.find(patient => patient['Patient ID'] === row['Patient ID'])?.['Full Name'] || row['Patient Name'] } : {}) })) : rows();
  const query = state.search.trim().toLowerCase();
  const filtered = data.map((row, index) => ({ row, index })).filter(({ row }) => (!query || Object.entries(row).some(([column, value]) => (state.page !== 'patients' || column !== 'Profile Photo') && String(value).toLowerCase().includes(query))) && (isPatientList || !state.status || row.Status === state.status));
  const pages = Math.max(1, Math.ceil(filtered.length / state.perPage));
  state.pageNumber = Math.min(state.pageNumber, pages);
  const visible = filtered.slice((state.pageNumber - 1) * state.perPage, state.pageNumber * state.perPage);
  const validSelected = new Set(filtered.map(item => item.index));
  state.selected = new Set([...state.selected].filter(index => validSelected.has(index)));
  const allSelected = visible.length > 0 && visible.every(item => state.selected.has(item.index));
  const anySelected = visible.some(item => state.selected.has(item.index));
  const search = esc(state.search);
  const statusOptions = isPatientList ? [] : [...new Set(data.map(row => row.Status).filter(Boolean))];
  const showCreate = !isFixedRolePage() && !state.page.includes('report') && !['notification-logs', 'notification-templates', 'notification-rules', 'telegram-bot', 'audit-logs', 'access-codes', 'doctor-schedule', 'doctors', 'working-hours', 'cost-summary', 'patient-history', 'student-history', 'borrowing-history', 'activity-logs', 'exam-results', 'report-cards', 'payment-reversals'].includes(state.page);
  return `<div class="page-heading"><div><h1>${esc(title())}</h1><p>${isEmployeePage() ? esc(tr('Manage employee sign-in accounts.')) : state.language === 'km' ? 'គ្រប់គ្រងទិន្នន័យគំរូសម្រាប់ការមើល UI' : `Manage ${esc(title().toLowerCase())} · sample records for UI preview`}</p></div>${showCreate ? `<button class="btn btn-primary" data-action="create">＋ ${state.language === 'km' ? `${esc(tr('Add'))} ${esc(title().replace('ទាំងអស់', '').trim())}` : `${esc(tr('Add'))} ${esc(page().label.replace(/^All /, '').replace(/s$/, ''))}`}</button>` : ''}</div>
    <section class="filter-card card"><div class="filter-grid"><label class="search-field">${esc(tr('Search'))}<input id="filter-search" type="search" placeholder="${esc(tr('Search'))}..." value="${search}"></label>${statusOptions.length ? `<label>${esc(tr('Status'))}<select id="filter-status" data-searchable><option value="">${esc(tr('All statuses'))}</option>${statusOptions.map(value => `<option value="${esc(value)}" ${state.status === value ? 'selected' : ''}>${esc(tr(value))}</option>`).join('')}</select></label>` : ''}<label>${esc(tr('Rows per page'))}<select id="filter-size">${[8, 15, 25].map(size => `<option value="${size}" ${size === state.perPage ? 'selected' : ''}>${size}</option>`).join('')}</select></label></div></section>
    <section class="table-card card"><div class="table-heading"><div><h2>${esc(title())}</h2><p>${filtered.length} ${isEmployeePage() ? esc(tr('accounts')) : state.language === 'km' ? 'ទិន្នន័យគំរូ' : `sample record${filtered.length === 1 ? '' : 's'}`}</p></div>${state.selected.size ? `<button class="btn btn-danger" data-action="bulk-archive">${esc(tr('Archive'))} ${state.selected.size} ${esc(title())}</button>` : `<span class="muted-note">${esc(tr('Select rows for bulk actions'))}</span>`}</div><div class="table-scroll"><table><thead><tr><th class="check-col"><input type="checkbox" id="select-all" aria-label="Select current page" ${allSelected ? 'checked' : ''} data-indeterminate="${anySelected && !allSelected}"></th>${columns.map(col => `<th>${esc(tr(col === patientColumn ? 'Patient' : col))}</th>`).join('')}<th class="${inlineActions ? 'action-col patient-actions-column' : 'action-col'}">${esc(tr('Actions'))}</th></tr></thead><tbody>${visible.length ? visible.map(({ row, index }) => `<tr class="${state.selected.has(index) ? 'selected' : ''}"><td><input type="checkbox" class="row-check" data-index="${index}" aria-label="Select row ${index + 1}" ${state.selected.has(index) ? 'checked' : ''}></td>${columns.map((col, columnIndex) => `<td>${cell(row[col], col, columnIndex, row)}</td>`).join('')}<td>${inlineActions ? patientRowActions(row, index) : `<button class="row-action" data-menu="${index}" aria-label="Actions for row ${index + 1}" aria-expanded="${state.menuIndex === index}">⋮</button>`}</td></tr>`).join('') : `<tr><td colspan="${columns.length + 2}" class="empty-state"><span>▤</span><b>${esc(tr('No records found'))}</b><small>${data.length ? tr('Try another filter.') : tr('No sample records for this page yet.')}</small></td></tr>`}</tbody></table></div>${!inlineActions && state.menuIndex !== null && visible.some(item => item.index === state.menuIndex) ? `<div class="floating-menu" role="menu"><button role="menuitem" data-row-action="view" data-index="${state.menuIndex}">◉ &nbsp; ${esc(tr('View'))}</button>${isFixedRolePage() ? '' : `<button role="menuitem" data-row-action="edit" data-index="${state.menuIndex}">✎ &nbsp; ${esc(tr('Edit'))}</button>${rows()[state.menuIndex]?.Status === 'Archived' ? `<button role="menuitem" data-row-action="restore" data-index="${state.menuIndex}">↶ &nbsp; ${esc(tr('Restore'))}</button>` : `<button role="menuitem" class="danger-text" data-row-action="archive" data-index="${state.menuIndex}">▣ &nbsp; ${esc(tr('Archive'))}</button>`}`}</div>` : ''}<div class="table-footer"><span>${state.language === 'km' ? 'បង្ហាញ' : 'Showing'} ${filtered.length ? (state.pageNumber - 1) * state.perPage + 1 : 0}–${Math.min(state.pageNumber * state.perPage, filtered.length)} ${state.language === 'km' ? 'នៃ' : 'of'} ${filtered.length}</span><div class="pagination"><button data-page-num="1" ${state.pageNumber === 1 ? 'disabled' : ''} aria-label="First page">«</button><button data-page-num="${state.pageNumber - 1}" ${state.pageNumber === 1 ? 'disabled' : ''} aria-label="Previous page">‹</button>${Array.from({ length: pages }, (_, i) => i + 1).filter(n => n === 1 || n === pages || Math.abs(n - state.pageNumber) <= 1).map((n, i, array) => `${i && n - array[i - 1] > 1 ? '<span>…</span>' : ''}<button data-page-num="${n}" class="${n === state.pageNumber ? 'current' : ''}" aria-label="Page ${n}" ${n === state.pageNumber ? 'aria-current="page"' : ''}>${n}</button>`).join('')}<button data-page-num="${state.pageNumber + 1}" ${state.pageNumber === pages ? 'disabled' : ''} aria-label="Next page">›</button><button data-page-num="${pages}" ${state.pageNumber === pages ? 'disabled' : ''} aria-label="Last page">»</button></div></div></section>`;
}

// Reuse direct, labeled icon buttons for patient records and live employee accounts.
function patientRowActions(row, index) {
  const archived = row.Status === 'Archived';
  const actions = [['view', 'View', 'eye'], ['edit', 'Edit', 'pencil'], ...(row.Role === 'Super Admin' ? [] : [[archived ? 'restore' : 'archive', archived ? 'Restore' : 'Archive', archived ? 'history' : 'archive']])];
  return `<div class="patient-row-actions" role="group" aria-label="${esc(tr('Actions'))}">${actions.map(([action, label, symbol]) => `<button type="button" class="patient-action-button ${action}" data-row-action="${action}" data-index="${index}" title="${esc(tr(label))}" aria-label="${esc(`${tr(label)} ${row['Full Name'] || row['Patient ID'] || ''}`.trim())}">${icon(symbol, 18)}</button>`).join('')}</div>`;
}

function cell(value, column, first, row = {}) {
  // Resolve the current photo by patient ID in every patient list, with a default avatar.
  if (isPatientPage() && ['Full Name', 'Patient Name'].includes(column)) {
    const patient = state.page === 'patients' ? row : records.patients.find(patient => patient['Patient ID'] === row['Patient ID']);
    const photo = safePatientPhoto(patient?.['Profile Photo']);
    // Keep the larger photo on the left and stack the name and ID beside it.
    return `<span class="patient-name-cell"><span class="patient-list-avatar">${patientPhotoPreview(photo, 28)}</span><span class="patient-identity"><strong class="primary-cell">${esc(value || '—')}</strong><small>${esc(row['Patient ID'] || '—')}</small></span></span>`;
  }
  // Translate patient field values without changing the remaining school tables.
  if ((isPatientPage() || isEmployeePage() || isFixedRolePage()) && column !== 'Status') value = tr(value || '—');
  if (column === 'Status' || column === 'Result' || column === 'Availability Status') return `<span class="badge ${['Active', 'Present', 'Passed', 'Available'].includes(value) ? 'success' : ['Absent', 'Failed', 'Inactive', 'Transferred'].includes(value) ? 'warning' : 'neutral'}">${esc(tr(value || '—'))}</span>`;
  if (first) return `<strong class="primary-cell">${esc(value || '—')}</strong>`;
  return esc(value || '—');
}

// Render create, edit, and view screens from the same form fields.
function formPage() {
  const target = basePage();
  const schema = getSchema(target);
  const editing = state.mode === 'edit';
  const viewing = state.mode === 'view' || isFixedRolePage();
  const record = state.editIndex === null ? {} : (records[target] || [])[state.editIndex] || {};
  const name = target === 'employees' ? 'Employee' : target === 'patients' ? 'Patient' : allPages[target]?.label || title();
  // Populate patient selectors from the current demo list, including newly added patients.
  let fields = isPatientPage() ? schema.fields.map(item => item.name === 'Patient ID' && item.type === 'select' ? { ...item, options: records.patients.filter(patient => patient.Status !== 'Archived').map(patient => patient['Patient ID']) } : item) : schema.fields;
  if (target === 'appointments') fields = fields.map(item => item.name === 'Doctor' ? { ...item, options: records.employees.filter(row => row.Role === 'Dentist' && row.Status === 'Active').map(row => String(row.id)) } : item);
  // New accounts require a password; ordinary edits keep the current password when blank.
  if (isEmployeePage()) fields = fields.map(item => {
    if (['Password', 'Confirm Password'].includes(item.name)) return {...item, required: !editing && !viewing};
    if (item.name === 'Role' && record.Role === 'Super Admin') return {...item, options: ['Super Admin']};
    if (item.name === 'Status' && record.Role === 'Super Admin') return {...item, options: ['Active']};
    return item;
  });
  return `<div class="page-heading"><div><h1>${esc(tr(viewing ? 'View' : editing ? 'Edit' : 'Add'))} ${esc(tr(name.replace(/^All /, '')))}</h1><p>${isEmployeePage() ? esc(tr('Manage employee sign-in accounts.')) : state.language === 'km' ? 'បំពេញព័ត៌មានសម្រាប់ទិន្នន័យគំរូ' : viewing ? 'Sample record details' : 'Complete the fields below for this UI preview'}</p></div><button class="btn btn-outline" data-action="back">← ${esc(tr('Back to list'))}</button></div><div class="form-layout"><section class="card form-card"><div class="section-title"><h2>${esc(tr(name.replace(/^All /, '')))}</h2><p>${esc(tr('Fields marked * are required'))}</p></div><form id="record-form">${target === 'appointments' ? '<div id="clinic-form-errors" class="employee-form-errors" role="alert"></div><p class="employee-form-note">Booking requests are saved as pending. Telegram delivery runs through the scheduler.</p>' : ''}${isEmployeePage() ? `<p class="employee-form-note">${esc(tr('Manage role permissions under Doctors & Staff. Only one Super Admin is allowed.'))}</p><div id="employee-form-errors" class="employee-form-errors" role="alert"></div>${editing ? `<p class="muted-note">${esc(tr('Leave the password blank to keep the current password.'))}</p>` : ''}` : ''}${target === 'patients' ? patientProfile(record, viewing) : ''}<div class="form-grid">${fields.map(item => renderField(item, record, viewing)).join('')}</div>${viewing ? '' : `<div class="form-actions"><button type="button" class="btn btn-outline" data-action="back">${esc(tr('Cancel'))}</button><button class="btn btn-primary" type="submit">${esc(tr(editing ? 'Save changes' : isEmployeePage() ? 'Create account' : target === 'appointments' ? 'Save booking request' : 'Save sample record'))}</button></div>`}</form></section><aside class="card form-side"><div class="form-side-icon">${icon(isPatientPage() ? 'tooth' : 'staff', 28)}</div><h3>${esc(tr(isEmployeePage() ? 'Employee account' : target === 'appointments' ? 'Appointments' : 'Demo mode'))}</h3><p>${target === 'appointments' ? esc(tr('Appointments are saved permanently. Notifications require Telegram configuration and the scheduler.')) : isEmployeePage() ? esc(tr('Employee account changes are saved permanently.')) : state.language === 'km' ? 'ទិន្នន័យនេះប្រើបណ្តោះអាសន្នក្នុង browser session។ ការរក្សាទុកមិនប៉ះពាល់ database ទេ។' : 'This page uses temporary sample data in your browser session. Saving here does not write to a database.'}</p><div class="form-side-line"><span>${esc(tr('Module'))}</span><b>${esc(tr(page().group))}</b></div><div class="form-side-line"><span>${esc(tr('Data source'))}</span><b>${esc(tr(isEmployeePage() ? 'Employee accounts' : 'Mock records'))}</b></div></aside></div>`;
}

function renderField(item, record, viewing) {
  const name = item.name;
  const value = record[name] ?? (name === 'Full Name' ? '' : '');
  const id = `field-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  // Patient identifiers are generated once and stay stable for linked preview records.
  const patientIdentifier = (isPatientPage() && basePage() === 'patients' && name === 'Patient ID') || (isEmployeePage() && name === 'Employee ID');
  const placeholder = patientIdentifier ? tr('Generated automatically') : `${state.language === 'km' ? 'បញ្ចូល' : 'Enter'} ${tr(name)}`;
  const common = `name="${esc(name)}" id="${id}" ${patientIdentifier ? 'readonly' : ''} ${item.required && !viewing ? 'required' : ''} ${viewing ? 'disabled' : ''}`;
  let control;
  // Use the same searchable dropdown for every create and edit form select.
  if (item.type === 'select') { control = `<select ${common} data-searchable><option value="">${state.language === 'km' ? 'ជ្រើសរើស' : 'Select'} ${esc(tr(name))}</option>${[...new Set([value, ...item.options].filter(Boolean))].map(option => `<option value="${esc(option)}" ${String(value) === String(option) ? 'selected' : ''}>${esc(name === 'Doctor' && basePage() === 'appointments' ? records.employees.find(row => String(row.id) === String(option))?.['Full Name'] || option : tr(option))}</option>`).join('')}</select>`; }
  else if (item.type === 'textarea') control = `<textarea ${common} rows="3" placeholder="${state.language === 'km' ? 'បញ្ចូល' : 'Enter'} ${esc(tr(name))}">${esc(value)}</textarea>`;
  else if (item.type === 'checkbox') control = `<input type="checkbox" ${common} ${value === 'Yes' || value === true ? 'checked' : ''}>`;
  else control = `<input type="${item.type}" ${common} value="${item.type === 'file' || item.type === 'password' ? '' : esc(value)}" placeholder="${esc(placeholder)}">`;
  return `<label class="form-field ${item.type === 'textarea' ? 'wide' : ''}" for="${id}"><span>${esc(tr(name))} ${item.required ? '<em>*</em>' : ''}</span>${control}</label>`;
}

// Live clinic pages reuse the current cards, controls, tables, and buttons.
let clinicAppointments = [];
let clinicLogs = [];
let clinicLoading = true;
let clinicError = '';
let clinicBusy = false;
let clinicSearch = '';
let calendarDate = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Phnom_Penh' });
let calendarMode = 'day';
const clinicLivePages = ['appointments', 'pending-requests', 'dashboard-pending', 'calendar', 'cancellation-requests', 'reschedule-requests', 'notification-logs', 'doctors', 'doctor-schedule'];
const isClinicLivePage = () => clinicLivePages.includes(state.page);

async function loadClinic() {
  clinicLoading = true;
  clinicError = '';
  if (isClinicLivePage()) render();
  const results = await Promise.allSettled([
    employeeRequest('GET', '/admin/appointments', root.dataset.csrf),
    employeeRequest('GET', '/admin/notification-logs', root.dataset.csrf),
  ]);
  if (results[0].status === 'fulfilled') clinicAppointments = results[0].value.data;
  if (results[1].status === 'fulfilled') clinicLogs = results[1].value.data;
  clinicError = results.filter(item => item.status === 'rejected').map(item => item.reason.message).join(' ');
  clinicLoading = false;
  render();
}

function clinicPage() {
  if (clinicLoading) return business.pageLoading(state.page, 'Loading appointments...');
  if (clinicError) return `<section class="card form-card"><p role="alert">${esc(clinicError)}</p><button class="btn btn-outline" data-action="reload-clinic">${esc(tr('Try again'))}</button></section>`;
  const logs = state.page === 'notification-logs';
  const doctors = state.page === 'doctors';
  const calendar = ['calendar', 'doctor-schedule'].includes(state.page);
  let entries = doctors ? records.employees.filter(row => row.Role === 'Dentist') : logs ? clinicLogs : clinicAppointments;
  if (['pending-requests', 'dashboard-pending'].includes(state.page)) entries = entries.filter(row => row.status === 'pending');
  if (state.page === 'cancellation-requests') entries = entries.filter(row => row.request_type === 'cancellation');
  if (state.page === 'reschedule-requests') entries = entries.filter(row => row.request_type === 'reschedule');
  if (calendar) {
    const end = new Date(`${calendarDate}T00:00:00Z`);
    if (calendarMode === 'week') end.setUTCDate(end.getUTCDate() + 6);
    if (calendarMode === 'month') { end.setUTCMonth(end.getUTCMonth() + 1); end.setUTCDate(0); }
    const from = calendarMode === 'month' ? calendarDate.slice(0, 7) + '-01' : calendarDate;
    entries = entries.filter(row => row.appointment_date >= from && row.appointment_date <= end.toISOString().slice(0, 10)).sort((a,b) => `${a.appointment_date} ${a.start_time}`.localeCompare(`${b.appointment_date} ${b.start_time}`));
  }
  if (clinicSearch) entries = entries.filter(row => Object.values(row).some(value => String(value ?? '').toLowerCase().includes(clinicSearch.toLowerCase())));
  const columns = doctors ? ['Doctor', 'Email', 'Phone', 'Status'] : logs ? ['Appointment ID', 'Event', 'Recipient', 'Status', 'Error', 'Sent At'] : ['Appointment ID', 'Patient Name', 'Doctor', 'Service', 'Date', 'Start Time', 'End Time', 'Source', 'Status', 'Requested Change', 'Actions'];
  const cells = row => doctors ? [row['Full Name'], row.Email, row.Phone, row.Status] : logs ? [row.appointment_id, row.event, row.recipient || '—', row.status, row.error || '—', row.sent_at || '—'] : [row.id, row.patient_name, row.doctor_name, row.service, row.appointment_date, row.start_time, row.end_time, row.source, row.status, row.request_type ? `${row.request_type} ${row.requested_date || ''} ${row.requested_start_time || ''} ${row.requested_end_time || ''}` : '—'];
  return `<div class="page-heading"><div><h1>${esc(title())}</h1><p>${esc(tr('Live clinic appointments and delivery results'))}</p></div><div>${state.page === 'appointments' ? `<button class="btn btn-primary" data-action="create">＋ ${esc(tr('Add appointment'))}</button>` : ''} <button class="btn btn-outline" data-action="reload-clinic">${esc(tr('Refresh'))}</button></div></div>
    <section class="filter-card card"><div class="filter-grid"><label>${esc(tr('Search'))}<input id="clinic-search" type="search" value="${esc(clinicSearch)}"></label>${calendar ? `<label>${esc(tr('Date'))}<input id="clinic-calendar-date" type="date" value="${esc(calendarDate)}"></label><label>${esc(tr('View'))}<select id="clinic-calendar-mode">${['day', 'week', 'month'].map(mode => `<option value="${mode}" ${mode === calendarMode ? 'selected' : ''}>${esc(tr(mode))}</option>`).join('')}</select></label>` : ''}</div></section>
    <section class="table-card card"><div class="table-scroll"><table><thead><tr>${columns.map(column => `<th>${esc(tr(column))}</th>`).join('')}</tr></thead><tbody>${entries.length ? entries.map(row => `<tr>${cells(row).map(value => `<td>${esc(tr(String(value ?? '')))}</td>`).join('')}${!doctors && !logs ? `<td>${row.status === 'pending' || row.request_type ? ['approve', 'decline'].map(decision => `<button class="btn btn-outline" data-clinic-decision="${decision}" data-id="${row.id}" ${clinicBusy ? 'disabled' : ''}>${esc(tr(decision === 'approve' ? 'Approve' : 'Decline'))}</button>`).join(' ') : row.status === 'confirmed' ? `<button class="btn btn-outline" data-clinic-request="cancellation" data-id="${row.id}">${esc(tr('Request cancellation'))}</button> <button class="btn btn-outline" data-clinic-request="reschedule" data-id="${row.id}">${esc(tr('Request reschedule'))}</button>` : '—'}</td>` : ''}</tr>`).join('') : `<tr><td colspan="${columns.length}" class="empty-state">${esc(tr('No records found'))}</td></tr>`}</tbody></table></div></section>`;
}

async function saveAppointment(data) {
  if (clinicBusy) return;
  clinicBusy = true;
  const submit = root.querySelector('#record-form button[type="submit"]');
  if (submit) submit.disabled = true;
  try {
    await employeeRequest('POST', '/admin/appointments', root.dataset.csrf, { patient_name: data['Patient Name'], telegram_chat_id: data['Telegram Chat ID'] || null, doctor_id: Number(data.Doctor), service: data.Service, appointment_date: data.Date, start_time: data['Start Time'], end_time: data['End Time'], source: 'clinic' });
    navigate('appointments');
    await loadClinic();
  } catch (error) {
    const box = root.querySelector('#clinic-form-errors');
    if (box) box.textContent = error.errors ? Object.values(error.errors).flat().join(' ') : error.message;
  } finally { clinicBusy = false; if (submit) submit.disabled = false; }
}

async function decideAppointment(button) {
  if (clinicBusy) return;
  clinicBusy = true;
  button.disabled = true;
  try {
    await employeeRequest('POST', `/admin/appointments/${button.dataset.id}/decision`, root.dataset.csrf, { decision: button.dataset.clinicDecision });
    await loadClinic();
  } catch (error) { state.toast = error.message; }
  finally { clinicBusy = false; render(); }
}

// Staff can record patient change requests without releasing the original slot.
async function requestAppointmentChange(button) {
  if (clinicBusy) return;
  const type = button.dataset.clinicRequest;
  const body = { type };
  if (type === 'reschedule') {
    body.requested_date = prompt(tr('New date (YYYY-MM-DD)'));
    if (!body.requested_date) return;
    body.requested_start_time = prompt(tr('New start time (HH:MM)'));
    if (!body.requested_start_time) return;
    body.requested_end_time = prompt(tr('New end time (HH:MM)'));
    if (!body.requested_end_time) return;
  } else if (!confirm(tr('Request cancellation?'))) return;
  clinicBusy = true;
  try { await employeeRequest('POST', `/admin/appointments/${button.dataset.id}/requests`, root.dataset.csrf, body); await loadClinic(); }
  catch (error) { state.toast = error.message; }
  finally { clinicBusy = false; render(); }
}

// Accept only locally read raster images when rendering patient photo sources.
const safePatientPhoto = value => typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) ? value : '';
const currentPatientPhoto = record => safePatientPhoto(patientPhotoDraft.value === undefined ? record['Profile Photo'] : patientPhotoDraft.value);

// Reset cancelled drafts and invalidate reads when leaving or switching patient forms.
function syncPatientPhotoContext() {
  const context = basePage() === 'patients' && (state.mode !== 'list' || isFormPage()) ? `${state.page}:${state.mode}:${state.editIndex ?? 'new'}` : null;
  if (context !== patientPhotoDraft.context) {
    patientPhotoDraft = { context, value: undefined, error: '', loading: false, version: patientPhotoDraft.version + 1 };
  }
}

// Reuse the patient form for uploading, updating, and viewing the optional profile photo.
function patientProfile(record, viewing) {
  const photo = currentPatientPhoto(record);
  return `<section class="patient-profile" aria-label="${esc(tr('Patient profile'))}"><div id="patient-photo-preview" class="patient-photo-preview">${patientPhotoPreview(photo)}</div><div class="patient-profile-details"><h3>${esc(tr('Patient profile'))}</h3><p id="patient-photo-help">${esc(tr(viewing ? 'Patient profile photo' : 'JPG, PNG or WebP. Maximum size: 2 MB.'))}</p>${viewing ? '' : `<div class="patient-photo-actions"><label class="btn btn-outline patient-photo-upload"><span id="patient-photo-upload-label">${esc(tr(photo ? 'Change photo' : 'Upload photo'))}</span><input id="patient-photo-input" type="file" accept="image/jpeg,image/png,image/webp" aria-label="${esc(tr('Upload patient photo'))}" aria-describedby="patient-photo-help patient-photo-status"></label><button id="patient-photo-remove" class="btn btn-outline" type="button" data-action="remove-patient-photo" ${photo ? '' : 'hidden'}>${esc(tr('Remove photo'))}</button></div><p id="patient-photo-status" class="patient-photo-status" role="status" aria-live="polite">${esc(tr(patientPhotoDraft.error || (patientPhotoDraft.loading ? 'Loading photo...' : '')))}</p>`}</div></section>`;
}

// Share the same uploaded photo or accessible default profile across patient views.
function patientPhotoPreview(photo, size = 42) {
  return photo ? `<img data-patient-photo src="${esc(photo)}" alt="${esc(tr('Patient profile photo'))}">` : `<span class="patient-photo-placeholder" role="img" aria-label="${esc(tr('Default patient profile'))}">${icon('profile', size)}</span>`;
}

// Update only the photo controls so typed form fields and searchable selects stay intact.
function updatePatientPhotoPreview() {
  const preview = root.querySelector('#patient-photo-preview');
  if (!preview) return;
  const record = state.editIndex === null ? {} : records.patients[state.editIndex] || {};
  const photo = currentPatientPhoto(record);
  preview.innerHTML = patientPhotoPreview(photo);
  const label = root.querySelector('#patient-photo-upload-label');
  const remove = root.querySelector('#patient-photo-remove');
  const status = root.querySelector('#patient-photo-status');
  if (label) label.textContent = tr(photo ? 'Change photo' : 'Upload photo');
  if (remove) remove.hidden = !photo;
  if (status) status.textContent = tr(patientPhotoDraft.error || (patientPhotoDraft.loading ? 'Loading photo...' : ''));
}

// Decode the image before accepting it; file names and MIME types alone are insufficient.
function readPatientPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const fail = () => reject(new Error('This photo could not be opened. Please choose another image.'));
    reader.onerror = fail;
    reader.onabort = fail;
    reader.onload = () => {
      const photo = safePatientPhoto(reader.result);
      if (!photo) { fail(); return; }
      const image = new Image();
      image.onerror = fail;
      image.onload = () => resolve(photo);
      image.src = photo;
    };
    reader.readAsDataURL(file);
  });
}

// Keep photo updates local to the current patient form and ignore stale async results.
async function selectPatientPhoto(input) {
  const file = input.files?.[0];
  if (!file || basePage() !== 'patients' || state.mode === 'view') return;
  const version = ++patientPhotoDraft.version;
  patientPhotoDraft.loading = false;
  patientPhotoDraft.error = '';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    patientPhotoDraft.error = 'Please choose a JPG, PNG or WebP image.';
  } else if (file.size > 2 * 1024 * 1024) {
    patientPhotoDraft.error = 'The photo must be 2 MB or smaller.';
  } else {
    patientPhotoDraft.loading = true;
    updatePatientPhotoPreview();
    try {
      const photo = await readPatientPhoto(file);
      if (version !== patientPhotoDraft.version) return;
      patientPhotoDraft.value = photo;
      patientPhotoDraft.error = '';
    } catch (error) {
      if (version !== patientPhotoDraft.version) return;
      patientPhotoDraft.error = 'This photo could not be opened. Please choose another image.';
    }
  }
  if (version !== patientPhotoDraft.version) return;
  patientPhotoDraft.loading = false;
  input.value = '';
  updatePatientPhotoPreview();
}

// Enhance form selects and marked filter fields with searchable dropdowns.
function enhanceSearchableSelects() {
  root.querySelectorAll('select[data-searchable]:not(:disabled)').forEach(select => {
    enhancedSelects.push(new TomSelect(select, {
      create: false,
      allowEmptyOption: select.id === 'filter-status',
      closeAfterSelect: true,
      maxOptions: 50,
      sortField: [{ field: '$order' }],
      placeholder: select.querySelector('option[value=""]')?.textContent?.trim(),
      render: { no_results: () => `<div class="no-results">${state.language === 'km' ? 'រកមិនឃើញជម្រើស' : 'No matching options'}</div>` },
    }));
  });
}

// Switch pages without creating extra backend routes or changing the welcome page.
// Keep the current slide when staff change language or toggle the sidebar.
let welcomeIndex = 0;
let welcomeTimer;
let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function welcomeMarkup() {
  const label = text => esc(tr(text));
  return `<section class="clinic-welcome" aria-label="${label('Welcome')}">
    ${welcomeSlides.map(([title, note, image], i) => `<article aria-hidden="${i !== welcomeIndex}" style="background-image:url('${image}')">
      <div><h1>${label(title)}</h1><p>${label(note)}</p></div>
    </article>`).join('')}
    <div class="welcome-controls">
      <button data-slide="prev" aria-label="${label('Previous slide')}">‹</button>
      ${welcomeSlides.map(([title], i) => `<button class="welcome-dot" data-slide="${i}" aria-label="${label(title)}" aria-current="${i === welcomeIndex}"></button>`).join('')}
      <button data-slide="next" aria-label="${label('Next slide')}">›</button>
      <button data-slide="toggle"></button>
    </div>
  </section>`;
}

function mountWelcome() {
  const panel = root.querySelector('.clinic-welcome');
  const toggle = panel.querySelector('[data-slide="toggle"]');
  function show(index) {
    welcomeIndex = (index + welcomeSlides.length) % welcomeSlides.length;
    panel.querySelectorAll('article').forEach((item, i) => item.setAttribute('aria-hidden', i !== welcomeIndex));
    panel.querySelectorAll('.welcome-dot').forEach((dot, i) => dot.setAttribute('aria-current', i === welcomeIndex));
  }
  function schedule() {
    clearInterval(welcomeTimer);
    toggle.textContent = paused ? '▷' : 'Ⅱ';
    toggle.setAttribute('aria-label', tr(paused ? 'Play slideshow' : 'Pause slideshow'));
    if (!paused) welcomeTimer = setInterval(() => {
      if (!document.hidden && !panel.querySelector('.welcome-controls:hover')) show(welcomeIndex + 1);
    }, 7000);
  }
  panel.addEventListener('click', event => {
    const action = event.target.closest('[data-slide]')?.dataset.slide;
    if (!action) return;
    if (action === 'toggle') paused = !paused;
    else show(action === 'prev' ? welcomeIndex - 1 : action === 'next' ? welcomeIndex + 1 : Number(action));
    schedule();
  });
  panel.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    show(welcomeIndex + (event.key === 'ArrowLeft' ? -1 : 1));
    schedule();
  });
  schedule();
}

function navigate(id) {
  if (business.busy) return;
  business.page = '';
  id = resolvePage(id);
  if (!allPages[id]) return;
  state.page = id;
  state.mode = isFormPage() ? 'create' : 'list';
  state.editIndex = null; state.search = ''; state.status = ''; state.pageNumber = 1; state.selected.clear(); state.menuIndex = null; state.mobileOpen = false;
  state.openGroup = allPages[id].group;
  history.pushState({ page: id }, '', `/admin?page=${encodeURIComponent(id)}`);
  render(); window.scrollTo(0, 0);
}

function render() {
  // Only the bare admin URL opens the slideshow. Explicit modules keep their routes.
  clearInterval(welcomeTimer);
  if (state.page === 'welcome') {
    business.page = '';
    enhancedSelects.forEach(select => select.destroy());
    enhancedSelects = [];
    if (!welcomeSlides.length) { navigate('dashboard'); return; }
    layout(welcomeMarkup());
    mountWelcome();
    return;
  }
  if (!allPages[state.page]) state.page = 'dashboard';
  // Route completed clinic modules through persisted forms without changing the shared shell.
  if (business.handles(state.page)) {
    enhancedSelects.forEach(select => select.destroy());
    enhancedSelects = [];
    layout(business.html(state.page));
    enhanceSearchableSelects();
    return;
  }
  business.page = '';
  syncPatientPhotoContext();
  enhancedSelects.forEach(select => select.destroy());
  enhancedSelects = [];
  layout(isEmployeePage() && employeeLoading ? business.pageLoading(state.page, 'Loading accounts...') : isEmployeePage() && employeeLoadError ? `<section class="card form-card"><p>${esc(tr(employeeLoadError))}</p><button class="btn btn-outline" data-action="reload-employees">${esc(tr('Try again'))}</button></section>` : ['dashboard', 'today-summary'].includes(state.page) ? (clinicError ? `<section class="card form-card"><p role="alert">${esc(clinicError)}</p><button class="btn btn-outline" data-action="reload-clinic">${esc(tr('Try again'))}</button></section>` : dashboard()) : state.mode !== 'list' || isFormPage() ? formPage() : isClinicLivePage() ? clinicPage() : listPage());
  const all = root.querySelector('#select-all');
  if (all) all.indeterminate = all.dataset.indeterminate === 'true';
  enhanceSearchableSelects();
}

// Apply list filters immediately while keeping the search cursor in place.
function applyListFilters(restoreSearchFocus = false) {
  const search = root.querySelector('#filter-search');
  const cursor = restoreSearchFocus ? search?.selectionStart : null;
  state.search = search?.value || '';
  state.status = root.querySelector('#filter-status')?.value || '';
  state.perPage = Number(root.querySelector('#filter-size')?.value || 8);
  state.pageNumber = 1;
  state.selected.clear();
  render();
  if (restoreSearchFocus) {
    const replacement = root.querySelector('#filter-search');
    replacement?.focus();
    if (cursor !== null) replacement?.setSelectionRange(cursor, cursor);
  }
}

// Load persisted accounts independently from the remaining demo modules.
async function refreshEmployees() {
  employeeLoading = true;
  employeeLoadError = '';
  if (isEmployeePage()) render();
  try {
    const response = await employeeRequest('GET', '/admin/employees', root.dataset.csrf);
    records.employees = response.data.map(employeeRecord);
  } catch (error) { employeeLoadError = error.message; }
  employeeLoading = false;
  render();
}

// Show translated server validation beside the form without discarding entered values.
function reportEmployeeError(error) {
  const labels = {name: 'Full Name', khmer_name: 'Full Name (Khmer)', email: 'Email', phone: 'Phone', joined_at: 'Joining Date', role: 'Role', status: 'Status', password: 'Password'};
  const messages = error.errors ? Object.entries(error.errors).flatMap(([field, values]) => values.map(message => `${tr(labels[field] || field)}: ${tr(message)}`)) : [tr(error.message)];
  const box = root.querySelector('#employee-form-errors');
  if (box) { box.innerHTML = messages.map(message => `<p>${esc(message)}</p>`).join(''); box.scrollIntoView({block: 'nearest', behavior: 'smooth'}); }
  else { state.toast = messages.join(' '); render(); }
}

async function saveEmployeeForm(form, data) {
  if (form.dataset.saving === 'yes') return;
  form.dataset.saving = 'yes';
  const record = state.mode === 'edit' ? records.employees[state.editIndex] : null;
  const context = `${state.page}:${state.mode}:${state.editIndex}`;
  form.querySelector('button[type="submit"]').disabled = true;
  try {
    const response = await employeeRequest(record ? 'PUT' : 'POST', record ? `/admin/employees/${record.id}` : '/admin/employees', root.dataset.csrf, employeePayload(data));
    if (response.data.id === currentEmployee?.id) currentEmployee = {...currentEmployee, name: response.data.name, email: response.data.email, role: response.data.role};
    if (context === `${state.page}:${state.mode}:${state.editIndex}`) { navigate('employees'); state.toast = tr('Employee account saved.'); }
    await refreshEmployees();
  } catch (error) { reportEmployeeError(error); }
  finally { form.dataset.saving = ''; const submit = form.querySelector('button[type="submit"]'); if (submit) submit.disabled = false; }
}

// Archive/restore still uses the existing reversible row action semantics.
async function changeEmployeeStatus(index, action) {
  const record = records.employees[index];
  if (!record) return;
  if (action === 'archive' && !confirm(tr('Archive this employee account?'))) return;
  try {
    await employeeRequest(action === 'archive' ? 'DELETE' : 'PUT', `/admin/employees/${record.id}`, root.dataset.csrf, action === 'archive' ? undefined : employeePayload({...record, Status: 'Active'}));
    state.toast = tr(action === 'archive' ? 'Employee account archived.' : 'Employee account restored.');
    await refreshEmployees();
  } catch (error) { reportEmployeeError(error); }
}

async function bulkArchiveEmployees() {
  const selected = [...state.selected].map(index => records.employees[index]);
  if (selected.some(record => record.Role === 'Super Admin')) { reportEmployeeError(new Error('The Super Admin account cannot be archived.')); return; }
  if (!confirm(tr('Archive selected employee accounts?'))) return;
  try {
    for (const record of selected) await employeeRequest('DELETE', `/admin/employees/${record.id}`, root.dataset.csrf);
    state.selected.clear();
    state.toast = tr('Employee account archived.');
    await refreshEmployees();
  } catch (error) { reportEmployeeError(error); }
}

async function logoutEmployee() {
  try { await employeeRequest('POST', '/logout', root.dataset.csrf); window.location.assign('/login'); }
  catch (error) { reportEmployeeError(error); }
}

// Wire page controls, row actions, and the demo form with scoped event handlers.
root.addEventListener('click', event => {
  const language = event.target.closest('[data-language]');
  // Share the last staff language with the next server-rendered login.
  if (language) {
    state.language = language.dataset.language;
    state.languageOpen = false;
    document.cookie = `staff_language=${state.language}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    render();
    return;
  }
  // Keep Overview shortcuts in preview mode until clinic modules are implemented.
  // Route overview shortcuts to their dental modules.
  const preview = event.target.closest('[data-dashboard-preview]');
  const clinicShortcut = { Dentists: 'doctors', 'Total Dentists': 'doctors', 'Clinic Staff': 'employees', Appointments: 'appointments', 'Appointments in range': 'appointments', 'Pending Appointments': 'pending-requests', Treatments: 'services', 'Completed Treatments': 'patient-history', Invoices: 'outstanding-balances', Payments: 'payments', 'Payments in range': 'payments' };
  if (preview && clinicShortcut[preview.dataset.dashboardPreview]) { navigate(clinicShortcut[preview.dataset.dashboardPreview]); return; }
  const request = event.target.closest('[data-clinic-request]');
  if (request) { requestAppointmentChange(request); return; }
  const decision = event.target.closest('[data-clinic-decision]');
  if (decision) { decideAppointment(decision); return; }
  if (event.target.closest('[data-action="reload-clinic"]')) { loadClinic(); return; }

  // Patient shortcuts now open the implemented patient demo list.
  if (preview && ['Total Patients', 'Active Patients', 'Patients'].includes(preview.dataset.dashboardPreview)) { navigate('patients'); if (preview.dataset.dashboardPreview === 'Active Patients') { state.status = 'Active'; render(); } return; }
  if (preview && state.page === 'dashboard') { state.toast = 'Overview preview only. This module is not available yet.'; render(); return; }
  const go = event.target.closest('[data-go]');
  if (go) { navigate(go.dataset.go); return; }
  const group = event.target.closest('[data-group]');
  if (group) {
    const nextGroup = state.collapsed ? group.dataset.group : state.openGroup === group.dataset.group ? '' : group.dataset.group;
    state.openGroup = nextGroup;
    if (state.collapsed) { state.collapsed = false; localStorage.setItem('school-sidebar-collapsed', 'no'); root.querySelector('.admin-shell').classList.remove('is-collapsed'); const collapseButton = root.querySelector('.collapse-bottom'); collapseButton.setAttribute('aria-label', state.language === 'km' ? 'លាក់របារចំហៀង' : 'Hide sidebar'); collapseButton.title = collapseButton.getAttribute('aria-label'); }
    root.querySelectorAll('.nav-parent').forEach(button => {
      const expanded = button.dataset.group === nextGroup;
      const panel = document.getElementById(button.getAttribute('aria-controls'));
      button.setAttribute('aria-expanded', String(expanded));
      panel.classList.toggle('expanded', expanded);
      panel.setAttribute('aria-hidden', String(!expanded));
      panel.querySelectorAll('button').forEach(child => { child.tabIndex = expanded ? 0 : -1; });
    });
    return;
  }
  const pageButton = event.target.closest('[data-page-num]');
  if (pageButton && !pageButton.disabled) { state.pageNumber = Number(pageButton.dataset.pageNum); state.menuIndex = null; render(); return; }
  const menu = event.target.closest('[data-menu]');
  if (menu) { state.menuIndex = state.menuIndex === Number(menu.dataset.menu) ? null : Number(menu.dataset.menu); render(); const button = root.querySelector(`[data-menu="${menu.dataset.menu}"]`); const popup = root.querySelector('.floating-menu'); if (popup && button) { const rect = button.getBoundingClientRect(); popup.style.top = `${Math.min(rect.bottom + 5, innerHeight - popup.offsetHeight - 12)}px`; popup.style.left = `${Math.max(8, rect.right - popup.offsetWidth)}px`; } return; }
  const rowAction = event.target.closest('[data-row-action]');
  if (rowAction && isEmployeePage() && ['archive', 'restore'].includes(rowAction.dataset.rowAction)) { changeEmployeeStatus(Number(rowAction.dataset.index), rowAction.dataset.rowAction); return; }
  if (rowAction) { const index = Number(rowAction.dataset.index); const action = rowAction.dataset.rowAction; state.menuIndex = null; if (action === 'archive') { if (confirm(state.language === 'km' ? 'ដាក់ទិន្នន័យគំរូនេះក្នុងបណ្ណសារ?' : 'Archive this sample record?')) { rows()[index].Status = 'Archived'; state.selected.clear(); state.toast = state.language === 'km' ? 'បានដាក់ក្នុងបណ្ណសារ' : 'Sample record archived'; } } else if (action === 'restore') { rows()[index].Status = 'Active'; state.toast = state.language === 'km' ? 'បានស្ដារទិន្នន័យគំរូ' : 'Sample record restored'; } else { state.editIndex = index; state.mode = action; } render(); return; }
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (action === 'logout') { logoutEmployee(); return; }
  if (action === 'reload-employees') { refreshEmployees(); return; }
  if (action === 'bulk-archive' && isEmployeePage()) { bulkArchiveEmployees(); return; }
  // Removing a draft photo takes effect only after saving this patient.
  if (action === 'remove-patient-photo' && basePage() === 'patients' && state.mode !== 'view') { patientPhotoDraft.version++; patientPhotoDraft.value = ''; patientPhotoDraft.error = ''; patientPhotoDraft.loading = false; const input = root.querySelector('#patient-photo-input'); if (input) input.value = ''; updatePatientPhotoPreview(); return; }
  if (action === 'toggle-language') { state.languageOpen = !state.languageOpen; root.querySelector('.language-button').setAttribute('aria-expanded', String(state.languageOpen)); root.querySelector('.language-menu').classList.toggle('open', state.languageOpen); return; }
  if (action === 'toggle-sidebar') {
    const shell = root.querySelector('.admin-shell');
    if (innerWidth <= 800) { state.mobileOpen = !state.mobileOpen; shell.classList.toggle('mobile-open', state.mobileOpen); }
    else { state.collapsed = !state.collapsed; localStorage.setItem('school-sidebar-collapsed', state.collapsed ? 'yes' : 'no'); shell.classList.toggle('is-collapsed', state.collapsed); const button = root.querySelector('.collapse-bottom'); const label = state.collapsed ? (state.language === 'km' ? 'បង្ហាញរបារចំហៀង' : 'Show sidebar') : (state.language === 'km' ? 'លាក់របារចំហៀង' : 'Hide sidebar'); button.setAttribute('aria-label', label); button.title = label; }
  }
  else if (action === 'close-sidebar') { state.mobileOpen = false; root.querySelector('.admin-shell').classList.remove('mobile-open'); }
  else if (action === 'create') { state.mode = 'create'; state.editIndex = null; render(); }
  else if (action === 'back') { if (isFormPage()) navigate(basePage()); else { state.mode = 'list'; state.editIndex = null; render(); } }
  else if (action === 'bulk-archive') { if (confirm(state.language === 'km' ? `ដាក់ ${state.selected.size} ទិន្នន័យគំរូក្នុងបណ្ណសារ?` : `Archive ${state.selected.size} sample records?`)) { const selected = [...state.selected]; selected.forEach(index => { rows()[index].Status = 'Archived'; }); state.selected.clear(); state.toast = state.language === 'km' ? `បានដាក់ ${selected.length} ទិន្នន័យក្នុងបណ្ណសារ` : `${selected.length} sample records archived`; render(); } }
  else if (!event.target.closest('.floating-menu')) {
    if (state.menuIndex !== null) { root.querySelector('.floating-menu')?.remove(); root.querySelector(`[data-menu="${state.menuIndex}"]`)?.setAttribute('aria-expanded', 'false'); state.menuIndex = null; }
    if (state.languageOpen) { root.querySelector('.language-menu')?.classList.remove('open'); root.querySelector('.language-button')?.setAttribute('aria-expanded', 'false'); state.languageOpen = false; }
  }
});

root.addEventListener('input', event => { if (event.target.id === 'clinic-search' && !event.isComposing) { const position = event.target.selectionStart; clinicSearch = event.target.value; render(); const input = root.querySelector('#clinic-search'); input?.focus(); input?.setSelectionRange(position, position); return; } if (event.target.id === 'filter-search' && !event.isComposing) applyListFilters(true); });
root.addEventListener('compositionend', event => { if (event.target.id === 'filter-search') applyListFilters(true); });
root.addEventListener('change', event => {
  if (event.target.id === 'patient-photo-input') { selectPatientPhoto(event.target); return; }
  if (event.target.id === 'clinic-calendar-date' && event.target.value) { calendarDate = event.target.value; render(); return; }
  if (event.target.id === 'clinic-calendar-mode') { calendarMode = event.target.value; render(); return; }
  if (['filter-status', 'filter-size'].includes(event.target.id)) queueMicrotask(() => applyListFilters());
  else if (['dashboard-from', 'dashboard-to'].includes(event.target.id)) { state.dashboardFrom = root.querySelector('#dashboard-from')?.value || ''; state.dashboardTo = root.querySelector('#dashboard-to')?.value || ''; state.toast = state.dashboardFrom && state.dashboardTo && state.dashboardFrom > state.dashboardTo ? (state.language === 'km' ? 'ថ្ងៃចាប់ផ្តើមត្រូវមុនថ្ងៃបញ្ចប់' : 'From date must be before To date') : ''; render(); }
  else if (event.target.id === 'select-all') { root.querySelectorAll('.row-check').forEach(box => { const index = Number(box.dataset.index); if (event.target.checked) state.selected.add(index); else state.selected.delete(index); }); render(); }
  else if (event.target.classList.contains('row-check')) { const index = Number(event.target.dataset.index); if (event.target.checked) state.selected.add(index); else state.selected.delete(index); render(); }
});

root.addEventListener('submit', event => {
  if (event.target.id !== 'record-form') return;
  event.preventDefault();
  const target = basePage();
  const data = Object.fromEntries(new FormData(event.target).entries());
  if (target === 'employees') { saveEmployeeForm(event.target, data); return; }
  if (target === 'appointments') { saveAppointment(data); return; }
  const source = records[target] || (records[target] = []);
  // Store only the validated image data, preserving the existing photo on ordinary edits.
  if (target === 'patients') {
    if (patientPhotoDraft.loading) { patientPhotoDraft.error = 'Please wait for the photo to finish loading.'; updatePatientPhotoPreview(); return; }
    data['Profile Photo'] = currentPatientPhoto(state.editIndex === null ? {} : source[state.editIndex] || {});
  }
  const fullName = [data['First Name'], data['Last Name']].filter(Boolean).join(' ');
  if (fullName) data['Full Name'] = fullName;
  // Link patient secondary previews to the selected patient without writing to MySQL.
  if (isPatientPage() && target !== 'patients') data['Patient Name'] = records.patients.find(patient => patient['Patient ID'] === data['Patient ID'])?.['Full Name'] || '';
  const idFields = { patients: ['Patient ID', 'PAT'], students: ['Student ID', 'STU'], teachers: ['Teacher ID', 'TCH'], guardians: ['Guardian ID', 'GRD'], staff: ['Staff ID', 'STF'], users: ['User ID', 'USR'] };
  if (state.mode !== 'edit' && idFields[target]) { const [fieldName, prefix] = idFields[target]; data[fieldName] ||= `${prefix}-${String(source.length + 1).padStart(3, '0')}`; }
  if (state.mode === 'edit' && state.editIndex !== null) source[state.editIndex] = { ...source[state.editIndex], ...data };
  else source.unshift(data);
  state.mode = 'list'; state.editIndex = null; state.toast = state.language === 'km' ? 'បានរក្សាទុកទិន្នន័យគំរូក្នុង session នេះ' : 'Sample record saved for this session';
  if (isFormPage()) { navigate(target); state.toast = state.language === 'km' ? 'បានរក្សាទុកទិន្នន័យគំរូក្នុង session នេះ' : 'Sample record saved for this session'; }
  render();
});

// Fall back to the default profile if a stored patient image cannot be displayed.
root.addEventListener('error', event => {
  if (!event.target.matches('img[data-patient-photo]')) return;
  const avatar = event.target.parentElement;
  avatar.innerHTML = patientPhotoPreview('', avatar.classList.contains('patient-list-avatar') ? 28 : 42);
}, true);

document.addEventListener('keydown', event => { if (event.key === 'Escape') { state.menuIndex = null; state.mobileOpen = false; state.languageOpen = false; render(); } });
window.addEventListener('popstate', () => { state.page = resolvePage(new URLSearchParams(location.search).get('page') || 'welcome'); state.mode = 'list'; state.openGroup = page().group; render(); });

// Keep staff screens intact while sharing the existing shell with persisted clinic modules.
const business = new AdminClinic({root, request: (method, path, body) => employeeRequest(method, path, root.dataset.csrf, body), render, navigate, translate: tr, escape: esc, icon, language: () => state.language});
const applySidebarWidth = initializeSidebarResize(root);
state.openGroup = page().group;
render();
if (currentEmployee) refreshEmployees();
