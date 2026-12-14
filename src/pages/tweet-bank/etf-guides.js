// Guides pédagogiques du jeudi. Les exemples sont fictifs, les références restent hors copie.
const reviewedAt = '2026-12-14'
const sources = {
  1: { label: 'MSCI · World ex USA', url: 'https://www.msci.com/indexes/index/991000', checkedAt: reviewedAt },
  2: { label: 'MSCI · World Small Cap', url: 'https://www.msci.com/indexes/index/106230/msci-world-small-cap-index', checkedAt: reviewedAt },
  3: { label: 'S&P DJI · Equal Weight', url: 'https://www.spglobal.com/spdji/en/education/article/sp-500-equal-weight-index-faq/', checkedAt: reviewedAt },
  4: { label: 'MSCI · Investissement factoriel', url: 'https://www.msci.com/documents/1296102/1336482/Foundations_of_Factor_Investing.pdf#page=5', checkedAt: reviewedAt },
  5: { label: 'Banque de France · €STR', url: 'https://webstat.banque-france.fr/fr/catalogue/estr/', checkedAt: reviewedAt },
  8: { label: 'FINRA · Duration', url: 'https://syndication.finra.org/content/duration-what-interest-rate-hike-could-do-your-bond-portfolio', checkedAt: reviewedAt },
  9: { label: 'AMF · Comprendre les ETF', url: 'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/placements-collectifs/trackers-etf', checkedAt: reviewedAt },
  11: { label: 'AMF · Ordres de Bourse', url: 'https://www.amf-france.org/fr/espace-epargnants/comprendre-les-marches-financiers/les-ordres-de-bourse/choisir-et-passer-un-ordre-de-bourse-ce-quil-faut-savoir', checkedAt: reviewedAt },
  12: { label: 'justETF · Réplication', url: 'https://www.justetf.com/fr-ch/academy/methodes-de-replication-des-etf.html', checkedAt: reviewedAt },
  14: { label: 'MSCI · World', url: 'https://www.msci.com/indexes/index/990100/msci-world-index', checkedAt: reviewedAt },
  15: { label: 'MSCI · Marchés émergents', url: 'https://www.msci.com/indexes/index/891800/msci-emerging-markets-index', checkedAt: reviewedAt },
  17: { label: 'Fidelity · Détachement des distributions', url: 'https://www.fidelity.com/bin-public/060_www_fidelity_com/documents/mutual-funds/year-end-distribution-Q-A.pdf#page=7', checkedAt: reviewedAt },
  18: { label: 'iShares · ETF sur taux au jour le jour', url: 'https://www.ishares.com/gls-download/literature/kiid/eu-priips-ishares-overnight-rate-swap-ucits-etf-eur-acc-ie0005rkxdo7-en.pdf#page=1', checkedAt: reviewedAt },
  20: { label: 'AMF · Risque et DIC', url: 'https://www.amf-france.org/fr/espace-epargnants/savoir-bien-investir/cadrer-son-projet/risques-et-rendements-des-placements/document-dinformations-cles-comprendre-linformation-sur-le-risque-du-placement', checkedAt: reviewedAt },
  21: { label: 'Lyxor · Frais et suivi de l’indice', url: 'https://www.justetf.com/documents/Lyxor_UK_Guide_to_ETFs.pdf#page=25', checkedAt: reviewedAt },
  22: { label: 'Investor.gov · Frais et fourchette de cotation', url: 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-24', checkedAt: reviewedAt },
  23: { label: 'MSCI · Quality', url: 'https://www.msci.com/indexes/group/quality-indexes', checkedAt: reviewedAt },
  24: { label: 'MSCI · Momentum', url: 'https://www.msci.com/indexes/group/momentum-indexes', checkedAt: reviewedAt },
  26: { label: 'Investor.gov · Effet de levier quotidien', url: 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-alerts/sec', checkedAt: reviewedAt },
  28: { label: 'justETF · Devises et couverture', url: 'https://www.justetf.com/en/tutorial/etf-search/filter-etfs-with-the-etf-screener.html', checkedAt: reviewedAt },
}

function guide(slug, title, references, text) {
  return {
    id: 'etf-guide:' + slug, title, text, category: 'Guide ETF', month: 'Intemporel',
    reviewedAt, sources: references.map(key => sources[key]),
  }
}

export const ETF_GUIDES = [
  guide('hors-usa', 'Réduire le poids des États-Unis dans un portefeuille MSCI World', [14, 1, 15], `🇺🇸 Tu aimerais que les États-Unis représentent moins de la moitié de ton portefeuille, mais tu veux garder ton ETF MSCI World ?

Prenons un exemple avec 10 000 € et un poids américain fictif de 70 % dans le World.

Si tu places tout sur cet indice, ça représente 7 000 € d’actions américaines.

Avec cette répartition 👇

🌍 7 000 € sur le MSCI World
🇪🇺 2 000 € sur un indice européen
🌏 1 000 € sur le MSCI Emerging Markets

La part américaine tombe à 4 900 €, soit 49 % du portefeuille.

Pourquoi ces deux lignes en plus ?

L’Europe figure déjà dans le World. Tu augmentes donc le poids de pays que tu détiens déjà.

Les marchés émergents, eux, ajoutent des pays absents du World.

Et si tu souhaites simplement renforcer les pays développés hors États-Unis, tu peux aussi regarder le MSCI World ex USA. Tu y retrouveras notamment le Japon, le Canada et une partie de l’Europe.

Petit détail qui change le calcul à la maison 👀

Si tes 10 000 € sont DÉJÀ placés sur le World, ajouter 3 000 € hors États-Unis te laisse à 7 000 € sur 13 000 €, soit encore 53,8 %.

Ces exemples supposent des cours inchangés. Ils mesurent le poids des pays de classement des entreprises. Une société européenne peut très bien réaliser une grande partie de ses ventes aux États-Unis.`),

  guide('acc-dist', 'ETF capitalisant ou distribuant, où vont les dividendes ?', [9, 17], `💰 Ton ETF vient de te verser 400 €. Combien as-tu gagné le jour du détachement ?

Pour le comprendre, imagine deux personnes qui ont investi 10 000 € chacune dans deux parts du même fonds.

Juste avant la distribution, chacune détient 10 800 €.

🔵 Camille a choisi la part capitalisante (Acc).

Le fonds réinvestit les revenus. Camille conserve ses parts, qui valent 10 800 €.

🟢 Alex a choisi la part distribuante (Dist).

Au détachement des 400 €, la valeur de ses parts s’ajuste. Une fois le versement reçu, Alex a :

• 10 400 € de parts
• 400 € sur son compte espèces

Total : 10 800 € également.

On suppose ici que les marchés n’ont pas bougé, hors frais et fiscalité.

Les deux ont gagné 800 € depuis leur achat. La différence, c’est qu’Alex dispose maintenant de 400 € qu’il peut dépenser ou réinvestir.

📊 Et c’est là qu’un graphique peut t’induire en erreur.

Si tu compares uniquement le cours des deux parts, il manque les 400 € du côté d’Alex. Pour comparer leur performance, vérifie que les distributions sont bien prises en compte.

Tu trouveras la politique de distribution de chaque part sur la fiche du fonds. Regarde aussi l’ISIN, car les deux versions peuvent avoir des noms presque identiques.`),

  guide('obligations-duration', 'ETF obligataires et hausse des taux, comprendre la duration', [8, 9], `📉 Comment deux ETF obligataires peuvent-ils perdre 2 % pour l’un et 10 % pour l’autre après la même hausse des taux ?

Imagine que tu détiens une obligation à taux fixe qui verse 20 € par an pour 1 000 € de valeur nominale.

Demain, de nouvelles obligations comparables versent 40 € par an pour 1 000 €.

À prix égal, tu choisirais laquelle ?

Pour intéresser un acheteur, ton ancienne obligation devra généralement baisser de prix. Ce mouvement se retrouve dans la valeur de l’ETF qui la détient.

🔎 Sur la fiche du fonds, cherche la « duration modifiée ».

Elle donne un ordre de grandeur de la sensibilité aux taux. Si les rendements de marché montent uniformément de 3 % à 4 %, voilà l’effet approximatif sur les prix, toutes choses égales par ailleurs :

• Duration de 2 → −2 %
• Duration de 5 → −5 %
• Duration de 10 → −10 %

Sur 10 000 € placés, ça représente environ 200 €, 500 € ou 1 000 € de baisse immédiate, avant prise en compte des revenus sur la période.

Une baisse des taux produit généralement l’effet inverse.

Dernière chose à vérifier avant de comparer deux fonds : à qui prêtes-tu et dans quelle devise ?

Même avec une duration courte, tu peux perdre de l’argent si un emprunteur fait défaut ou si la devise évolue en ta défaveur.`),

  guide('erreurs', '10 erreurs à éviter avec les ETF', [9, 11, 14, 22, 26, 28], `Tu peux acheter un ETF en quelques secondes et mettre des mois à te rendre compte que tu n’as pas acheté ce que tu voulais.

Voici 10 erreurs à éviter 👇

1️⃣ Acheter le premier résultat de recherche. Deux parts d’un même fonds peuvent distribuer les revenus différemment. Vérifie l’ISIN.

2️⃣ Confondre prix de la part et valorisation. Pour 500 €, tu peux détenir 5 parts à 100 € ou 50 à 10 €. Le montant investi reste le même.

3️⃣ Additionner les lignes sans regarder ce qu’elles contiennent. Plusieurs indices peuvent détenir les mêmes entreprises.

4️⃣ Croire qu’un ordre passé en euros supprime le risque de change. Regarde les devises des actifs et la couverture éventuelle.

5️⃣ Choisir uniquement sur les performances de l’année passée.

6️⃣ Comparer un graphique avec dividendes réinvestis à un autre qui les ignore.

7️⃣ Oublier les frais fixes. Sur un ordre de 50 €, 1 € de frais représente déjà 2 %.

8️⃣ Confondre le dernier cours affiché et le prix auquel ton ordre sera exécuté.

9️⃣ Acheter un ETF à levier quotidien en supposant qu’il multipliera aussi la performance annuelle par le même chiffre.

🔟 Découvrir au moment de payer un projet que l’argent dont tu as besoin est investi sur un marché en baisse.

Quelle erreur ajouterais-tu à cette liste ?`),

  guide('premier-achat', 'Choisir son premier ETF, du projet au premier ordre', [9, 11, 20, 14], `« J’ai 100 € par mois à investir. Je prends quel ETF ? »

Avant de chercher un nom ou un code ISIN, je commencerais par une question toute simple.

Quand auras-tu besoin de cet argent ?

🏠 Si ces 100 € doivent compléter ton apport immobilier dans deux ans, imagine que ton placement perde 30 % juste avant la signature. Pourras-tu quand même acheter ?

Si la réponse est non, la priorité est de protéger ton apport. Le choix d’un ETF actions peut attendre.

🌍 Si tu épargnes sur plusieurs décennies et que tu acceptes le risque de perte, voici comment avancer.

1. Décris ce que tu veux détenir en une phrase. Par exemple, des actions de grandes et moyennes entreprises de pays développés.

2. Identifie un indice qui correspond à cette description. Regarde ses principaux pays et ses dix premières positions.

3. Vérifie que la part choisie est disponible sur ton compte et éligible à ton enveloppe.

4. Avec tes 100 €, regarde le prix d’une part et les frais de ton ordre. Si ton courtier ne permet que des parts entières, une part à 150 € demandera de regrouper tes versements.

5. Avant de valider, relis le nom, l’ISIN, la quantité et le montant total, frais inclus.

Un bon petit test pour finir : pourrais-tu expliquer en deux phrases ce que tu viens d’acheter et dans quelles circonstances tu pourrais perdre de l’argent ?`),

  guide('completer-world', 'Diversifier un MSCI World selon ce qui manque au portefeuille', [14, 15, 2, 8], `🌍 Tu détiens déjà un ETF MSCI World. Qu’est-ce qu’une deuxième ligne pourrait vraiment t’apporter ?

Tout dépend de ce qui te manque aujourd’hui.

🌏 Des pays supplémentaires ?

Le MSCI World couvre les grandes et moyennes entreprises des marchés développés. Un indice comme le MSCI Emerging Markets permet d’ajouter des marchés émergents.

🏭 Des entreprises plus petites ?

Le MSCI World Small Cap donne accès aux petites capitalisations des pays développés. Tu changes surtout la taille des entreprises que tu détiens.

📉 Moins de dépendance aux marchés actions ?

Avec un World, un ETF émergents et un ETF petites capitalisations, tu peux avoir trois lignes et rester investi à 100 % en actions.

Imaginons une année difficile :

• 8 000 € de World à −20 %
• 1 000 € d’émergents à −25 %
• 1 000 € de petites capitalisations à −30 %

Tes 10 000 € valent alors 7 850 €, soit une baisse de 21,5 %.

Cet exemple fictif illustre pourquoi plusieurs marchés peuvent baisser ensemble.

Si ton objectif est d’amortir les variations, regarde aussi la place de l’épargne disponible et des obligations dans ton patrimoine. Les obligations ont leurs propres risques, notamment de taux et de défaut.

Au moment d’ajouter une ligne, essaie de terminer cette phrase : « Ce que cet ETF m’apporte en plus, c’est… »`),

  guide('replication', 'Réplication physique ou synthétique, que détient ton ETF ?', [9, 12], `Tu ouvres la liste des titres détenus par ton ETF sur les actions américaines et tu tombes sur des entreprises européennes. Tu t’es trompé de fonds ? 👀

Avant de paniquer, regarde la ligne « méthode de réplication ».

🔵 La réplication physique

Le fonds achète les titres de l’indice. Il peut les détenir tous ou en sélectionner un échantillon pour essayer de reproduire son comportement.

Si l’indice contient plusieurs milliers de titres, le fonds peut donc en détenir moins.

🟠 La réplication synthétique

Dans un montage courant, le fonds détient un panier d’actions et conclut un contrat d’échange, appelé swap, avec une banque.

Imaginons que son panier progresse de 3 % et que l’indice visé gagne 5 %.

Dans cet exemple simplifié, la banque verse au fonds la différence de 2 points. Si le panier gagne 7 % et l’indice 5 %, c’est le fonds qui verse la différence. On laisse ici les frais de côté.

C’est pour ça que les titres en portefeuille peuvent être très différents des entreprises auxquelles tu es exposé.

🔎 Sur la fiche de l’émetteur, distingue bien la composition de l’indice et les positions du fonds.

Regarde aussi le risque de contrepartie du swap et les garanties prévues. Pour un ETF physique, vérifie notamment s’il pratique le prêt de titres et à quelles conditions.`),

  guide('monetaire', 'ETF monétaires, de l’€STR au rendement de ton placement', [5, 18, 22, 9], `💶 Un taux de 3 % affiché aujourd’hui sur un placement monétaire, ça donne combien sur 10 000 € pendant trois mois ?

Si le taux annualisé reste à 3 %, on obtient environ 75 € avant frais et fiscalité.

Mais si le taux passe à 2 % après le premier mois ?

• Premier mois à 3 % → environ 25 €
• Deux mois à 2 % → environ 33 €
• Total → environ 58 €

Le calcul est volontairement simplifié, avec des mois égaux et sans capitalisation. Les taux sont fictifs.

Pourquoi cette différence ?

Certains ETF dits monétaires cherchent à suivre un indice lié à l’€STR, un taux de référence qui mesure le coût auquel les banques empruntent des euros au jour le jour sur le marché de gros, sans garantie.

Le taux peut donc évoluer pendant que tu détiens l’ETF. Il peut même devenir négatif.

🔎 Avant d’y placer une somme pour quelques semaines, regarde :

• L’indice exact et l’éventuel ajustement appliqué à l’€STR
• Les frais du fonds
• Le coût de l’achat et de la revente
• La méthode de réplication et ses risques

Si l’achat et la vente te coûtent 10 € au total, ça pèse déjà lourd sur les 58 € de l’exemple.

Le capital d’un ETF classique de ce type n’est pas garanti. Pense aussi au délai nécessaire pour vendre tes parts et récupérer les fonds.`),

  guide('equiponderation', 'S&P 500 classique ou équipondéré, le poids de chaque entreprise', [3], `🇺🇸 Deux ETF peuvent détenir les mêmes 500 entreprises américaines et terminer l’année avec des performances très différentes.

Le poids de chaque entreprise suffit à changer le résultat.

Prenons un indice fictif de quatre sociétés 👇

• A pèse 70 %
• B pèse 15 %
• C pèse 10 %
• D pèse 5 %

A gagne 20 % et les trois autres perdent chacune 10 %.

📈 Avec les poids de départ, l’indice gagne 11 %.

Sur 10 000 €, tu termines avec 11 100 €.

⚖️ Si on donne 25 % à chaque entreprise au départ, le même scénario donne une baisse de 2,5 %.

Tes 10 000 € valent alors 9 750 €.

Soit 1 350 € d’écart, avec exactement les mêmes entreprises, hors frais et sans rééquilibrage pendant la période.

C’est le principe derrière les deux versions du S&P 500.

Dans l’indice classique, les poids dépendent de la capitalisation boursière ajustée du flottant.

Dans le S&P 500 Equal Weight, chaque entreprise revient à environ 0,2 % lors du rééquilibrage trimestriel. Entre deux rééquilibrages, les poids bougent avec les cours.

Tu réduis ainsi le poids des géants et tu augmentes celui des plus petites entreprises de l’indice. Tu conserves une exposition aux grandes valeurs américaines.

Tu préfères laisser les plus grosses entreprises prendre davantage de place ou redonner régulièrement le même poids à chacune ?`),

  guide('fiche', 'Lire la fiche d’un ETF en cinq minutes', [9, 20, 22], `📄 Tu viens de télécharger la fiche d’un ETF. Il y a quatre pages de tableaux, des graphiques et des sigles partout.

Par où commencer ?

Voici le parcours que tu peux suivre en cinq minutes 👇

⏱️ Minute 1 · L’identité

Vérifie l’ISIN de la part et le nom complet de l’indice. Un mot comme « Hedged », « ESG » ou « Equal Weight » peut changer ce que tu achètes.

⏱️ Minute 2 · Le contenu

Regarde les dix premières positions, leur poids total, puis les pays et les secteurs. Pour une réplication synthétique, vérifie que tu lis la composition de l’indice quand tu cherches ton exposition.

⏱️ Minute 3 · Les revenus et les devises

Les dividendes sont-ils réinvestis ou distribués ? Le fonds couvre-t-il le risque de change ? La devise dans laquelle tu passes ton ordre ne suffit pas pour le savoir.

⏱️ Minute 4 · Le graphique

Lis la légende avant de regarder la courbe. Quelle est la période ? Dans quelle devise ? Les dividendes sont-ils inclus ? Les données remontent-elles avant la création du fonds ?

⏱️ Minute 5 · Les coûts et les risques

Ouvre aussi le document d’informations clés, le DIC. Repère les coûts, l’indicateur de risque et la durée de détention recommandée.

🔖 Dernier réflexe : regarde la date du document. La première fiche que tu trouves sur Google peut être une ancienne version.`),

  guide('comparer', '10 critères pour départager deux ETF sur le même indice', [9, 20, 22, 21], `Deux ETF suivent le même indice. L’un affiche 0,12 % de frais annuels, l’autre 0,20 %.

Sur 10 000 € d’encours constant, l’écart théorique représente 8 € par an.

Voici les 10 points à mettre côte à côte avant de choisir 👇

1️⃣ L’indice exact
Même version, même traitement des dividendes, mêmes exclusions ?

2️⃣ La disponibilité
Les deux parts sont-elles accessibles chez ton courtier et dans ton enveloppe ?

3️⃣ Les revenus
Capitalisation ou distribution ?

4️⃣ Le change
L’une des parts couvre-t-elle le risque de change ?

5️⃣ La réplication
Physique complète, physique par échantillonnage ou synthétique ?

6️⃣ Les frais courants
Compare les chiffres issus de documents à jour et de même nature.

7️⃣ L’écart de performance avec l’indice
Sur plusieurs années communes, dans la même devise, revenus réinvestis. Les frais du fonds sont déjà reflétés dans sa performance.

8️⃣ L’encours et l’ancienneté
Vérifie si l’encours affiché concerne la part ou le fonds entier.

9️⃣ Le coût de l’ordre
Regarde le courtage et l’écart entre le meilleur prix acheteur et le meilleur prix vendeur.

🔟 Le prix d’une part
Si tu investis chaque mois en parts entières, combien peux-tu réellement acheter avec ton budget ?

Sur 12 achats par an, une différence de 1 € de courtage par ordre représente 12 €. C’est déjà plus que les 8 € du début.

Le résultat peut changer avec ton encours et la fréquence de tes achats.`),

  guide('facteurs', 'ETF factoriels, comprendre Value, Quality, Momentum et Minimum Volatility', [4, 23, 24], `🌍 Tu tapes « MSCI World » chez ton courtier et tu tombes sur World Quality, World Value, World Momentum…

Qu’est-ce que ces petits mots changent dans ton portefeuille ?

Imaginons quatre entreprises fictives.

🏷️ A dégage des bénéfices importants par rapport à son prix en Bourse.

Elle pourrait ressortir dans une stratégie Value, qui recherche des valorisations relativement faibles. Le risque, c’est qu’une entreprise soit bon marché parce que ses perspectives se dégradent.

🏅 B est rentable, peu endettée et ses bénéfices sont réguliers.

C’est le type de profil qu’une stratégie Quality peut privilégier. Encore faut-il regarder le prix que tu paies pour cette qualité.

📈 C a beaucoup mieux progressé que ses concurrentes ces derniers mois.

Elle pourrait prendre du poids dans une stratégie Momentum. Un retournement brutal peut lui coûter cher.

📉 D évolue assez différemment des autres entreprises.

Elle pourrait intéresser une stratégie Minimum Volatility si sa présence réduit les variations de l’ensemble du portefeuille. L’effet dépend aussi de la façon dont les titres évoluent entre eux.

Ces exemples simplifient les règles des indices. Une même entreprise peut cocher plusieurs cases.

Avant d’ajouter un ETF factoriel à ton World, regarde quelles entreprises et quels secteurs vont prendre davantage de poids. Un facteur peut rester à la traîne pendant plusieurs années.`),

  guide('couts', 'Les frais d’un ETF au-delà du taux affiché', [22, 9, 21, 11], `💸 Ton ETF affiche 0,20 % de frais par an. Pourtant, en l’achetant puis en le revendant quelques secondes plus tard, tu peux déjà avoir perdu plusieurs euros.

Voici où passe l’argent 👇

Imagine ce carnet d’ordres, avec suffisamment de parts disponibles :

• Meilleur prix pour acheter : 100,10 €
• Meilleur prix pour revendre : 99,90 €

Tu achètes 10 parts pour 1 001 €.

Si tu les revends immédiatement aux prix affichés, tu récupères 999 €.

L’écart de 2 €, c’est le coût de la fourchette achat-vente sur cet aller-retour.

Ajoute 1 € de courtage à l’achat et 1 € à la vente. Tu arrives à 4 € de coût au total, sans aucun changement du carnet d’ordres.

Et les 0,20 % dans tout ça ?

Sur un encours constant de 1 000 € pendant un an, ils représenteraient environ 2 €. Les frais courants sont prélevés au niveau du fonds, progressivement.

Il peut aussi y avoir des frais de change si ton courtier doit convertir tes euros pour exécuter l’ordre.

📌 Le piège quand tu fais tes comptes

Si tu pars de la performance publiée du fonds, les frais courants ont déjà été déduits. Les retirer encore une fois revient à les compter deux fois.

Pour connaître ton propre résultat, regarde aussi les montants réellement débités et crédités sur tes avis d’opéré.`),
]
