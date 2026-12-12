import { COUNTS } from '../generated/counts.js';
import snapshot from '../generated/snapshot.json' with { type: 'json' };

const levelSummary = snapshot.levels.map((l) => `${l.level}: ${l.count}`).join(', ');

export const GUIDES = [
  {
    id: 'lookup-qualification-codes-and-slugs',
    shortTitle: 'Qualification Codes & Slugs',
    title: 'Looking Up Slash-Delimited Qualification Codes Without Escaping Issues',
    date: '2026-12-06',
    readTime: '4 min read',
    summary:
      'Use GET /v1/qualifications/by-code?code=... or URL-safe slugs via /v1/qualifications/:slug for reliable lookups.',
    sections: [
      {
        heading: 'Exact code lookup via query parameter',
        paragraphs: [
          'Official NQR qualification codes look like 2020/HYC/HSSCI/3770. Passing slashes inside URL path segments causes routing ambiguity across proxies, so the API provides a dedicated /v1/qualifications/by-code endpoint.',
          'You can also pass the normalized kebab-case slug (2020-hyc-hssci-3770) directly to GET /v1/qualifications/:slug.',
        ],
        code: 'curl -s "https://india-nsqf-api.vercel.app/v1/qualifications/by-code?code=2020/HYC/HSSCI/3770"',
        responseSnippet: {
          success: true,
          data: {
            slug: '2020-hyc-hssci-3770',
            code: '2020/HYC/HSSCI/3770',
            title: 'Line Patrolling Man (Oil  Gas)',
            sector: 'Hydrocarbon',
            level: 'Level 3',
            max_notional_hours: 330,
          },
        },
      },
      {
        heading: 'Filter by sector, level, and validity status',
        paragraphs: [
          'Pass level as either "3" or "Level 3", sector as any NCVET sector name substring, and status as active, expired, or all on GET /v1/qualifications.',
        ],
        code: 'curl -s "https://india-nsqf-api.vercel.app/v1/qualifications?sector=IT-ITeS&level=4&limit=10"',
      },
    ],
  },
  {
    id: 'reading-notional-hours-and-training-split',
    shortTitle: 'Notional Hours',
    title: 'Reading Notional Hours and the Theory, Practical and OJT Split',
    date: '2026-12-06',
    readTime: '3 min read',
    summary: 'Use min and max notional hours, the training_delivery_hours breakdown, and the notional_hours_conflict flag on each NSQF record.',
    sections: [
      {
        heading: 'Hours on each record',
        paragraphs: [
          'min_notional_hours and max_notional_hours give the range for the whole qualification. training_delivery_hours splits the time into parts such as Theory, Practical, EmployabilitySkills and OJT_Mandatory. Its values are strings, so convert them before adding.',
        ],
        code: 'curl -s "https://india-nsqf-api.vercel.app/v1/qualifications/2021-ehw-essc-04794"',
        responseSnippet: {
          success: true,
          data: {
            slug: '2021-ehw-essc-04794',
            min_notional_hours: 510,
            max_notional_hours: 510,
            training_delivery_hours: {
              Theory: '126',
              Practical: '174',
              EmployabilitySkills: '60',
              OJT_Mandatory: '150',
            },
          },
        },
      },
      {
        heading: 'Records whose hours disagree',
        paragraphs: [
          'The register publishes a few qualifications with a minimum above the maximum. The API keeps those numbers as published and sets notional_hours_conflict to true. Check the flag before you use the range in a calculation.',
        ],
        code: 'curl -s "https://india-nsqf-api.vercel.app/v1/qualifications/qg-04-th-02007-2024-v1-thsc"',
      },
    ],
  },
  {
    id: 'finding-active-qualifications-by-sector-and-level',
    shortTitle: 'Active Qualifications',
    title: 'Finding Qualifications That Are Still Valid, by Sector and Level',
    date: '2026-12-06',
    readTime: '3 min read',
    summary: 'Combine status=active with sector and level filters, and take valid names from /v1/sectors and /v1/levels.',
    sections: [
      {
        heading: 'Filter by validity',
        paragraphs: [
          'status=active keeps records whose valid_till date has not passed, and status=expired keeps the rest. Without status you get both, so an app that shows current courses should always send status=active.',
        ],
        code: 'curl -s "https://india-nsqf-api.vercel.app/v1/qualifications?status=active&sector=Healthcare&limit=10"',
      },
      {
        heading: 'Get the valid sector and level names',
        paragraphs: [
          'GET /v1/sectors and GET /v1/levels list every value with its number of qualifications. Levels include half steps such as Level 4.5, and you can send level=4.5 or the full name.',
          'An unknown value returns HTTP 404 with the valid values in the error.',
        ],
        code: 'curl -s "https://india-nsqf-api.vercel.app/v1/qualifications?status=active&level=4.5&limit=10"',
      },
    ],
  },
  {
    id: 'nsqf-levels-explained',
    shortTitle: 'NSQF Levels Explained',
    title: 'NSQF Levels Explained, With Counts From the Register',
    seoTitle: 'NSQF Levels Explained: Full Form, Meaning, Level Counts',
    date: '2026-12-12',
    readTime: '4 min read',
    summary: `National Skills Qualifications Framework (NSQF) full form, NCVET level descriptors, and live qualification counts across all ${COUNTS.levels} NQR levels.`,
    sections: [
      {
        heading: 'NSQF full form and what the framework measures',
        paragraphs: [
          'NSQF stands for the National Skills Qualifications Framework, regulated by the National Council for Vocational Education and Training (NCVET, https://www.ncvet.gov.in/, checked 12/12/2026) and aligned with the National Credit Framework (NCrF) under NEP 2020.',
          'Under NCVET\'s revised framework (spanning core Levels 1 to 8 with intermediate half-levels such as 2.5 to 6.5), each level benchmarks a qualification across four dimensions: theoretical/professional knowledge, practical skills, employment readiness and entrepreneurship, and autonomy or responsibility—from introductory foundational roles at Level 1–1.5, operational roles at Level 2–4, up to advanced diploma and degree-aligned pathways at Level 5–7.',
        ],
      },
      {
        heading: 'Counts across all levels in the National Qualifications Register',
        paragraphs: [
          `Across the ${COUNTS.qualifications} qualifications indexed from nqr.gov.in (${COUNTS.sectors} sectors), GET /v1/levels reports ${COUNTS.levels} active register levels (Level 1 through Level 7, including half-levels): ${levelSummary}.`,
          'Each count updates at build time from data/levels.json and can be fetched live via GET /v1/levels or filtered with GET /v1/qualifications?level=<n> (passing either level=4.5 or level=Level%204.5).',
        ],
        code: 'curl -s "https://india-nsqf-api.vercel.app/v1/levels"',
        responseSnippet: {
          success: true,
          data: snapshot.levels.slice(0, 6),
        },
      },
      {
        heading: 'Querying qualifications at a specific level',
        paragraphs: [
          'Combine level with status=active so applications display only currently valid NQR courses rather than expired qualifications.',
        ],
        code: 'curl -s "https://india-nsqf-api.vercel.app/v1/qualifications?level=4&status=active&limit=10"',
      },
    ],
  },
];
