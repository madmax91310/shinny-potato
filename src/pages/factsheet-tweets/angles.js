export const angles = {
  "world": {
    "hook": "J’ai cherché la Chine dans le MSCI World. Vous pouvez parcourir toute la liste, vous ne la trouverez pas.",
    "note": "MSCI retient les grandes et moyennes valeurs des marchés développés. L’Inde et le Brésil, comme la Chine, font partie de ses marchés émergents. Pour répartir le poids entre les sociétés, MSCI tient compte de la valeur en Bourse des actions disponibles à l’échange. C’est la capitalisation flottante.",
    "question": "Le jour où vous avez découvert le World, quels pays pensiez-vous y trouver ?"
  },
  "acwi": {
    "hook": "J’ai voulu savoir où se glissaient les émergents quand on les réunit avec les pays développés. Dans l’ACWI, les deux groupes se partagent la même enveloppe.",
    "note": "Les grandes et moyennes entreprises des marchés émergents entrent dans le même panier que celles des pays développés. Leur part évolue avec leur valeur en Bourse. Les petites capitalisations restent à part.",
    "question": "Vous laisseriez cette part évoluer au gré des cours ou vous fixeriez vous-même la place des émergents ?"
  },
  "acwi-imi": {
    "hook": "Quand j’ai vu le nombre de titres de l’ACWI IMI, j’ai eu envie de lire la liste à l’envers. C’est tout en bas qu’on comprend le mieux ces trois dernières lettres.",
    "note": "Les petites capitalisations rejoignent les grandes et les moyennes, y compris dans les pays émergents. Elles peuvent être nombreuses et peser peu individuellement.",
    "question": "Pour vous, jusqu’où faut-il descendre dans la taille des entreprises pour avoir un bon aperçu de la Bourse mondiale ?"
  },
  "ftse-all-world": {
    "hook": "Pour comprendre ce que recouvre « All-World », je vous propose un détour par Séoul. Selon la liste que vous ouvrez, la Corée du Sud change de catégorie.",
    "note": "FTSE range la Corée du Sud parmi les marchés développés et MSCI parmi les émergents. Le FTSE All-World réunit les deux groupes. Pour les secteurs, FTSE utilise la classification ICB, qui diffère du GICS de MSCI.",
    "question": "Si vous deviez séparer pays développés et émergents, où rangeriez-vous la Corée du Sud ?"
  },
  "world-ex-usa": {
    "hook": "En ouvrant le World ex USA, je me suis demandé ce que devenaient les parts des autres marchés développés.",
    "note": "On redistribue le poids entre les autres marchés développés. Cela modifie aussi la répartition sectorielle, sans ajouter les marchés émergents.",
    "question": "Quel pays auriez-vous vu prendre le plus de place dans cette version du World ?"
  },
  "world-small-cap": {
    "hook": "Quand vous entendez « petite entreprise », vous pensez à combien de salariés ? C’est une question que je laisserais de côté pour lire cet indice.",
    "note": "La taille se mesure ici en Bourse, dans chaque marché développé. Une entreprise classée Small Cap peut très bien employer des milliers de personnes.",
    "question": "Pour vous, une société présente dans plusieurs pays peut-elle encore être une petite valeur ?"
  },
  "em-standard": {
    "hook": "En parcourant la carte des émergents, je me suis demandé combien de frontières on traverse avant d’avoir fabriqué une puce électronique.",
    "note": "Taïwan et la Corée du Sud font partie de cet univers MSCI. Une même chaîne de production peut donc peser sur plusieurs pays du classement.",
    "question": "Pour vous, deux fabricants de puces classés dans deux pays différents, ça diversifie beaucoup les risques ?"
  },
  "em-esg": {
    "hook": "Je commencerais par les mots « ex-Egypt ». Ils disent quel pays sort de la sélection. Pour comprendre la suite, il faut aussi décoder ESG et CTB.",
    "note": "On part du MSCI Emerging Markets, on retire l’Égypte et on applique des critères environnementaux, sociaux et de gouvernance, les fameux critères ESG.\n\nCTB signifie « Climate Transition Benchmark ». Cette version suit aussi des objectifs de transition climatique. Ces règles interviennent dans le choix des entreprises et dans le poids qu’on leur donne.",
    "question": "Et vous, laquelle de ces règles regarderiez-vous en premier pour comparer cette version au MSCI Emerging Markets ?"
  },
  "msci-em-ex-china": {
    "hook": "Si vous enlevez la Chine, que deviennent les parts des autres marchés émergents ? Je me suis intéressé à ce qui se passe pour les valeurs qui restent.",
    "note": "Imaginez que vous retiriez une part d’une tarte. Chacune des parts intactes représente maintenant une fraction plus grande de ce qui reste. C’est le même calcul quand on ramène les poids à 100 % après avoir retiré un pays.",
    "question": "En mettant la Chine à part, quel autre marché chercheriez-vous à surveiller de plus près ?"
  },
  "msci-em-imi": {
    "hook": "Dans les émergents, je peux élargir la sélection sans ajouter un seul pays. Il suffit de descendre d’un cran dans la taille des entreprises.",
    "note": "IMI réunit les grandes, les moyennes et les petites capitalisations. Les deux premières catégories font déjà partie du MSCI Emerging Markets classique.",
    "question": "Est-ce que vous iriez chercher les petites valeurs émergentes même si elles apparaissent rarement en tête de liste ?"
  },
  "sp500-pea": {
    "hook": "Si vous cherchez les actions du S&P 500 dans les comptes d’un fonds qui le suit, vous risquez d’avoir une surprise. Je vous montre d’abord ce que contient l’indice.",
    "note": "Un ETF synthétique peut détenir un autre panier d’actions et échanger sa performance contre celle du S&P 500. Les poids présentés ici décrivent l’indice suivi.",
    "question": "Vous est-il déjà arrivé de comparer la liste des actions détenues par un fonds avec celle de son indice ?"
  },
  "nasdaq-pea": {
    "hook": "Pour comprendre le Nasdaq-100, je suis parti d’une absence. Même une très grande banque cotée au Nasdaq resterait à la porte.",
    "note": "La cotation au Nasdaq, la taille et l’appartenance à un secteur non financier comptent pour la sélection. La pondération par capitalisation est modifiée pour limiter la concentration.",
    "question": "En dehors de la technologie, à quelle activité associez-vous le Nasdaq-100 ?"
  },
  "sp500-equal-weight": {
    "hook": "J’ai vérifié si toutes les lignes du S&P 500 équipondéré affichaient le même pourcentage. La date à laquelle vous ouvrez la fiche change la réponse.",
    "note": "À chaque rééquilibrage, les entreprises retrouvent le même poids. Entre deux révisions, leurs cours évoluent différemment. Revenir à égalité revient à alléger les gagnantes relatives et à renforcer celles qui ont pris du retard.",
    "question": "Quand une valeur a beaucoup progressé, vous la ramèneriez au poids de ses voisines dès la prochaine révision ?"
  },
  "russell-2000": {
    "hook": "Si je vous dis « Bourse américaine », vous avez sans doute quelques grandes marques en tête. Combien de noms reconnaîtrez-vous du côté des petites valeurs ?",
    "note": "Le Russell 2000 suit le segment des petites valeurs du Russell 3000. Pour les sociétés qui doivent refinancer leurs emprunts, le coût du crédit peut vite modifier les bénéfices.",
    "question": "Quand vous pensez aux petites valeurs américaines, quelle entreprise vous vient en tête ?"
  },
  "russell-1000": {
    "hook": "J’ai cherché ce qu’on gagne à élargir la sélection américaine au Russell 1000. Les noms les plus familiers risquent de vous cacher une partie de la réponse.",
    "note": "Le Russell 1000 couvre les grandes et moyennes valeurs américaines. On y retrouve une bonne partie des sociétés du S&P 500. En associant les deux indices, on donne donc une place supplémentaire aux valeurs communes.",
    "question": "Quand vous élargissez une sélection, vous regardez surtout les nouvelles entreprises ou la place qu’elles occupent ?"
  },
  "msci-usa": {
    "hook": "Dans le MSCI USA, les entreprises de taille moyenne côtoient les géants de Wall Street. Je me suis demandé quelle place les premières lignes laissaient à toutes les autres.",
    "note": "Une société peut entrer dans cette sélection bien avant que son nom figure en tête du classement. À mesure que la valeur de ses actions disponibles en Bourse augmente, sa part peut grandir aussi.",
    "question": "Vous situiez où la frontière entre une moyenne et une grande valeur américaine ?"
  },
  "msci-india": {
    "hook": "Quand je regarde l’Inde à travers sa Bourse, je commence par les métiers qu’on y trouve. Vous auriez mis quel secteur en tête ?",
    "note": "Si vous suivez déjà les marchés émergents de MSCI, vous détenez peut-être deux fois les mêmes valeurs en ajoutant l’Inde. Pour mesurer leur place, il faut additionner les deux parts.",
    "question": "Si vous suivez déjà les émergents, quel secteur renforceriez-vous en donnant plus de place à l’Inde ?"
  },
  "topix": {
    "hook": "Pour savoir combien pèse une entreprise japonaise dans le TOPIX, j’ai besoin de connaître la part de ses actions qui peut vraiment changer de mains.",
    "note": "Le TOPIX tient compte de la valeur boursière des actions disponibles à l’échange. Le Nikkei utilise les prix ajustés des actions. Les mêmes sociétés peuvent donc occuper des rangs très différents.",
    "question": "Vous regarderiez différemment une entreprise dont une famille conserve une grande partie des actions ?"
  },
  "nikkei225": {
    "hook": "Au Japon, je peux faire remonter une société dans mon classement simplement en passant de la valeur de l’entreprise au prix de son action. C’est tout l’intérêt de comparer le Nikkei au TOPIX.",
    "note": "Le Nikkei pondère les titres selon leur prix ajusté. Une société dont l’action coûte cher peut donc peser plus qu’une entreprise de plus grande valeur boursière.",
    "question": "Vous saviez qu’à Tokyo le prix d’une action pouvait compter davantage que la taille de l’entreprise ?"
  },
  "stoxx600": {
    "hook": "En lisant « Europe », j’ai pensé aux monnaies qu’il me faudrait pour acheter les actions une à une. Vous verriez lesquelles à côté de l’euro ?",
    "note": "Le STOXX Europe 600 suit de grandes, moyennes et petites sociétés européennes. Certaines actions se négocient en livres sterling ou en francs suisses, même quand vous consultez les performances en euros.",
    "question": "Quand vous pensez aux devises de votre épargne, est-ce que la livre et le franc suisse vous viennent à l’esprit ?"
  },
  "mscieurope": {
    "hook": "Je me suis demandé ce que je renforcerais en ajoutant l’Europe à une sélection mondiale. Pour le voir, j’ai regardé les secteurs avant les drapeaux.",
    "note": "Les grandes et moyennes valeurs des marchés développés européens font déjà partie de l’univers du World. Les renforcer change aussi l’équilibre entre les secteurs.",
    "question": "Quel métier aimeriez-vous retrouver davantage en donnant plus de place à l’Europe ?"
  },
  "eurostoxx50": {
    "hook": "Quand je lis « EURO », je pense à la monnaie commune avant de penser au continent. Voilà le terrain de jeu de l’EURO STOXX 50.",
    "note": "L’EURO STOXX 50 se concentre sur les grandes valeurs de la zone euro. Les entreprises suisses et britanniques restent en dehors de cette sélection.",
    "question": "Quand vous dites que vous investissez en Europe, est-ce que vous incluez aussi la Suisse et le Royaume-Uni ?"
  },
  "msci-world-consumer-discretionary": {
    "hook": "J’ai essayé de trouver un point commun entre une nuit d’hôtel et une voiture neuve. Ce sont deux dépenses que vous pouvez décider de remettre à plus tard.",
    "note": "Cette branche du World réunit notamment le commerce en ligne et l’automobile. À prix inchangé, une hausse du coût du crédit peut suffire à faire reporter l’achat d’une voiture.",
    "question": "Quel achat avez-vous déjà reporté à cause du coût du crédit ?"
  },
  "msci-world-communication-services": {
    "hook": "Quand je téléphone et quand je regarde une vidéo gratuite, je fais travailler le même secteur. Pourtant, dans le second cas, qui règle la facture ?",
    "note": "Dans cette branche du MSCI World, on trouve aussi bien des plateformes financées par la publicité que des opérateurs qui facturent des abonnements. Une baisse des budgets publicitaires les touche très différemment.",
    "question": "Dans les communications, vous pensiez d’abord aux forfaits mobiles ou à la publicité en ligne ?"
  },
  "msci-world-health-care": {
    "hook": "Sur une même ordonnance, je peux retrouver deux métiers de la santé. L’un vend le médicament, l’autre rembourse une partie de la dépense.",
    "note": "Un brevet qui expire peut bouleverser les ventes d’un laboratoire. Pour un assureur santé, c’est plutôt l’évolution du coût des soins qui compte.",
    "question": "Quand un traitement très coûteux arrive sur le marché, de quel côté de la facture regarderiez-vous en premier ?"
  },
  "msci-world-financials": {
    "hook": "Quand je paie par carte, ma banque et le réseau qui fait passer le paiement ont chacun un rôle. On retrouve ces deux métiers sous une seule étiquette en Bourse.",
    "note": "Une banque prend un risque quand elle prête. Un réseau de paiement perçoit des commissions sur les transactions. Les deux activités réagissent différemment à une hausse des défauts de crédit.",
    "question": "En lisant « finance », aviez-vous aussi les réseaux de paiement en tête ?"
  },
  "msci-world-energy": {
    "hook": "Si le baril reste au même prix pendant un an, que deviennent les bénéfices d’un groupe pétrolier ? C’est la question que je me suis posée devant cette liste.",
    "note": "Vous achetez des actions de producteurs et de groupes énergétiques. Le coût d’extraction, les investissements et les marges de raffinage peuvent changer leur résultat à prix du brut identique.",
    "question": "Vous suivriez plutôt le coût de production du baril ou la marge réalisée en le raffinant ?"
  },
  "msci-world-materials": {
    "hook": "Je m’attendais à trouver des mines dans les matériaux. J’aurais moins spontanément pensé aux gaz qu’on livre aux usines.",
    "note": "Un producteur de métaux dépend des cours mondiaux. Un fournisseur de gaz industriels peut vendre sous contrat de longue durée. Une hausse du prix de l’énergie n’aura pas le même effet sur leurs marges.",
    "question": "Entre un contrat de fourniture sur plusieurs années et un métal vendu au cours du jour, où voyez-vous le plus d’incertitude ?"
  },
  "msci-world-utilities": {
    "hook": "Quand je regarde une facture d’électricité, je pense rarement à ce que coûte l’emprunt qui a financé le réseau. Pour ces sociétés, ça compte pourtant beaucoup.",
    "note": "Électricité, eau ou gaz, ces réseaux coûtent cher à construire. Les intérêts à payer et les tarifs autorisés par les régulateurs influencent ce qu’il reste aux actionnaires.",
    "question": "En regardant votre facture, vous êtes-vous déjà demandé quelle part revient au réseau ?"
  },
  "msci-world-industrials": {
    "hook": "Une commande signée aujourd’hui peut occuper une usine pendant plusieurs années. En parcourant les valeurs industrielles, je me demande toujours qui paiera si les pièces coûtent plus cher à la livraison.",
    "note": "Le secteur réunit notamment des constructeurs de machines et des groupes aéronautiques. Entre la commande et la livraison, le coût des composants et les retards peuvent grignoter la marge.",
    "question": "Un carnet de commandes plein vous rassure-t-il autant si le prix de vente est déjà fixé ?"
  },
  "msci-world-consumer-staples": {
    "hook": "Au supermarché, je peux hésiter entre une grande marque et celle du magasin. En Bourse, les deux peuvent se retrouver dans la même sélection.",
    "note": "Quand les matières premières augmentent, un fabricant peut relever ses prix. Un distributeur peut ensuite pousser sa propre marque. Les deux figurent dans le même secteur.",
    "question": "En faisant vos courses, dans quel rayon voyez-vous le mieux cette concurrence ?"
  },
  "world-islamic": {
    "hook": "Deux entreprises peuvent vendre exactement la même chose et une seule entrer dans le MSCI World Islamic. Pour comprendre pourquoi, je suis allé voir du côté de leurs emprunts.",
    "note": "La sélection tient compte des activités et de ratios financiers. Deux sociétés du même secteur peuvent avoir des niveaux de dette différents et connaître un sort différent lors de la revue.",
    "question": "Vous pensiez que le niveau de dette entrait aussi dans cette sélection ?"
  },
  "msci-world-growth": {
    "hook": "Une entreprise annonce des bénéfices en hausse et son action baisse. C’est le paradoxe que je garde en tête quand je lis le mot « Growth ».",
    "note": "Pour repérer les valeurs de croissance, MSCI s’intéresse notamment à la progression des ventes et des bénéfices. Même si ces derniers augmentent, les investisseurs espéraient peut-être encore mieux.",
    "question": "Quand une entreprise grandit vite, comment jugez-vous ce que le marché attend déjà d’elle ?"
  },
  "msci-world-momentum": {
    "hook": "Une action peut avoir commencé à baisser et figurer encore parmi les valeurs qui ont le plus progressé. J’ai donc regardé où s’arrête le calcul.",
    "note": "Le calcul laisse de côté le mois le plus récent. Si une valeur vient de décrocher après une belle progression, cette baisse peut donc rester invisible dans son score.",
    "question": "Si la tendance se retourne, vous attendriez la prochaine révision pour refaire le classement ?"
  },
  "msci-world-minimum-volatility-usd": {
    "hook": "Pour calmer les variations d’un ensemble d’actions, je pourrais choisir une à une les plus stables. MSCI pose une autre question. Que font-elles les jours où leurs voisines baissent ?",
    "note": "Quand des actions évoluent en sens contraire, une partie de leurs variations se compense. La mention USD désigne la devise de l’optimisation, pas une couverture en euros.",
    "question": "Quand vous cherchez à limiter les secousses, dans quelle devise mesurez-vous les variations ?"
  },
  "msci-world-sector-neutral-quality": {
    "hook": "Je n’évaluerais pas la dette d’un fabricant de logiciels comme celle d’un industriel. Ici, chaque entreprise passe l’examen face aux autres valeurs de son secteur.",
    "note": "La comparaison se fait au sein des secteurs. On évite ainsi de sélectionner surtout les secteurs dont le modèle économique demande naturellement peu de dette.",
    "question": "Pour juger une entreprise face à ses concurrentes, vous regarderiez d’abord sa dette ou la régularité de ses bénéfices ?"
  },
  "msci-world-enhanced-value": {
    "hook": "Une action à dix euros peut être très chère. Pour savoir ce que j’obtiens à ce prix, je commence par regarder combien l’entreprise gagne par action.",
    "note": "Pour apprécier la valorisation, il faut rapprocher le prix des résultats ou des actifs de l’entreprise. Une décote peut durer si les bénéfices continuent à se dégrader.",
    "question": "Qu’est-ce qui vous ferait douter d’une bonne affaire en Bourse ?"
  },
  "ftse-epra-nareit-developed-dividend-plus": {
    "hook": "Quand je lis « immobilier », je pense d’abord aux logements. Vous verrez que la liste des locataires possibles est bien plus longue.",
    "note": "Les loyers alimentent les revenus de ces sociétés. Quand elles refinancent leurs emprunts à un taux plus élevé, la somme disponible pour les dividendes peut diminuer.",
    "question": "Quel type de bâtiment auriez-vous oublié en dressant la liste ?"
  },
  "ftse-global-core-infrastructure": {
    "hook": "Posséder un bout de réseau suffit-il pour entrer dans cet indice ? Je suis allé chercher la réponse dans la provenance des recettes.",
    "note": "La part des revenus liée aux infrastructures détermine l’éligibilité. Certaines sociétés immobilières cotées exploitent aussi ces équipements et peuvent apparaître dans deux de vos ETF.",
    "question": "Vous auriez pensé qu’une société pouvait rester dans la sélection avec une part de recettes trop faible pour y entrer ?"
  },
  "ftse-all-world-high-dividend-yield": {
    "hook": "Pour faire monter le rendement affiché d’une action, il suffit parfois d’une mauvaise journée en Bourse. Je vous explique pourquoi le mot « attendu » compte ici.",
    "note": "FTSE privilégie les actions dont le rendement attendu est élevé. On divise le dividende prévu par le cours de l’action. Si le cours baisse, le rendement monte mécaniquement, tant que la prévision tient.",
    "question": "Quand un rendement grimpe, vous vérifiez d’abord ce qui a changé dans le dividende ou dans le cours ?"
  },
  "sp-global-dividend-aristocrats": {
    "hook": "Avant de regarder combien une entreprise distribue, j’ai envie de savoir si elle a les moyens de recommencer l’année suivante.",
    "note": "Pour la version mondiale Quality Income, S&P recherche des dividendes stables ou en hausse sur au moins dix années consécutives. La sélection exige aussi une rentabilité des capitaux propres et des flux de trésorerie d’exploitation positifs.",
    "question": "Pour juger si le prochain versement est tenable, que chercheriez-vous dans les comptes ?"
  },
  "sp-euro-dividend-aristocrats": {
    "hook": "Une société de la zone euro pourrait annoncer demain un premier dividende record. Je sais déjà pourquoi elle devrait patienter avant de rejoindre cette liste.",
    "note": "S&P recherche des rendements élevés parmi les sociétés de la zone euro qui ont maintenu ou augmenté leur dividende pendant au moins dix années consécutives. Une année sans hausse peut donc compter dans la série.",
    "question": "Pour vous, combien d’années de versements faut-il pour parler d’une habitude ?"
  },
  "msci-world-high-dividend-yield-advanced-select": {
    "hook": "J’ai souvent vu deux pourcentages côte à côte sur une fiche, le rendement du dividende et la performance annuelle. Le premier peut être positif et le second négatif.",
    "note": "MSCI combine le rendement du dividende avec des critères de qualité financière. Le premier rapporte le dividende au cours. Dans les performances ci-dessous, la variation du cours compte aussi. Elle peut effacer tout le revenu des dividendes.",
    "question": "Quand vous faites vos comptes en décembre, vous additionnez les dividendes et la variation des cours ?"
  },
  "ftse-china-50": {
    "hook": "Pour suivre ces grandes entreprises chinoises, je peux garder les yeux sur une seule place boursière, Hong Kong.",
    "note": "Le FTSE China 50 cible de grandes valeurs chinoises cotées à Hong Kong. Des entreprises cotées uniquement sur le continent restent hors de ce périmètre.",
    "question": "Quelle partie du marché chinois vous manquerait si vous vous limitiez à Hong Kong ?"
  },
  "ftse-em": {
    "hook": "J’ai cherché la Corée du Sud dans le FTSE Emerging. Son absence peut passer inaperçue si vous assemblez vous-même plusieurs indices.",
    "note": "FTSE classe la Corée du Sud parmi les marchés développés. MSCI la classe parmi les émergents. En associant le MSCI World au FTSE Emerging, on peut donc passer à côté de ce marché.",
    "question": "Quand vous combinez plusieurs indices, avez-vous déjà vérifié si un pays disparaissait entre deux listes ?"
  },
  "msci-china": {
    "hook": "Une même entreprise chinoise peut avoir plusieurs billets d’entrée en Bourse. Je vous propose de repérer les lettres qui suivent certains noms.",
    "note": "L’univers MSCI China admet différentes catégories d’actions, dont des titres cotés à Hong Kong et des actions A du marché intérieur. La place de cotation seule ne définit donc pas l’exposition.",
    "question": "Quand vous comptez les entreprises d’un indice, pensez-vous à regrouper leurs différentes actions ?"
  },
  "msci-china-a": {
    "hook": "La dernière lettre du MSCI China A m’a donné envie de regarder du côté de Shanghai et de Shenzhen. C’est là que se négocient ces actions.",
    "note": "La lettre A désigne ici les actions du marché intérieur qui se négocient en renminbis. La répartition peut être très différente d’une sélection limitée à Hong Kong.",
    "question": "Pour suivre la Chine, quelle place donneriez-vous à son marché intérieur ?"
  },
  "msci-em-asia-screened": {
    "hook": "Dans « Asie émergente », deux mots dessinent déjà une carte. Je me suis arrêté sur le troisième, « Screened », qui ajoute un tri parmi les entreprises.",
    "note": "Dans cet univers asiatique, MSCI applique des exclusions liées aux activités des entreprises, notamment au charbon thermique. Pour mesurer leur effet sur les poids, il faudrait comparer les deux compositions à la même date.",
    "question": "Quelle exclusion iriez-vous vérifier avant de choisir une sélection filtrée en Asie ?"
  },
  "msci-em-emea-esg": {
    "hook": "Quand je pense aux émergents, l’Asie me vient vite à l’esprit. Je vous emmène cette fois de l’Europe émergente à l’Afrique en passant par le Moyen-Orient.",
    "note": "EMEA réunit l’Europe, le Moyen-Orient et l’Afrique. MSCI retient ici les marchés émergents de ces régions, puis applique des critères environnementaux, sociaux et de gouvernance.",
    "question": "Parmi ces marchés, lequel aviez-vous le moins l’habitude de croiser dans un indice émergent ?"
  },
  "msci-em-latin-america": {
    "hook": "Si je dessinais une carte de l’Amérique latine à la taille de ses entreprises en Bourse, reconnaîtriez-vous les proportions des pays ?",
    "note": "La répartition suit les entreprises cotées éligibles. Elle peut être très différente du poids économique de chaque pays mesuré par son PIB.",
    "question": "Quel pays aviez-vous imaginé plus grand sur cette carte boursière ?"
  },
  "msci-em-latin-america-selection": {
    "hook": "J’ai regardé à quoi s’appliquent les limites inscrites dans le nom de cet indice latino-américain. Une banque et tout le secteur bancaire, ce sont deux choses différentes.",
    "note": "Les chiffres 20 et 35 désignent des plafonds à la révision. Le premier émetteur peut aller jusqu’à 35 %, les autres jusqu’à 20 % chacun. Plusieurs banques peuvent donc peser lourd ensemble.",
    "question": "Pour limiter la concentration, vous fixeriez un plafond par entreprise, par pays ou par secteur ?"
  },
  "msci-japan-imi": {
    "hook": "Quand je pense aux sociétés japonaises, les marques que je croise en France me viennent d’abord à l’esprit. La version IMI me permet aussi de suivre de petites valeurs tournées vers la clientèle locale.",
    "note": "Les petites capitalisations complètent ici les grandes et les moyennes. Certaines dépendent surtout de la consommation intérieure, quand les exportateurs sont plus sensibles aux ventes à l’étranger.",
    "question": "À quel métier pensez-vous quand vous essayez d’imaginer le Japon du quotidien derrière les grandes marques ?"
  }
}
