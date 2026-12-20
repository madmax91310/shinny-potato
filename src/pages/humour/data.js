export const ideas = [
  {
    id: 'cafe', title: 'Le café', fields: [['amount', 'Budget café mensuel (€)', 40, 20, 80], ['rate', 'Taux annuel effectif (%)', 5, 0, 9]],
    template: `À 18 ans, Paul a arrêté le café pour investir {amount} par mois.

À 60 ans, avec {rate} par an, ça ferait {total} hors frais et impôts.

Ce matin, il s’est enfin offert un expresso.

Il a mis trois sucres, puis il a demandé un chocolat chaud.`,
  },
  {
    id: 'retour', title: 'Le grand retour', fields: [['price', 'Prix d’achat (€)', 100, 40, 500]],
    template: `« +100 % ! Ce soir, c’est moi qui invite ! »

Prix d’achat de mon action → {price}
Au plus bas → {low}
Aujourd’hui → {price}

Gain en Bourse → {gain}
Addition → {bill}

Ma mère a pris le homard parce que je lui ai dit qu’on avait doublé.`,
  },
  {
    id: 'passif', title: 'La gestion passive', fields: [['checks', 'Consultations par jour', 12, 6, 30]],
    template: `Je cherche quelqu’un pour me remplacer deux semaines en août.

Sur l’année, j’ai fait 12 achats automatiques d’ETF et consulté mon portefeuille {views} fois.

Il n’y a aucun ordre à passer.

Il faut juste ouvrir l’appli, souffler du nez et la refermer.`,
  },
  {
    id: 'alerte', title: 'Le point d’entrée', fields: [['drop', 'Baisse attendue (%)', 10, 5, 30]],
    template: `J’attendais une baisse de {drop} pour acheter.

L’action est passée de 100 € à 150 €, puis de 150 € à {target}.

J’ai tenu parole.

J’ai payé {extra} de plus pour l’avoir en promo.`,
  },
  {
    id: 'diversification', title: 'La diversification', fields: [],
    template: `— Tu as quoi dans ton PEA ?
— Un ETF Monde.
— Et dans ton assurance vie ?
— Un ETF Monde.
— Et sur ton compte-titres ?
— Un ETF Monde.

J’ai surtout diversifié mes mots de passe.`,
  },
  {
    id: 'dividendes', title: 'Les dividendes', fields: [],
    template: `J’ai touché 2,40 € de dividendes ce matin.

J’ai immédiatement annoncé à ma femme que le portefeuille commençait à payer nos courses.

Elle m’a envoyé chercher le persil.`,
  },
  {
    id: 'horizon', title: 'Le long terme', fields: [],
    template: `— Votre horizon de placement ?
— 25 ans.
— Et vous voulez recevoir vos alertes de cours à quelle fréquence ?
— Vous faites quoi de plus court que la minute ?`,
  },
  {
    id: 'krach', title: 'Le krach', fields: [],
    template: `Dimanche, j’ai expliqué à mon frère que si la Bourse perdait 30 %, je vendrais ma voiture pour investir.

Lundi, mon ETF a perdu 2 %.

J’ai fermé l’appli et vérifié la cote de ma Clio.

Elle, au moins, elle tient.`,
  },
  {
    id: 'frais', title: 'Les frais', fields: [['capital', 'Capital constant (€)', 1000, 100, 1800, 20]],
    template: `J’ai passé mon samedi à comparer deux ETF.

Sur {capital} investis à valeur constante, passer de 0,20 % à 0,15 % de frais annuels me ferait économiser {saving} par an.

On a commandé à manger pour 32 €.

J’avais pas eu le temps de faire les courses.`,
  },
  {
    id: 'urgence', title: 'Le fonds d’urgence', fields: [],
    template: `On a enfin nos six mois de dépenses de côté.

Hier, le lave-linge est tombé en panne.

Ça fait deux jours qu’on lave nos chaussettes à la main pour ne pas toucher à l’épargne de précaution.`,
  },
  {
    id: 'cadeau', title: 'Le premier investissement', fields: [],
    template: `J’ai offert une part d’ETF Monde à mon fils pour ses 6 ans.

Je lui ai expliqué qu’il possédait maintenant un tout petit bout de milliers d’entreprises.

Il veut savoir dans laquelle on peut aller récupérer son cadeau.`,
  },
  {
    id: 'moyenne', title: 'Le prix de revient', fields: [],
    template: `J’ai acheté une action à 100 €.

À 50 €, j’en ai acheté une deuxième pour ramener mon prix moyen à {mean}.

J’ai voulu expliquer le principe à ma femme.

Elle est revenue avec une deuxième paire de bottes.`,
  },
  {
    id: 'bilan', title: 'Le bilan du mois', fields: [],
    template: `Mon portefeuille a gagné {change} ce mois-ci. 🚀

J’étais en train de choisir les emojis pour mon bilan quand ma banque m’a rappelé un petit détail.

J’ai versé {deposit}.`,
  },
  {
    id: 'retraite', title: 'La retraite anticipée', fields: [],
    template: `D’après mon tableur, je peux prendre ma retraite vendredi.

J’ai vérifié trois fois les formules.

C’est bon.

Il faut juste que je reprenne lundi.`,
  },
  {
    id: 'limite', title: 'L’ordre limite', fields: [],
    template: `J’ai placé un ordre d’achat à 49,99 €.

Le cours est descendu jusqu’à 50 €, puis il est remonté à 65 €.

Bonne nouvelle, j’ai toujours mes 49,99 €.

Et mon centime.`,
  },
  {
    id: 'crypto', title: 'Les cryptos', fields: [],
    template: `J’ai vendu toutes mes cryptos pour retrouver des week-ends tranquilles.

Samedi, j’ai regardé 17 fois combien j’aurais gagné si je ne les avais pas vendues.`,
  },
  {
    id: 'famille', title: 'Le conseiller familial', fields: [],
    template: `À Noël, mon beau-frère m’a demandé quelle action acheter.

J’ai refusé de lui donner un nom.

Il en a choisi une tout seul. Elle a perdu 40 %.

Cette année, il veut savoir pourquoi je l’ai laissé faire.`,
  },
  {
    id: 'independance', title: 'L’indépendance financière', fields: [],
    template: `On a calculé qu’avec 1 500 € de revenus passifs par mois, on pourrait vivre sans travailler en retournant chez mes parents.

Il manque juste leur accord.

Ils viennent de nous envoyer trois annonces de location.`,
  },
  {
    id: 'equilibre', title: 'Le rééquilibrage', fields: [],
    template: `Mon objectif, c’était {after} d’actions et 20 % de liquidités.

J’étais à {before} d’actions et {cash} de liquidités.

Depuis que le garagiste est passé, je suis pile à {after}.

Il est très bon.`,
  },
  {
    id: 'papier', title: 'Le mot de passe', fields: [],
    template: `Mon père a une stratégie absolument imparable pour ne jamais vendre dans la panique.

Il garde son mot de passe sur un bout de papier.

Depuis 2019, toute la famille participe à la recherche.`,
  },
]
