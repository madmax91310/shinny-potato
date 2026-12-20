// Les séries annuelles sont des instantanés relus. Seul le trimestre passe par le cache.
import annual from './annuel.json' with { type: 'json' }

export const snapshots = annual
const privateScope = 'Salariés du privé au lieu de travail, alternants, stagiaires et contrats aidés inclus, hors agriculture et particuliers employeurs.'
const definitions = {
  livret: {
    title: 'Livret A • Encours moyen par détenteur',
    unit: '€', cuts: [7000, 7500, 8000, 8250, 8750],
    source: 'Banque de France • CA3',
    question: 'Combien les épargnants laissent-ils sur leur Livret A dans votre département ?',
    note: 'France métropolitaine. La moyenne par détenteur ne dit pas combien possède la moitié des épargnants.',
    ending: 'Comment se situe votre département par rapport à la moyenne nationale ?',
  },
  fonciere: {
    title: 'Taxe foncière sur le bâti • Moyenne par avis',
    subtitle: 'Arrondie à l’euro',
    unit: '€', cuts: [1300, 1500, 1750, 2000, 2500],
    source: 'DGFiP • TFPB',
    question: 'Combien atteint la taxe foncière moyenne par avis sur les propriétés bâties ?',
    note: 'Un avis peut couvrir plusieurs locaux, y compris professionnels. La moyenne inclut la taxe d’enlèvement des ordures ménagères hors part incitative. Elle ne décrit ni une maison type ni un propriétaire type.',
    ending: 'À combien s’élève la moyenne dans votre département ?',
  },
  patrimoine: {
    title: 'Revenus du patrimoine et autres revenus',
    source: 'Insee • Filosofi REV T2', cuts: [9, 10, 11, 12, 14],
    subtitle: 'Part du revenu disponible',
    question: 'Sur 100 € de revenu disponible, quelle part vient du patrimoine et des autres revenus ?',
    note: 'La statistique regroupe le patrimoine et les autres revenus des ménages fiscaux en logement ordinaire. Cette part agrégée ne mesure ni l’épargne ni le rendement.',
    ending: 'Quelle place cette rubrique occupe-t-elle chez vous ?',
  },
  prive: {
    title: 'Privé • Salaire net mensuel moyen en EQTP',
    unit: '€', cuts: [2200, 2300, 2400, 2600, 3000],
    source: 'Insee • SAL G1', subtitle: 'Lieu de travail',
    question: 'Où le salaire net moyen du privé dépasse-t-il 3 000 € par mois en équivalent temps plein ?',
    note: privateScope + ' Il s’agit du salaire moyen en équivalent temps plein, distinct des revenus déclarés par foyer.',
    ending: 'Que donne la comparaison avec votre lieu de travail ?',
  },
  ecart: {
    title: 'Privé • Écart salarial femmes − hommes',
    source: 'Insee • SAL G3', subtitle: 'Net mensuel en EQTP, base hommes', cuts: [-16, -14, -12, -10, -8],
    question: 'Où les salaires nets moyens des femmes et des hommes sont-ils les plus éloignés dans le privé ?',
    note: 'En équivalent temps plein, on rapporte la différence femmes moins hommes au salaire des hommes. Un signe négatif indique une moyenne plus faible pour les femmes. Les métiers et les postes peuvent différer.',
    method: privateScope,
    ending: 'Quel écart observez-vous dans votre département de travail ?',
  },
  retraites: {
    title: 'Retraités parmi les personnes de 15 ans ou plus',
    source: 'Insee • RP POP T7', cuts: [24, 27, 30, 33, 36],
    question: 'Où les retraités représentent-ils plus du tiers des personnes de 15 ans ou plus ?',
    note: 'Le recensement classe les personnes selon leur groupe socioprofessionnel actuel ou antérieur. Les retraités et les personnes de 65 ans ou plus sont deux populations différentes.',
    ending: 'Votre département franchit-il ce seuil ?',
  },
  chomage: {
    title: 'Taux de chômage localisé',
    source: 'Insee • CVS, provisoire', cuts: [6, 7, 8, 9, 11],
    question: 'Quel est le taux de chômage dans votre département ce trimestre ?',
    note: 'Part des chômeurs dans la population active résidente, en moyenne trimestrielle corrigée des variations saisonnières. Données provisoires hors Mayotte.',
    ending: 'Comment votre département se situe-t-il par rapport à ses voisins ?',
  },
  secondaires: {
    title: 'Résidences secondaires et logements occasionnels',
    source: 'Insee • RP LOG T2', subtitle: 'Part de tous les logements', cuts: [4, 6, 10, 15, 25],
    question: 'Où les résidences secondaires et les logements occasionnels pèsent-ils le plus dans le parc ?',
    note: 'Ces deux catégories sont comptées ensemble parmi tous les logements recensés, logements vacants compris.',
    ending: 'Quelle part du parc représentent-elles chez vous ?',
  },
  vacants: {
    title: 'Logements vacants dans le parc',
    source: 'Insee • RP LOG T2', cuts: [6, 7, 8, 9, 11],
    question: 'Sur 100 logements dans votre département, combien sont vacants ?',
    note: 'Le dénominateur comprend tous les logements recensés. La vacance peut être temporaire et ne signifie pas que le bien soit immédiatement disponible à la location.',
    ending: 'Ce chiffre vous surprend-il pour votre département ?',
  },
  voitures: {
    title: 'Ménages disposant d’au moins deux voitures',
    source: 'Insee • RP LOG T12', cuts: [25, 30, 35, 40, 45],
    question: 'Dans quels départements est-il le plus fréquent de disposer de deux voitures ou plus ?',
    note: 'Cette part porte sur tous les ménages recensés, y compris ceux sans voiture. Elle ne permet pas de chiffrer leur budget transports.',
    ending: 'Chez vous, pourriez-vous vous passer d’une deuxième voiture ?',
  },
}

export const newTopics = Object.fromEntries(
  Object.entries(definitions).map(([id, d]) => [id, d.title]),
)

export function indicator(id, source) {
  const d = definitions[id]
  if (!d) return
  const unit = d.unit ?? '%'
  const period = id === 'chomage' ? 'T' + source.quarter + ' ' + source.year : String(source.year)
  const measure = (r) => {
    const n = id === 'chomage' ? r.rate : r
    return Number.isFinite(n) ? n : null
  }
  return {
    ...d, unit, period, measure,
    comparison: id === 'livret' ? 'Moyenne nationale publiée • ' + source.national.toLocaleString('fr-FR') + ' € par détenteur.' : '',
    note: [d.note, d.method].filter(Boolean).join(' '),
    subtitle: [d.subtitle, d.source].filter(Boolean).join(' • '),
    detail: (r) => measure(r)?.toLocaleString('fr-FR') + ' ' + unit + ' • ' + period,
    words: [d.title, d.question,
      id === 'ecart' ? 'aux écarts signés les plus élevés' : 'où la valeur est la plus élevée',
      id === 'ecart' ? 'aux écarts signés les plus faibles' : 'où elle est la plus faible',
      d.note, d.ending + ' 👇'],
  }
}
