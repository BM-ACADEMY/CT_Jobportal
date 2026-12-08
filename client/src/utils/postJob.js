// Where the "Post a job" button goes. Visitors: the page for companies. Signed-in companies and recruiters:
// straight to the new-job form. Everyone else (students, colleges, admins): no button, so their menus stay as they are.
export const postJobPath = (user) => {
  if (!user) return '/for-companies';
  if (user.role === 'company' || user.role === 'recruiter') return '/company/jobs/new';
  return null;
};
