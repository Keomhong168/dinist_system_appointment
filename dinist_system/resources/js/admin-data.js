// Clinic navigation and the employee form. Other schemas come from ClinicCatalog.
export const groups = [
  { label: 'Dashboard', icon: 'dashboard', items: [['dashboard', 'Overview'], ['today-summary', "Today's Summary"], ['dashboard-pending', 'Pending Requests']] },
  { label: 'Appointments', icon: 'calendarClock', items: [['appointments', 'All Appointments'], ['pending-requests', 'Pending Requests'], ['calendar', 'Calendar'], ['doctor-schedule', 'Doctor Schedule'], ['cancellation-requests', 'Cancellation Requests'], ['reschedule-requests', 'Reschedule Requests']] },
  { label: 'Patients', icon: 'patients', items: [['patients', 'Patient List'], ['add-patient', 'Add Patient'], ['patient-registration', 'Patient Details'], ['patient-medical-history', 'Medical History'], ['patient-history', 'Treatment History'], ['access-codes', 'Access Codes']] },
  { label: 'Doctors & Staff', icon: 'staff', items: [['doctors', 'Doctor List'], ['employees', 'Staff List'], ['add-employee', 'Add Employee'], ['working-hours', 'Working Hours'], ['closures','Schedule exceptions'], ['roles', 'Roles & Permissions'], ['staff-permissions', 'Staff Permissions']] },
  { label: 'Services', icon: 'tooth', items: [['services', 'Service List'], ['service-categories', 'Categories'], ['service-prices', 'Prices & Duration'], ['service-dentists','Eligible dentists']] },
  { label: 'Payments & Commission', icon: 'fees', items: [['payments', 'Payment Records'], ['outstanding-balances', 'Outstanding Balances'], ['doctor-commission', 'Doctor Commission'], ['commission-reports', 'Commission Reports']] },
  { label: 'Inventory & Expenses', icon: 'layers', items: [['material-stock', 'Material Stock'], ['material-usage', 'Material Usage'], ['expenses', 'Expenses'], ['cost-summary', 'Cost Summary']] },
  { label: 'Reports', icon: 'reports', items: [['visit-report','Appointment report'],['registration-report','Patient registrations'],['treatment-report','Treatment report'],['payment-report','Payment report'],['balance-report','Outstanding balances report'],['stock-report','Inventory report']] },
  { label: 'Settings & Notifications', icon: 'settings', items: [['telegram-bot', 'Telegram Bot Setup'], ['notification-templates', 'Notification Templates'], ['notification-rules', 'Notification Rules'], ['notification-logs', 'Notification Logs'], ['booking-rules', 'Booking Rules'], ['clinic-settings', 'Clinic Settings'], ['audit-logs', 'Audit Logs']] },
];

const field = (name, type = 'text', required = false, options = []) => ({ name, type, required, options });
const status = field('Status', 'select', true, ['Active', 'Inactive']);

export const schemas = {
  employees: {
    columns: ['Employee ID', 'Full Name', 'Email', 'Phone', 'Role', 'Joining Date', 'Status', 'Access'],
    fields: [field('Employee ID'), field('Full Name', 'text', true), field('Full Name (Khmer)'), field('Specialization'), field('Email', 'email', true), field('Phone', 'tel'), field('Role', 'select', true, ['Dentist', 'Receptionist']), field('Password', 'password', true), field('Confirm Password', 'password', true), field('Joining Date', 'date'), status],
  },
};

export const seedRecords = {employees: []};
export const allPages = Object.fromEntries(groups.flatMap(group => group.items.map(([id, label]) => [id, { id, label, group: group.label }])));
export const getSchema = id => schemas[id];
