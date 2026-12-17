export const INDIVIDUAL_LOGIN_PATH = '/login';
export const INDIVIDUAL_BASE_PATH = '/individual';

const individualHome = `${INDIVIDUAL_BASE_PATH}/exam`;

function isExamPath(pathname) {
  return pathname === individualHome || pathname.startsWith(individualHome + '/');
}

export function individualLoginDestination(search) {
  const from = new URLSearchParams(search).get('from');
  if (!from?.startsWith('/')) return individualHome;

  const path = new URL(INDIVIDUAL_BASE_PATH + from, 'https://individual.invalid');
  if (!isExamPath(path.pathname)) return individualHome;
  return path.pathname + path.search + path.hash;
}

export function individualReturnSearch(search) {
  const from = new URLSearchParams(search).get('from');
  return from ? '?' + new URLSearchParams({ from }).toString() : '';
}

export function individualLoginHref({ state, search, hash }) {
  const params = new URLSearchParams(search);
  if (typeof state?.from === 'string') params.set('from', state.from);
  if (state?.passwordReset) params.set('passwordReset', '1');
  const query = params.toString();
  return INDIVIDUAL_LOGIN_PATH + (query ? '?' + query : '') + (hash ?? '');
}

export function signInToReturn({ pathname, search, hash }) {
  return INDIVIDUAL_LOGIN_PATH + '?' + new URLSearchParams({ from: pathname + search + hash });
}
