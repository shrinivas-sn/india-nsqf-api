import { COUNTS } from '../generated/counts.js';
export const DEFAULT_SITE_URL = 'https://india-nsqf-api.vercel.app';

export const SITE_NAME = 'India NSQF API';
export const SITE_SHORT = 'NSQF API';
export const SITE_TAGLINE = `${COUNTS.qualifications} NCVET Qualifications, Sectors & NSQF Levels`;
export const DISPLAY_UPDATED = '6 December 2026';

export const ATTRIBUTION =
  'Data: National Qualifications Register (NQR), NCVET, Ministry of Skill Development and Entrepreneurship, nqr.gov.in.';

export const NAV_LINKS = [
  { to: '/', label: 'Register' },
  { to: '/docs', label: 'API Docs' },
  { to: '/playground', label: 'Playground' },
  { to: '/guides', label: 'Guides' },
  { to: '/status', label: 'Status' },
  { to: '/about', label: 'About' },
];
