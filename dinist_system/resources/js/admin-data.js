// Define school navigation and form schemas from the supplied admin requirements.
// Group clinic navigation without changing the shared sidebar presentation.
export const groups = [
  { label: 'Dashboard', icon: 'dashboard', items: [['dashboard', 'Overview'], ['today-summary', "Today's Summary"], ['dashboard-pending', 'Pending Requests']] },
  { label: 'Appointments', icon: 'calendarClock', items: [['appointments', 'All Appointments'], ['pending-requests', 'Pending Requests'], ['calendar', 'Calendar'], ['doctor-schedule', 'Doctor Schedule'], ['cancellation-requests', 'Cancellation Requests'], ['reschedule-requests', 'Reschedule Requests']] },
  { label: 'Patients', icon: 'patients', items: [['patients', 'Patient List'], ['add-patient', 'Add Patient'], ['patient-registration', 'Patient Details'], ['patient-medical-history', 'Medical History'], ['patient-history', 'Treatment History'], ['access-codes', 'Access Codes']] },
  { label: 'Doctors & Staff', icon: 'staff', items: [['doctors', 'Doctor List'], ['employees', 'Staff List'], ['add-employee', 'Add Employee'], ['working-hours', 'Working Hours'], ['roles', 'Roles & Permissions'], ['staff-permissions', 'Staff Permissions']] },
  { label: 'Services', icon: 'tooth', items: [['services', 'Service List'], ['service-categories', 'Categories'], ['service-prices', 'Prices & Duration']] },
  { label: 'Payments & Commission', icon: 'fees', items: [['payments', 'Payment Records'], ['outstanding-balances', 'Outstanding Balances'], ['doctor-commission', 'Doctor Commission'], ['commission-reports', 'Commission Reports']] },
  { label: 'Inventory & Expenses', icon: 'layers', items: [['material-stock', 'Material Stock'], ['material-usage', 'Material Usage'], ['expenses', 'Expenses'], ['cost-summary', 'Cost Summary']] },
  { label: 'Settings & Notifications', icon: 'settings', items: [['telegram-bot', 'Telegram Bot Setup'], ['notification-templates', 'Notification Templates'], ['notification-rules', 'Notification Rules'], ['notification-logs', 'Notification Logs'], ['booking-rules', 'Booking Rules'], ['clinic-settings', 'Clinic Settings'], ['audit-logs', 'Audit Logs']] },
];

const field = (name, type = 'text', required = false, options = []) => ({ name, type, required, options });
const status = field('Status', 'select', true, ['Active', 'Inactive']);
const academicYear = field('Academic Year', 'select', true, ['2026–2027', '2025–2026', '2024–2025']);
const schoolClass = field('Class', 'select', true, ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12']);
const section = field('Section', 'select', true, ['A', 'B', 'C']);
const firstLast = [field('First Name', 'text', true), field('Last Name', 'text', true)];
const gender = field('Gender', 'select', true, ['Male', 'Female', 'Other']);
const phone = field('Phone Number', 'tel');
const email = field('Email', 'email');

// Keep mock form fields in one place so every sidebar page has a matching view.
export const schemas = {
  // Persist these account fields through the employee API; other schemas remain prototypes.
  employees: {
    columns: ['Employee ID', 'Full Name', 'Email', 'Phone', 'Role', 'Joining Date', 'Status', 'Access'],
    fields: [field('Employee ID'), field('Full Name', 'text', true), field('Full Name (Khmer)'), field('Email', 'email', true), field('Phone', 'tel'), field('Role', 'select', true, ['Dentist', 'Receptionist']), field('Password', 'password', true), field('Confirm Password', 'password', true), field('Joining Date', 'date'), status],
  },
  roles: { columns: ['Role', 'Access'], fields: [field('Role'), field('Access')] },
  permissions: { columns: ['Role', 'Access'], fields: [field('Role'), field('Access')] },
  // Patient forms reuse the existing demo CRUD layout without database changes.
  patients: {
    columns: ['Patient ID', 'Full Name', 'Gender', 'Date of Birth', 'Phone', 'Email', 'Address', 'Registration Date', 'Status'],
    fields: [field('Patient ID'), ...firstLast, field('Full Name (Khmer)'), gender, field('Date of Birth', 'date'), field('Phone', 'tel', true), email, field('Address', 'textarea'), field('Registration Date', 'date', true), field('Emergency Contact Name'), field('Emergency Contact Phone', 'tel'), status],
  },
  'patient-registration': {
    columns: ['Patient ID', 'Patient Name', 'Registration Number', 'Registration Date', 'Registration Type', 'Status'],
    fields: [field('Patient ID', 'select', true), field('Registration Number', 'text', true), field('Registration Date', 'date', true), field('Registration Type', 'select', true, ['New Patient', 'Returning Patient']), field('Notes', 'textarea'), status],
  },
  'patient-medical-history': {
    columns: ['Patient ID', 'Patient Name', 'Blood Group', 'Allergies', 'Medical Conditions', 'Current Medications', 'Recorded Date'],
    fields: [field('Patient ID', 'select', true), field('Blood Group', 'select', false, ['Unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']), field('Allergies', 'textarea'), field('Medical Conditions', 'textarea'), field('Current Medications', 'textarea'), field('Recorded Date', 'date', true), field('Notes', 'textarea')],
  },
  'patient-referrals': {
    columns: ['Patient ID', 'Patient Name', 'Referred By', 'Referred To', 'Referral Date', 'Reason', 'Status'],
    fields: [field('Patient ID', 'select', true), field('Referred By', 'text', true), field('Referred To', 'text', true), field('Referral Date', 'date', true), field('Reason', 'textarea', true), field('Status', 'select', true, ['Pending', 'Completed', 'Cancelled'])],
  },
  'patient-history': {
    columns: ['Patient ID', 'Patient Name', 'Visit Date', 'Dentist', 'Treatment', 'Notes', 'Status'],
    fields: [field('Patient ID', 'select', true), field('Visit Date', 'date', true), field('Dentist', 'text', true), field('Treatment', 'select', true, ['Dental cleaning', 'Tooth filling', 'Dental checkup', 'Tooth extraction']), field('Notes', 'textarea'), field('Status', 'select', true, ['Completed', 'Cancelled'])],
  },
  students: { columns: ['Student ID', 'Full Name', 'Gender', 'Class', 'Section', 'Academic Year', 'Guardian', 'Phone', 'Admission Date', 'Status'], fields: [field('Student ID'), ...firstLast, gender, field('Date of Birth', 'date'), field('Nationality'), field('Place of Birth'), field('Profile Photo', 'file'), email, phone, field('Current Address'), field('Permanent Address'), field('Admission Number', 'text', true), field('Admission Date', 'date', true), academicYear, schoolClass, section, field('Roll Number'), field('Previous School'), field('Status', 'select', true, ['Active', 'Graduated', 'Transferred', 'Suspended', 'Withdrawn']), field('Guardian', 'select', false, ['Sokha Chan', 'Dara Kim', 'Srey Mom']), field('Guardian Phone', 'tel'), field('Emergency Contact', 'tel')] },
  teachers: { columns: ['Teacher ID', 'Full Name', 'Gender', 'Phone', 'Email', 'Department', 'Qualification', 'Assigned Subjects', 'Joining Date', 'Status'], fields: [field('Teacher ID'), ...firstLast, gender, field('Date of Birth', 'date'), field('Profile Photo', 'file'), field('Nationality'), email, phone, field('Address'), field('Emergency Contact'), field('Employee Code', 'text', true), field('Joining Date', 'date'), field('Department', 'select', false, ['Science', 'Mathematics', 'Languages', 'Humanities']), field('Designation'), field('Qualification'), field('Specialization'), field('Employment Type', 'select', false, ['Full-Time', 'Part-Time', 'Contract']), field('Status', 'select', true, ['Active', 'On Leave', 'Resigned', 'Terminated'])] },
  guardians: { columns: ['Guardian ID', 'Full Name', 'Phone', 'Email', 'Occupation', 'Number of Students', 'Status'], fields: [field('Guardian ID'), ...firstLast, field('Relationship Type', 'select', true, ['Father', 'Mother', 'Legal Guardian', 'Other']), gender, phone, email, field('Occupation'), field('Address'), field('Emergency Contact'), status] },
  'academic-years': { columns: ['ID', 'Academic Year', 'Start Date', 'End Date', 'Status', 'Current'], fields: [field('Academic Year', 'text', true), field('Start Date', 'date', true), field('End Date', 'date', true), status, field('Is Current Academic Year', 'checkbox')] },
  terms: { columns: ['Term Name', 'Academic Year', 'Start Date', 'End Date', 'Status'], fields: [field('Term Name', 'text', true), academicYear, field('Start Date', 'date', true), field('End Date', 'date', true), status] },
  'grade-levels': { columns: ['Grade Code', 'Grade Name', 'Grade Order', 'Status'], fields: [field('Grade Name', 'text', true), field('Grade Code', 'text', true), field('Grade Order', 'number'), field('Description', 'textarea'), status] },
  classes: { columns: ['Class Name', 'Grade Level', 'Academic Year', 'Class Teacher', 'Capacity', 'Enrolled Students', 'Status'], fields: [field('Class Name', 'text', true), field('Grade Level', 'select', true, ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12']), academicYear, field('Class Teacher'), field('Capacity', 'number'), status] },
  sections: { columns: ['Section Name', 'Class', 'Capacity', 'Room', 'Status'], fields: [field('Section Name', 'text', true), schoolClass, field('Capacity', 'number'), field('Room'), status] },
  subjects: { columns: ['Subject Code', 'Subject Name', 'Type', 'Status'], fields: [field('Subject Code', 'text', true), field('Subject Name', 'text', true), field('Type', 'select', true, ['Core', 'Elective']), field('Description', 'textarea'), status] },
  'student-attendance': { columns: ['Date', 'Student ID', 'Student Name', 'Class', 'Section', 'Status', 'Remarks', 'Recorded By'], fields: [field('Date', 'date', true), academicYear, schoolClass, section, field('Student Name', 'select', true, ['Sok Dara', 'Srey Lin', 'Chan Vanna']), field('Status', 'select', true, ['Present', 'Absent', 'Late', 'Excused']), field('Remarks', 'textarea'), field('Recorded By')] },
  'exam-schedule': { columns: ['Exam', 'Date', 'Class', 'Section', 'Subject', 'Start Time', 'End Time', 'Room'], fields: [field('Exam', 'text', true), academicYear, schoolClass, section, field('Subject'), field('Date', 'date'), field('Start Time', 'time'), field('End Time', 'time'), field('Maximum Marks', 'number'), field('Passing Marks', 'number'), field('Room')] },
  'enter-marks': { columns: ['Student ID', 'Student Name', 'Class', 'Subject', 'Exam', 'Maximum Marks', 'Obtained Marks', 'Grade', 'Result'], fields: [field('Exam', 'text', true), field('Student Name', 'text', true), field('Subject', 'text', true), field('Maximum Marks', 'number'), field('Obtained Marks', 'number'), field('Remarks', 'textarea'), field('Entered By')] },
  'grade-settings': { columns: ['Grade Name', 'Minimum Percentage', 'Maximum Percentage', 'Grade Point'], fields: [field('Grade Name', 'text', true), field('Minimum Percentage', 'number', true), field('Maximum Percentage', 'number', true), field('Grade Point', 'number'), field('Description', 'textarea')] },
  invoices: { columns: ['Invoice Number', 'Student Name', 'Academic Year', 'Total', 'Paid', 'Balance', 'Due Date', 'Status'], fields: [field('Invoice Number', 'text', true), field('Student Name', 'text', true), academicYear, field('Total', 'number'), field('Due Date', 'date'), status] },
  payments: { columns: ['Receipt Number', 'Student Name', 'Invoice Number', 'Amount', 'Payment Date', 'Method', 'Status'], fields: [field('Receipt Number', 'text', true), field('Student Name', 'text', true), field('Invoice Number'), field('Amount', 'number', true), field('Payment Date', 'date'), field('Method', 'select', true, ['Cash', 'Bank Transfer', 'Card', 'Mobile Payment']), status] },
  staff: { columns: ['Staff ID', 'Full Name', 'Department', 'Designation', 'Phone', 'Email', 'Joining Date', 'Status'], fields: [field('Staff ID'), ...firstLast, gender, field('Date of Birth', 'date'), email, phone, field('Address'), field('Department'), field('Designation'), field('Joining Date', 'date'), field('Employment Type', 'select', false, ['Full-Time', 'Part-Time', 'Contract']), status, field('Emergency Contact')] },
  books: { columns: ['Book ID', 'Title', 'Author', 'Category', 'ISBN', 'Total Copies', 'Available Copies', 'Status'], fields: [field('Book ID'), field('ISBN'), field('Title', 'text', true), field('Author'), field('Publisher'), field('Category'), field('Edition'), field('Publication Year', 'number'), field('Description', 'textarea'), status] },
  'book-copies': { columns: ['Copy Barcode', 'Book', 'Acquisition Date', 'Condition', 'Availability Status'], fields: [field('Book', 'text', true), field('Copy Barcode', 'text', true), field('Acquisition Date', 'date'), field('Condition', 'select', false, ['Good', 'Damaged', 'Lost']), field('Availability Status', 'select', false, ['Available', 'Borrowed', 'Unavailable'])] },
  announcements: { columns: ['Title', 'Category', 'Target Audience', 'Publish Date', 'Expiry Date', 'Status', 'Created By'], fields: [field('Title', 'text', true), field('Category'), field('Description', 'textarea', true), field('Target Audience', 'select', true, ['All', 'Teachers', 'Students', 'Parents', 'Staff', 'Specific Classes']), field('Publish Date', 'date'), field('Expiry Date', 'date'), field('Attachment', 'file'), status, field('Created By')] },
  users: { columns: ['User ID', 'Full Name', 'Email', 'Role', 'Linked Profile', 'Status', 'Last Login'], fields: [field('Full Name', 'text', true), field('Email', 'email', true), field('Username', 'text', true), field('Password', 'password'), field('Confirm Password', 'password'), field('Role', 'select', true, ['Super Admin', 'School Admin', 'Principal', 'Teacher', 'Accountant', 'Librarian', 'Staff', 'Student', 'Parent']), field('Linked Profile'), status] },
  'school-information': { columns: ['School Name', 'School Code', 'Province', 'School Phone', 'Status'], fields: [field('School Name', 'text', true), field('School Code'), field('School Logo', 'file'), email, phone, field('School Address', 'textarea'), field('Province'), field('Country'), field('Website', 'url'), field('Principal Name'), field('School Description', 'textarea')] },
  'system-settings': { columns: ['Timezone', 'Date Format', 'Default Language', 'Pagination Size'], fields: [field('Timezone', 'select', true, ['Asia/Phnom_Penh']), field('Date Format', 'select', true, ['dd/mm/yyyy', 'yyyy-mm-dd']), field('Default Language', 'select', true, ['Khmer', 'English']), field('Pagination Size', 'number')] },
};

// Supply focused fields for secondary pages without implying database relationships exist yet.
export const secondaryFields = {
  'student-enrollment': ['Student Name', 'Admission Number', 'Academic Year', 'Class', 'Section', 'Roll Number', 'Enrollment Date', 'Status'],
  'student-promotion': ['Student Name', 'From Academic Year', 'From Class', 'To Academic Year', 'To Class', 'Promotion Date', 'Status'],
  'student-transfer': ['Student Name', 'From School', 'To School', 'Transfer Date', 'Reason', 'Status'],
  'student-history': ['Student Name', 'Academic Year', 'Class', 'Section', 'Event', 'Date'],
  'teacher-assignments': ['Teacher', 'Academic Year', 'Class', 'Section', 'Subject', 'Weekly Periods', 'Status'],
  'teacher-attendance': ['Date', 'Teacher', 'Status', 'Remarks', 'Recorded By'],
  'student-relationships': ['Student Name', 'Guardian', 'Relationship Type', 'Primary Guardian', 'Status'],
  'class-subjects': ['Academic Year', 'Class', 'Section', 'Subject', 'Teacher', 'Weekly Periods', 'Status'],
  'academic-teacher-assignments': ['Academic Year', 'Teacher', 'Class', 'Section', 'Subject', 'Status'],
  timetable: ['Academic Year', 'Class', 'Section', 'Day of Week', 'Start Time', 'End Time', 'Subject', 'Teacher', 'Room'],
  'attendance-teachers': ['Date', 'Teacher', 'Status', 'Remarks', 'Recorded By'],
  'exam-types': ['Exam Name', 'Academic Year', 'Term', 'Description', 'Status'],
  'exam-results': ['Student Name', 'Class', 'Exam', 'Subject', 'Obtained Marks', 'Grade', 'Result'],
  'report-cards': ['Student Name', 'Academic Year', 'Term', 'Class', 'Overall Grade', 'Result'],
  'fee-categories': ['Category Name', 'Description', 'Status'],
  'fee-structures': ['Fee Category', 'Academic Year', 'Class', 'Amount', 'Due Date', 'Status'],
  'student-fees': ['Student Name', 'Fee Category', 'Academic Year', 'Amount', 'Discount', 'Status'],
  discounts: ['Discount Name', 'Discount Type', 'Value', 'Description', 'Status'],
  scholarships: ['Scholarship Name', 'Student Name', 'Academic Year', 'Amount', 'Status'],
  'payment-reversals': ['Receipt Number', 'Student Name', 'Amount', 'Reason', 'Reversed By', 'Date'],
  departments: ['Department Name', 'Code', 'Description', 'Status'],
  designations: ['Designation Name', 'Department', 'Description', 'Status'],
  'staff-attendance': ['Date', 'Staff Name', 'Status', 'Remarks'],
  'book-categories': ['Category Name', 'Code', 'Description', 'Status'],
  'issue-books': ['Book Copy', 'Borrower Type', 'Borrower', 'Issue Date', 'Due Date', 'Issued By', 'Status'],
  'return-books': ['Borrowing Record', 'Return Date', 'Book Condition', 'Remarks', 'Received By'],
  'borrowing-history': ['Book Copy', 'Borrower', 'Issue Date', 'Due Date', 'Return Date', 'Status'],
  'notice-categories': ['Category Name', 'Description', 'Status'],
  roles: ['Role Name', 'Description', 'Users', 'Status'],
  permissions: ['Module', 'Permission', 'Role', 'Status'],
  'activity-logs': ['User', 'Action', 'Module', 'Date', 'IP Address'],
  'academic-settings': ['Current Academic Year', 'Default Term', 'Default Working Days', 'Default Class Capacity'],
  'attendance-settings': ['Attendance Marking Rules', 'Late Attendance Rules', 'Attendance Editing Permissions'],
  'examination-settings': ['Default Grading System', 'Default Passing Percentage', 'Result Publication Rules'],
  'fee-settings': ['Default Currency', 'Receipt Prefix', 'Invoice Prefix', 'Payment Due Rules'],
};

// Use concrete sample records solely for the visual prototype.
export const seedRecords = {
  // Live accounts load from MySQL; the role catalogue is intentionally fixed for now.
  employees: [],
  roles: ['Super Admin', 'Dentist', 'Receptionist'].map(Role => ({Role, Access: 'Full access (temporary)'})),
  permissions: ['Super Admin', 'Dentist', 'Receptionist'].map(Role => ({Role, Access: 'Full access (temporary)'})),
  // Fictional patient records remain in memory, separate from unconverted modules.
  patients: [
    { 'Patient ID': 'PAT-001', 'First Name': 'Sok', 'Last Name': 'Dara', 'Full Name': 'Sok Dara', 'Full Name (Khmer)': 'សុខ ដារ៉ា', Gender: 'Male', 'Date of Birth': '1995-04-12', Phone: '012 345 678', Email: 'dara@example.test', Address: 'Phnom Penh', 'Registration Date': '2026-10-01', 'Emergency Contact Name': 'Sokha Chan', 'Emergency Contact Phone': '012 000 001', Status: 'Active' },
    { 'Patient ID': 'PAT-002', 'First Name': 'Srey', 'Last Name': 'Lin', 'Full Name': 'Srey Lin', 'Full Name (Khmer)': 'ស្រី លីន', Gender: 'Female', 'Date of Birth': '1998-06-20', Phone: '016 234 567', Email: 'lin@example.test', Address: 'Phnom Penh', 'Registration Date': '2026-10-02', 'Emergency Contact Name': 'Dara Kim', 'Emergency Contact Phone': '012 000 002', Status: 'Active' },
    { 'Patient ID': 'PAT-003', 'First Name': 'Chan', 'Last Name': 'Vanna', 'Full Name': 'Chan Vanna', 'Full Name (Khmer)': 'ចាន់ វណ្ណា', Gender: 'Male', 'Date of Birth': '1992-09-15', Phone: '097 123 456', Email: 'vanna@example.test', Address: 'Kandal', 'Registration Date': '2026-10-03', 'Emergency Contact Name': 'Srey Mom', 'Emergency Contact Phone': '012 000 003', Status: 'Active' },
    { 'Patient ID': 'PAT-004', 'First Name': 'Kim', 'Last Name': 'Sopha', 'Full Name': 'Kim Sopha', 'Full Name (Khmer)': 'គឹម សុភា', Gender: 'Female', 'Date of Birth': '2000-02-08', Phone: '011 333 444', Email: 'sopha@example.test', Address: 'Kandal', 'Registration Date': '2026-10-04', 'Emergency Contact Name': 'Kim Ratha', 'Emergency Contact Phone': '012 000 004', Status: 'Inactive' },
  ],
  'patient-registration': [
    { 'Patient ID': 'PAT-001', 'Patient Name': 'Sok Dara', 'Registration Number': 'REG-001', 'Registration Date': '2026-10-01', 'Registration Type': 'New Patient', Notes: 'Demo record', Status: 'Active' },
    { 'Patient ID': 'PAT-002', 'Patient Name': 'Srey Lin', 'Registration Number': 'REG-002', 'Registration Date': '2026-10-02', 'Registration Type': 'Returning Patient', Notes: 'Demo record', Status: 'Active' },
  ],
  'patient-medical-history': [
    { 'Patient ID': 'PAT-001', 'Patient Name': 'Sok Dara', 'Blood Group': 'Unknown', Allergies: 'None reported', 'Medical Conditions': 'None reported', 'Current Medications': 'None reported', 'Recorded Date': '2026-10-02', Notes: 'Demo record' },
    { 'Patient ID': 'PAT-002', 'Patient Name': 'Srey Lin', 'Blood Group': 'Unknown', Allergies: 'None reported', 'Medical Conditions': 'None reported', 'Current Medications': 'None reported', 'Recorded Date': '2026-10-05', Notes: 'Demo record' },
  ],
  'patient-referrals': [
    { 'Patient ID': 'PAT-003', 'Patient Name': 'Chan Vanna', 'Referred By': 'Dara Vichea', 'Referred To': 'Srey Neang', 'Referral Date': '2026-10-08', Reason: 'Specialist consultation', Status: 'Pending' },
  ],
  'patient-history': [
    { 'Patient ID': 'PAT-002', 'Patient Name': 'Srey Lin', 'Visit Date': '2026-10-05', Dentist: 'Srey Neang', Treatment: 'Tooth filling', Notes: 'Demo record', Status: 'Completed' },
    { 'Patient ID': 'PAT-001', 'Patient Name': 'Sok Dara', 'Visit Date': '2026-10-02', Dentist: 'Dara Vichea', Treatment: 'Dental cleaning', Notes: 'Demo record', Status: 'Completed' },
  ],
  students: [
    { 'Student ID': 'STU-2026-001', 'Full Name': 'Sok Dara', Gender: 'Male', Class: 'Grade 10', Section: 'A', 'Academic Year': '2026–2027', Guardian: 'Sokha Chan', Phone: '012 345 678', 'Admission Date': '2026-08-12', Status: 'Active' },
    { 'Student ID': 'STU-2026-002', 'Full Name': 'Srey Lin', Gender: 'Female', Class: 'Grade 9', Section: 'B', 'Academic Year': '2026–2027', Guardian: 'Dara Kim', Phone: '016 234 567', 'Admission Date': '2026-08-14', Status: 'Active' },
    { 'Student ID': 'STU-2026-003', 'Full Name': 'Chan Vanna', Gender: 'Male', Class: 'Grade 11', Section: 'A', 'Academic Year': '2026–2027', Guardian: 'Srey Mom', Phone: '097 123 456', 'Admission Date': '2026-08-16', Status: 'Active' },
    { 'Student ID': 'STU-2026-004', 'Full Name': 'Kim Sopheak', Gender: 'Female', Class: 'Grade 8', Section: 'C', 'Academic Year': '2026–2027', Guardian: 'Kim Ratha', Phone: '011 333 444', 'Admission Date': '2026-08-19', Status: 'Transferred' },
  ],
  teachers: [
    { 'Teacher ID': 'TCH-001', 'Full Name': 'Dara Vichea', Gender: 'Male', Phone: '012 222 111', Email: 'dara@example.test', Department: 'Mathematics', Qualification: 'B.Ed', 'Assigned Subjects': 'Mathematics', 'Joining Date': '2023-01-10', Status: 'Active' },
    { 'Teacher ID': 'TCH-002', 'Full Name': 'Srey Neang', Gender: 'Female', Phone: '017 111 222', Email: 'neang@example.test', Department: 'Science', Qualification: 'M.Sc', 'Assigned Subjects': 'Biology', 'Joining Date': '2022-08-01', Status: 'Active' },
  ],
  guardians: [
    { 'Guardian ID': 'GRD-001', 'Full Name': 'Sokha Chan', Phone: '012 345 678', Email: 'sokha@example.test', Occupation: 'Business owner', 'Number of Students': '2', Status: 'Active' },
    { 'Guardian ID': 'GRD-002', 'Full Name': 'Dara Kim', Phone: '016 234 567', Email: 'dara.k@example.test', Occupation: 'Teacher', 'Number of Students': '1', Status: 'Active' },
  ],
  'academic-years': [
    { ID: 'AY-001', 'Academic Year': '2026–2027', 'Start Date': '2026-08-01', 'End Date': '2027-07-31', Status: 'Active', Current: 'Yes' },
    { ID: 'AY-002', 'Academic Year': '2025–2026', 'Start Date': '2025-08-01', 'End Date': '2026-07-31', Status: 'Inactive', Current: 'No' },
  ],
  classes: [{ 'Class Name': 'Grade 10 A', 'Grade Level': 'Grade 10', 'Academic Year': '2026–2027', 'Class Teacher': 'Dara Vichea', Capacity: '35', 'Enrolled Students': '28', Status: 'Active' }],
  subjects: [{ 'Subject Code': 'MAT-10', 'Subject Name': 'Mathematics', Type: 'Core', Status: 'Active' }, { 'Subject Code': 'BIO-10', 'Subject Name': 'Biology', Type: 'Core', Status: 'Active' }],
  'student-attendance': [{ Date: '2026-10-08', 'Student ID': 'STU-2026-001', 'Student Name': 'Sok Dara', Class: 'Grade 10', Section: 'A', Status: 'Present', Remarks: '—', 'Recorded By': 'Dara Vichea' }, { Date: '2026-10-08', 'Student ID': 'STU-2026-002', 'Student Name': 'Srey Lin', Class: 'Grade 9', Section: 'B', Status: 'Absent', Remarks: 'Sick leave', 'Recorded By': 'Srey Neang' }],
  staff: [{ 'Staff ID': 'STF-001', 'Full Name': 'Vannak Lim', Department: 'Administration', Designation: 'Office Manager', Phone: '012 444 555', Email: 'vannak@example.test', 'Joining Date': '2022-02-14', Status: 'Active' }],
  books: [{ 'Book ID': 'BK-001', Title: 'Khmer Literature', Author: 'S. Chan', Category: 'Literature', ISBN: '978-99963-1-001', 'Total Copies': '12', 'Available Copies': '9', Status: 'Active' }],
  announcements: [{ Title: 'Parent–Teacher Meeting', Category: 'School Notice', 'Target Audience': 'Parents', 'Publish Date': '2026-10-08', 'Expiry Date': '2026-10-20', Status: 'Active', 'Created By': 'School Admin' }],
  users: [{ 'User ID': 'USR-001', 'Full Name': 'School Admin', Email: 'admin@example.test', Role: 'School Admin', 'Linked Profile': '—', Status: 'Active', 'Last Login': '2026-10-08' }],
};

// Dental module fields use the existing table and form components.
const clinicFields = {
  'doctor-schedule': ['Doctor', 'Date', 'Start Time', 'End Time', 'Status'],
  'working-hours': ['Doctor', 'Day of Week', 'Start Time', 'End Time', 'Status'],
  services: ['Service Name', 'Category', 'Price', 'Duration (minutes)', 'Status'],
  'service-categories': ['Category', 'Description', 'Status'],
  'service-prices': ['Service Name', 'Price', 'Duration (minutes)', 'Status'],
  payments: ['Receipt Number', 'Patient Name', 'Appointment ID', 'Amount', 'Payment Method', 'Date', 'Status'],
  'outstanding-balances': ['Patient Name', 'Invoice Number', 'Total', 'Paid', 'Balance', 'Due Date'],
  'doctor-commission': ['Doctor', 'Appointment ID', 'Service Name', 'Amount', 'Commission Rate', 'Commission', 'Status'],
  'commission-reports': ['Doctor', 'Period', 'Total', 'Commission', 'Status'],
  'material-stock': ['Material', 'Category', 'Quantity', 'Unit', 'Minimum Stock', 'Status'],
  'material-usage': ['Material', 'Appointment ID', 'Quantity', 'Date', 'Recorded By'],
  expenses: ['Description', 'Category', 'Amount', 'Date', 'Recorded By'],
  'cost-summary': ['Period', 'Material Cost', 'Expenses', 'Total'],
  'access-codes': ['Patient ID', 'Access Code', 'Expiry Date', 'Status'],
  'notification-templates': ['Event', 'Message', 'Status'],
  'notification-rules': ['Event', 'Trigger', 'Reminder Hours', 'Status'],
  'notification-logs': ['Appointment ID', 'Event', 'Recipient', 'Status', 'Error', 'Sent At'],
  'audit-logs': ['User', 'Action', 'Module', 'Date', 'IP Address'],
  'telegram-bot': ['Bot Username', 'Mini App URL', 'Status'],
  'booking-rules': ['Advance Booking Days', 'Minimum Notice Hours', 'Cancellation Notice Hours'],
  'clinic-settings': ['Clinic Name', 'Address', 'Phone', 'Timezone', 'Currency'],
};
Object.entries(clinicFields).forEach(([id, names]) => {
  schemas[id] = { columns: names, fields: names.map(name => field(name, /Date$/.test(name) ? 'date' : /Time$/.test(name) ? 'time' : /Price|Amount|Quantity|Cost|Total|Balance|Paid|Commission|Hours|Days|Duration|Stock/.test(name) ? 'number' : /Description|Message|Error/.test(name) ? 'textarea' : name === 'Status' ? 'select' : 'text', !['Error', 'Sent At'].includes(name), name === 'Status' ? ['Active', 'Inactive'] : [])) };
  seedRecords[id] = [];
});
// Delivery logs start empty; only backend results may report a successful send.
seedRecords['notification-templates'] = [
  { Event: 'booking_received', Message: 'Your booking request has been received and is pending approval.', Status: 'Active' },
  { Event: 'approved', Message: 'Your appointment is confirmed.', Status: 'Active' },
  { Event: 'reminder', Message: 'Reminder: your appointment is coming up.', Status: 'Active' },
];
seedRecords['notification-rules'] = [
  { Event: 'booking_received', Trigger: 'Booking submitted', 'Reminder Hours': '', Status: 'Active' },
  { Event: 'approved', Trigger: 'Admin approval', 'Reminder Hours': '', Status: 'Active' },
  { Event: 'reminder', Trigger: 'Scheduled reminder', 'Reminder Hours': '24', Status: 'Active' },
];
seedRecords['clinic-settings'] = [{ 'Clinic Name': 'Dinist system', Address: '', Phone: '', Timezone: 'Asia/Phnom_Penh', Currency: 'USD' }];
// Appointment data is loaded from the authenticated clinic API.
const appointmentColumns = ['Appointment ID', 'Patient Name', 'Doctor', 'Service', 'Date', 'Start Time', 'End Time', 'Source', 'Status'];
['appointments', 'pending-requests', 'dashboard-pending', 'calendar', 'cancellation-requests', 'reschedule-requests'].forEach(id => {
  schemas[id] = { columns: appointmentColumns, fields: [field('Patient Name', 'text', true), field('Telegram Chat ID'), field('Doctor', 'select', true), field('Service', 'text', true), field('Date', 'date', true), field('Start Time', 'time', true), field('End Time', 'time', true)] };
  seedRecords[id] = [];
});
seedRecords.doctors = [];
schemas.doctors = schemas.employees;

export const allPages = Object.fromEntries(groups.flatMap(group => group.items.map(([id, label]) => [id, { id, label, group: group.label }])));

export function getSchema(id) {
  if (schemas[id]) return schemas[id];
  const names = secondaryFields[id] || ['Name', 'Description', 'Status'];
  return { columns: names, fields: names.map(name => field(name, /Date$/.test(name) ? 'date' : name === 'Description' || name === 'Remarks' ? 'textarea' : name === 'Status' ? 'select' : 'text', name === names[0], name === 'Status' ? ['Active', 'Inactive'] : [])) };
}
