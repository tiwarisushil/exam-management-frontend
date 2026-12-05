import { INDIVIDUAL_LOGIN_PATH } from './individual-navigation.js';

const pathname = window.location.pathname;
export const isIndividualLogin =
  pathname === INDIVIDUAL_LOGIN_PATH || pathname === INDIVIDUAL_LOGIN_PATH + '/';
export const slug = isIndividualLogin ? 'individual' : pathname.split('/')[1] || '';
export const isPlatform = slug === 'platform';
export const isIndividual = slug === 'individual';
export const signInLink = isIndividual
  ? new URL(INDIVIDUAL_LOGIN_PATH, window.location.origin).href
  : '/login';
