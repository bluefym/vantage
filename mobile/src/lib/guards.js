// Which pages open for whom. Same rules as client/src/routes/guards.jsx, plus the More menu.
const OPEN_WITHOUT_CAREER = ['/academic', '/project-recommendations', '/more'];

export const landing = (status, me) => {
  if (status !== 'signed_in') return '/sign-in';
  return me?.student?.needs_career ? '/onboarding/career' : '/dashboard';
};

// Without a target career, pages wait for onboarding except those that do not depend on one.
export const waitsForCareer = (me, pathname) =>
  Boolean(me?.student?.needs_career) && !OPEN_WITHOUT_CAREER.some((p) => pathname === p || pathname.startsWith(`${p}/`));
