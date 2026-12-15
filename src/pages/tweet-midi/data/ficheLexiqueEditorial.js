import articles from './ficheLexiqueArticles.json' with { type: 'json' }
import { currentSavingsObservation } from '../../../data/economic-data.js'
import { REGULATORY, regulatoryMoney as money } from '../../../data/regulatory-data.js'

const number = (value) =>
  value.toLocaleString('fr-FR', { maximumFractionDigits: 2 }).replaceAll('\u202f', ' ')

// Une ligne par paragraphe. Aucun intertitre ou pied de page automatique.
export function publications(values = REGULATORY, savings = currentSavingsObservation()) {
  const R = { ...values, livretRate: savings?.rate }
  const n = (key) =>
    Number.isFinite(R[key]) ? (key.endsWith('Year') ? String(R[key]) : number(R[key])) : '⛔'
  // Les fiches sans paramètre variable restent dans le catalogue de textes.
  const posts = {
    ...articles,
    pea: [
      `Le plan d’épargne en actions (PEA) est un compte destiné à investir en actions sur plusieurs années. Vous pouvez y acheter des actions européennes et des parts de fonds éligibles, puis réinvestir vos gains en bénéficiant, sous conditions, d’une exonération d’impôt sur le revenu.`,
      `🏦 Comment ouvrir et alimenter le plan ?`,
      `Si vous êtes majeur, fiscalement domicilié en France et indépendant du foyer fiscal de vos parents, vous pouvez ouvrir un PEA classique auprès d’une banque. Vous versez de l’argent, puis passez vos ordres. Les titres peuvent perdre de la valeur et chaque opération peut coûter des frais.`,
      `Une vente à l’intérieur du plan ne constitue pas un retrait. Vous pouvez y laisser les espèces. C’est le premier versement qui lance le délai fiscal.`,
      `Vous pouvez verser jusqu’à ${n('peaCeiling')} € sur le plan classique. Avec un second plan dédié aux petites et moyennes entreprises, le total des versements est limité à ${n('peaCombinedCeiling')} €. Les gains peuvent porter le solde au-delà.`,
      `📅 Que change le cap des cinq ans ?`,
      `Avant cinq ans, un retrait entraîne en principe la clôture, sauf exceptions. Sur les gains, le forfait atteint ${n('peaTotal')} % dont ${n('peaIncome')} % d’impôt et ${n('peaSocial')} % de prélèvements sociaux. Vous pouvez opter globalement pour le barème.`,
      `Après cinq ans, un retrait partiel laisse le plan ouvert.`,
      `Prenons un retrait total qui le clôture. Sur 15 000 € dont 10 000 € versés, seuls les 5 000 € de gains supportent encore les prélèvements sociaux. À ${n('peaSocial')} %, cela fait ${money(50 * R.peaSocial)} €, soit ${money(15000 - 50 * R.peaSocial)} € nets. Certains gains anciens conservent leurs taux historiques.`,
      `Avant votre premier achat, vérifiez que le titre est admis dans le plan.`,
    ],
    cto: [
      `Le compte-titres ordinaire (CTO) est un compte où sont inscrits vos placements en Bourse. Il vous permet d’investir sans plafond légal de versement, par exemple dans des actions étrangères, des obligations ou des fonds.`,
      `Vous l’ouvrez chez un courtier ou dans une banque. Un compte en espèces sert à payer les achats et à recevoir le produit des ventes. Vous pouvez en retirer l’argent disponible sans délai fiscal. Vérifiez les frais d’ordre, de garde et de change. Le capital peut baisser.`,
      `🧾 Quand devez-vous déclarer un gain ?`,
      `Vous achetez pour 1 000 € et revendez pour 1 300 €. Même si vous réinvestissez aussitôt, les 300 € de gain sont réalisés. Sans pertes à compenser, le forfait de ${n('ctoTotal')} % représente ${money(3 * R.ctoTotal)} €. Il vous reste ${money(1300 - 3 * R.ctoTotal)} € nets, hors frais.`,
      `Une hausse du cours seule ne déclenche pas cet impôt. Pour un résident fiscal français, le forfait comprend ${n('ctoIncome')} % d’impôt sur le revenu et ${n('ctoSocial')} % de prélèvements sociaux.`,
      `Les dividendes, revenus versés par les entreprises, sont en principe taxés à ${n('dividendTotal')} % dès leur perception. L’option pour le barème progressif est globale.`,
      `Pour votre déclaration, repérez les ventes et les revenus encaissés, même si vous n’avez rien viré vers votre banque.`,
    ],
    'assurance-vie': [
      `📚 L’assurance-vie expliquée simplement`,
      `L’assurance-vie est un contrat d’épargne que vous ouvrez auprès d’un assureur. Vous pouvez vous en servir pour financer un projet, préparer votre retraite ou transmettre un capital aux personnes de votre choix.`,
      `Vous pouvez détenir plusieurs contrats et faire des versements ponctuels ou programmés, sans plafond légal global.`,
      `📊 Dans quoi pouvez-vous investir ?`,
      `Sur un contrat multisupport, vous choisissez comment répartir votre argent entre les placements proposés par l’assureur.`,
      `🛡️ Le fonds en euros`,
      `L’assureur garantit tout ou partie du capital selon le contrat. Vérifiez si les frais de gestion réduisent cette garantie. Les intérêts crédités sur un fonds en euros classique sont acquis, mais le rendement peut changer chaque année.`,
      `📈 Les unités de compte`,
      `Selon le contrat, vous pouvez investir dans des actions, des fonds obligataires ou encore des fonds immobiliers. Leur valeur varie et vous pouvez perdre une partie de votre capital.`,
      `💰 Comment répartir 10 000 € ?`,
      `Voici un exemple fictif, sans frais d’entrée ni conseil de répartition.`,
      `• 5 000 € sur un fonds en euros\n• 3 000 € sur un ETF (Exchange Traded Fund), un fonds coté qui suit ici l’indice MSCI World, composé d’actions de pays développés\n• 2 000 € en parts de sociétés civiles de placement immobilier (SCPI)`,
      `Six mois plus tard, vous transférez une partie du fonds coté vers le fonds en euros. C’est un arbitrage. L’argent reste dans le contrat.`,
      `🔓 Votre argent est-il bloqué pendant huit ans ?`,
      `Non. Vous pouvez en principe demander un retrait, appelé rachat, dès les premières années. Un rachat partiel laisse le contrat ouvert. Un rachat total y met fin.`,
      `🏛️ Quelle part du retrait est imposable ?`,
      `Seule la part de gains peut être imposée. Si votre contrat vaut maintenant 12 000 €, les 2 000 € de gains représentent un sixième du total.`,
      `Sans autre versement ni retrait antérieur, votre premier retrait de 3 000 € comprend donc 500 € de gains et 2 500 € de capital.`,
      `Après huit ans, un abattement annuel réduit les gains soumis à l’impôt sur le revenu. Il est commun à l’ensemble de vos contrats.`,
      `• ${n('avSingleAllowance')} € pour une personne seule\n• ${n('avCoupleAllowance')} € pour un couple marié ou pacsé imposé ensemble`,
      `Même si cet abattement couvre les 500 € de gains, les prélèvements sociaux restent en principe dus à ${n('avSocial')} %, déduction faite de ceux déjà prélevés.`,
      `Pour les versements depuis le 27 septembre 2017, le taux forfaitaire d’impôt est de ${n('avBeforeEightIncome')} % avant huit ans. Après huit ans, il est de ${n('avLowerIncome')} % sur la fraction éligible et de ${n('avHigherIncome')} % sur le surplus. Le seuil de ${n('avPremiumThreshold')} € de versements non remboursés s’apprécie tous contrats confondus. Les versements plus anciens suivent d’autres règles.`,
      `👨‍👩‍👧 Et en cas de décès ?`,
      `La clause bénéficiaire désigne les personnes qui recevront le capital. La fiscalité dépend notamment de votre âge au moment des versements.`,
      `✅ Ce que permet le contrat`,
      `• Diversifier vos placements\n• Retirer une partie de votre épargne en gardant le contrat\n• Organiser la transmission du capital`,
      `⚠️ Les points à comparer avant de souscrire`,
      `• La garantie du fonds en euros\n• Le choix et le risque des unités de compte\n• Les frais de versement et d’arbitrage\n• Les frais annuels du contrat et ceux des fonds, qui s’additionnent`,
    ],
    per: [
      `Le plan d’épargne retraite (PER) est un produit d’épargne de long terme destiné à compléter vos revenus à la retraite. Vous pouvez alors récupérer l’épargne issue de vos versements volontaires en capital, en rente versée régulièrement à vie ou en combinant les deux, sauf choix irrévocable de rente.`,
      `💰 Où vont vos versements ?`,
      `Tout adulte peut ouvrir un plan individuel auprès d’un assureur ou d’un établissement financier. Vos versements volontaires sont libres, sans plafond légal. Selon le plan, vos économies sont investies par exemple dans des fonds d’actions ou d’obligations. Les frais et les pertes éventuelles sur les placements réduisent ce que vous récupérerez.`,
      `🔓 Pouvez-vous récupérer votre argent plus tôt ?`,
      `L’argent est en principe bloqué jusqu’à la retraite. Certains accidents de la vie ou l’achat de votre résidence principale permettent de débloquer ces versements plus tôt.`,
      `🏛️ Quel intérêt fiscal ?`,
      `Si vous déduisez intégralement 1 000 € de votre revenu dans une tranche à 30 %, vous économisez 300 € d’impôt cette année. La déduction dépend notamment de votre âge et de votre plafond disponible.`,
      `Pour un salarié, le calcul du plafond ${n('perDeductionYear')} part de ${n('perDeductionRate')} % des revenus professionnels de ${n('perRevenueYear')}, entre ${n('perMinimum')} € et ${n('perMaximum')} € avant ajustements. Vérifiez le disponible sur votre avis d’impôt.`,
      `🏛️ Et à la retraite ?`,
      `À la sortie en capital, les sommes déduites passent au barème, sans prélèvements sociaux sur le principal. Pour les gains à partir de ${n('perTaxYear')}, le forfait est de ${n('perTotal')} %, sauf option globale pour le barème.`,
      `Vous pouvez renoncer à déduire à l’entrée. Le capital correspondant échappe alors à l’impôt à la sortie, mais les gains restent imposables. Comparez votre tranche actuelle à celle que vous anticipez à la retraite.`,
    ],
    'livret-a': [
      `Le Livret A est un compte d’épargne réglementé et garanti par l’État. Vous pouvez y garder une réserve disponible pour une facture imprévue.`,
      `🏦 Qui peut en ouvrir un ?`,
      `Dans une banque, chaque personne, même mineure, peut détenir un seul Livret A. Les opérations courantes sont gratuites. Pour un particulier, les dépôts s’arrêtent quand le solde atteint ${n('livretCeiling')} €. Les intérêts peuvent le porter au-delà.`,
      `📅 Quand commencez-vous à toucher des intérêts ?`,
      `Un dépôt crédité le 15 compte dès le 16. Pour un dépôt crédité le 16, il faut attendre le premier jour du mois suivant.`,
      `À ${n('livretRate')} %, si le taux restait identique sur 24 quinzaines, 10 000 € rapporteraient ${money(100 * R.livretRate)} € nets d’impôt et de prélèvements sociaux.`,
      `Pour ne pas perdre une quinzaine, vérifiez la date à laquelle la banque crédite le livret, surtout avant un week-end.`,
    ],
    ldds: [
      `Le livret de développement durable et solidaire (LDDS) est un compte d’épargne réglementé garanti par l’État. Il vous permet de garder de l’argent disponible sans avoir à remplir votre Livret A au préalable.`,
      `🔎 Êtes-vous éligible ?`,
      `Pour l’ouvrir en banque, vous devez avoir votre domicile fiscal en France et ne plus être à la charge de vos parents, même si vous êtes majeur. Chacun des deux membres d’un couple marié ou pacsé imposé ensemble peut en détenir un.`,
      `Les versements sont libres jusqu’au plafond de ${n('lddsCeiling')} €. Le taux suit celui du Livret A. Les intérêts sont calculés par quinzaine et exonérés d’impôt et de prélèvements sociaux.`,
      `💰 Combien rapporte un livret plein ?`,
      `En restant au plafond pendant un an au taux constant de ${n('lddsRate')} %, vous toucheriez ${money((R.lddsCeiling * R.lddsRate) / 100)} € nets. Les intérêts peuvent s’ajouter au-delà du plafond.`,
      `Avec les ${n('livretCeiling')} € du Livret A, cela vous donne ${number(R.lddsCeiling + R.livretCeiling)} € de capacité de dépôt. Pour une dépense urgente, pensez aussi au délai de virement vers votre compte courant.`,
    ],
    'pee-perco': [
      `L’épargne salariale regroupe les dispositifs qui permettent de mettre de l’argent de côté avec votre entreprise. Vous pouvez notamment placer une prime liée aux résultats (intéressement) ou une part des bénéfices (participation).`,
      `📅 Quand pourrez-vous utiliser cet argent ?`,
      `Le plan d’épargne entreprise (PEE) bloque en principe chaque versement pendant cinq ans. Le plan d’épargne retraite collectif et l’ancien plan d’épargne pour la retraite collectif (Perco) visent la retraite. Les cas de déblocage anticipé diffèrent selon le plan.`,
      `💰 Combien votre employeur peut-il ajouter ?`,
      `Votre employeur peut compléter vos versements. C’est l’abondement. Imaginons qu’il double les 500 premiers euros versés chaque année. Vous versez 600 €, il ajoute 500 €, soit 1 100 € avant prélèvements.`,
      `Sur le PEE, la limite ordinaire de ce complément est de ${n('peeMultiplier')} fois votre versement et ${n('peeCeiling')} € par an, hors cas particuliers. Le règlement peut prévoir moins.`,
      `Sur le PEE, les gains réinvestis sont en principe exonérés d’impôt sur le revenu mais restent soumis aux prélèvements sociaux.`,
      `Avant de verser davantage, regardez aussi les frais et les risques des fonds proposés. Investir en actions de votre employeur lie votre salaire et votre épargne au même risque.`,
    ],
    dividende: [
      `Un dividende est une somme qu’une entreprise décide de distribuer à ses actionnaires. Il peut vous procurer un revenu sans vendre vos actions, mais son versement peut s’arrêter.`,
      `💰 Acheter juste avant le versement donne-t-il un gain facile ?`,
      `Le jour où l’action perd le droit au prochain paiement, son prix théorique diminue du montant distribué. C’est le détachement.`,
      `Pour une action à 50 € qui détache 2 €, le cours théorique passe à 48 €. Vous détenez alors 48 € de titres et un droit à 2 € bruts. Le marché continue évidemment de bouger.`,
      `Sur un compte-titres ordinaire, pour un résident fiscal français, le forfait général de ${n('dividendTotal')} % peut laisser ${money(2 * (1 - R.dividendTotal / 100))} € nets sur ces 2 €, hors retenue étrangère et option pour le barème. Pour mesurer votre gain, additionnez le revenu net et la variation du cours.`,
    ],
    'rendement-locatif': [
      `Le rendement locatif rapporte les loyers annuels au coût du bien. Vous pouvez ainsi comparer deux appartements de prix différents en utilisant les mêmes postes de dépenses.`,
      `🏠 Quels coûts avez-vous inclus ?`,
      `À 500 € par mois, un appartement acheté 100 000 € affiche 6 % de rendement brut.`,
      `Le rendement locatif brut rapporte ici les 6 000 € de loyers annuels au seul prix d’achat. Avec 20 000 € de frais et de travaux, vous engagez 120 000 €. Les mêmes loyers ne représentent plus que 5 %.`,
      `Retirez encore 1 200 € de charges non récupérables par an et il reste 4 % avant crédit et impôt, si le logement reste loué.`,
      `🧾 Et pour vos impôts ?`,
      `En location nue, le micro-foncier prévoit sous conditions un abattement de ${n('rentAllowance')} % jusqu’à ${n('rentCeiling')} € de revenus bruts fonciers annuels. Les prélèvements sociaux au taux général de ${n('rentSocial')} % portent sur le revenu imposable. Vos dépenses réelles peuvent dépasser le forfait.`,
    ],
    lmnp: [
      `Le loueur en meublé non professionnel (LMNP) est un propriétaire qui loue un logement équipé sans remplir les conditions fiscales de la location professionnelle. Ce statut détermine comment déclarer les loyers et calculer la part imposable.`,
      `Le logement doit comporter les équipements obligatoires, jusqu’aux ustensiles de cuisine. Vos recettes relèvent des bénéfices industriels et commerciaux (BIC). Deux modes de calcul sont possibles selon votre situation.`,
      `🧾 Forfait ou dépenses réelles ?`,
      `Pour une location longue durée éligible au micro-BIC, le seuil de recettes de référence pour ${n('lmnpRevenueYear')} est de ${n('lmnpCeiling')} €. Avec ${n('lmnpAllowance')} % d’abattement, 10 000 € de recettes donnent ${number(10000 - 100 * R.lmnpAllowance)} € de base imposable.`,
      `Au régime réel, vous déduisez les charges admises. Vous pouvez aussi répartir le coût de certains biens sur plusieurs années. Cet amortissement ne peut pas créer de déficit. Pour les ventes depuis le 15 février 2025, les amortissements déduits augmentent en principe la plus-value imposable, sauf exceptions. Faites aussi le calcul à la revente.`,
    ],
    'flat-tax': [
      `La flat tax, ou prélèvement forfaitaire unique (PFU), est un mode d’imposition de nombreux revenus et gains de placement en France. Elle vous permet d’estimer ce qui vous reste après impôt sur le revenu et prélèvements sociaux.`,
      `🧾 Que reste-t-il sur 1 000 € de gain ?`,
      `Vous résidez fiscalement en France et vendez des actions sur un compte-titres ordinaire. Après prise en compte des pertes déductibles, vous avez 1 000 € de gain imposable.`,
      `L’impôt sur le revenu de ${n('ctoIncome')} % représente ${money(10 * R.ctoIncome)} €. Les prélèvements sociaux de ${n('ctoSocial')} % prennent ${money(10 * R.ctoSocial)} €. Au total, ${n('ctoTotal')} % du gain partent, soit ${money(10 * R.ctoTotal)} €. Il vous reste ${money(1000 - 10 * R.ctoTotal)} €.`,
      `Vous envisagez le barème progressif ? Simulez l’année entière. Ce choix s’applique globalement aux revenus et gains concernés, y compris les dividendes, même si une seule vente vous a donné l’idée de changer.`,
    ],
    'abattement-pea': [
      `Le plan d’épargne en actions (PEA) est un compte qui permet d’investir dans des actions et des fonds éligibles. Après cinq ans, vous pouvez en retirer de l’argent sans payer en principe d’impôt sur le revenu sur les gains.`,
      `📅 Votre plan a six ans. Le versement effectué hier doit-il attendre cinq ans à son tour ?`,
      `Non, l’ancienneté du plan court depuis le premier versement. Vous bénéficiez d’une exonération d’impôt sur le revenu, pas d’un abattement annuel à répartir.`,
      `Sur 15 000 € dont 5 000 € de gains, un retrait total laisse ${money(15000 - 50 * R.peaSocial)} € si tous les gains supportent ${n('peaSocial')} % de prélèvements sociaux, soit ${money(50 * R.peaSocial)} €. Des taux historiques restent possibles.`,
      `Si vous retirez seulement une partie, vous conservez l’ancienneté du plan. Le retrait ne recrée pas de capacité de versement sous le plafond.`,
    ],
    'prelevements-sociaux': [
      `Les prélèvements sociaux sont des contributions qui financent notamment la protection sociale et s’appliquent à de nombreux revenus de placement. Pour prévoir ce qu’il vous reste sur un gain, vous devez identifier le taux applicable à votre placement.`,
      `🧮 Même gain, même facture ?`,
      `Prenons un résident fiscal français qui réalise 5 000 € de gain en vendant ses actions et retire aussi 5 000 € de gains d’une assurance-vie.`,
      `Sur une plus-value de compte-titres au taux général de ${n('ctoSocial')} %, vous payez ${money(50 * R.ctoSocial)} €. Sur des gains d’assurance-vie ordinaire soumis à ${n('avSocial')} %, cela représente ${money(50 * R.avSocial)} €.`,
      `Sur un fonds en euros, une partie peut déjà avoir été prélevée au fil des années. Vérifiez ce point avant d’estimer le coût d’un rachat. L’impôt sur le revenu se calcule séparément.`,
    ],
    'plus-value-immobiliere': [
      `La plus-value immobilière est le gain que vous réalisez en revendant un bien plus cher qu’il ne vous a coûté. La calculer vous aide à estimer ce qui restera du prix de vente après impôts en France.`,
      `🏠 Quel logement vendez-vous ?`,
      `La vente de votre résidence principale est en principe exonérée. Pour un logement secondaire, la plus-value immobilière se calcule à partir des prix de vente et d’acquisition corrigés, notamment de certains frais et travaux.`,
      `Sur 20 000 € imposables en totalité, vous payez ${n('propertyIncome')} % d’impôt et ${n('propertySocial')} % de prélèvements sociaux, soit ${number(200 * (R.propertyIncome + R.propertySocial))} € au total.`,
      `La durée de détention réduit les deux bases à des rythmes différents. Dans le régime général, l’exonération est complète après ${n('propertyIncomeYears')} ans pour l’impôt et ${n('propertySocialYears')} ans pour les prélèvements sociaux.`,
    ],
  }
  for (const [id, paragraphs] of Object.entries(posts)) {
    if (/NaN|undefined|⛔|∞/.test(paragraphs.join(' '))) posts[id] = []
  }
  return posts
}

export const FICHE_LEXIQUE_EDITORIAL = publications()
