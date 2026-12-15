import articles from './ficheLexiqueArticles.json' with { type: 'json' }
import { currentSavingsObservation } from '../../../data/economic-data.js'
import { REGULATORY, regulatoryMoney as money } from '../../../data/regulatory-data.js'

const number = (value) =>
  value.toLocaleString('fr-FR', { maximumFractionDigits: 2 }).replaceAll('\u202f', ' ')

// Une ligne par paragraphe. Aucun intertitre ou pied de page automatique.
export function publications(values = REGULATORY, savings = currentSavingsObservation()) {
  // Une échéance explicite exclut l’observation dès le jour indiqué.
  const today = new Date().toISOString().slice(0, 10)
  const expired = savings?.expiresAt && savings.expiresAt <= today
  const R = { ...values, livretRate: expired ? undefined : savings?.rate }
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
      `Avant cinq ans, un retrait entraîne en principe la clôture, sauf exceptions. Sur les gains, le forfait atteint ${n('peaTotal')} % dont ${n('peaIncome')} % d’impôt et ${n('peaSocial')} % de prélèvements sociaux. Vous pouvez choisir le barème progressif pour l’ensemble des revenus et gains concernés.`,
      `Après cinq ans, un retrait partiel laisse le plan ouvert.`,
      `Prenons un retrait total qui le clôture. Sur 15 000 € dont 10 000 € versés, seuls les 5 000 € de gains supportent encore les prélèvements sociaux. À ${n('peaSocial')} %, cela fait ${money(50 * R.peaSocial)} €, soit ${money(15000 - 50 * R.peaSocial)} € nets. Certains gains anciens conservent leurs taux historiques.`,
      `✅ Les avantages`,
      `Vous pouvez changer de titres sans retirer votre argent.\nAprès cinq ans, les gains sont en principe exonérés d’impôt sur le revenu.`,
      `❌ Les inconvénients`,
      `Le choix des titres est limité.\nVous pouvez perdre une partie de votre épargne.\nUn retrait trop tôt peut fermer le plan.`,
      `Avant de passer un ordre, vérifiez la mention « éligible au PEA » et le montant des frais.`,
    ],
    cto: [
      `Le compte-titres ordinaire (CTO) est un compte où sont inscrits vos placements en Bourse. Il vous permet d’investir sans plafond légal de versement, par exemple dans des actions étrangères, des obligations ou des fonds.`,
      `Vous l’ouvrez chez un courtier ou dans une banque. Un compte en espèces sert à payer vos achats et à recevoir l’argent de vos ventes.`,
      `🧾 Quand devez-vous déclarer un gain ?`,
      `Vous achetez pour 1 000 € et revendez pour 1 300 €. Même si vous réinvestissez aussitôt, les 300 € de gain sont réalisés. Sans pertes à compenser, le forfait de ${n('ctoTotal')} % représente ${money(3 * R.ctoTotal)} €. Il vous reste ${money(1300 - 3 * R.ctoTotal)} € nets, hors frais.`,
      `Une hausse du cours seule ne déclenche pas cet impôt. Pour un résident fiscal français, le forfait comprend ${n('ctoIncome')} % d’impôt sur le revenu et ${n('ctoSocial')} % de prélèvements sociaux.`,
      `Les dividendes, revenus versés par les entreprises, sont en principe taxés à ${n('dividendTotal')} % dès leur perception. L’option pour le barème progressif est globale.`,
      `✅ Les avantages`,
      `Un large choix de placements\nLa possibilité de retirer les espèces disponibles à tout moment`,
      `❌ Les inconvénients`,
      `Des pertes possibles sur les titres\nDes frais possibles à chaque achat ou vente, pour la garde des titres ou la conversion des devises\nUne imposition possible même si vous réinvestissez vos gains`,
      `Pour votre déclaration, repérez les ventes et les revenus encaissés, même si vous n’avez rien viré vers votre banque.`,
    ],
    'assurance-vie': [
      `📚 L’assurance-vie expliquée simplement`,
      `L’assurance-vie est souvent associée à la succession. Pourtant, elle permet aussi de faire fructifier son épargne, de financer ses projets ou encore de préparer sa retraite.`,
      `Voici tout ce qu’il faut savoir avant d’en ouvrir une 👇`,
      `🔎 Qu’est-ce qu’une assurance-vie ?`,
      `C’est une enveloppe d’épargne souscrite auprès d’un assureur, dans laquelle vous pouvez effectuer des versements ponctuels ou programmés.`,
      `Vous pouvez détenir plusieurs contrats, sans plafond légal de versement.`,
      `📊 Dans quoi peut-on investir ?`,
      `Sur un contrat multisupport, deux grandes catégories de supports sont disponibles.`,
      `🛡️ Les fonds en euros`,
      `Le capital est garanti en tout ou partie selon les conditions du contrat. Sur un fonds en euros classique, les intérêts crédités sont définitivement acquis.\nEn revanche, le rendement peut varier chaque année.`,
      `📈 Les unités de compte`,
      `ETF (fonds cotés en Bourse)\nActions\nFonds obligataires\nSCPI (sociétés civiles de placement immobilier)\nFonds d’investissement`,
      `Les supports disponibles dépendent du contrat. Leur valeur fluctue et votre capital peut subir des pertes.`,
      `💰 Comment ça fonctionne concrètement ?`,
      `Imaginons que vous versiez 10 000 € sur votre assurance-vie.`,
      `5 000 € sur un fonds en euros\n3 000 € sur un ETF MSCI World\n2 000 € sur des SCPI`,
      `Vous pouvez ensuite modifier cette répartition en effectuant des arbitrages entre les différents supports.`,
      `🔓 Votre argent est-il bloqué pendant 8 ans ?`,
      `Non, c’est une idée reçue.\nVous pouvez demander un retrait partiel ou total dès les premières années du contrat.`,
      `Les 8 ans correspondent à un avantage fiscal.`,
      `🏛️ Quelle fiscalité ?`,
      `Seule la part de gains comprise dans vos retraits peut être imposée.`,
      `Après 8 ans, vous bénéficiez d’un abattement annuel sur ces gains pour le calcul de l’impôt sur le revenu. Il s’apprécie tous contrats confondus.`,
      `${n('avSingleAllowance')} € pour une personne seule\n${n('avCoupleAllowance')} € pour un couple marié ou pacsé imposé ensemble`,
      `Les prélèvements sociaux restent applicables.`,
      `👨‍👩‍👧 Et en cas de décès ?`,
      `Vous pouvez désigner les bénéficiaires qui recevront le capital de votre contrat, avec un cadre fiscal spécifique qui dépend notamment de votre âge au moment des versements.`,
      `✅ Les avantages`,
      `Diversification des placements\nAbsence de plafond de versement\nÉpargne accessible\nFiscalité avantageuse après 8 ans\nPossibilités de transmission`,
      `❌ Les inconvénients`,
      `Frais de gestion annuels\nÉventuels frais de versement et d’arbitrage\nRisque de perte en capital sur les unités de compte\nChoix de supports parfois limité`,
      `Avant d’ouvrir une assurance-vie, prenez le temps de comparer les frais, les fonds en euros et les supports disponibles.`,
      `Deux contrats d’assurance-vie peuvent être très différents, même lorsqu’ils sont proposés par le même assureur.`,
    ],
    per: [
      `Le plan d’épargne retraite (PER) est un produit d’épargne de long terme destiné à compléter vos revenus à la retraite. Vous épargnez pendant votre vie active pour disposer d’un complément le moment venu.`,
      `💰 Où vont vos versements ?`,
      `Tout adulte peut ouvrir un plan individuel auprès d’un assureur ou d’un établissement financier. Vos versements volontaires sont libres, sans plafond légal. Selon le plan, vos économies sont investies par exemple dans des fonds d’actions ou d’obligations. Les frais et les pertes éventuelles sur les placements réduisent ce que vous récupérerez.`,
      `🔓 Pouvez-vous récupérer votre argent plus tôt ?`,
      `L’argent est en principe bloqué jusqu’à la retraite. Certains accidents de la vie ou l’achat de votre résidence principale permettent de débloquer ces versements plus tôt.`,
      `🏛️ Combien pouvez-vous économiser sur vos impôts ?`,
      `Si vous déduisez intégralement 1 000 € de votre revenu dans une tranche à 30 %, vous économisez 300 € d’impôt cette année. La déduction dépend notamment de votre âge et de votre plafond disponible.`,
      `Pour un salarié, le calcul du plafond ${n('perDeductionYear')} part de ${n('perDeductionRate')} % des revenus professionnels de ${n('perRevenueYear')}, entre ${n('perMinimum')} € et ${n('perMaximum')} € avant ajustements. Vérifiez le disponible sur votre avis d’impôt.`,
      `🔓 Comment récupérer votre épargne à la retraite ?`,
      `Pour vos versements volontaires, vous pouvez généralement choisir entre trois possibilités.`,
      `Récupérer votre capital en une ou plusieurs fois\nRecevoir une rente, une somme versée régulièrement à vie\nCombiner les deux`,
      `Si vous avez déjà choisi la rente de façon irrévocable, vous ne pourrez plus revenir sur ce choix.`,
      `Si vous récupérez votre capital, les versements que vous avez déduits sont soumis au barème de l’impôt sur le revenu, sans prélèvements sociaux sur ces versements. Pour les gains à partir de ${n('perTaxYear')}, le forfait est de ${n('perTotal')} %, sauf option globale pour le barème.`,
      `Vous pouvez renoncer à déduire à l’entrée. Le capital correspondant échappe alors à l’impôt à la sortie, mais les gains restent imposables. Comparez votre tranche actuelle à celle que vous anticipez à la retraite.`,
      `✅ Les avantages`,
      `Une déduction fiscale possible dès le versement\nPlusieurs façons de récupérer votre épargne à la retraite`,
      `❌ Les inconvénients`,
      `Une épargne généralement bloquée\nDes frais et un risque de perte selon les placements\nDes versements déduits qui seront imposés à la sortie en capital`,
      `Si vous devez changer de voiture dans deux ans, quelle somme vous restera-t-il disponible en dehors du plan ?`,
    ],
    'livret-a': [
      `Le Livret A est un compte d’épargne réglementé et garanti par l’État. Vous pouvez y garder une réserve disponible pour une facture imprévue.`,
      `🏦 Qui peut en ouvrir un ?`,
      `Chaque personne, même mineure, peut ouvrir un seul Livret A auprès d’une banque. Les opérations courantes sont gratuites. Pour un particulier, les dépôts s’arrêtent quand le solde atteint ${n('livretCeiling')} €. Les intérêts peuvent le porter au-delà.`,
      `📅 Quand commencez-vous à toucher des intérêts ?`,
      `Un dépôt crédité le 15 compte dès le 16. Pour un dépôt crédité le 16, il faut attendre le premier jour du mois suivant.`,
      `À ${n('livretRate')} %, si le taux restait identique sur 24 quinzaines, 10 000 € rapporteraient ${money(100 * R.livretRate)} € nets d’impôt et de prélèvements sociaux.`,
      `✅ Les avantages`,
      `Vous pouvez retirer votre argent en cas de besoin.\nLes intérêts vous reviennent en totalité.`,
      `❌ Les inconvénients`,
      `Les versements sont plafonnés.\nSi les prix augmentent plus vite que le taux du livret, votre épargne perd du pouvoir d’achat.`,
      `Avant un versement, vérifiez la date à laquelle la banque crédite le livret, surtout avant un week-end.`,
    ],
    ldds: [
      `Le livret de développement durable et solidaire (LDDS) est un compte d’épargne réglementé garanti par l’État. Il vous permet de garder de l’argent disponible sans avoir à remplir votre Livret A au préalable.`,
      `🔎 Êtes-vous éligible ?`,
      `Pour l’ouvrir en banque, vous devez avoir votre domicile fiscal en France et ne plus être à la charge de vos parents, même si vous êtes majeur. Chacun des deux membres d’un couple marié ou pacsé imposé ensemble peut en détenir un.`,
      `Les versements sont libres jusqu’au plafond de ${n('lddsCeiling')} €. Le taux suit celui du Livret A. Les intérêts sont calculés par quinzaine et exonérés d’impôt et de prélèvements sociaux.`,
      `💰 Combien rapporte un livret plein ?`,
      `Si le solde restait au plafond pendant un an au taux constant de ${n('lddsRate')} %, vous toucheriez ${money((R.lddsCeiling * R.lddsRate) / 100)} € nets. Les intérêts peuvent s’ajouter au-delà du plafond.`,
      `Avec les ${n('livretCeiling')} € du Livret A, cela vous donne ${number(R.lddsCeiling + R.livretCeiling)} € de capacité de dépôt. Pour une dépense urgente, pensez aussi au délai de virement vers votre compte courant.`,
    ],
    'pee-perco': [
      `L’épargne salariale regroupe les dispositifs qui permettent de mettre de l’argent de côté avec votre entreprise. Vous pouvez notamment placer une prime liée aux résultats (intéressement) ou une part des bénéfices (participation).`,
      `📅 Quand pourrez-vous utiliser cet argent ?`,
      `Sur le plan d’épargne entreprise (PEE), chaque versement est en principe bloqué pendant cinq ans. Le plan d’épargne retraite collectif et l’ancien plan d’épargne pour la retraite collectif (Perco) visent la retraite. Les cas de déblocage anticipé diffèrent selon le plan.`,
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
      `Avec le temps, la part du gain soumise à chaque prélèvement diminue à un rythme différent. Dans le régime général, l’exonération est complète après ${n('propertyIncomeYears')} ans pour l’impôt et ${n('propertySocialYears')} ans pour les prélèvements sociaux.`,
    ],
  }
  for (const [id, paragraphs] of Object.entries(posts)) {
    if (/NaN|undefined|⛔|∞/.test(paragraphs.join(' '))) posts[id] = []
  }
  return posts
}

export const FICHE_LEXIQUE_EDITORIAL = publications()
