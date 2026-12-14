import { currentSavingsObservation } from '../../../data/economic-data.js'
import { REGULATORY, regulatoryMoney as money } from '../../../data/regulatory-data.js'

const number = (value) =>
  value.toLocaleString('fr-FR', { maximumFractionDigits: 2 }).replaceAll('\u202f', ' ')

// Une ligne par paragraphe. Aucun intertitre ou pied de page automatique.
export function publications(values = REGULATORY, savings = currentSavingsObservation()) {
  const R = { ...values, livretRate: savings?.rate }
  const n = (key) =>
    Number.isFinite(R[key]) ? (key.endsWith('Year') ? String(R[key]) : number(R[key])) : '⛔'
  const posts = {
    pea: [
      `Vous vendez toutes vos actions et gardez les espèces sur votre PEA. Le compteur des cinq ans continue de tourner.`,
      `Le plan d’épargne en actions accueille des titres éligibles, dont certains ETF mondiaux. Une vente à l’intérieur du plan ne constitue pas un retrait. C’est le premier versement qui lance le délai fiscal.`,
      `Vous pouvez verser ${n('peaCeiling')} € sur un PEA classique. Si vous avez aussi un PEA-PME, les deux plafonds ne s’additionnent pas. Le total est limité à ${n('peaCombinedCeiling')} €. Les gains peuvent porter le solde au-delà.`,
      `Avant cinq ans, un retrait entraîne en principe la clôture, sauf exceptions. Sur les gains, le forfait atteint ${n('peaTotal')} % dont ${n('peaIncome')} % d’impôt et ${n('peaSocial')} % de prélèvements sociaux. Vous pouvez opter globalement pour le barème.`,
      `Après cinq ans, un retrait partiel laisse le plan ouvert. Prenons un retrait total qui le clôture. Sur 15 000 € dont 10 000 € versés, seuls les 5 000 € de gains supportent encore les prélèvements sociaux. À ${n('peaSocial')} %, cela fait ${money(50 * R.peaSocial)} €, soit ${money(15000 - 50 * R.peaSocial)} € nets. Certains gains anciens conservent leurs taux historiques.`,
    ],
    cto: [
      `« Je n’ai rien viré sur mon compte bancaire. Pourquoi cette plus-value figure-t-elle sur ma déclaration ? »`,
      `Sur un compte-titres ordinaire (CTO), la vente suffit. Vous pouvez y acheter des actions étrangères ou des obligations sans plafond de versement, selon l’offre de votre courtier.`,
      `Vous achetez pour 1 000 € et revendez pour 1 300 €. Même si vous réinvestissez aussitôt, les 300 € de gain sont réalisés. Sans pertes à compenser, le forfait de ${n('ctoTotal')} % représente ${money(3 * R.ctoTotal)} €. Il vous reste ${money(1300 - 3 * R.ctoTotal)} € nets, hors frais.`,
      `Une simple hausse du cours ne déclenche pas cet impôt. Ce forfait comprend ${n('ctoIncome')} % d’impôt et ${n('ctoSocial')} % de prélèvements sociaux. Les dividendes, eux, sont imposables dès leur perception, en principe à ${n('dividendTotal')} %. L’option pour le barème est globale.`,
    ],
    'assurance-vie': [
      `Retirer 3 000 € de votre assurance-vie peut ne mobiliser que 500 € de votre abattement fiscal.`,
      `Dans ce contrat, vous placez votre épargne sur un fonds en euros ou des unités de compte. Vous pouvez demander un retrait, appelé rachat, avant les huit ans du contrat.`,
      `Vous avez versé 10 000 € et le contrat vaut 12 000 €. Un sixième correspond à des gains. Votre premier rachat de 3 000 € comprend donc 500 € de gains et 2 500 € de capital.`,
      `Après huit ans, les gains retirés bénéficient chaque année d’un abattement de ${n('avSingleAllowance')} € pour une personne seule ou ${n('avCoupleAllowance')} € pour un couple marié ou pacsé imposé ensemble. Il est partagé entre vos contrats.`,
      `Pour les primes versées depuis le 27 septembre 2017, le taux forfaitaire d’impôt passe de ${n('avBeforeEightIncome')} % avant huit ans à ${n('avLowerIncome')} % après huit ans sur la fraction éligible, puis ${n('avHigherIncome')} % sur le surplus. Le seuil de ${n('avPremiumThreshold')} € de primes non remboursées s’apprécie tous contrats confondus. Les anciennes primes suivent d’autres règles.`,
      `Même si l’abattement couvre vos 500 €, les prélèvements sociaux restent dus en principe à ${n('avSocial')} %, déduction faite de ceux déjà prélevés.`,
    ],
    per: [
      `Vous bloquez 1 000 € jusqu’à la retraite pour économiser 300 € d’impôt cette année. Et à la sortie ?`,
      `Le plan d’épargne retraite (PER) permet de déduire vos versements volontaires. Si les 1 000 € sont entièrement déductibles dans la tranche à 30 %, vous économisez 300 €.`,
      `Pour un salarié, le calcul du plafond ${n('perDeductionYear')} part de ${n('perDeductionRate')} % des revenus professionnels de ${n('perRevenueYear')}, entre ${n('perMinimum')} € et ${n('perMaximum')} € avant ajustements. Vérifiez le disponible sur votre avis d’impôt.`,
      `À la sortie en capital, les sommes déduites passent au barème, sans prélèvements sociaux sur le principal. Pour les gains à partir de ${n('perTaxYear')}, le forfait est de ${n('perTotal')} %, sauf option globale pour le barème.`,
      `Vous pouvez renoncer à déduire à l’entrée. Le capital correspondant échappe alors à l’impôt à la sortie. Comparez vos tranches d’imposition et gardez à l’esprit les cas de déblocage anticipé, dont l’achat de votre résidence principale pour ces versements.`,
    ],
    'livret-a': [
      `📅 Un virement crédité le 16 au lieu du 15 peut vous coûter une quinzaine d’intérêts.`,
      `Sur le Livret A, votre épargne reste disponible et garantie. Un dépôt crédité le 15 commence à produire des intérêts le 16. Pour un dépôt crédité le 16, il faut attendre le premier jour du mois suivant.`,
      `À ${n('livretRate')} %, si le taux restait identique sur 24 quinzaines, 10 000 € rapporteraient ${money(100 * R.livretRate)} € nets d’impôt et de prélèvements sociaux.`,
      `Les intérêts capitalisés peuvent faire dépasser le plafond de ${n('livretCeiling')} €. Inutile de retirer le surplus pour revenir sous ce seuil.`,
    ],
    ldds: [
      `Faut-il remplir votre Livret A avant d’ouvrir un LDDS ? Si vous êtes éligible aux deux, vous pouvez commencer par le second.`,
      `Le livret de développement durable et solidaire est un livret réglementé et disponible. Son taux suit celui du Livret A. Les intérêts sont calculés par quinzaine et exonérés d’impôt et de prélèvements sociaux.`,
      `Avec ${n('lddsCeiling')} € au plafond pendant un an au taux constant de ${n('lddsRate')} %, vous toucheriez ${money((R.lddsCeiling * R.lddsRate) / 100)} € nets. Les intérêts peuvent s’ajouter au-delà du plafond.`,
      `Avec les ${n('livretCeiling')} € du Livret A, cela vous donne ${number(R.lddsCeiling + R.livretCeiling)} € de capacité de dépôt. Pour une dépense urgente, pensez aussi au délai de virement vers votre compte courant.`,
    ],
    'pee-perco': [
      `Votre entreprise double les 500 premiers euros versés sur votre plan. Que rapporte le 501ᵉ euro ?`,
      `Dans cet exemple, il n’obtient aucun complément. L’abondement est la somme ajoutée par l’employeur à votre épargne salariale selon un barème propre à l’entreprise.`,
      `Sur un plan d’épargne entreprise (PEE), la limite ordinaire est de ${n('peeMultiplier')} fois votre versement et ${n('peeCeiling')} € par an, hors cas particuliers. L’argent est en principe bloqué cinq ans, contre un horizon retraite sur un ancien Perco, sauf déblocage anticipé.`,
      `Avant de verser davantage, regardez aussi les fonds proposés. Investir en actions de votre employeur lie votre salaire et votre épargne au même risque.`,
    ],
    etf: [
      `À 10 h, vous pouvez acheter une part de fonds comme une action. À quel prix exactement ?`,
      `Un ETF est un fonds coté en Bourse. Beaucoup suivent un indice. Le prix que vous payez dépend des ordres en face, même si le portefeuille du fonds vaut un peu moins.`,
      `Pour une part dont la valeur estimée est de 100 €, une offre à 100,40 € représente une prime de 0,4 %. Sur 50 parts, cela fait 20 € avant courtage.`,
      `Un ordre limité vous permet de fixer un prix maximal. Si personne ne vend à ce prix, vous risquez de repartir sans vos parts.`,
    ],
    action: [
      `Votre entreprise préférée vient de doubler ses ventes. Votre action peut pourtant baisser.`,
      `Une action représente une fraction du capital. Vous participez aux résultats après paiement des charges et des créanciers, avec un éventuel dividende et souvent un droit de vote.`,
      `Imaginez une société qui passe de 1 à 2 millions d’euros de ventes, mais dont les dépenses grimpent de 900 000 € à 2,1 millions. Son bénéfice de 100 000 € devient une perte du même montant.`,
      `Et même des bénéfices en hausse peuvent décevoir si le prix payé supposait mieux. Quelles attentes le cours intègre-t-il déjà ?`,
    ],
    obligation: [
      `Vous prêtez 1 000 € à une entreprise. Un an plus tard, personne ne veut vous racheter cette créance au même prix.`,
      `Votre obligation verse un coupon fixe de 20 € par an. Des emprunts comparables tout neufs offrent désormais 40 € pour 1 000 €. Pour attirer un acheteur, il faudra sans doute baisser votre prix.`,
      `Plus l’échéance est lointaine, plus cet écart de coupons pèse en général. Si vous attendez le remboursement au pair, vous récupérez les 1 000 € prévus à condition que l’émetteur honore sa dette.`,
    ],
    fcp: [
      `Vous donnez un ordre à midi sans connaître le prix que vous paierez. C’est courant pour un fonds commun de placement (FCP).`,
      `Vous détenez des parts d’un portefeuille collectif géré pour les porteurs. Avec 2 millions d’euros d’actif net pour 100 000 parts, sa valeur liquidative est de 20 €.`,
      `Encore faut-il savoir quelle valorisation s’appliquera. Si le fonds centralise les ordres à 11 h, votre souscription de midi peut passer sur la prochaine valeur calculée. Votre intermédiaire peut même fixer une heure limite plus tôt.`,
    ],
    scpi: [
      `🏢 Un locataire quitte les bureaux. Qui paie les mois de travaux avant l’arrivée du suivant ?`,
      `En achetant des parts de société civile de placement immobilier (SCPI), vous mutualisez les loyers et les dépenses de plusieurs immeubles. La société de gestion s’occupe des locations.`,
      `Sur dix locaux au loyer identique, un local vide six mois représente déjà 5 % du loyer annuel potentiel en moins, avant travaux. Les réserves peuvent amortir le choc sur la distribution.`,
      `Pour juger sa solidité, comparez les revenus réellement encaissés aux sommes versées. Et prévoyez du temps pour revendre vos parts.`,
    ],
    opci: [
      `Les immeubles n’ont pas été réévalués ce trimestre. Pourquoi votre placement immobilier a-t-il déjà perdu de la valeur ?`,
      `Un organisme de placement collectif immobilier (OPCI) grand public peut aussi détenir des titres financiers et des liquidités.`,
      `Si sa poche d’actions représente 20 % du fonds et recule de 15 %, elle enlève à elle seule 3 % à la valeur du portefeuille, tout le reste étant stable.`,
      `La poche liquide aide à régler les rachats. En période de retraits massifs, elle peut ne pas suffire pour vous rembourser rapidement.`,
    ],
    trackers: [
      `Deux trackers du même marché affichent des performances différentes. Avant de comparer leurs frais, regardez la fin du nom de leur indice.`,
      `Un tracker cherche à reproduire une référence. Selon la version, les dividendes sont exclus, réinvestis en totalité ou réinvestis après une retenue théorique.`,
      `Si les cours finissent l’année inchangés et qu’un dividende de 3 % est versé le dernier jour, la version hors dividendes affiche 0 %. Celle qui réinvestit le montant brut gagne 3 %.`,
      `Vérifiez aussi la devise et la période. Vous pourriez attribuer au gérant un écart qui vient entièrement du point de comparaison.`,
    ],
    dca: [
      `💰 En janvier, votre ETF vaut 100 €. En avril, il vaut toujours 100 €. Pourtant, vos 1 200 € investis depuis janvier valent désormais 1 600 €. Comment est-ce possible ?`,
      `Vous investissez 300 € chaque mois. C’est le principe du DCA, l’investissement régulier à montant fixe.`,
      `En janvier, à 100 €, vous achetez 3 parts. En février, à 75 €, vous en achetez 4. En mars, à 50 €, vous en obtenez 6. En avril, à 100 €, vous en ajoutez 3.`,
      `Vous avez donc 16 parts payées en moyenne 75 €. À 100 € la part, elles valent 1 600 €.`,
      `Et si le cours était resté à 50 € en avril ? Votre dernier achat vous aurait donné 6 parts, soit 19 au total. Elles ne vaudraient ensemble que 950 €.`,
      `Dans cet exemple fictif, hors frais et fiscalité, le rebond fait toute la différence. Si les cours montent dès janvier et que vous disposez déjà des 1 200 €, attendre pour investir peut vous coûter une partie de la hausse.`,
    ],
    'effet-levier': [
      `Deux séances, une hausse de 10 % puis une baisse de 10 %. Avec un levier quotidien de deux, combien perdez-vous ?`,
      `L’effet de levier amplifie votre exposition. Un ETF qui vise deux fois la variation du jour transforme ici 100 € en 120 €, puis en 96 €, hors frais et écarts de suivi.`,
      `L’indice finit à 99 pour un départ à 100. Vous perdez 4 % alors qu’il ne perd que 1 %.`,
      `Le fonds a bien atteint son objectif chaque jour. Le piège consiste à appliquer le multiplicateur à toute la période.`,
    ],
    diversification: [
      `🌍 Vous avez un ETF MSCI World, un S&P 500 et un Nasdaq-100. Combien de fois investissez-vous dans les mêmes entreprises ?`,
      `Prenez Apple et Nvidia. Toutes deux figurent parmi les principales positions du MSCI World, du Nasdaq-100 et de l’ETF SPY qui suit le S&P 500, dans les relevés de septembre et novembre 2026. Vous achetez donc trois fois une fraction des mêmes entreprises.`,
      `Pour mesurer le poids réel d’une société, imaginez trois fonds de même montant où elle pèse respectivement 3 %, 6 % et 9 %. Elle représente 6 % de votre portefeuille. Avec le premier fonds seul, ce serait 3 %.`,
      `La diversification consiste à répartir les sources de risque. Renforcer ces sociétés peut être volontaire. Si vous vouliez surtout moins dépendre d’elles, additionnez les expositions avant de choisir votre prochain ETF. Même des placements différents peuvent baisser ensemble.`,
    ],
    reequilibrage: [
      `Votre portefeuille de 10 000 € contient 7 000 € d’actions. Vous visiez 60 %. Combien faut-il vendre si vous comptez aussi verser 2 000 € ?`,
      `Rien, si les cours restent stables. Après votre versement, la cible sera de 7 200 € d’actions. Vous pouvez même en acheter pour 200 € et affecter les 1 800 € restants aux obligations.`,
      `Rééquilibrer consiste à revenir à la répartition choisie quand les marchés vous en éloignent. Utiliser vos nouveaux versements peut vous éviter des frais de vente et la réalisation d’une plus-value imposable.`,
    ],
    'dca-vs-lumpsum': [
      `Recevoir 12 000 € aujourd’hui pose une question différente de celle que vous vous posez en épargnant 1 000 € par mois sur votre salaire.`,
      `Dans le premier cas, vous pouvez tout placer immédiatement (lump sum) ou étaler les achats (DCA). Dans le second, les prochains salaires ne sont pas encore sur votre compte.`,
      `Supposons une hausse de 10 % juste après le premier achat. En investissant tout, vous gagnez 1 200 €. Avec une première tranche de 1 000 €, vous gagnez 100 €, hors frais et intérêts sur les liquidités.`,
      `Une chute de 10 % inverserait l’avantage. Si vous étalez les achats pour mieux dormir, sauriez-vous maintenir le prochain versement après cette chute ?`,
    ],
    'vente-a-decouvert': [
      `Vous vendez une action à 50 €. Votre gain maximal est de 50 €, mais votre perte peut dépasser 100 €.`,
      `Pour vendre à découvert, vous pouvez emprunter l’action et la vendre immédiatement. Vous devrez en rendre une, quel que soit son prix.`,
      `Si vous la rachetez à 30 €, vous gagnez 20 € avant frais. À 160 €, vous perdez 110 €. Le cours peut monter sans plafond théorique.`,
      `Entre-temps, les frais d’emprunt et les garanties demandées peuvent augmenter. Vous pourriez devoir solder la position avant même que votre scénario se réalise.`,
    ],
    dividende: [
      `Acheter la veille du détachement, encaisser le dividende, revendre aussitôt… Où est le gain ?`,
      `Le dividende distribue une partie des ressources de l’entreprise à ses actionnaires. Quand le droit au paiement se détache, la société vaut théoriquement d’autant moins.`,
      `Pour une action à 50 € qui détache 2 €, le cours théorique passe à 48 €. Vous détenez alors 48 € de titres et un droit à 2 € bruts. Le marché continue évidemment de bouger.`,
      `Sur un CTO français, le forfait général de ${n('dividendTotal')} % sur le dividende peut même laisser ${money(2 * (1 - R.dividendTotal / 100))} € nets sur ces 2 €, hors retenue étrangère et option pour le barème.`,
    ],
    'reinvestissement-dividendes': [
      `Vos 100 actions vous rapportent chacune 2 € de dividende. L’année suivante, le dividende par action reste identique et vous touchez pourtant 210 €.`,
      `Entre les deux paiements, vous avez utilisé les 200 € reçus pour racheter 5 actions à 40 €. Le réinvestissement des dividendes vous donne désormais droit au revenu de 105 actions.`,
      `Ce calcul suppose des distributions maintenues, hors fiscalité et courtage. Si vous payez 5 € de frais et que seules les actions entières sont accessibles, vous ne pourrez en acheter que 4. Que faites-vous du solde ?`,
    ],
    blockchain: [
      `Modifier une ancienne transaction Bitcoin changerait aussi l’empreinte du bloc qui la contient. Et le bloc suivant pointerait encore vers l’ancienne empreinte.`,
      `C’est le principe de la blockchain, un registre partagé où chaque bloc fait référence au précédent. Les ordinateurs du réseau vérifient que l’ensemble respecte les règles.`,
      `Sur Bitcoin, refaire cet historique suppose de refaire le travail de calcul puis de rattraper la chaîne concurrente. Voilà pourquoi, pour une somme importante, votre interlocuteur peut attendre plusieurs blocs avant de considérer le paiement comme acquis.`,
    ],
    stablecoin: [
      `Un stablecoin peut tenir parfaitement sa promesse en dollars et vous faire perdre de l’argent en euros.`,
      `Ce jeton vise une valeur de référence, par exemple un dollar. Si vos 1 000 jetons restent à un dollar mais que le dollar passe de 0,95 € à 0,85 €, leur valeur passe de 950 € à 850 €.`,
      `À ce risque de change s’ajoute celui de perdre l’ancrage lui-même. Quelles réserves soutiennent le jeton et qui peut réellement demander son remboursement à l’émetteur ?`,
    ],
    'cold-hot-wallet': [
      `🔑 Votre boîtier tombe à l’eau. Avez-vous perdu vos bitcoins ?`,
      `Un portefeuille crypto gère les clés qui permettent de signer les transactions. Les bitcoins restent inscrits sur le réseau. Un hot wallet conserve les clés dans un environnement connecté. Un cold wallet les garde hors ligne.`,
      `Avec une sauvegarde de récupération valide et les éventuels secrets complémentaires, vous pouvez retrouver l’accès sur un appareil compatible.`,
      `À l’inverse, si quelqu’un copie tous ces secrets, le boîtier resté dans votre coffre ne l’empêchera pas de transférer vos fonds.`,
    ],
    halving: [
      `Le lendemain d’un halving, les bitcoins que vous possédez sont toujours aussi nombreux.`,
      `Ce qui est divisé par deux sur Bitcoin, tous les 210 000 blocs, c’est la création de bitcoins versée au mineur qui produit un bloc valide.`,
      `En 2024, cette subvention est passée de 6,25 à 3,125 bitcoins par bloc. Avec 0,5 bitcoin de frais de transactions, le mineur aurait reçu 3,625 bitcoins après la réduction.`,
      `Les frais dépendent notamment du nombre de transactions en attente. La raréfaction des nouvelles unités ne permet donc pas de déduire le futur cours.`,
    ],
    'rendement-locatif': [
      `« 6 % de rendement » sur un appartement à 100 000 € loué 500 € par mois. Avez-vous compté les travaux ?`,
      `Le rendement locatif brut rapporte ici les 6 000 € de loyers annuels au seul prix d’achat. Avec 20 000 € de frais et de travaux, vous engagez 120 000 €. Les mêmes loyers ne représentent plus que 5 %.`,
      `Retirez encore 1 200 € de charges non récupérables par an et il reste 4 % avant crédit et impôt, si le logement reste loué.`,
      `En location nue, le micro-foncier prévoit sous conditions un abattement de ${n('rentAllowance')} % jusqu’à ${n('rentCeiling')} € de revenus bruts fonciers annuels. Les prélèvements sociaux au taux général de ${n('rentSocial')} % portent sur le revenu imposable. Vos dépenses réelles peuvent dépasser le forfait.`,
    ],
    'effet-levier-immo': [
      `🏠 Votre appartement perd 10 % de sa valeur. Votre apport, lui, vient de fondre de moitié.`,
      `Vous avez acheté 200 000 € avec 40 000 € d’apport et 160 000 € de crédit. Si vous revendez aussitôt à 180 000 €, il reste 20 000 € après remboursement, avant frais.`,
      `Le levier immobilier vient de là. Vous êtes exposé à la variation du prix du bien entier avec une fraction de sa valeur en fonds propres.`,
      `Une hausse à 220 000 € porterait votre part à 60 000 €. Sur la durée, intégrez aussi les loyers, les intérêts, les travaux et le capital déjà remboursé.`,
    ],
    lmnp: [
      `Un canapé et un lit suffisent-ils pour louer en meublé ? La liste obligatoire va jusqu’aux ustensiles de cuisine.`,
      `Si vous louez un logement équipé sans remplir les conditions du statut professionnel, vous relevez du LMNP, la location meublée non professionnelle. Les recettes relèvent des bénéfices industriels et commerciaux.`,
      `Pour une location longue durée éligible au micro-BIC, le seuil de recettes de référence pour ${n('lmnpRevenueYear')} est de ${n('lmnpCeiling')} €. Avec ${n('lmnpAllowance')} % d’abattement, 10 000 € de recettes donnent ${number(10000 - 100 * R.lmnpAllowance)} € de base imposable.`,
      `Au réel, vous déduisez les charges admises. L’amortissement ne peut pas créer de déficit. Pour les ventes depuis le 15 février 2025, les amortissements déduits augmentent en principe la plus-value imposable, sauf exceptions. Faites aussi le calcul à la revente.`,
    ],
    drawdown: [
      `📉 Votre portefeuille passe de 10 000 € à 5 000 €. Quelques mois plus tard, il reprend 50 %. Vous êtes encore à 2 500 € de votre point de départ.`,
      `La baisse a effacé la moitié de 10 000 €. Le rebond vous rend la moitié de 5 000 €, soit 2 500 €. Pour retrouver le sommet depuis le creux, il aurait fallu gagner 100 %.`,
      `Le drawdown mesure le recul par rapport au dernier record. À 7 500 €, il est de 25 %. Le drawdown maximal retient la pire baisse entre un sommet et le creux suivant sur la période observée. Ici, elle atteint 50 %.`,
      `Ces calculs supposent que vous n’avez rien ajouté ni retiré. Et rien ne garantit le retour au sommet. Combien de temps pourriez-vous attendre avant d’avoir besoin de cet argent ?`,
    ],
    volatilite: [
      `Un placement perd exactement 1 % par mois pendant un an. Sa volatilité mensuelle sur ces douze observations est nulle.`,
      `La volatilité mesure la dispersion des rendements autour de leur moyenne. Ici, chaque mois ressemble au précédent. Pourtant, vos 1 000 € deviennent environ 886 €.`,
      `À l’inverse, des mois à +2 % et à +8 % donnent de la volatilité même si vous gagnez à chaque fois. Pour apprécier le risque de perte, regardez aussi les baisses cumulées et leur durée.`,
    ],
    'ratio-sharpe': [
      `Deux fonds affichent 8 % de rendement moyen annuel. Pour obtenir ce résultat, l’un vous a fait vivre des variations deux fois plus fortes.`,
      `Avec un taux sans risque constant de 3 %, les deux dégagent 5 points de rendement supplémentaire. Le ratio de Sharpe rapporte cet excédent moyen à la volatilité des rendements excédentaires.`,
      `À 10 % de volatilité annuelle, vous obtenez 0,5. À 20 %, vous tombez à 0,25. Le premier fonds a mieux rémunéré chaque unité de volatilité sur cette période.`,
      `Reprenez les mêmes dates, la même devise et la même fréquence pour les deux calculs. Une perte rare peut passer inaperçue sur une fenêtre trop courte.`,
    ],
    ter: [
      `Vous ne trouverez probablement jamais de débit « frais de l’ETF » sur votre relevé de compte.`,
      `Le TER regroupe les frais courants du fonds, exprimés en pourcentage annuel de ses actifs. Ils réduisent progressivement la valeur de votre part.`,
      `Si votre ligne vaut en moyenne 10 000 € sur l’année, un TER fictif de 0,20 % représente environ 20 €. La performance publiée par le fonds en tient déjà compte. Les retrancher une seconde fois fausserait votre calcul.`,
      `Restent notamment le courtage et l’écart entre les prix d’achat et de vente. Pour de petits ordres fréquents, ils peuvent peser davantage.`,
    ],
    'capitalisation-boursiere': [
      `Une action à 5 € peut représenter une société dix fois plus grosse qu’une action à 500 €.`,
      `Multipliez le cours par le nombre d’actions en circulation. Avec un milliard de titres à 5 €, vous obtenez 5 milliards d’euros de capitalisation boursière. Avec un million à 500 €, seulement 500 millions.`,
      `Si la première société divise chaque action en cinq, le cours théorique tombe à 1 €. La valeur totale reste identique. Pour juger du prix payé, rapprochez-la par exemple des bénéfices de l’entreprise.`,
    ],
    'indice-boursier': [
      `Neuf actions sur dix finissent la séance dans le rouge. L’indice termine pourtant en hausse.`,
      `Un indice boursier résume l’évolution d’un ensemble de titres selon des règles de calcul. Dans notre exemple, une seule entreprise pèse 40 % et gagne 5 %. Elle apporte 2 points de hausse.`,
      `Les neuf autres, qui pèsent ensemble 60 %, perdent chacune 1 %. Elles coûtent 0,6 point. Bilan de la séance, +1,4 %.`,
      `À poids égaux, les mêmes titres auraient perdu 0,4 %. Avant d’acheter un fonds indiciel, regardez ce qui détermine le poids de chaque société.`,
    ],
    'rendement-vs-performance': [
      `Vous encaissez 600 € dans l’année et terminez tout de même avec 400 € de moins.`,
      `Votre placement de 10 000 € a versé ces revenus en fin d’année. Son rendement distribué sur votre prix d’achat atteint 6 %. Mais vos parts ne valent plus que 9 000 €.`,
      `La performance totale intègre aussi l’évolution de leur valeur. Avec les 600 € encaissés, vous avez 9 600 €, soit une perte de 4 % avant impôts et frais.`,
      `Quand vous comparez deux placements, vérifiez si les revenus sont déjà compris dans le chiffre affiché.`,
    ],
    inflation: [
      `🛒 Votre épargne gagne 3 %. Le panier qui coûtait 100 € en coûte désormais 105. Combien avez-vous perdu en pouvoir d’achat ?`,
      `Avec 103 €, vous achetez 103 ÷ 105 du panier initial. Votre rendement réel est donc proche de −1,9 %. Soustraire les deux taux donne une bonne approximation ici.`,
      `L’inflation mesure la hausse générale des prix. Le panier moyen peut être assez éloigné du vôtre, surtout si le logement ou les transports absorbent une grande partie de votre budget.`,
    ],
    'taux-interet': [
      `Emprunter 10 000 € à 4 % sur cinq ans vous coûtera-t-il 2 000 € d’intérêts ?`,
      `Oui si vous payez 400 € chaque année et rendez tout le capital à la fin, hors frais et assurance. Le taux d’intérêt annuel exprime le prix du crédit par rapport au capital restant dû.`,
      `Si vous rendez 2 000 € de capital à chaque fin d’année, les intérêts passent de 400 € à 320 €, puis 240 €, 160 € et 80 €. Vous payez 1 200 € au total.`,
      `À taux identique, le calendrier des remboursements change donc la facture, et l’effort demandé dès la première année.`,
    ],
    'taux-sans-risque': [
      `Pourquoi un gérant qui gagne 4 % serait-il déçu de son année ?`,
      `Supposons que vous pouviez placer vos euros pendant un an à 3,8 % avec un risque de défaut jugé négligeable. Le gérant n’a gagné que 0,2 point de plus en prenant des risques.`,
      `Le taux sans risque est cette référence théorique. On l’approche par exemple avec un titre public de très bonne qualité conservé jusqu’à son échéance.`,
      `Pour votre comparaison, alignez la devise et la durée. Un taux au jour le jour peut varier dès demain. Même un remboursement certain en euros ne garantit pas votre pouvoir d’achat.`,
    ],
    'flat-tax': [
      `Sur 1 000 € de plus-value imposable, combien pouvez-vous vraiment réinvestir après impôts ?`,
      `Au régime forfaitaire général du compte-titres, la flat tax ou prélèvement forfaitaire unique (PFU) réunit deux montants.`,
      `L’impôt sur le revenu de ${n('ctoIncome')} % représente ${money(10 * R.ctoIncome)} €. Les prélèvements sociaux de ${n('ctoSocial')} % prennent ${money(10 * R.ctoSocial)} €. Au total, ${n('ctoTotal')} % du gain partent, soit ${money(10 * R.ctoTotal)} €. Il vous reste ${money(1000 - 10 * R.ctoTotal)} €.`,
      `Vous envisagez le barème progressif ? Simulez l’année entière. Ce choix s’applique globalement aux revenus et gains concernés, y compris les dividendes, même si une seule vente vous a donné l’idée de changer.`,
    ],
    'abattement-pea': [
      `Votre PEA a six ans. Le versement effectué hier doit-il encore attendre cinq ans pour bénéficier de l’avantage fiscal ?`,
      `L’ancienneté du plan court depuis le premier versement. Vous bénéficiez d’une exonération d’impôt sur le revenu sur les gains retirés après cinq ans, pas d’un abattement annuel à répartir.`,
      `Sur 15 000 € dont 5 000 € de gains, un retrait total laisse ${money(15000 - 50 * R.peaSocial)} € si tous les gains supportent ${n('peaSocial')} % de prélèvements sociaux, soit ${money(50 * R.peaSocial)} €. Des taux historiques restent possibles.`,
      `Si vous retirez seulement une partie, vous conservez l’ancienneté du plan. Le retrait ne recrée pas de capacité de versement sous le plafond.`,
    ],
    'prelevements-sociaux': [
      `Même gain de 5 000 €, deux montants différents sur le relevé fiscal. Le détail qui compte ici, c’est l’enveloppe.`,
      `Les prélèvements sociaux regroupent plusieurs contributions sur les revenus du capital, dont la CSG et la CRDS.`,
      `Sur une plus-value de compte-titres au taux général de ${n('ctoSocial')} %, vous payez ${money(50 * R.ctoSocial)} €. Sur des gains d’assurance-vie ordinaire soumis à ${n('avSocial')} %, cela représente ${money(50 * R.avSocial)} €.`,
      `Sur un fonds en euros, une partie peut déjà avoir été prélevée au fil des années. Vérifiez ce point avant d’estimer le coût d’un rachat. L’impôt sur le revenu se calcule séparément.`,
    ],
    'plus-value-imposable': [
      `Vous achetez dix actions à 100 €, puis dix autres à 120 €. En revendant les dix premières à 120 €, déclarez-vous 200 € de gain ?`,
      `Pour des titres identiques sur le même compte-titres, le prix moyen pondéré d’acquisition est ici de 110 €. Chaque action vendue dégage donc 10 €, soit 100 € de plus-value sur les dix, hors frais.`,
      `La plus-value imposable dépend encore des moins-values imputables. Rassemblez les relevés de vos différents intermédiaires avant d’appliquer un taux au gain affiché par un seul courtier.`,
    ],
    'plus-value-immobiliere': [
      `Deux ventes au même prix avec le même gain peuvent donner des factures fiscales très différentes. Habitiez-vous le logement vendu ?`,
      `La vente de votre résidence principale est en principe exonérée. Pour un logement secondaire, la plus-value immobilière se calcule à partir des prix de vente et d’acquisition corrigés, notamment de certains frais et travaux.`,
      `Sur 20 000 € imposables en totalité, vous payez ${n('propertyIncome')} % d’impôt et ${n('propertySocial')} % de prélèvements sociaux, soit ${number(200 * (R.propertyIncome + R.propertySocial))} € au total.`,
      `La durée de détention réduit les deux bases à des rythmes différents. Dans le régime général, l’exonération est complète après ${n('propertyIncomeYears')} ans pour l’impôt et ${n('propertySocialYears')} ans pour les prélèvements sociaux.`,
    ],
    'tracking-error': [
      `Préférez-vous un ETF qui perd exactement 0,2 point sur son indice chaque année ou un autre qui tantôt le dépasse, tantôt reste derrière ?`,
      `Sur trois ans, le premier affiche des écarts de −0,2, −0,2 et −0,2 point. Le second affiche +0,3, −0,7 puis −0,2 point. Même écart moyen, régularité très différente.`,
      `La tracking error mesure la dispersion de ces écarts de rendement. Elle vaut zéro pour le premier sur ces observations, malgré son retard systématique. Pour comparer deux chiffres publiés, vérifiez la fréquence de mesure et l’annualisation.`,
    ],
    'tracking-difference': [
      `Votre ETF facture 0,25 % par an. Pourtant, il ne cède que 0,10 point à son indice. Où sont passés les autres frais ?`,
      `Sur un an, si le fonds gagne 7,90 % et sa référence 8 %, la tracking difference vaut −0,10 point en calculant fonds moins indice.`,
      `Cet écart de performance inclut déjà les frais. Des recettes de prêt de titres ou une fiscalité des dividendes plus favorable que celle supposée par l’indice peuvent en compenser une partie.`,
      `Comparez plusieurs années à indice identique. Un petit écart une année peut cacher un suivi assez irrégulier.`,
    ],
    'replication-etf': [
      `Vous cherchez les grandes valeurs américaines dans l’inventaire d’un ETF S&P 500. Vous y trouvez des actions européennes. Erreur de fichier ?`,
      `En réplication physique, le fonds achète les titres de l’indice ou un échantillon représentatif. En réplication synthétique, il peut détenir un autre panier et échanger sa performance contre celle de l’indice via un contrat appelé swap.`,
      `Si le panier gagne 2 % et l’indice 5 %, la contrepartie doit au fonds la différence de 3 points dans cet exemple simplifié, avant coûts.`,
      `Regardez les garanties prévues en cas de défaut de cette contrepartie. Un fonds physique peut aussi prendre un risque de contrepartie en prêtant ses titres.`,
    ],
    'capitalisant-distribuant': [
      `Deux parts du même ETF valaient 100 €. L’une vaut maintenant 103 €, l’autre 100 €. Avez-vous vraiment gagné davantage avec la première ?`,
      `Une part capitalisante conserve et réinvestit les revenus dans le fonds. Une part distribuante vous les reverse selon son calendrier.`,
      `Si la seconde vient de verser 3 €, vous avez 103 € dans les deux cas, avant fiscalité et hors frais. Seule la répartition entre titres et espèces diffère.`,
      `Pour comparer les performances, choisissez une série qui réintègre les distributions. Pour financer une dépense, regardez plutôt la date et le montant des versements, qui peuvent varier.`,
    ],
    spread: [
      `Vous achetez un ETF et le revendez dans la seconde. Le marché n’a pas bougé. Vous avez pourtant perdu 4 €.`,
      `Dans le carnet, des vendeurs proposent la part à 50,02 € et des acheteurs offrent 49,98 €. Les 4 centimes qui séparent ces deux prix forment le spread.`,
      `Avec 100 parts disponibles de chaque côté, votre aller-retour coûte 4 € avant courtage. Rapporté au milieu de fourchette de 50 €, cela fait 0,08 %.`,
      `Regardez les deux prix au moment de votre ordre. La fourchette peut s’élargir quand le marché des titres sous-jacents est fermé.`,
    ],
    liquidite: [
      `À l’écran, quelqu’un est prêt à acheter vos actions à 20 €. Combien exactement ?`,
      `Si la demande à 20 € ne porte que sur 30 actions et que les 70 suivantes trouvent preneur à 19,80 €, votre vente au marché de 100 actions rapporte 1 986 €, soit 19,86 € en moyenne hors frais.`,
      `La liquidité, c’est la facilité avec laquelle vous pouvez négocier une quantité donnée rapidement sans trop déplacer le prix.`,
      `Un ordre limité à 20 € protège votre prix minimal. Sur ce carnet, vous garderiez toutefois 70 actions à vendre.`,
    ],
    'encours-etf': [
      `L’encours de votre ETF bondit de 100 à 110 millions d’euros. Combien les épargnants ont-ils apporté ?`,
      `Peut-être rien. L’encours est la valeur nette de l’ensemble des parts. Si le fonds compte toujours un million de parts et que chacune passe de 100 à 110 €, la hausse du marché suffit.`,
      `Pour approcher la collecte, regardez aussi les créations et les rachats de parts. Quand vous rachetez en Bourse la part d’un autre investisseur, elle change simplement de mains.`,
    ],
    'risque-change': [
      `Votre ETF se négocie à Paris en euros. Pourquoi la baisse du dollar vous coûte-t-elle de l’argent ?`,
      `Imaginez un portefeuille américain sans couverture qui gagne 10 % en dollars. Dans le même temps, un dollar vaut 10 % de moins en euros.`,
      `Vos 1 000 € deviennent 1 100 € avant l’effet du change, puis 990 € après conversion. La variation du change s’applique aussi au gain. Les deux mouvements ne s’annulent donc pas.`,
      `Le risque de change dépend de votre exposition aux devises. Pour le repérer, allez au-delà de la monnaie affichée sur l’ordre de Bourse.`,
    ],
    'couverture-change': [
      `La mention « EUR Hedged » apparaît sur une seule des deux parts du fonds. À quoi renoncez-vous en la choisissant ?`,
      `La couverture de change cherche à neutraliser les variations d’une devise, souvent avec un contrat à terme. Pour 10 000 dollars d’actifs, le gérant peut fixer dès aujourd’hui le cours auquel il vendra ces dollars dans un mois.`,
      `Si le dollar baisse, le contrat amortit la perte. S’il monte, vous profitez moins de sa hausse.`,
      `Entre deux ajustements, la valeur des actifs peut s’écarter des 10 000 dollars couverts. Les écarts de taux entre devises influencent aussi le résultat. Et les actions peuvent toujours baisser.`,
    ],
    correlation: [
      `Deux fonds perdent de l’argent le même mois. Est-ce suffisant pour dire qu’ils sont corrélés ?`,
      `La corrélation mesure à quel point leurs rendements évoluent ensemble de façon linéaire sur une série d’observations. Elle varie de −1 à +1.`,
      `Si, chaque mois, le second donne exactement le double du rendement du premier, vous obtenez +1 dès que les rendements varient. Pourtant, le second bouge deux fois plus.`,
      `Près de zéro, le lien linéaire est faible. Une chute commune reste possible, surtout si les relations changent en période de crise.`,
    ],
    'allocation-actifs': [
      `Vous cherchez le meilleur ETF pour les 20 000 € destinés à votre apport immobilier. Quand le notaire aura-t-il besoin de cet argent ?`,
      `L’allocation d’actifs consiste à répartir votre capital entre liquidités, obligations, actions et autres placements selon vos objectifs.`,
      `Avec 8 000 € en actions et 12 000 € sur un livret, une baisse de 30 % des actions vous laisserait 17 600 € hors intérêts.`,
      `Si vous devez signer dans six mois avec 20 000 € d’apport, le problème existe même avec un excellent ETF. Quelle part du projet pouvez-vous réellement différer ?`,
    ],
    'interets-composes': [
      `La première année, vos 10 000 € rapportent 500 €. La deuxième, ils rapportent 525 € sans versement supplémentaire.`,
      `Les 25 € de différence viennent des intérêts de la première année qui ont eux-mêmes produit 5 %. C’est le mécanisme des intérêts composés.`,
      `Avec un taux constant de 5 % et des intérêts capitalisés chaque année pendant dix ans, vous obtenez environ 16 289 €, contre 15 000 € au total si vous mettez chaque versement d’intérêts de côté sans le rémunérer.`,
      `Ce taux est fictif, avant frais et impôts. Une ponction annuelle réduit aussi la somme qui produira les intérêts suivants.`,
    ],
    'per-boursier': [
      `Une action à 60 € se paie quinze fois ses bénéfices. Faut-il vraiment attendre quinze ans pour récupérer votre mise ?`,
      `Le PER boursier, ou ratio cours/bénéfice, divise le cours par le bénéfice par action. À 60 € pour 4 € de bénéfice annuel par titre, il vaut 15. Aucun lien avec le plan d’épargne retraite.`,
      `L’entreprise peut conserver ses profits et ceux-ci peuvent varier. Si le bénéfice tombe à 2 € et que le cours reste à 60 €, le PER double.`,
      `Vérifiez surtout si le chiffre repose sur les comptes publiés ou sur les prévisions des analystes.`,
    ],
    'flux-tresorerie': [
      `Une entreprise affiche 8 millions d’euros de bénéfice. Peut-elle en verser 8 à ses actionnaires sans puiser dans ses réserves ?`,
      `Regardez ce qu’elle encaisse. Si son activité dégage 10 millions de trésorerie et qu’elle en investit 7 dans ses machines, il reste 3 millions de flux de trésorerie disponible selon la définition courante du free cash flow.`,
      `Une partie peut encore servir à rembourser des emprunts. Et les sociétés ne calculent pas toutes ce montant de la même façon. Vérifiez le passage du tableau des flux au chiffre annoncé.`,
    ],
    'marge-operationnelle': [
      `Le chiffre d’affaires grimpe de 20 %. Le résultat d’exploitation recule. Où chercher l’explication ?`,
      `La marge opérationnelle vous indique ce que l’activité dégage pour chaque euro de ventes, avant les charges financières et l’impôt sur les bénéfices.`,
      `Sur 100 millions d’euros de ventes, 12 millions de résultat opérationnel donnent 12 % de marge. L’année suivante, avec 120 millions de ventes et 9 millions de résultat, la marge tombe à 7,5 %.`,
      `Regardez alors les coûts et les prix de vente. Si la direction communique une marge « ajustée », quelles dépenses a-t-elle écartées ?`,
    ],
    'rachat-actions': [
      `Le bénéfice par action augmente de 11 % alors que l’entreprise n’a pas gagné un euro de plus.`,
      `Elle a racheté et annulé 10 de ses 100 actions au début de l’exercice. À bénéfice inchangé de 900 €, la part de chaque titre passe de 9 € à 10 €, soit environ 11 % de hausse.`,
      `Dans un rachat d’actions, la société utilise ses ressources pour reprendre ses propres titres. Si vous gardez les vôtres, votre poids augmente lorsque le nombre en circulation diminue.`,
      `Vérifiez ce nombre après les éventuelles émissions de titres aux salariés. Et demandez-vous à quel prix l’entreprise a dépensé sa trésorerie.`,
    ],
    'cycles-boursiers': [
      `Un indice chute de 100 à 70 puis rebondit de 20 %. Certains parlent déjà de marché haussier. Vous êtes pourtant encore en perte de 16 %.`,
      `Un marché haussier désigne une période de hausse durable, un marché baissier une phase de recul prolongé. Le seuil de 20 % depuis un creux ou un sommet sert souvent de repère.`,
      `Ici, l’indice atteint 84. Tout dépend donc du point de départ retenu. Ces étiquettes décrivent un mouvement déjà observé et ne vous disent pas combien de temps il durera.`,
    ],
    'correction-krach': [
      `Perdre 15 % en une séance ou en six mois donne le même solde sur votre relevé. Auriez-vous pu réagir de la même façon ?`,
      `On parle souvent de correction pour un recul sensible depuis un sommet. Le mot krach insiste sur la brutalité et l’ampleur de la chute. Aucune frontière universelle ne sépare les deux.`,
      `À l’ouverture, une action qui valait 100 € peut directement trouver ses premiers acheteurs à 85 €. Un ordre de vente à seuil de déclenchement fixé à 95 € peut alors être exécuté à 85 €. Le seuil déclenche l’ordre sans garantir le prix.`,
    ],
    'fonds-euros': [
      `Vous versez 10 000 €. Votre contrat annonce une garantie de 98 % du montant investi après frais d’entrée. Combien l’assureur garantit-il ?`,
      `Un fonds en euros est un support d’assurance-vie dont la garantie en capital dépend du contrat. Avec 2 % de frais d’entrée, vous placez réellement 9 800 €. Une garantie de 98 % sur cette base couvre 9 604 € dans cet exemple fictif.`,
      `Lisez la clause qui précise le traitement des frais de gestion. Puis regardez les conditions du taux bonifié. Il peut exiger qu’une partie de votre versement aille sur des supports exposés aux marchés.`,
    ],
    'unites-compte': [
      `Sur votre relevé d’assurance-vie, le nombre de parts a diminué alors que vous n’avez rien retiré.`,
      `Une unité de compte représente un support dont la valeur varie, par exemple un fonds d’actions. L’assureur s’engage en principe sur le nombre d’unités, sous réserve des frais et opérations. Leur valeur en euros peut chuter.`,
      `Si le contrat prélève 1 % de frais en unités sur vos 100 parts, il vous en reste 99. À 80 € la part au lieu de 100 €, votre ligne vaut 7 920 €.`,
      `Pour comprendre la variation, suivez séparément la valeur de la part et le nombre que vous détenez.`,
    ],
  }
  for (const [id, paragraphs] of Object.entries(posts)) {
    if (/NaN|undefined|⛔|∞/.test(paragraphs.join(' '))) posts[id] = []
  }
  return posts
}

export const FICHE_LEXIQUE_EDITORIAL = publications()
