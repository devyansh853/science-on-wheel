const portalPaths = {
  student: ['', '/games', '/quiz', '/experiments', '/feedback'],
  user: ['', '/education', '/engagement', '/school-registration', '/coordinators', '/info', '/events', '/status', '/visits', '/experiments', '/games', '/quiz', '/feedback', '/profile'],
  admin: ['', '/education', '/engagement', '/insights', '/users', '/experiments', '/games', '/events', '/quizzes', '/feedback', '/reports']
};

/** Only resume a supported page inside the selected portal. */
export function loginDestination(portal: keyof typeof portalPaths, next: string | null): string {
  const home = `/${portal}`;
  if (!next || !next.startsWith('/') || next.startsWith('//') || /[\\\u0000-\u0020]/.test(next)) return home;
  const path = next.split(/[?#]/, 1)[0];
  return portalPaths[portal].some(suffix => path === home + suffix) ? next : home;
}
