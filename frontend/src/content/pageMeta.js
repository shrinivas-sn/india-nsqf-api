import { COUNTS } from '../generated/counts.js';
import { GUIDES } from './guidesData.js';

export const PAGE_META = {
  home: {
    title: 'NSQF Qualifications and Levels API — Free NCVET Data',
    description:
      'Free, keyless API for NCVET NSQF qualifications: search the National Qualifications Register by sector, NSQF level and awarding body. JSON, no key.',
  },
  docs: {
    title: 'API Docs | India NSQF API',
    description:
      'Endpoint reference, qualification code lookup rules, OpenAPI 3.1 spec, and curl examples for India NSQF API.',
  },
  playground: {
    title: 'API Playground | India NSQF API',
    description:
      'Interactive browser explorer for filtering NCVET qualifications by sector, NSQF level, and validity status.',
  },
  guides: {
    title: 'Guides | India NSQF API',
    description:
      'Developer guides for resolving slash-delimited qualification codes and filtering NSQF levels and sectors.',
  },
  status: {
    title: 'Dataset Status | India NSQF API',
    description:
      'Inspect National Qualifications Register record counts, covered sectors, level totals, and /health checks.',
  },
  about: {
    title: 'About | India NSQF API',
    description:
      'Provenance of the NQR dataset, OOXML parsing guarantees, and how to report data corrections or bugs.',
  },
  notFound: {
    title: 'Page Not Found | India NSQF API',
    description:
      'The requested route was not found on the India NSQF API portal. Return to the register or docs.',
  },
};

export function metaForPath(pathname) {
  if (pathname === '/') return PAGE_META.home;
  if (pathname === '/docs') return PAGE_META.docs;
  if (pathname === '/playground') return PAGE_META.playground;
  if (pathname === '/guides') return PAGE_META.guides;
  if (pathname === '/status') return PAGE_META.status;
  if (pathname === '/about') return PAGE_META.about;
  if (pathname.startsWith('/guides/')) {
    const slug = pathname.slice('/guides/'.length);
    const guide = GUIDES.find((g) => g.id === slug);
    if (guide) {
      return {
        title: guide.seoTitle || `${guide.shortTitle} | India NSQF API`,
        description: guide.summary,
        guide,
      };
    }
  }
  return PAGE_META.notFound;
}
