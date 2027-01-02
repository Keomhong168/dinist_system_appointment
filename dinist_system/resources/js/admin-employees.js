// Keep live employee accounts separate from the existing in-memory prototype modules.
export const employeeRecord = account => ({
  id: account.id, 'Employee ID': account.employee_id, 'Full Name': account.name,
  'Full Name (Khmer)': account.khmer_name || '', Specialization: account.specialization || '', Email: account.email, Phone: account.phone || '',
  Role: account.role_label, 'Joining Date': account.joined_at || '',
  Status: ({active: 'Active', inactive: 'Inactive', archived: 'Archived'})[account.status],
  Access: account.permissions?.includes('*') ? 'Full access' : 'Configured role permissions',
});

export const employeePayload = record => ({
  name: record['Full Name'], khmer_name: record['Full Name (Khmer)'] || null,
  specialization: record.Specialization || null, email: record.Email, phone: record.Phone || null, joined_at: record['Joining Date'] || null,
  role: ({'Super Admin': 'super_admin', Dentist: 'dentist', Receptionist: 'receptionist'})[record.Role],
  status: String(record.Status || 'Active').toLowerCase(),
  ...(record.Password ? {password: record.Password, password_confirmation: record['Confirm Password']} : {}),
});

// Laravel's web middleware verifies the CSRF token and the authenticated session.
export async function employeeRequest(method, path, csrf, body) {
  const response = await fetch(path, {method, credentials: 'same-origin', headers: {'Accept-Language': document.documentElement.lang || 'km', 'Accept': 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf}, ...(body ? {body: JSON.stringify(body)} : {})});
  if (response.status === 401) { window.location.assign('/login'); throw new Error('Please sign in again.'); }
  if (response.status === 419) throw new Error('Your session expired. Please reload the page.');
  const result = response.status === 204 ? null : await response.json();
  if (!response.ok) { const error = new Error(result.message || 'Unable to save the account.'); error.errors = result.errors; throw error; }
  return result;
}
