// Staff permissions for platform staff (role `subadmin`). Same keys and labels as
// server/config/staffPermissions.js, where the server enforces them; a server test checks the lists match.
export const STAFF_PERMISSIONS = [
  { key: 'tickets_view', label: 'See support tickets', area: 'Support tickets', path: '/admin/tickets' },
  { key: 'tickets_update', label: 'Reply to and close tickets', area: 'Support tickets' },
  { key: 'users_view', label: 'Look up users (read-only)', area: 'Users', path: '/admin/users' },
  { key: 'requests_view', label: 'See counselling, mock interview and resume review requests', area: 'Requests', path: '/admin/requests' },
  { key: 'requests_update', label: 'Update those requests', area: 'Requests' },
  { key: 'requests_assign', label: 'Assign those requests to a counsellor or recruiter', area: 'Requests' },
  { key: 'colleges_view', label: 'See colleges awaiting verification', area: 'College verification', path: '/admin/colleges' },
  { key: 'colleges_verify', label: 'Approve or reject a college', area: 'College verification' },
  { key: 'whatsapp_inbox', label: 'Use the WhatsApp inbox (read and reply)', area: 'WhatsApp', path: '/admin/whatsapp' },
  // CT (manpower agencies) panels. The menu paths are added with the pages (CT Recruitment, CT Requirement).
  { key: 'ct_recruitment_view', label: 'See all applications and resumes (CT Recruitment)', area: 'CT Recruitment', path: '/admin/ct-recruitment' },
  { key: 'ct_requirement_manage', label: 'Manage CT requirements, match resumes and shortlist', area: 'CT Requirement', path: '/admin/ct-requirement' },
];

export const STAFF_ROLES = {
  support: { label: 'Support', permissions: ['tickets_view', 'tickets_update', 'users_view'] },
  counsellor: { label: 'Counsellor', permissions: ['requests_view', 'requests_update', 'requests_assign'] },
  college_verifier: { label: 'College verifier', permissions: ['colleges_view', 'colleges_verify'] },
  sales: { label: 'Sales', permissions: ['whatsapp_inbox'] },
  telecaller: { label: 'Telecaller', permissions: ['ct_recruitment_view', 'ct_requirement_manage'] },
};

// Menu entries a staff member gets, from their permissions.
export const staffMenuFor = (permissions = []) =>
  STAFF_PERMISSIONS.filter((p) => p.path && permissions.includes(p.key)).map((p) => ({ label: p.area, path: p.path }));

export const hasStaffPermission = (user, key) =>
  user?.role === 'admin' || (user?.role === 'subadmin' && (user?.staff?.permissions || []).includes(key));
