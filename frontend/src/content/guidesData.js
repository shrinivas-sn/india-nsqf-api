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
];
