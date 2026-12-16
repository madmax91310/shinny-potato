import { latestCommonYears, observedYears } from './annual-window.js';
import automatedIndices from './automated-indices.json' with { type: 'json' };
import { PROPERTY_INFRA_RETURNS } from './property-infrastructure-additions.js';
import { WORLD_FACTOR_RETURNS } from './world-factor-additions.js';
import { INDEX_COMPARISON_RETURN_ADDITIONS } from './index-comparison-return-additions.js';
import { RUSSELL_INDEX_RETURNS } from './new-index-returns.js';
import { INDEX_FACTS } from './index-facts.js';
import { normalizeEvidence } from './evidence.js';
// Séries d’indices distinctes des rendements des parts ETF ; valeurs migrées sans correction.
export const INDEX_RETURNS = {
 ...WORLD_FACTOR_RETURNS,
 ...PROPERTY_INFRA_RETURNS,
 "acwi-imi": { "2026-09-30": {
  "values": [
    [
      2025,
      22.06
    ],
    [
      2024,
      16.37
    ],
    [
      2023,
      21.58
    ],
    [
      2022,
      -18.4
    ],
    [
      2021,
      18.22
    ]
  ],
  "performance": {
    "kind": "indice",
    "detail": "MSCI ACWI IMI, rendement net en dollars, dividendes nets réinvestis, hors frais ETF",
    "date": "30 septembre 2026",
    "tenYear": 12.05
  },
  "source": {
    "label": "Composition et rendements nets USD · MSCI",
    "url": "https://www.msci.com/documents/10199/255599/msci-acwi-imi-net.pdf",
    "checkedAt": "2026-10-05"
  },
  "checkedAt": "2026-10-05",
  "periodStart": "2021-01-01",
  "periodEnd": "2025-12-31",
  "currency": "USD",
  "method": "dividendes nets réinvestis"
} },
'russell-2000': RUSSELL_INDEX_RETURNS,
  "em-standard": {
    "2026-08-31": {
      "values": [
        [
          2025,
          33.57
        ],
        [
          2024,
          7.5
        ],
        [
          2023,
          9.83
        ],
        [
          2022,
          -20.09
        ],
        [
          2021,
          -2.54
        ]
      ],
      "performance": {
        "kind": "indice",
        "detail": "MSCI Emerging Markets, rendements nets en dollars, dividendes réinvestis",
        "date": "31 août 2026",
        "tenYear": 9.29
      },
      "source": {
        "label": "Indice, composition et rendements nets USD · MSCI, 31/08/2026",
        "url": "https://www.msci.com/documents/10199/c0db0a48-01f2-4ba9-ad01-226fd5678111"
      }
    }
  },
  "acwi": {
    "2026-08-31": {
      "values": [
        [
          2025,
          22.87
        ],
        [
          2024,
          18.02
        ],
        [
          2023,
          22.81
        ],
        [
          2022,
          -17.96
        ],
        [
          2021,
          19.04
        ]
      ],
      "performance": {
        "kind": "indice",
        "detail": "MSCI ACWI, rendement brut en dollars, dividendes réinvestis",
        "date": "31 août 2026",
        "tenYear": 13.12
      },
      "source": {
        "label": "Composition et performances, MSCI",
        "url": "https://www.msci.com/documents/10199/255599/msci-acwi.pdf"
      }
    }
  },
  "ftse-all-world": {
    "2026-08-31": {
      "values": [
        [
          2025,
          23.1
        ],
        [
          2024,
          17.7
        ],
        [
          2023,
          22.6
        ],
        [
          2022,
          -17.7
        ],
        [
          2021,
          18.9
        ]
      ],
      "performance": {
        "kind": "indice",
        "detail": "FTSE All-World, rendement total en dollars, dividendes réinvestis ; secteurs selon la classification ICB de FTSE",
        "date": "31 août 2026",
        "annualizedFiveYear": 11.4
      },
      "source": {
        "label": "Composition et performances, FTSE Russell",
        "url": "https://research.ftserussell.com/Analytics/FactSheets/Home/DownloadSingleIssue?isManual=False&issueName=AWORLDS&openfile=open"
      }
    }
  },
  "world-small-cap": {
    "2026-08-31": {
      "values": [
        [
          2025,
          20.44
        ],
        [
          2024,
          8.65
        ],
        [
          2023,
          16.34
        ],
        [
          2022,
          -18.37
        ],
        [
          2021,
          16.18
        ]
      ],
      "performance": {
        "kind": "indice",
        "detail": "MSCI World Small Cap, rendement brut en dollars, dividendes réinvestis",
        "date": "31 août 2026",
        "tenYear": 10.8
      },
      "source": {
        "label": "Composition et performances, MSCI",
        "url": "https://www.msci.com/documents/10199/255599/msci-world-small-cap-index.pdf"
      }
    }
  },
  "world-ex-usa": {
    "2026-08-31": {
      "values": [
        [
          2025,
          32.55
        ],
        [
          2024,
          5.26
        ],
        [
          2023,
          18.6
        ],
        [
          2022,
          -13.82
        ],
        [
          2021,
          13.17
        ]
      ],
      "performance": {
        "kind": "indice",
        "detail": "MSCI World ex USA, rendement brut en dollars, dividendes réinvestis",
        "date": "31 août 2026",
        "tenYear": 10.33
      },
      "source": {
        "label": "Composition et performances, MSCI",
        "url": "https://www.msci.com/documents/10199/255599/msci-world-ex-usa-index.pdf"
      }
    }
  },
  "world": {
    "2026-08-31": {
      "values": [
        [
          2025,
          21.6
        ],
        [
          2024,
          19.19
        ],
        [
          2023,
          24.42
        ],
        [
          2022,
          -17.73
        ],
        [
          2021,
          22.35
        ]
      ],
      "performance": {
        "kind": "indice",
        "detail": "MSCI World, rendement brut en dollars, dividendes réinvestis",
        "date": "31 août 2026",
        "tenYear": 13.56
      },
      "source": {
        "label": "Composition et performances, MSCI",
        "url": "https://www.msci.com/documents/10199/255599/msci-world-index.pdf"
      }
    }
  },
  "stoxx600": {
    "2026-08-31": {
      "values": [
        [
          2025,
          16.94
        ],
        [
          2024,
          6.05
        ],
        [
          2023,
          12.94
        ],
        [
          2022,
          -13.04
        ],
        [
          2021,
          22.44
        ]
      ],
      "performance": {
        "kind": "indice",
        "detail": "STOXX Europe 600, en EUR, hors dividendes (Price Return)",
        "date": "31 août 2026",
        "trailingOneYear": 18.4,
        "annualizedFiveYear": 6.8
      },
      "source": {
        "label": "Factsheet STOXX, version EUR Price Return",
        "url": "https://stoxx.com/index/sxxp/?factsheet=true"
      }
    }
  },
  "eurostoxx50": {
    "2026-08-31": {
      "values": [
        [
          2025,
          18.6
        ],
        [
          2024,
          8.38
        ],
        [
          2023,
          19.51
        ],
        [
          2022,
          -11.87
        ],
        [
          2021,
          21.17
        ]
      ],
      "performance": {
        "kind": "indice",
        "detail": "EURO STOXX 50, en EUR, hors dividendes (Price Return)",
        "date": "31 août 2026",
        "trailingOneYear": 20,
        "annualizedFiveYear": 9
      },
      "source": {
        "label": "Factsheet STOXX, version EUR Price Return",
        "url": "https://stoxx.com/index/sx5e/?factsheet=true"
      }
    }
  },
  "mscieurope": {
    "2026-08-31": {
      "values": [
        [
          2025,
          19.39
        ],
        [
          2024,
          8.59
        ],
        [
          2023,
          15.83
        ],
        [
          2022,
          -9.49
        ],
        [
          2021,
          25.13
        ]
      ],
      "performance": {
        "kind": "indice",
        "detail": "MSCI Europe, rendement net en euros, dividendes réinvestis",
        "date": "31 août 2026",
        "tenYear": 9.31
      },
      "source": {
        "label": "Composition et performances, MSCI",
        "url": "https://www.msci.com/documents/10199/255599/msci-europe-index-eur-net.pdf"
      }
    }
  }
};
// Nouvelle convention explicite : les anciennes observations Price Return restent archivées.
export const STOXX_NET_RETURN_BASELINES = { stoxx600: { '2026-10-09': {
  "checkedAt": "2026-10-11",
  "asOf": "2026-10-09",
  "currency": "EUR",
  "variant": "NET",
  "method": "dividendes nets réinvestis",
  "values": [
    [
      2025,
      19.8
    ],
    [
      2024,
      8.79
    ],
    [
      2023,
      15.8
    ],
    [
      2022,
      -10.64
    ],
    [
      2021,
      24.91
    ]
  ],
  "periodStart": "2021-01-01",
  "periodEnd": "2025-12-31",
  "source": {
    "url": "https://stoxx.com/index/sxxr/",
    "checkedAt": "2026-10-11",
    "sha256": "8f4f75329cb5738ce638d8b101991945cfcd231045530b3264598b967d2a36a8",
    "label": "Rendements calendaires officiels automatisés · STOXX Europe 600"
  },
  "performance": {
    "kind": "indice",
    "detail": "STOXX Europe 600, en EUR, dividendes nets réinvestis",
    "date": "2026-10-09"
  }
} } };
STOXX_NET_RETURN_BASELINES.eurostoxx50 = { '2026-10-09': {
  "checkedAt": "2026-10-11",
  "asOf": "2026-10-09",
  "currency": "EUR",
  "variant": "NET",
  "method": "dividendes nets réinvestis",
  "values": [
    [
      2025,
      21.2
    ],
    [
      2024,
      11.01
    ],
    [
      2023,
      22.23
    ],
    [
      2022,
      -9.49
    ],
    [
      2021,
      23.34
    ]
  ],
  "periodStart": "2021-01-01",
  "periodEnd": "2025-12-31",
  "source": {
    "url": "https://stoxx.com/index/sx5t/",
    "checkedAt": "2026-10-11",
    "sha256": "a5acb3ec6bb1d479d6cbb1e52e395ebd0b8d739967492835c1c4aacb5620d517",
    "label": "Rendements calendaires officiels automatisés · EURO STOXX 50"
  },
  "performance": {
    "kind": "indice",
    "detail": "EURO STOXX 50, en EUR, dividendes nets réinvestis",
    "date": "2026-10-09"
  }
} };
for (const [id, history] of Object.entries(STOXX_NET_RETURN_BASELINES)) Object.assign(INDEX_RETURNS[id], history);
for (const [id, history] of Object.entries(INDEX_COMPARISON_RETURN_ADDITIONS)) INDEX_RETURNS[id] = { ...INDEX_RETURNS[id], ...history };
for (const [id, history] of Object.entries(INDEX_RETURNS)) for (const [asOf, series] of Object.entries(history)) {
  series.metadata = normalizeEvidence({ url: series.source.url, sourceUrls: series.sourceUrls, asOf, checkedAt: series.checkedAt ?? (INDEX_FACTS[id]?.[asOf]?.source.url === series.source.url ? INDEX_FACTS[id]?.[asOf]?.metadata.checkedAt : null), periodStart: series.periodStart ?? '2021-01-01', periodEnd: series.periodEnd ?? '2025-12-31', scope: `${series.performance.kind === 'actif' ? 'Actif' : 'Indice'} ${id}`,
    currency: series.currency ?? (/dollars|USD/.test(series.performance.detail) ? 'USD' : /euros|EUR/.test(series.performance.detail) ? 'EUR' : null),
    method: series.performance.detail, note: series.note ?? 'Série historique d’indice ; ne remplace jamais le rendement d’une part.' });
}
export function getIndexReturns(id, asOf) {
  const series = INDEX_RETURNS[id]?.[asOf];
  if (!series) throw new Error(`Rendements d’indice absents : ${id}/${asOf}`);
  return series.values;
}

export function getCurrentIndexReturnSeries(id, asOf, { rolling = false, length = null } = {}) {
  const previous = INDEX_RETURNS[id]?.[asOf];
  if (!previous) throw new Error(`Rendements d’indice absents : ${id}/${asOf}`);
  const detail = previous.performance.detail;
  const variant = /hors dividendes|price|cours spot|cours de référence/i.test(detail) ? 'PRICE' : /nets?|NET/i.test(detail) ? 'NET' : /bruts?|GROSS/i.test(detail) ? 'GROSS' : 'TOTAL';
  const sourceId = variant === 'NET' && ['world', 'acwi'].includes(id) ? `${id}-net` : id;
  const current = automatedIndices[sourceId]?.returns;
  if (!current || current.currency !== previous.metadata.currency || current.variant !== variant || current.asOf < asOf) return previous;
  const observations = Object.fromEntries(current.values);
  if (Object.keys(observations).length !== current.values.length) return previous;
  const covered = observedYears({years: observations, asOf: current.asOf, checkedAt: current.source?.checkedAt});
  const years = new Set(rolling ? latestCommonYears([covered], { length: length ?? previous.values.length }) : previous.values.map(([year]) => year));
  if (!years.size) return previous;
  const values = current.values.filter(([year]) => years.has(year) && Object.hasOwn(covered, year));
  if (values.length !== years.size) return previous;
  return { ...current, values, method: previous.method,
    metadata: normalizeEvidence({ ...current.source, asOf: current.asOf, checkedAt: current.source.checkedAt,
      currency: current.currency, method: current.performance.detail, periodStart: `${Math.min(...years)}-01-01`, periodEnd: `${Math.max(...years)}-12-31`, scope: `${current.performance.kind === 'actif' ? 'Actif' : 'Indice'} ${id}` }) };
}
