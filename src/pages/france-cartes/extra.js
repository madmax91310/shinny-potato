export const defaults = {
  income: 2000,
  debt: 0,
  years: 25,
  share: 35,
  rate: 3.5,
  insurance: 0.2,
}
export const inputs = {
  income: ['Revenu net avant impôt (€/mois)', 500, 20000, 1],
  debt: ['Autres crédits (€/mois)', 0, 10000, 1],
  years: ['Durée (années)', 1, 30, 1],
  share: ['Mensualités / revenu (%)', 1, 50, 0.1],
  rate: ['Taux fixe conventionnel hors assurance (%)', 0, 15, 0.01],
  insurance: ['Assurance annuelle sur capital initial (%)', 0, 3, 0.01],
}
export function borrowing(params = defaults) {
  const { income, debt, years, share, rate, insurance } = params
  if (
    Object.entries(inputs).some(
      ([k, [, min, max, step]]) =>
        !Number.isFinite(params[k]) ||
        params[k] < min ||
        params[k] > max ||
        Math.abs(params[k] / step - Math.round(params[k] / step)) > 1e-6,
    )
  )
    return null
  const monthly = (income * share) / 100 - debt,
    i = rate / 1200,
    n = years * 12
  const capital =
    monthly /
    ((i === 0 ? 1 / n : i / -Math.expm1(-n * Math.log1p(i))) + insurance / 1200)
  return monthly > 0 ? { monthly, capital } : null
}
const fmt = (n) => n.toLocaleString('fr-FR').replaceAll('\u202f', ' ')
export const extraTopics = {
  decile: 'Seuil des 10 % les plus aisés',
  loyer: 'Loyer indicatif • Appartement de 52 m²',
  credit: 'Surface à crédit • Simulation',
  evolution: 'Appartements • Évolution sur cinq ans',
  owners: 'Ménages propriétaires',
}
export const keys = {
  appartement: 'evolution',
  prix: 'evolution',
  decile: 'decile',
  loyer: 'loyer',
  credit: 'evolution',
  owners: 'owners',
  evolution: 'evolution',
}
export function extraTheme(id, source, now, params) {
  const { year, weight } = source
  switch (id) {
    case 'owners':
      return {
        title: 'Ménages propriétaires de leur résidence principale',
        detail: (r) =>
          fmt(Math.round(r['100'])) +
          ' ménages propriétaires sur ' +
          fmt(Math.round(r._T)),
        subtitle: 'Recensement',
        unit: '%',
        cuts: [45, 50, 55, 60, 65],
        measure: (r) =>
          r['100'] > 0 && r['100'] <= r._T ? (100 * r['100']) / r._T : null,
        note: 'Part des résidences principales occupées par leur propriétaire, accédants inclus. Les cinq statuts d’occupation sont rapprochés du total avant arrondi.',
        words: [
          'Ménages propriétaires de leur résidence principale',
          'Dans votre département, quelle part des ménages est propriétaire de son logement ?',
          'où la part de propriétaires est la plus élevée',
          'où elle est la plus faible',
          'Chaque ménage occupe une résidence principale. On compte ceux qui en sont propriétaires, même s’ils remboursent encore un emprunt. Les résidences secondaires et les logements vacants sont exclus.',
          'Pensiez-vous que cette proportion était aussi élevée dans certains départements ? 👇',
        ],
      }
    case 'decile':
      return {
        title: 'Les 10 % les plus aisés • Seuil mensuel',
        subtitle: 'Niveau de vie mensuel',
        unit: '€',
        cuts: [3400, 3600, 3800, 4000, 4500],
        measure: (r) =>
          r.annual >= r.median && r.median > 0 ? r.annual / 12 : null,
        detail: (r) =>
          fmt(r.annual) +
          ' €/an au 9ᵉ décile • médiane ' +
          fmt(r.median) +
          ' €/an',
        note: 'Niveau de vie annuel des personnes au 9ᵉ décile divisé par 12. France métropolitaine et La Réunion.',
        comparison: source.national
          ? 'En France métropolitaine, ce seuil atteint ' +
            fmt(Math.round(source.national / 12)) +
            ' € par mois.'
          : '',
        words: [
          'Seuil mensuel des 10 % les plus aisés',
          'Quel niveau de vie faut-il pour faire partie des 10 % les plus aisés de votre département ?',
          'où le seuil est le plus élevé',
          'où il est le plus bas',
          'Pour une personne seule, le niveau de vie correspond au revenu disponible après impôts directs, prestations sociales comprises. Le salaire n’en est qu’une composante. Pour les familles, le calcul tient compte du nombre et de l’âge des personnes.',
          'Le seuil de votre département vous surprend-il ? 👇',
        ],
      }
    case 'loyer':
      return {
        title: '52 m² • Loyer indicatif par mois, charges comprises',
        subtitle: 'Appartement vide, annonces du 3ᵉ trimestre',
        unit: '€',
        cuts: [500, 600, 700, 800, 1000],
        measure: (r) =>
          source.surface === 52 &&
          r.total > 0 &&
          r.used >= 0.9 * r.total &&
          r.amount > 0
            ? (52 * r.amount) / r.used
            : null,
        detail: (r) =>
          fmt(Math.round(r.used)) +
          ' logements pondérés sur ' +
          fmt(Math.round(r.total)) +
          ' • ' +
          fmt(Math.round((100 * r.pooled) / r.used)) +
          ' % en maille • ' +
          fmt(Math.round((100 * r.fragile) / r.used)) +
          ' % du parc retenu en communes fragiles (R² inférieur à 0,5 ou moins de 30 annonces locales)',
        note:
          'Prix au m² du modèle 52 m², toutes typologies, pondéré par les appartements privés loués vides (recensement ' +
          weight?.year +
          '). Estimation Épargnant Libre sur annonces, charges comprises. Chaque commune ou arrondissement intervient une fois, avec son propre poids, y compris en maille. Au moins 30 annonces au niveau estimé, largeur de l’intervalle au plus égale au prix et couverture du parc ≥ 90 %.',
        words: [
          'Loyer mensuel indicatif d’un appartement de 52 m²',
          'Quel loyer prévoir pour un appartement de 52 m² dans votre département ?',
          'où le loyer estimé est le plus élevé',
          'où il est le plus bas',
          'Cette estimation d’Épargnant Libre part des loyers d’annonces du 3ᵉ trimestre ' +
            year +
            ' pour un appartement vide de 52 m², toutes typologies confondues, charges comprises. Le prix au m² est pondéré par le parc privé loué vide de ' +
            weight?.year +
            '. Les loyers des baux signés peuvent différer.',
          'Ces estimations correspondent-elles aux annonces que vous voyez près de chez vous ? 👇',
        ],
      }
    case 'credit': {
      const loan = borrowing(params)
      const { income, years, debt, rate, share, insurance } = params
      const amount = fmt(income) + ' €'
      const note =
        'Personne seule, ' +
        amount +
        ' nets par mois avant impôt, ' +
        (debt ? fmt(debt) + ' € d’autres mensualités' : 'aucun autre crédit') +
        '. Sur ' +
        years +
        (years === 1 ? ' an, ' : ' ans, ') +
        fmt(loan?.monthly ?? 0) +
        ' € par mois assurance comprise (' +
        fmt(share) +
        ' % du revenu pour tous les crédits). Taux fixe conventionnel de ' +
        fmt(rate) +
        ' % hors assurance, choisi pour la simulation du ' +
        new Date(now).toLocaleDateString('fr-FR', {
          timeZone: 'Europe/Paris',
        }) +
        '. Assurance de ' +
        fmt(insurance) +
        ' % par an sur le capital initial.'
      return {
        title: 'Simulation • Combien de m² avec ' + amount + ' nets/mois ?',
        subtitle: 'Appartements, prix médians des ventes',
        unit: 'm²',
        cuts: [35, 50, 65, 80, 100],
        invalid: !loan,
        measure: (r) =>
          loan && r.after > 0 && r.n1 >= 50 ? loan.capital / r.after : null,
        detail: (r) =>
          r.after
            ? fmt(r.n1) + ' ventes • ' + fmt(r.after) + ' €/m²'
            : 'Moins de 50 ventes',
        note:
          note +
          ' Capital divisé par le prix médian non arrondi des appartements DVF. Un appartement par vente, dépendances éventuelles comprises dans le prix, sur une parcelle et une disposition. Minimum de 50 ventes.',
        words: [
          'Surface d’appartement à crédit avec ' + amount + ' nets par mois',
          'Avec ' +
            amount +
            ' nets par mois, combien de m² pourriez-vous acheter dans votre département ?',
          'où la surface estimée est la plus grande',
          'où elle est la plus petite',
          note +
            '\n\nCela permettrait d’emprunter ' +
            fmt(Math.round(loan?.capital ?? 0)) +
            ' €, sans apport sur le prix. Frais d’acquisition et de garantie payés séparément. La surface repose sur le prix médian au m² des appartements vendus avec leurs éventuelles dépendances en ' +
            year +
            '. Simulation indicative, sans garantie de financement.',
          'Cette surface vous suffirait-elle pour vous loger dans votre département ? 👇',
        ],
      }
    }
    case 'evolution': {
      const period = year - 5 + ' à ' + year
      return {
        title: 'Appartements • Prix au m², évolution de ' + period,
        subtitle: 'Variation cumulée du prix médian au m²',
        unit: '%',
        cuts: [-5, 0, 10, 20, 30],
        measure: (r) =>
          r.before > 0 && r.after > 0 && r.n0 >= 50 && r.n1 >= 50
            ? 100 * (r.after / r.before - 1)
            : null,
        detail: (r) =>
          [
            year - 5 + ' • ' + r.n0 + ' ventes',
            year + ' • ' + r.n1 + ' ventes',
          ].join(' / '),
        note:
          'Variation nominale cumulée de ' +
          period +
          '. Un appartement par vente, dépendances éventuelles incluses, une parcelle et une disposition. Au moins 50 observations par année pour limiter le poids d’une vente isolée. Les prix de deux logements différents peuvent évoluer différemment.',
        words: [
          'Variation du prix médian au m² des appartements depuis ' +
            (year - 5),
          'Comment le prix des appartements a-t-il évolué en cinq ans dans votre département ?',
          'où la variation est la plus élevée',
          'où elle est la plus faible',
          'De ' +
            period +
            ', on compare le prix médian au m² des appartements vendus, dépendances éventuelles comprises, sans corriger l’inflation. La taille, l’état et le quartier des biens vendus peuvent changer. Cette variation cumulée ne mesure donc pas la revalorisation d’un même appartement.',
          'Retrouvez-vous cette évolution dans votre quartier ? 👇',
        ],
      }
    }
  }
}
