const household = [2010, 2015, 2018, 2021, 2024],
  srcv = [2020, 2021, 2022, 2023, 2024, 2025]
function holding(label, values, hook, years = household) {
  return {
    years,
    values: [values],
    labels: [label],
    unit: '%',
    caption: 'Part des ménages • France hors Mayotte',
    table: 'Figure 1a • ' + label,
    hook,
  }
}
function hardship(label, column, values, hook) {
  return {
    years: srcv,
    values: [values],
    labels: [label],
    unit: '%',
    source: 'X',
    status: 'Édition citée',
    caption: 'Part des personnes en métropole • difficulté financière',
    table: 'sexe • Total • ' + column + '2 à ' + column + '17',
    hook,
  }
}
function pair(
  title,
  labels,
  values,
  hook,
  table,
  years = [2014, 2024],
  unit = '%',
  caption = 'Part des revenus • France hors Mayotte',
) {
  return { title, labels, values, hook, table, years, unit, caption }
}
export const comparisons = {
  N16: pair(
    'Propriétaires sans crédit',
    ['Coût du logement'],
    [[8.9, 7.4]],
    'Une fois le prêt remboursé, quelle part des revenus des propriétaires passe encore dans leur résidence principale ? La taxe foncière compte dans les deux enquêtes.',
    'Figure 1 • non-accédants, taux net',
  ),
  P59: pair(
    'Locataires du parc social',
    ['Avant aides', 'Après aides'],
    [
      [29.8, 27.9],
      [24, 24],
    ],
    'Les aides ont-elles autant allégé le budget logement des locataires du parc social ?',
    'Figure 1 • parc social, taux brut et net',
  ),
  P60: pair(
    'Le poids du logement',
    ['Quart le plus modeste', 'Tous les ménages'],
    [
      [31, 32.1],
      [18.3, 16.8],
    ],
    'En dix ans, la part des revenus consacrée au logement après aides a baissé en moyenne. Et pour le quart des ménages les plus modestes par unité de consommation ?',
    'Figures 1 et 3 • effort net',
  ),
  P61: pair(
    'Locataires du privé',
    ['Loyer', 'Énergie'],
    [
      [24.2, 21.6],
      [3.8, 3.5],
    ],
    'Sur 100 € de revenus, combien les locataires du privé consacrent-ils à leur loyer et à leurs factures d’énergie avant aides ?',
    'Figure 1 • parc privé',
  ),
  N14: pair(
    'Niveau de vie médian',
    ['Actifs adultes', 'Retraités'],
    [
      [28660, 29240],
      [25920, 26830],
    ],
    'Comment évolue le niveau de vie des retraités par rapport à celui des actifs majeurs ? On tient compte de toutes les ressources du foyer, de ses impôts et de sa taille.',
    'Figure 4 • niveau de vie annuel médian',
    [2023, 2024],
    '€',
    'Par an en euros de 2024 • France métropolitaine',
  ),
  P82: pair(
    'Travailler sous le seuil',
    ['Salariés', 'Indépendants'],
    [
      [6.6, 6.9],
      [19.2, 18.4],
    ],
    'Quel est le taux de pauvreté chez les adultes en emploi en France métropolitaine ? Le revenu des autres membres du ménage entre aussi dans le calcul.',
    'Figure 4 • statut d’activité',
    [2023, 2024],
    '%',
    'Taux de pauvreté • France métropolitaine',
  ),
  P83: pair(
    'La pauvreté des enfants',
    ['Moins de 18 ans'],
    [[21.9, 22.4]],
    'Quelle part des enfants vivent sous le seuil de pauvreté en France métropolitaine ? Les revenus du ménage sont rapportés à sa taille.',
    'Figure 4 • enfants',
    [2023, 2024],
    '%',
    'Taux de pauvreté • France métropolitaine',
  ),
  N24: pair(
    'Le seuil de pauvreté',
    ['Personne seule'],
    [[1249, 1251, 1284, 1308, 1304, 1302, 1314, 1337]],
    'Combien touche une personne seule qui vit juste au seuil de pauvreté en métropole ? On compare les revenus disponibles mensuels après impôts directs et prestations.',
    'Figure 3 • seuil à 60 % de la médiane',
    [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024],
    '€',
    'Par mois en euros de 2024 • métropole',
  ),
  P69: pair(
    'Pension brute moyenne',
    ['En euros courants', 'Après inflation'],
    [
      [0.7, 5.4, 2.4],
      [-2, -0.4, -1.2],
    ],
    'La pension brute moyenne de droit direct a-t-elle augmenté plus vite que les prix ? Voici les variations sur un an pour les retraités qui résident en France.',
    'Tableau 2 • évolutions annuelles',
    [2021, 2022, 2023],
    '%',
    'Droit direct • variation sur un an • résidents',
  ),

  E06: holding(
    'Résidence principale',
    [57.6, 57.6, 58, 57.5, 57.2],
    'Est-on plus souvent propriétaire de son logement ? Les usufruitiers sont comptés avec les propriétaires.',
  ),
  E07: holding(
    'Emprunt en cours',
    [46, 45.1, 45.1, 45.6],
    'Les ménages ont-ils plus souvent un crédit à rembourser ? Un prêt pour la voiture compte autant qu’un emprunt immobilier.',
    household.slice(1),
  ),
  E21: holding(
    'Épargne retraite',
    [16.3, 17.3, 15.5, 16.4, 19.1],
    'Combien de ménages ont ouvert un produit pour leur retraite ? L’Insee compte aussi les anciens contrats, au-delà du PER.',
  ),
  E22: holding(
    'Épargne salariale',
    [15.7, 14.9, 14.2, 14.3, 15.6],
    'Les plans d’épargne salariale ont-ils gagné du terrain ? Même les foyers sans salarié entrent dans le calcul.',
  ),
  E24: holding(
    'Autre logement',
    [19.2, 18.9, 18.3, 19.2, 20.5],
    'Posséder un second logement, est-ce plus fréquent ? Il peut s’agir d’un bien loué, vacant ou réservé aux vacances.',
  ),
  N04: pair(
    'Livret et assurance-vie',
    ['Livret d’épargne', 'Assurance-vie'],
    [
      [85.2, 86, 83.7, 83.9, 86.9],
      [35, 37.4, 39.2, 40.5, 41.7],
    ],
    'L’assurance-vie a-t-elle rattrapé les livrets ? Un même ménage peut détenir les deux.',
    'Figure 1a • livrets et assurance-vie',
    household,
    '%',
    'Part des ménages • France hors Mayotte',
  ),
  N23: hardship(
    'Mobilier usé',
    'J',
    [15.5, 13.8, 16.4, 16.6, 17.8, 18.2],
    'Qui doit garder ses meubles usés faute de pouvoir les remplacer ?',
  ),
  E11: hardship(
    'Vacances hors domicile',
    'E',
    [22.2, 21.1, 24.3, 24.1, 21.2, 22.2],
    'Qui doit renoncer à une semaine de vacances par an faute de moyens ?',
  ),
  E26: hardship(
    'Chauffage insuffisant',
    'I',
    [6.7, 6, 10.2, 11.7, 11.5, 11.4],
    'Combien de personnes manquent d’argent pour chauffer suffisamment leur logement ?',
  ),
  E29: hardship(
    'Repas tous les deux jours',
    'F',
    [7.3, 6.3, 9.4, 12.3, 10, 11.2],
    'Qui ne peut pas se payer un repas avec viande, poisson ou équivalent végétarien au moins un jour sur deux ?',
  ),
  X01: hardship(
    'Impayés',
    'D',
    [9.1, 9.7, 9.6, 9.4, 10.2, 9.8],
    'Les impayés ont-ils progressé ? L’Insee retient les mensualités de prêt, les loyers et les factures du foyer.',
  ),
  P67: {
    years: [2020, 2021, 2022, 2023],
    values: [[1532, 1543, 1626, 1666]],
    unit: '€',
    labels: ['Droit direct'],
    caption: 'Pension brute mensuelle moyenne • euros courants',
    hook: 'Combien les retraités résidant en France touchent-ils pour leur propre carrière ? La moyenne change aussi avec les départs en retraite.',
  },
  P68: {
    years: [2020, 2021, 2022, 2023],
    values: [
      [1174, 1193, 1268, 1306],
      [1437, 1455, 1539, 1580],
    ],
    unit: '€',
    labels: ['Droits propres', 'Réversion incluse'],
    caption: 'Retraitées en France • brut mensuel moyen en euros courants',
    hook: 'Quelle différence fait la réversion sur la pension moyenne des retraitées de droit direct résidant en France ? Même celles qui ne touchent aucune réversion entrent dans les deux moyennes.',
  },
  P70: {
    years: [2018, 2019, 2020, 2021, 2022, 2023],
    values: [
      [15.1, 14.9, 16.1, 15, 14.8, 14.6],
      [11.6, 11.8, 12.6, 12.1, 11.7, 11.6],
    ],
    labels: ['France', 'Allemagne'],
    unit: '%',
    caption: 'Pensions en part du PIB • Eurostat',
    hook: 'Quel poids représentent les pensions dans la richesse produite en un an ? Le périmètre européen comprend aussi certaines prestations d’invalidité et de survie.',
  },
  P84: {
    years: [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024],
    values: [[19.9, 19.8, 20, 18.7, 20.2, 19.4, 19.2, 19.7]],
    labels: ['Intensité de la pauvreté'],
    unit: '%',
    caption: 'Écart relatif au seuil de pauvreté • série rétropolée',
    hook: 'À quelle distance du seuil vivent les personnes pauvres en métropole ? L’Insee mesure l’écart entre le seuil et le niveau de vie médian des personnes qui vivent en dessous.',
  },
}
export const metrics = {
  N05: ['Médiane nette', 'Médiane brute', 'Moyenne nette', 'Moyenne brute'],
  P74: ['Médiane nette', 'Médiane brute', 'Moyenne nette', 'Moyenne brute'],
  N26: ['Médiane brute', 'Médiane nette', 'Moyenne brute', 'Moyenne nette'],
  N17: ['Net', 'Brut'],
  N13: ['Net', 'Brut'],
  P18: ['Net', 'Brut'],
  N12: ['Net', 'Brut'],
  P04: ['Médiane', 'Moyenne'],
}
export function indicator(item, mode, f) {
  const k = item.code
  if (!metrics[k]) return {}
  const option = metrics[k].indexOf(mode ?? metrics[k][0])
  if (option < 0) throw Error('Indicateur inconnu')
  const euro = (x) => f(x) + ' €'
  if (['N05', 'P74', 'N26'].includes(k)) {
    const gross = metrics[k][option].includes('brute'),
      avg = option >= 2
    const qualifier = gross ? 'brut' : 'net',
      metric = avg ? 'moyen' : 'médian'
    const definition = gross
      ? 'Le logement compte pour sa valeur entière, même si vous remboursez encore votre prêt.'
      : 'Pour faire vos comptes, additionnez vos biens et vos placements, puis retirez ce qu’il reste à rembourser sur vos emprunts.'
    const method =
      'Âge ou profession de la personne qui apporte le plus de revenus. Ménages en logement ordinaire. ' +
      definition
    const grid =
      k === 'N05'
        ? item.values
        : k === 'N26'
          ? [[903100, 698000, 1174800, 1000000]]
          : [
              [535400, 525200, 818600, 805800],
              [321500, 320100, 388700, 382900],
              [318900, 314900, 586200, 573900],
              [144300, 140800, 206000, 203400],
            ]
    const col = (avg ? 2 : 0) + (gross ? 0 : 1)
    const values = grid.map((row) => row[col])
    const common = {
      values,
      method,
      focus: k === 'N05' ? 1 : 0,
      heading: 'Patrimoine ' + qualifier + ' ' + metric,
      table:
        k === 'N05'
          ? 'AGE • ' + (avg ? 'B' : 'G') + (gross ? '5 à 10' : '14 à 19')
          : 'PCS • colonne ' + ['D', 'I', 'B', 'G'][col] + (k === 'P74' ? ' • lignes 12 à 15' : ' • ligne 5'),
      source: 'AGE',
    }
    if (k === 'N05') {
      const [median, mean] = [grid[1][col % 2], grid[1][(col % 2) + 2]]
      const opening = avg
        ? `Le patrimoine ${qualifier} moyen atteignait ${euro(mean)} chez les ménages dont la personne de référence avait entre 30 et 39 ans.

Pourtant, un ménage sur deux possédait moins de ${euro(median)}.`
        : `Chez les ménages dont la personne de référence avait entre 30 et 39 ans, la moitié possédait moins de ${euro(median)} de patrimoine ${qualifier}.

La moyenne, elle, atteignait ${euro(mean)}.`
      const text = `💰 ${opening}

${definition}

L’Insee retient l’âge de la personne qui apporte le plus de revenus au ménage. Ces chiffres concernent la France hors Mayotte début 2024.`
      return { ...common, caption: 'Par ménage • âge de la personne qui gagne le plus', text }
    }
    if (k === 'N26')
      return {
        ...common,
        caption: 'Agriculteurs • profession de la personne de référence',
        labels: ['par ménage, biens professionnels compris'],
        text: `🚜 ${euro(values[0])} de patrimoine ${qualifier} ${metric} chez les ménages d’agriculteurs. Combien peuvent-ils vraiment dépenser ?

Début 2024, en France hors Mayotte, l’Insee compte aussi les biens professionnels du ménage. Un tracteur peut valoir cher et rester indispensable pour travailler.

${definition}`,
      }
    return {
      ...common,
      caption: 'Retraités • ancienne profession de la personne de référence',
      text: `À la retraite, le patrimoine ${qualifier} ${metric} atteint ${euro(values[0])} chez les anciens cadres et professions libérales, contre ${euro(values[3])} chez les anciens employés et ouvriers.

L’Insee classe les ménages selon l’ancienne profession de la personne qui leur apporte le plus de revenus, en France hors Mayotte début 2024. Les biens des deux conjoints entrent donc dans le bilan.

${definition}`,
    }
  }
  if (!option) return {}
  if (k === 'P04')
    return {
      heading: 'Salaire moyen du privé',
      labels: ['Salaire moyen du privé'],
      table: 'Figure 2 • moyenne en euros constants',
      values: [
        [
          100.0, 100.6, 101.5, 103.1, 103.5, 104.2, 104.4, 104.4, 104.5, 105.7, 105.8, 107.6, 107.9, 109.2,
          109.7, 110.1, 109.6, 109.4, 110.0, 111.2, 111.7, 112.7, 113.0, 114.2, 117.7, 115.5, 114.0, 112.9,
          113.8, 115.5,
        ],
      ],
    }
  if (k === 'N17' || k === 'N13') {
    const values = k === 'N17' ? [6342, 3545, 2717, 2553] : [4173, 3637, 3245]
    return {
      values,
      caption: 'Salaire brut mensuel moyen • équivalent temps plein',
      text:
        (k === 'N17'
          ? 'Combien gagne un cadre du privé avant les cotisations ?'
          : 'Entre l’industrie et la construction, il y a ' +
            euro(values[0] - values[2]) +
            ' d’écart sur le brut mensuel moyen.') +
        '\n\n' +
        item.labels.map((l, i) => l + ' · ' + euro(values[i])).join('\n') +
        '\n\nL’Insee compare les salaires bruts moyens en équivalent temps plein dans le privé en France en 2025. Les métiers et les responsabilités varient d’un groupe à l’autre.',
      method: 'Figure 1 • colonne du salaire brut en EQTP.',
    }
  }
  const values =
    k === 'N12'
      ? [857700, 1268200, 3020900]
      : [6200, 16500, 40100, 112100, 205100, 283200, 381800, 530000, 857700]
  return {
    values,
    heading: 'Le patrimoine brut en France',
    caption: 'Par ménage • avant déduction des dettes',
    table: 'Figure 1 • patrimoine brut',
    method: 'Figure 1 • patrimoine brut, colonne de gauche.',
    text:
      (k === 'N12'
        ? '💰 Avec un million d’euros de patrimoine brut, votre ménage franchit le seuil des 10 % les mieux dotés. Et pour entrer dans les 5 % ?\n\nLes trois seuils étaient de 857 700 € pour les 10 %, 1 268 200 € pour les 5 % et 3 020 900 € pour les 1 %.'
        : '🏠 Avec 200 000 € de patrimoine brut, vous étiez juste sous la médiane des ménages.\n\nLa moitié des ménages possédaient moins de 205 100 €. Pour les 10 % les mieux dotés, le seuil montait à 857 700 €.') +
      '\n\nL’Insee compte le logement pour sa valeur totale, sans déduire le prêt. Ces montants concernent la France hors Mayotte début 2024.',
  }
}
