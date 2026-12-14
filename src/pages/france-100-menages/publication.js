import { salaryText } from './salary.js'

const attribution =
  /https?:|www\.|\b(?:sources?|insee|drees|eurostat|amf|banque de france|bdf|autorité des marchés financiers|bibliographie|références?(?= *:)|données(?= *:)|ocde|dares|banque centrale européenne|bce)\b|(?:^|\s)[\w.-]+\.(?:fr|org|com|eu)\b/i
export const containsSource = (text) =>
  attribution.test(
    text
      .normalize('NFKC')
      .replace(/prélèvements?\s+à\s+la\s+source\b/gi, '')
      .replace(/[\u200B-\u200D\uFEFF]/g, ''),
  )

// Les lettres a, b… suivent l’ordre des valeurs du portrait, sans arrondi intermédiaire.
export function publication(d, f, bank) {
  const { code, period: p, values: v, labels, mode, years } = d
  const [a, b, c, e, , h] = v.map((n) => (typeof n === 'number' ? f(n) : n))
  const date = p.replace(/^Fin/, 'fin').replace(/^Début/, 'début')
  const rows = () => labels.map((l, i) => l + ' • ' + f(v[i]) + ' ' + d.unit).join('\n')
  const signed = (n, digits) => (n > 0 ? '+' : n < 0 ? '−' : '') + f(Math.abs(n), digits)
  const other = (id) => {
    const x = bank.find((t) => t.code === id)
    if (!x || x.period !== p || x.source !== d.source || !x.values.length || !x.values.every(Number.isFinite))
      throw Error('Vérifier la fiche liée ' + id)
    return x.values
  }
  const scope = 'en France hors Mayotte'
  const metro = 'en France métropolitaine'
  if (years && !['P69', 'N08', 'P04', 'P07'].includes(code)) return d.text
  if (d.source === 'M') return d.text
  switch (code) {
    case 'E01':
      return `Si tout le patrimoine des ménages tenait dans un billet de 100 €, quelle somme reviendrait à la moitié qui possède le moins ?

${a} €. L’autre moitié se partagerait ${b} €.

C’est la répartition du patrimoine brut ${date} ${scope}. Votre maison compte pour sa valeur entière, même s’il vous reste vingt ans de crédit.`
    case 'E02':
      return `🏠 Votre maison vaut 800 000 €. À elle seule, vous place-t-elle parmi les 10 % des ménages les mieux dotés en patrimoine net ?

S’il vous reste 200 000 € à rembourser, elle pèse 600 000 € dans votre patrimoine net.

Ajoutez les autres biens et placements de votre ménage, puis déduisez vos autres dettes.

C’est ce total qu’il faut comparer au seuil de ${a} € ${scope} ${date} 👇`
    case 'E03':
      return `Sur les 250 000 € que vaut votre appartement, 70 000 € seulement entrent dans votre patrimoine net.

C’est le cas, par exemple, s’il vous reste 180 000 € à rembourser à la banque.

Pour comparer, ${date} ${scope}, la moitié des ménages avaient moins de ${a} € de patrimoine net. Cette fois, on compte tout, de la voiture au Livret A, dettes déduites.`
    case 'E04':
      return `À force de lire des discussions sur le PEA ici, on pourrait croire que tout le monde en a un 😅

${p}, ${a} % des ménages en détenaient un ${scope}.

Vous vivez en couple et chacun a son plan d’épargne en actions ? Deux plans, un seul ménage dans les chiffres.`
    case 'E05':
      return `Un Livret A pour les coups durs, une assurance-vie pour la retraite. Ces deux placements peuvent très bien cohabiter chez vous.

${p} ${scope}, ${a} % des ménages avaient un Livret A ou Bleu, contre ${b} % pour l’assurance-vie.

En additionnant ces deux pourcentages, on compterait votre ménage deux fois.`
    case 'E06':
      return `🔑 Vous venez de signer chez le notaire. Vous avez les clés… et 25 ans de crédit devant vous.

Vous comptez déjà parmi les propriétaires.

${p}, ${a} % des ménages ${scope} étaient propriétaires ou usufruitiers de leur résidence principale. Combien avaient fini de rembourser ? Ce chiffre seul ne le dit pas.`
    case 'E07':
      return `Votre tout dernier prélèvement de crédit passe demain. Aujourd’hui, vous faites encore partie des ménages endettés.

${p}, ${a} % des ménages ${scope} avaient au moins un emprunt en cours.

Que vous deviez encore 100 € ou 100 000 €, vous comptez pour un ménage.`
    case 'E08':
      return `Vous avez hérité. Votre conjoint, jamais. À vous deux, vous comptez quand même parmi les ménages qui ont déjà reçu un héritage.

${p}, c’était le cas de ${a} % des ménages ${scope}.

Une petite somme reçue il y a trente ans et une maison héritée la veille ont exactement le même poids ici.`
    case 'E09':
      return `Vos parents vous hébergent gratuitement le temps de réunir un apport. Chaque mois sans loyer vous rapproche de votre premier achat.

À lui seul, cet hébergement ne vous fait pas entrer dans les ${a} % de ménages qui avaient déjà reçu une donation déclarée ${scope} ${date}.

Une partie de l’aide familiale échappe donc à ce chiffre.`
    case 'E10':
      return `🚿 Le chauffe-eau lâche. Il faut trouver environ 1 000 € tout de suite, sans emprunter ni demander d’aide.

${p}, ${a} % des personnes ${metro} vivaient dans un foyer qui ne pouvait pas faire face par ses propres moyens à une dépense imprévue de cet ordre.

Cette proportion reste provisoire.`
    case 'E11':
      return `Passer ses vacances chez soi peut être un choix. Pour une partie des familles, partir une semaine dépasse le budget.

${p}, ${a} % des personnes ${metro} n’avaient pas les moyens de financer une semaine de vacances hors de chez elles.

Cette estimation est provisoire. Elle inclut aussi les enfants du foyer.`
    case 'E12':
      return `💶 Avec 4 000 € nets par mois, faites-vous partie des 10 % les mieux payés du privé en France ?

En ${p}, ${v[0] > 4000 ? 'il manquait ' + f(v[0] - 4000) + ' € par mois' : v[0] === 4000 ? 'vous étiez au seuil' : 'vous dépassiez le seuil de ' + f(4000 - v[0]) + ' € par mois'}. Le seuil était de ${a} €.

Pour comparer, prenez votre net avant impôt sur le revenu et ramenez-le à un temps plein.`
    case 'E13': {
      const mean = other('P01')[1]
      return `${mean > v[0] + 1 ? 'Dans le privé en France, vous pouvez gagner plus que la moitié des salariés et rester sous le salaire moyen.' : 'Dans le privé en France, la moyenne et la médiane se calculent différemment.'}

En ${p}, la moitié des salariés gagnaient moins de ${a} € nets par mois. La moyenne, elle, était de ${f(mean)} €.

${mean === v[0] ? 'Les deux repères coïncident ici.' : 'Ça fait ' + f(Math.abs(mean - v[0])) + ' € d’écart entre les deux.'} Une grosse augmentation du patron salarié peut relever la moyenne sans changer le salaire de la personne au milieu.

Montants avant impôt, en équivalent temps plein.`
    }
    case 'E14':
      return `Avant 30 ans, une voiture achetée 20 000 € à crédit peut peser 20 000 € dans votre patrimoine brut dès le premier jour.

Pour comparer, ${date} ${scope}, la moitié des ménages dont la personne qui gagnait le plus avait moins de 30 ans possédaient moins de ${a} € au total.

Si vous cherchez ce qu’il resterait après la vente, pensez à enlever le crédit.`
    case 'E15':
      return `💰 Entre 30 et 39 ans, quel patrimoine faut-il pour faire partie des 10 % de ménages les mieux dotés de sa tranche d’âge ?

${a} € de patrimoine brut ${date} ${scope}.

On retient l’âge de la personne qui gagne le plus dans le foyer. Et on compte les biens avant de déduire les emprunts, même si l’achat de la maison remonte à la semaine dernière.`
    case 'E16':
      return `🔑 À 28 ans, vous venez d’acheter le logement où vous vivez. Pour savoir à qui vous comparer, il faut aussi regarder les revenus de votre conjoint si vous vivez à deux.

${p}, ${a} % des ménages dont la personne qui gagnait le plus avait moins de 30 ans étaient propriétaires ou usufruitiers de leur résidence principale ${scope}.

Pour ceux qui ont acheté jeunes, qu’est-ce qui a rendu le projet possible ?`
    case 'E17':
      return `Une seule part de fonds suffit pour figurer dans ces chiffres. Un portefeuille de 100 000 € aussi.

${p} ${scope}, ${a} % des ménages de cadres détenaient des titres financiers, contre ${b} % des ménages d’ouvriers.

On retient la profession de la personne qui apporte le plus de revenus. Pour connaître les montants investis, il faudrait ouvrir les portefeuilles.`
    case 'E18':
      return `Combien de ménages passent à côté du livret d’épargne populaire alors qu’ils y ont droit ?

${p}, ${a} % des ménages avaient un LEP ${scope}.

On pourrait être tenté de répondre « ${f(100 - v[0])} % ». Parmi ceux qui n’en ont pas, il y a aussi tous ceux dont les revenus dépassent le plafond.`
    case 'E19':
      return `Dans un même foyer, le Livret A peut servir aux pépins de voiture et le LDDS aux prochaines vacances.

${p}, ${a} % des ménages ${scope} avaient un livret de développement durable et solidaire. Pour le Livret A ou Bleu, on était à ${f(other('E05')[0])} %.

Si vous avez les deux, est-ce que vous leur donnez deux rôles différents ?`
    case 'E20':
      return `Avant de fermer un vieux PEL, retrouvez sa date d’ouverture. C’est elle qui vous permet de vérifier son taux.

${p}, ${a} % des ménages ${scope} avaient un plan d’épargne logement.

Si vous avez gardé le vôtre, c’est pour le taux ou pour un projet d’achat ?`
    case 'E21':
      return `Vous achetez un studio pour compléter votre pension avec les loyers.

Vous préparez bien votre retraite. Mais le studio reste un placement immobilier.

${p}, ${a} % des ménages ${scope} détenaient un produit d’épargne retraite, comme un PER.`
    case 'E22':
      return `Quand votre entreprise vous verse une prime d’intéressement, vous préférez la toucher tout de suite ou la placer ?

${p}, ${a} % des ménages ${scope} détenaient de l’épargne salariale.

Difficile d’en déduire ce que choisissent les salariés. Le calcul inclut même les ménages sans salarié.`
    case 'E23':
      return `PEA et compte-titres ordinaire sont au coude-à-coude dans les foyers français.

${p} ${scope}, ${a} % des ménages détenaient un compte-titres ordinaire et ${f(other('E04')[0])} % un plan d’épargne en actions.

Seulement ${f(Math.abs(other('E04')[0] - v[0]))} point d’écart. Et si vous avez les deux, vous figurez des deux côtés.`
    case 'E24':
      return `Vous payez un loyer tous les mois, vous n’en touchez aucun… et vous êtes propriétaire.

C’est possible si vous êtes locataire en ville et gardez votre maison de famille pour les vacances.

${p}, ${a} % des ménages ${scope} possédaient un logement autre que leur résidence principale.`
    case 'E25':
      return `Un prêt pour la maison, un autre pour la voiture… et un seul ménage.

${p} ${scope}, ${a} % des ménages avaient un crédit immobilier et ${b} % un crédit à la consommation.

Additionnez les deux et vous trouvez ${f(v[0] + v[1])} %. Tous crédits confondus, la proportion était de ${f(other('E07')[0])} %. Les ménages qui cumulent plusieurs prêts expliquent pourquoi il faut se méfier de l’addition.`
    case 'E26':
      return `🌡️ ${a} % des personnes ${metro} n’avaient pas les moyens de chauffer suffisamment leur logement ${date}.

Ce chiffre provisoire mesure une difficulté financière. Les foyers qui choisissent de baisser le thermostat d’un degré ne sont pas tous dans cette situation.`
    case 'E28':
      return `Un café avec un ami, une place de cinéma… Pouvoir s’offrir un petit plaisir chaque semaine sans refaire les comptes.

${p}, ${a} % des personnes ${metro} déclaraient ne pas pouvoir dépenser librement une petite somme chaque semaine pour elles-mêmes, faute de moyens.

Cette estimation reste provisoire. La question ne fixe pas de somme en euros.`
    case 'E29':
      return `Un jour sur deux, pouvoir mettre au menu de la viande, du poisson ou un équivalent végétarien. Pour certains foyers, c’est déjà trop cher.

${p}, ${a} % des personnes ${metro} déclaraient ne pas en avoir les moyens.

Cette estimation provisoire porte sur la possibilité de payer ce repas, quel que soit le régime alimentaire choisi.`
    case 'N01':
      return salaryText(
        d,
        bank.find((t) => t.code === 'N10'),
        f,
      )
    case 'N02':
      return `🏠 Vous avez emprunté 200 000 € il y a dix ans. Pour vous comparer aux autres emprunteurs aujourd’hui, oubliez un instant le montant de départ.

${p} ${scope}, parmi les ménages qui avaient encore une dette immobilière, la moitié devait moins de ${b} €. Un sur dix devait encore plus de ${c} €.

Pour retrouver votre chiffre, ouvrez le tableau d’amortissement à la ligne du mois. La colonne s’appelle « capital restant dû ».`
    case 'N03':
      return `À trois avec ${b} € par mois, on a le même niveau de vie qu’une personne seule avec ${a} € ?

À l’arrondi près, oui, si vous êtes un couple avec un enfant de moins de 14 ans. Ces deux budgets correspondent au niveau de vie médian ${metro} en ${p}.

Pourquoi ne pas multiplier par trois ? À trois, on a souvent besoin de plus de place, mais rarement de trois cuisines 😅

On parle ici de revenu disponible, prestations comprises et impôts directs déduits.`
    case 'N04':
      return `📊 Livrets ou assurance-vie, le classement peut changer selon que vous comptez les détenteurs ou les euros placés.

${p} ${scope}, voilà la part des ménages qui détenaient chacun de ces placements 👇

${labels
  .map((l, i) => [l, v[i]])
  .sort((x, y) => y[1] - x[1])
  .map(([l, n]) => l + ' • ' + f(n) + ' %')
  .join('\n')}

Un vieux livret avec 10 € dessus compte autant qu’un livret au plafond. Pour savoir où les ménages ont placé le plus d’argent, il faudrait un tout autre classement.`
    case 'N05':
      return `💰 ${b} € de patrimoine ${mode.endsWith('nette') ? 'net' : 'brut'} ${mode.startsWith('Médiane') ? 'médian' : 'moyen'} par ménage à 30–39 ans. Et chez les quadragénaires ?

${p} ${scope}, on trouve ${c} € chez les 40 à 49 ans. On retient l’âge de la personne qui apporte le plus de revenus au ménage, ${mode.endsWith('nette') ? 'et on déduit les dettes de la valeur des biens et placements' : 'et on compte tous les biens et placements avant de déduire les dettes'}.

On compare deux générations qui n’ont pas forcément acheté aux mêmes prix. La différence ne vous dit donc pas combien il faudrait épargner en dix ans.`
    case 'N07':
      return `🏠 ${a} € de pierre pour 100 € de patrimoine brut des ménages ${scope} ${date}.

Le reste se partage entre ${b} € de patrimoine financier, ${c} € de biens professionnels et ${e} € d’autres biens, dont les voitures.

On a mis tous les patrimoines dans le même panier, avant déduction des dettes. À quoi ressemblerait la répartition sur vos propres 100 € ?`
    case 'N08': {
      const line = (row) => {
        const diff = row.at(-1) - row[0]
        return (
          f(row[0]) +
          ' % → ' +
          f(row.at(-1)) +
          ' % (' +
          signed(diff) +
          ' point' +
          (Math.abs(diff) >= 2 ? 's' : '') +
          ')'
        )
      }
      return `📊 Assurance-vie ou épargne logement, quel placement était le plus répandu en ${years[0]} ? Et en ${years.at(-1)} ?

Part des ménages qui en détenaient ${metro} aux deux dates 👇

Assurance-vie • ${line(a)}
PEL ou CEL • ${line(b)}

Vous pouvez garder un vieux PEL et ouvrir une assurance-vie. Dans ce cas, votre ménage compte dans les deux lignes.`
    }
    case 'N09':
      return `${a} % des ménages endettés avaient un crédit à la consommation ${scope} ${date}.

Si vous avez fini de rembourser tous vos emprunts, vous sortez du calcul.

Même si le prêt pour la maison court encore vingt ans et qu’il ne reste qu’une mensualité sur la voiture, le crédit auto compte toujours.`
    case 'N10':
      return `💶 10 000 € nets par mois dans le privé en France, ça suffit pour entrer dans le top 1 % ?

En ${p}, le seuil était de ${b} € par mois. Pour les 5 % les mieux payés, il se situait à ${a} €.

Ça fait ${f(v[1] - v[0])} € par mois entre ces deux repères !

Salaires avant impôt, en équivalent temps plein. Vos dividendes et vos loyers n’entrent pas dans le calcul.`
    case 'N11':
      return `🔑 En moyenne, les personnes qui ont hérité d’un logement ancien avaient ${c} ans.

Pour une donation, les bénéficiaires avaient ${b} ans en moyenne. Et pour un achat, ${a} ans.

Ces moyennes portent sur la période ${p} en France hors Alsace, Moselle et Mayotte. Parmi les acheteurs, on trouve aussi bien ceux qui signent pour leur premier studio que ceux qui en sont à leur troisième maison.`
    case 'N12':
      return `💰 Avec un million d’euros de patrimoine ${mode.toLowerCase()}, votre ménage franchit-il le seuil des 5 % les mieux dotés ?

${v[1] > 1000000 ? 'Non, il manque encore ' + f(v[1] - 1000000) + ' €.' : v[1] === 1000000 ? 'Vous êtes exactement au seuil.' : 'Oui, vous dépassez le seuil.'}

Voici les trois repères ${scope} ${date} 👇

${rows()}

${mode === 'Net' ? 'Additionnez tous les biens et placements du ménage, puis retirez ce qu’il reste à rembourser.' : 'Pour cette comparaison en brut, la maison compte pour sa valeur entière, même si vous venez de commencer à rembourser le prêt.'}`
    case 'N13':
      return `${f(Math.abs(v[0] - v[2]))} € ${mode === 'Net' ? 'nets' : 'bruts'} d’écart chaque mois entre les salaires moyens de l’industrie et de la construction.

Les salaires mensuels moyens ${mode === 'Net' ? 'nets avant impôt' : 'bruts'} dans le privé en France en ${p}, ramenés à un temps plein 👇

${rows()}

Les métiers diffèrent d’un secteur à l’autre. Si vous avez changé de secteur en gardant le même métier, ça s’est vu sur votre fiche de paie ?`
    case 'N14':
      return `${f(Math.abs(v[0] - v[1]))} € d’écart par an entre actifs et retraités. Vous ne pouvez pas simplement retrancher cette somme de votre budget pour préparer votre retraite.

En ${p} ${metro}, le niveau de vie médian était de ${a} € par an chez les actifs adultes, chômeurs compris, contre ${b} € chez les retraités.

Si vous partez à la retraite et que votre conjoint travaille encore, vous partagez pourtant le même niveau de vie. Tout le revenu du foyer entre dans le calcul.`
    case 'N15':
      return `Vous épargnez ${b} % de vos revenus. Vous êtes pile au milieu du classement en France ?

Impossible à dire. Au ${p}, sur 100 € de revenu disponible brut, l’ensemble des ménages a consommé ${f(v[0], 2)} € et épargné ${f(v[1], 2)} €.

Imaginez deux foyers qui gagnent 2 000 € et 8 000 € par mois. Le premier dépense tout, le second met ${f(v[1] * 100)} € de côté.

À eux deux, ils épargnent ${b} % de leurs revenus. Pourtant, aucun des deux n’épargne à ce rythme.

Les chiffres du trimestre peuvent encore être révisés.`
    case 'N16':
      return `🏡 La dernière mensualité de la maison vient de passer. Dans quelques mois, la taxe foncière sera de nouveau là.

${p} ${scope}, sur 100 € de revenus des propriétaires sans prêt à rembourser pour leur résidence principale, il fallait encore compter en moyenne…

${f(v[0], 2)} € d’énergie
${f(v[1], 2)} € de taxe foncière
${f(v[2], 2)} € d’eau et de charges

Et si la toiture est à refaire, c’est en plus.`
    case 'N17':
      return `Dans le privé en France en ${p}, ${v[2] === v[3] ? 'ouvriers et employés avaient le même salaire moyen.' : (v[2] > v[3] ? 'les ouvriers' : 'les employés') + ' gagnaient en moyenne ' + f(Math.abs(v[2] - v[3])) + ' € de plus par mois que ' + (v[2] > v[3] ? 'les employés.' : 'les ouvriers.')}

Pour comparer, voici les salaires mensuels ${mode === 'Net' ? 'nets avant impôt' : 'bruts'} ramenés à un temps plein 👇

${rows()}`
    case 'N18':
      return `${f(Math.abs(v[0] - v[2]))} € nets par mois séparent les salaires moyens de la fonction publique d’État et de la territoriale.

En ${p} ${scope}, les moyennes mensuelles avant impôt, en équivalent temps plein, étaient de…

${rows()}

Un agent qui passe d’une mairie à un ministère ne gagne pas automatiquement la différence. Les métiers ne sont pas répartis de la même façon.`
    case 'N19':
      return `Les ménages les plus aisés peuvent aussi avoir des mensualités à payer.

${p} ${scope}, parmi les 10 % de ménages au niveau de vie le plus élevé, ${b} % avaient un emprunt en cours, contre ${a} % parmi les 10 % les plus modestes.

Quand on n’a aucun crédit, la statistique ne dit pas si on a payé comptant, renoncé à un achat ou essuyé un refus.`
    case 'N20':
      return `Chez les 1 % de ménages les mieux dotés en patrimoine brut, les biens professionnels pèsent ${v[0] > v[1] ? 'plus lourd que' : v[0] === v[1] ? 'autant que' : 'moins lourd que'} l’immobilier.

Pour 100 € de patrimoine brut dans ce groupe ${date} ${scope} 👇

${rows()}

Si vous comparez votre patrimoine à celui d’un entrepreneur, pensez à vérifier si la valeur de sa société est comprise dans le total.`
    case 'N23':
      return `Un ressort qui dépasse, des coussins affaissés… et un canapé qu’on garde encore un peu, faute de pouvoir en acheter un autre.

${p} ${metro}, ${a} % des personnes vivaient dans un foyer qui n’avait pas les moyens de changer ses meubles usés ou abîmés.

C’est le genre d’achat qu’on peut parfois repousser. Dans un budget mensuel, on finit facilement par l’oublier.`
    case 'N24':
      return `Avec 2 300 € par mois, êtes-vous sous le seuil de pauvreté ?

${v[1] <= 2300 && v[0] <= 2300 && v[2] > 2300 ? 'Pour une personne seule ou un couple sans enfant, non. Pour un couple avec un enfant de moins de 14 ans, oui.' : 'Tout dépend de la composition du foyer.'}
 En ${p} ${metro}, les seuils mensuels étaient d’environ…

${a} € pour une personne seule
${b} € pour un couple
${c} € pour un couple avec un enfant de moins de 14 ans

On compare le revenu disponible de toute la famille, prestations comprises et impôts directs déduits.`
    case 'N25':
      return `Quand un logement ancien change de propriétaire, il n’y a pas toujours de panneau « À vendre » devant la porte.

Sur la période ${p} en France hors Alsace, Moselle et Mayotte, ${f(v[0] + v[1])} logements anciens par an en moyenne ont été transmis par succession et ${c} par donation.

Parmi les logements hérités, ${b} ont aussi été vendus dans l’année. Si vous héritez d’un appartement avec vos frères et sœurs et que vous le revendez aussitôt, il figure dans les deux histoires.`
    case 'N26':
      return `🚜 ${a} € de patrimoine ${mode.endsWith('nette') ? 'net' : 'brut'} ${mode.startsWith('Médiane') ? 'médian' : 'moyen'} chez les ménages d’agriculteurs. Combien peuvent-ils vraiment dépenser ?

${p} ${scope}, on compte aussi les biens professionnels du ménage, ${mode.endsWith('nette') ? 'dettes déduites' : 'avant déduction des dettes'}.

Un tracteur peut valoir cher et rester indispensable pour travailler.`
    case 'N27':
      return `Vous tirez l’essentiel de vos revenus d’activité de votre travail indépendant et donnez quelques cours comme salarié. Vos deux rémunérations entrent dans le calcul.

En ${p} ${scope}, chez les personnes qui gagnaient leur vie principalement à leur compte, le revenu d’activité moyen atteignait ${b} € sur l’année. La moitié avait perçu moins de ${a} €.

Quelques mois d’activité dans l’année suffisent pour figurer dans cette moyenne annuelle.`
    case 'N29':
      return `À deux, on partage le loyer… et souvent la facture de chauffage.

${p} ${scope}, après aides, le logement absorbait ${a} % des revenus des personnes seules et ${b} % de ceux des couples sans enfant.

On compare les ménages dont la personne de référence avait moins de 65 ans, propriétaires et locataires réunis.`
    case 'N30':
      return `Dans le privé, le salaire médian des hommes dépasse celui des femmes de ${a} € nets par mois. Et à l’entrée des 10 % les mieux payés ?

En France en ${p}, le seuil des hommes dépassait celui des femmes de ${b} € nets par mois, avant impôt et en équivalent temps plein.

On compare deux classements de salaires. Les métiers et les responsabilités peuvent être très différents d’un classement à l’autre.`
    case 'N31':
      return `📈 Votre PEA affiche 18 000 €, dont 2 000 € en espèces en attente d’investissement. Quel chiffre comparer à la moyenne ?

16 000 €. ${p}, la valeur moyenne des titres par PEA en France était de ${a} €, hors PEA-PME.

Et pour savoir si vous êtes dans la moitié du haut ou celle du bas ? Il faudrait la médiane.`
    case 'N32':
      return `Vous achetez le même ETF une fois par mois, en une seule transaction à chaque fois. Au bout de six mois, vous êtes toujours un seul investisseur… mais vous avez déjà fait six transactions.

Au ${p}, on a recensé ${b} millions de transactions sur ETF et ${a} millions sur actions cotées dans l’Union européenne pour les particuliers français. Seules les transactions déclarées dans le périmètre suivi sont comptées.

Même un seul ordre peut être exécuté en plusieurs fois.`
    case 'P01':
      return `💶 ${a} € bruts par mois. Vous sauriez dire combien ça donne en net ?

Dans le privé en France en ${p}, on passe de ${a} € bruts à ${b} € nets avant impôt, en moyenne et en équivalent temps plein.

Ça fait ${f(v[0] - v[1])} € d’écart entre les deux moyennes. Selon votre statut et vos cotisations, vous pouvez très bien obtenir un autre net avec ce même brut.`
    case 'P02': {
      const max = Math.max(...v)
      return `Dans quelle tranche de 100 € trouve-t-on le plus de salaires entre 1 500 et 2 000 € nets par mois ?

En ${p} dans le privé en France, ${v.filter((n) => n === max).length === 1 ? 'la tranche la plus fréquente est celle de ' + labels[v.indexOf(max)] : 'plusieurs tranches sont à égalité en tête, ' + labels.filter((_, i) => v[i] === max).join(' et ')}. Cela représente environ ${f(max * 1000)} équivalents temps plein${v.filter((n) => n === max).length === 1 ? '' : ' par tranche'}.

La médiane, elle, se situe à ${f(other('E13')[0])} € avant impôt. La tranche la plus fréquentée et le milieu du classement sont deux repères différents.`
    }
    case 'P03':
      return `Vous avez gardé le même employeur et le même temps de travail pendant deux années complètes. La deuxième ligne du graphique vous concerne directement 👇

Dans le privé en France en ${p}, le salaire net moyen en équivalent temps plein a varié de ${signed(v[0])} % une fois l’inflation déduite.

Pour les salariés restés chez le même employeur les deux années entières à durée de travail inchangée, on arrive à ${signed(v[1])} %.

Les départs et les embauches modifient aussi la moyenne générale.`
    case 'P04':
      return `💶 Entre ${years[0]} et ${years.at(-1)}, le salaire ${mode === 'Moyenne' ? 'moyen' : 'médian'} du privé a-t-il progressé plus vite que les prix en France ?

${signed((a.at(-1) / a[0] - 1) * 100, 1)} % une fois l’inflation déduite, en net avant impôt et en équivalent temps plein.

${mode === 'Moyenne' ? 'Une poignée de très fortes augmentations peut faire bouger la moyenne sans que vous voyiez la différence sur votre fiche de paie.' : 'On regarde le milieu du classement à deux dates. La personne qui occupait cette place en ' + years[0] + ' a très bien pu décrocher une promotion depuis.'}`
    case 'P05':
      return `${a} % ou ${b} % d’écart de rémunération entre femmes et hommes dans le privé ?

En ${p} en France, les femmes gagnaient en moyenne ${a} % de moins que les hommes en équivalent temps plein. Si on compare le revenu salarial annuel moyen par personne, l’écart atteint ${b} %.

Un contrat de six mois ou un temps partiel pèse alors de tout son poids dans le calcul.`
    case 'P06':
      return `${f(Math.abs(v[0] - v[1]))} € nets par mois séparent deux groupes de jeunes salariés. Les uns ont décroché leur diplôme, les autres ont arrêté en dernière année.

Parmi les jeunes entrés en sixième en 2007 ${scope} et salariés en ${p}, ceux qui avaient obtenu le diplôme le plus élevé tenté gagnaient en moyenne ${a} € nets par mois. Ceux qui avaient abandonné en dernière année touchaient ${b} €.

On ne peut pas attribuer les ${f(Math.abs(v[0] - v[1]))} € d’écart au seul diplôme. Les profils diffèrent aussi.`
    case 'P07':
      return `⏱️ La même semaine de 35 heures au Smic en ${years[0]} et en ${years.at(-1)}, ça fait combien d’écart sur la fiche de paie ?

${f(Math.abs(a.at(-1) - a[0]) * 35, 2)} € bruts pour une semaine.

En France hors Mayotte, une heure au Smic valait en moyenne ${f(a[0], 2)} € bruts en ${years[0]}, contre ${f(a.at(-1), 2)} € en ${years.at(-1)}.

Pour savoir ce que vous pouviez acheter avec cette heure de travail, il faudrait aussi comparer les prix du panier de courses.`
    case 'P08':
      return `À votre compte, vous terminez l’année avec 5 000 € de pertes. Dans le calcul du revenu moyen, votre activité peut tout de même apparaître avec un revenu de 0 €.

En ${p} ${scope}, ${a} % des indépendants hors agriculture et micro-entreprises avaient un revenu nul ou déficitaire.

Pour la moyenne de ce groupe, les déficits sont ramenés à zéro. Un indépendant qui a perdu de l’argent compte donc autant qu’un autre qui a tout juste équilibré ses comptes.`
    case 'P09':
      return `${b} € par mois en moyenne pour les micro-entrepreneurs. Un salaire perçu à côté ne figure pas dans ces ${b} €.

En ${p} ${scope} et hors agriculture, ce montant couvre leur seule activité indépendante.

Chez les autres indépendants, la moyenne atteignait ${a} € par mois, déficits ramenés à zéro.`
    case 'P10':
      return `🩺 ${a} € par mois pour les médecins et dentistes à leur compte. Et pour les vétérinaires ?

Voici les revenus mensuels moyens d’activité indépendante ${scope} en ${p}, hors micro-entrepreneurs 👇

${rows()}

Pour comparer ce que rapporte une heure de travail, il manque une ligne essentielle. Combien d’heures chacun a-t-il travaillées ?`
    case 'P11':
      return `Le stand du marché et la boutique en ligne ont un point commun. Tous deux relèvent du commerce hors magasin.

Fin ${p} ${scope}, ils représentaient ${a} % des indépendants du commerce de détail hors magasin, contre ${b} % en magasin.

On compte ici les indépendants de chaque catégorie. Le chiffre d’affaires des boutiques, lui, ne pèse pas dans ce pourcentage.`
    case 'P12':
      return `Dans la fonction publique d’État, ${f(Math.abs(v[0] - v[1]))} € nets par mois séparent les salaires médians des fonctionnaires et des autres agents.

En ${p} ${scope}, la moitié des fonctionnaires gagnaient moins de ${a} € nets par mois. Pour les autres agents de l’État, le seuil était de ${b} €.

Tous les salaires sont ramenés à un temps plein, avant impôt. Les emplois occupés diffèrent aussi selon le statut.`
    case 'P13':
      return `Dans la fonction publique d’État, deux fonctionnaires de la même catégorie peuvent avoir des salaires très différents.

En ${p} ${scope}, en catégorie A, le seuil des 10 % les mieux payés valait ${a} fois celui des 10 % les moins payés.

Le rapport était de ${b} en catégorie B et de ${c} en catégorie C. On compare les salaires nets avant impôt en équivalent temps plein, à l’intérieur de chaque catégorie.`
    case 'P14':
      return `Une heure de travail en Allemagne, en France ou en Espagne, ça remplit le même panier de courses ?

En ${p}, une fois les différences de prix prises en compte, le salaire horaire brut moyen représentait ${a} unités de pouvoir d’achat en Allemagne, ${b} en France et ${c} en Espagne.

Ces unités servent à comparer ce que l’on peut acheter. Le calcul porte sur les entreprises d’au moins dix salariés, hors agriculture et administrations publiques.`
    case 'P15':
      return `Parmi les 1 % d’emplois les mieux rémunérés du privé, quelle place occupent les femmes ?

En France en ${p}, leur part était de ${c} %. Dans la tranche située entre les 4ᵉ et 5ᵉ centiles, elle était de ${a} %.

On a classé les emplois par rémunération en équivalent temps plein. Il faudrait comparer les mêmes postes pour mesurer un écart de salaire à travail égal.`
    case 'P16':
      return `À 30 ans comme à 55 ans, on peut changer de poste sans quitter son entreprise.

Sur la période ${p} ${scope}, ${b} % des salariés du privé de 55 à 59 ans sont restés dans la même entreprise, contre ${a} % des 30 à 35 ans.

Une mobilité interne compte donc comme une année de plus chez le même employeur. Et parmi ceux qui partent, tous n’ont pas choisi de le faire.`
    case 'P17':
      return `Sept mois à 1 800 € nets, puis cinq mois sans revenu d’activité. Rapporté à douze mois, ça donne 1 050 € par mois.

En Auvergne-Rhône-Alpes en ${p}, ${a} % des actifs en emploi avaient perçu moins de 1 200 € nets par mois en moyenne sur l’année, soit à peu près le Smic de l’époque.`
    case 'P18': {
      const net = mode === 'Net',
        sum = net ? 150000 : 250000
      const i = v.findIndex((n) => n >= sum)
      const position =
        i === -1
          ? 'Vous dépassez le seuil des 10 % les mieux dotés.'
          : v[i] === sum
            ? 'Vous êtes au seuil de ' + (i + 1) * 10 + ' %.'
            : i === 0
              ? 'Vous êtes sous le premier décile.'
              : 'Avec cette maison pour seul bien, vous êtes entre les seuils de ' +
                i * 10 +
                ' % et ' +
                (i + 1) * 10 +
                ' %.'
      const line = (j) => (j + 1) * 10 + ' % des ménages avaient moins de ' + f(v[j]) + ' €.'
      return `🏠 Vous avez acheté à deux. Aujourd’hui, votre maison vaut 250 000 € et il vous reste 100 000 € à rembourser.

Supposons que ce soit votre seul bien, sans épargne ni autre dette. Votre patrimoine brut à deux est de 250 000 €. Une fois le crédit déduit, il vous reste 150 000 € de patrimoine net.

Où vous placent ces ${f(sum)} € de patrimoine ${mode.toLowerCase()} parmi les ménages ${scope} ${date} ? 👇

${[...new Set([Math.max(0, i === -1 ? 7 : i - 1), i === -1 ? 8 : Math.max(1, i)])].map(line).join('\n')}

${position}`
    }
    case 'P19':
      return `Deux ménages possèdent chacun 250 000 € de biens. Le premier vient d’emprunter, le second a fini de rembourser. Au classement par patrimoine brut, ils sont à égalité.

${p} ${scope}, parmi les ménages situés entre les 50ᵉ et 60ᵉ centiles, les dettes représentaient ${b} € pour 100 € de biens. On a additionné les dettes de toute la tranche et comparé le total à la valeur de tous ses biens. Chez le second ménage de notre exemple, c’est zéro.`
    case 'P20':
      return `Sur 100 € de patrimoine brut, combien y a-t-il d’immobilier quand on approche du milieu du classement ?

${p} ${scope}, en classant les ménages par patrimoine brut, l’immobilier pesait ${c} % du total entre les 40ᵉ et 50ᵉ centiles, contre ${e} % entre les 50ᵉ et 60ᵉ.

Dans la tranche juste en dessous, entre les 30ᵉ et 40ᵉ centiles, on était à ${b} %. Les crédits restent à déduire pour passer au net.`
    case 'P21':
      return `Si vous classez les ménages par la valeur de leurs placements, les 10 % du haut possèdent ${a} % du patrimoine financier.

Et si vous recommencez avec la valeur de leurs biens immobiliers ?

Les 10 % du haut détiennent ${b} % de l’immobilier. On ne retrouve pas forcément les mêmes ménages aux premières places.

Ces deux classements portent sur la France hors Mayotte ${date}.`
    case 'P22':
      return `Un jeune actif très bien payé peut avoir moins de patrimoine qu’un retraité aux revenus modestes qui a fini de payer sa maison.

${p} ${scope}, dans le quart des ménages au niveau de vie le plus élevé, un sur dix possédait moins de ${a} € de patrimoine brut.

Dans le quart le plus modeste, un sur dix possédait plus de ${b} € avant déduction des dettes.`
    case 'P23':
      return `À 35 ans, ${b} € de patrimoine financier en moyenne. Combien pourriez-vous récupérer dès demain ?

Impossible de le savoir avec ce chiffre. Il inclut aussi des placements de long terme comme l’assurance-vie.

C’est une moyenne lissée par âge pour tout le ménage ${date} ${scope}. On retient l’âge de la personne qui gagne le plus.`
    case 'P24':
      return `${f(v[0] - v[1])} points d’écart entre posséder un bien immobilier et être propriétaire du logement où l’on vit.

${p} ${scope}, ${a} % des ménages détenaient de l’immobilier et ${b} % leur résidence principale, usufruitiers compris.

Parmi les premiers, on trouve par exemple des familles qui louent près de leur travail et possèdent une maison ailleurs.`
    case 'P25':
      return `On peut faire partie des 10 % de ménages les mieux dotés en patrimoine brut sans avoir un seul titre en portefeuille.

${p} ${scope}, ${c} % de ces ménages détenaient des valeurs mobilières, comme des actions, des obligations ou des parts de fonds.

On peut aussi être exposé aux marchés à travers une assurance-vie.`
    case 'P26':
      return `${a} € de patrimoine brut médian pour les ménages qui avaient déjà reçu une donation déclarée, contre ${b} € pour l’ensemble des ménages.

Faut-il en déduire que la donation était de ${f(Math.abs(v[0] - v[1]))} € ?

On mesure tout ce qu’ils possédaient ${date} ${scope}. Il peut s’être écoulé trente ans entre le passage chez le notaire et l’enquête.`
    case 'P27':
      return `💶 Quel patrimoine reste-t-il aux ménages qui ont déjà fait une donation ?

${p} ${scope}, la moitié d’entre eux possédaient encore plus de ${a} € de patrimoine brut. La moyenne atteignait ${b} €.

On regarde ce qu’ils possèdent au moment de l’enquête, avant déduction des dettes. Le montant du chèque signé chez le notaire peut être bien plus modeste.`
    case 'P28':
      return `Vous héritez d’un appartement avec votre frère et votre sœur. Dans les chiffres, ça fait un seul logement et trois héritiers.

Sur la période ${p}, chaque année en moyenne, ${a} logements anciens ont été transmis par succession et ${b} personnes ont hérité d’un logement en France hors Alsace, Moselle et Mayotte.

Un bien peut avoir plusieurs héritiers. Et une seule personne peut hériter de plusieurs biens.`
    case 'P29':
      return `🔑 Vous pouvez devenir propriétaire avant 31 ans sans avoir signé de contrat de prêt. C’est le cas, par exemple, si vous recevez un logement en donation.

Dans l’ancien, sur la période ${p}, ${a} % des donations de logements concernaient un bénéficiaire de 30 ans ou moins en France hors Alsace, Moselle et Mayotte.

L’âge seul ne dit pas si le logement venait des parents ou des grands-parents.`
    case 'P30':
      return `🏠 Chez le notaire, acheteurs et vendeurs de logements anciens ont en moyenne ${f(Math.abs(v[0] - v[1]))} ans d’écart.

Dans l’ancien, sur la période ${p}, les acheteurs avaient en moyenne ${a} ans, contre ${b} ans pour les vendeurs, en France hors Alsace, Moselle et Mayotte.

On compte aussi ceux qui ont déjà acheté auparavant. On ne peut donc pas en déduire à quel âge on devient propriétaire pour la première fois.`
    case 'P32':
      return `💸 Combien d’argent frais est arrivé sur les PEA en ${p.slice(-4)} ?

${a} millions d’euros versés, ${b} millions retirés. Solde net hors PEA-PME en France, ${signed(v[2])} millions d’euros.

Vous pouvez faire un virement sur votre PEA un lundi et attendre trois mois avant de passer un ordre. Les versements ne disent donc pas combien a été investi en Bourse.`
    case 'P33':
      return `Le temps de réunir de quoi acheter une part entière d’ETF, votre argent reste sur le compte espèces du PEA.

${p}, les PEA en France totalisaient ${f(v[1] / 1000, 2)} milliards d’euros en espèces et ${f(v[0] / 1000, 2)} milliards en titres, hors PEA-PME.

Un dividende vient de tomber, vous avez vendu une ligne… Qu’est-ce qui vous amène à garder des liquidités sur votre plan ?`
    case 'P34':
      return `En ${p.slice(-4)}, ${a} PEA ont été fermés avant leur cinquième anniversaire en France.

Ce chiffre est à rapporter aux ${f(v[0] + v[1])} plans clôturés dans l’année, hors PEA-PME.

Votre plan vient de fêter ses cinq ans et vous le gardez ? Il ne figure dans aucun des deux groupes. On regarde seulement les clôtures de l’année.`
    case 'P35':
      return `Sur un PEA-PME, vous pouvez chercher longtemps le cours du jour de certaines actions.

${p}, les actions non cotées représentaient ${a} % de la valeur des titres détenus sur ces plans en France.

Quelques gros portefeuilles peuvent peser lourd dans le total. La composition de votre propre plan peut être très différente.`
    case 'P36':
      return `🇫🇷 ${a} % de titres français dans les PEA ${date}. Où sont passés les ETF Monde ?

On regarde ici l’origine des titres détenus dans les plans. La part française atteint ${b} % sur les PEA-PME.

Un fonds français peut très bien vous exposer aux marchés étrangers. Pour savoir quelle part de votre portefeuille dépend de la Bourse de Paris, regardez aussi ce que suivent vos fonds.`
    case 'P37':
      return `📈 Combien y avait-il de PEA en France ${date} ? Deux chiffres peuvent vous faire hésiter.

${a} plans hors PEA-PME.
Dont ${b} comptes-titres.

La différence donne-t-elle le nombre de PEA sur lesquels personne n’a passé d’ordre dans l’année ? Impossible à savoir sans regarder l’activité des plans.`
    case 'P38':
      return `Vous rachetez des actions après dix ans de pause. Vous pouvez apparaître comme un nouvel acheteur.

Au ${p}, parmi les nouveaux acheteurs observés, environ ${a} sont passés par un prestataire établi en France et ${b} par un prestataire établi ailleurs dans l’Union européenne.

À l’étranger, seule une partie des titres est suivie. Et l’historique des achats commence en 2018.`
    case 'P39':
      return `Vous achetez votre premier ETF en mars et votre première action en direct en juin. Vous pouvez faire votre entrée dans les deux classements la même année.

Au ${p}, parmi les particuliers français, on a observé environ ${a} nouveaux acheteurs d’ETF et ${b} nouveaux acheteurs d’actions en direct.

On regarde les achats suivis depuis 2018 en France et dans le reste de l’Union européenne. Additionner les deux lignes vous compterait deux fois.`
    case 'P40':
      return `📊 Vous achetez un ETF en janvier. Vous le revendez en avril.

Dans les chiffres du premier trimestre, vous comptez pour un investisseur.
Dans ceux du deuxième aussi.

Et pourtant, vous êtes toujours tout seul 😅

Combien de particuliers français ont acheté ou vendu des ETF au premier semestre ${p.slice(-4)} ? Sur les transactions suivies en France et dans le reste de l’Union européenne, on en compte…

• ${a} au premier trimestre
• ${b} au deuxième

Additionnez les deux et vous comptez deux fois tous ceux qui ont passé au moins un ordre exécuté par trimestre.`
    case 'P41':
      return `Entre un placement qui rapporte un peu plus et un autre qui vous laisse récupérer l’argent demain, lequel choisiriez-vous ?

En ${p}, des adultes en France ont cité leurs trois principaux critères de choix.

Le risque • ${a} %
La disponibilité • ${b} %
Le rendement • ${c} %

Si vous avez cité les trois, vous comptez dans les trois lignes. Voilà pourquoi le total dépasse 100 %.`
    case 'P42':
      return `Le loyer part demain. Aujourd’hui, l’argent est encore sur votre compte et il entre dans les statistiques des dépôts à vue.

À la fin du ${p} en France, les ménages détenaient ${a} milliards d’euros en billets, pièces et dépôts à vue.

Sur le trimestre, le flux net corrigé des variations saisonnières était de ${signed(v[1])} milliard d’euros. L’encours, lui, s’est constitué sur bien plus de trois mois.`
    case 'P43': {
      const flow = (n) =>
        !n
          ? 'flux net nul à la précision publiée'
          : f(Math.abs(n)) +
            ' milliard' +
            (Math.abs(n) >= 2 ? 's' : '') +
            ' d’euros ' +
            (n > 0 ? 'd’entrées nettes' : 'de sorties nettes')
      return `📈 Votre contrat a pris de la valeur cette année. Combien avez-vous versé dessus ?

Peut-être rien du tout. Vos unités de compte ont pu progresser sans que vous ajoutiez un centime.

Pour l’assurance-vie et l’épargne retraite des ménages en France, voici les flux nets au ${p} 👇

Unités de compte • ${flow(v[0])}
Supports en euros • ${flow(v[1])}

${v[0] === v[1] ? 'Les deux flux sont à égalité. ' : ''}Ces montants sont corrigés des variations saisonnières. Ils mesurent les mouvements d’argent, pas la performance des contrats.`
    }
    case 'P44':
      return `Acheter une action en direct ou détenir la même entreprise à travers un fonds, ça change la ligne où apparaît votre placement.

À la fin du ${p}, les dépôts rémunérés des ménages en France pesaient ${c} milliards d’euros, contre ${h} milliards pour les actions cotées détenues en direct.

Pour mesurer votre propre exposition à la Bourse, pensez aussi à regarder ce que contiennent vos fonds et votre assurance-vie.`
    case 'P45':
      return `${a} milliards d’euros d’épargne brute en France au ${p}. Pourquoi ne retrouve-t-on pas ce montant dans les placements financiers des ménages ?

Si vous utilisez vos économies pour faire construire, l’argent part sur le chantier.

Sur le trimestre, l’investissement fixe des ménages atteignait ${b} milliards d’euros et le flux net des principaux placements financiers ${c} milliards, après correction des variations saisonnières.

Les emprunts et les autres mouvements d’argent entrent aussi en jeu. Une simple soustraction ne suffit pas.`
    case 'P46':
      return `🏠 Chaque euro versé sur un Livret A part-il financer un logement social ?

Fin ${p}, sur l’ensemble des Livrets A, LDDS et LEP en France, ${a} milliards d’euros étaient centralisés au Fonds d’épargne. Les banques conservaient ${b} milliards à leur bilan.

Le Fonds prête notamment pour le logement social et la transition écologique. Impossible de dire quel projet a financé votre dernier virement.`
    case 'P47':
      return `💰 22 950 € sur votre Livret A, c’est le plafond de versement.

Alors comment ça se fait que certains aient plus sur le leur ? 😅

Une fois le plafond atteint, vous ne pouvez plus faire de versement. Les intérêts, eux, continuent de s’ajouter chaque année.

Fin ${p}, ${a} % des Livrets A des particuliers en France affichaient un solde supérieur à 22 950 €. À eux seuls, ils représentaient ${b} % de l’argent déposé sur ces livrets.`
    case 'P48':
      return `${a} % d’épargne, ${b} % d’épargne financière. Où passe la différence ?

Au ${p} en France, sur 100 € de revenu disponible brut des ménages, ${f(v[0], 2)} € échappaient à la consommation. Une partie peut financer la construction d’une maison ou de gros travaux.

Après les investissements et les transferts en capital, il restait ${f(v[1], 2)} € de capacité de financement pour 100 € de revenu. Ces comptes trimestriels peuvent encore être révisés.`
    case 'P51':
      return `🏠 ${a} % ou ${b} % pour comparer votre offre de prêt immobilier en ${p.toLowerCase()} ?

En France, le taux moyen des nouveaux crédits à l’habitat était de ${a} % hors renégociations et de ${b} % en les incluant.

Ces moyennes provisoires mélangent les durées et excluent frais et assurance. Pour un nouvel achat, la première ligne vous rapproche des conditions des nouveaux emprunteurs.`
    case 'P52':
      return `${a} milliards d’euros de crédits immobiliers à rembourser en France en ${p.toLowerCase()}. Et sur ce seul mois, quelle somme a été prêtée ?

${b} milliards d’euros hors renégociations, après correction des variations saisonnières.

Un prêt signé il y a quinze ans peut encore compter dans les ${a} milliards. Seule la somme restant à rembourser y figure. Les chiffres du mois sont provisoires.`
    case 'P53':
      return `Votre salaire tombe le 30. Le 27, votre compte passe dans le rouge. Ces quelques jours à découvert ont un prix.

En ${p.toLowerCase()} en France, les découverts au sens large affichaient un taux moyen de ${a} %, contre ${b} % pour les nouveaux crédits amortissables à la consommation.

Ces taux provisoires excluent les frais et la première catégorie couvre aussi d’autres avances de trésorerie. Pour quelques jours à découvert, le minimum d’agios de votre banque peut faire une sacrée différence.`
    case 'P54':
      return `À la trentaine, combien reste-t-il à rembourser quand on a des dettes ?

${p} ${scope}, la médiane atteignait ${b} € chez les ménages endettés dont la personne de référence avait entre 30 et 39 ans.

Et aux autres âges, toutes dettes comprises ?

${rows()}

Attention à la tentation de soustraire deux lignes pour calculer ce qu’on rembourse en dix ans. On compare des générations différentes.`
    case 'P55':
      return `Sur 3 000 € de revenu disponible, consacrer 990 € aux crédits, c’est déjà 33 %.

${p} ${scope}, ${b} % des ménages atteignaient ou dépassaient ce seuil. Parmi les 10 % les plus modestes en niveau de vie, la proportion atteignait ${a} %.

Même les foyers sans emprunt entrent dans le calcul. Le revenu est celui du ménage entier, prestations comprises et impôts directs déduits.`
    case 'P56':
      return `Payer un loyer tous les mois et rembourser une maison de vacances, c’est possible.

${p}, parmi les locataires endettés ${scope}, ${b} % avaient emprunté pour une résidence secondaire.

Dans ce même groupe de locataires endettés, ${a} % avaient un crédit à la consommation. Un foyer peut très bien cumuler les deux.`
    case 'P57':
      return `Un crédit immobilier pour la maison, un crédit conso pour la voiture. Deux prêts qui peuvent peser en même temps sur votre budget.

${p} ${scope}, sur 100 ménages endettés ayant déclaré un revenu positif ou nul, ${c} cumulaient ces deux types de crédit sans emprunt professionnel.

Ajoutez un prêt pour le matériel de votre entreprise et vous changez de ligne sur le graphique.`
    case 'P58':
      return `${a} € d’un côté, ${c} € de l’autre. Jusqu’où va l’écart entre les dettes professionnelles des ménages ?

${p} ${scope}, parmi les ménages qui avaient encore une dette professionnelle, un sur dix devait moins de ${a} € à ce titre et un sur dix plus de ${c} €.

Au milieu du classement, il restait ${b} € à rembourser.`
    case 'P59':
      return `Quel poids les aides enlèvent-elles au budget logement des locataires du parc social ?

${p} ${scope}, loyer, charges, eau et énergie représentaient ensemble ${a} % de leurs revenus avant aides au logement. Après aides, on arrivait à ${b} %.

L’écart est de ${f(v[0] - v[1])} points. Sur 2 000 € de revenus par mois, un seul point représente déjà 20 €.`
    case 'P60':
      return `Sur 100 € de revenus, combien reste-t-il une fois le logement payé pour les ménages les plus modestes ?

Dans le quart aux revenus les plus faibles par unité de consommation ${scope}, le logement absorbait ${a} % des revenus ${labels[0].toLowerCase()} et ${b} % ${labels[1].toLowerCase()}, après aides.

À la seconde date, il restait donc ${f(100 - v[1], 2)} € sur 100 pour tout le reste, des courses aux transports.`
    case 'P61':
      return `Avant de signer un bail, demandez à voir les dernières factures d’énergie du logement.

${p} ${scope}, pour 100 € de revenus, les locataires du privé consacraient en moyenne ${f(v[0], 2)} € au loyer, ${f(v[1], 2)} € à l’énergie et ${f(v[2], 2)} € à l’eau et aux charges, avant aides.

Le montant en gros sur l’annonce ne raconte qu’une partie de l’histoire.`
    case 'P62':
      return `🏠 Dans l’ancien, ${v[0] < 0 && v[1] < 0 ? 'les prix des maisons et des appartements ont tous les deux baissé sur un an.' : v[0] > 0 && v[1] > 0 ? 'les prix des maisons et des appartements ont tous les deux augmenté sur un an.' : 'voici comment les prix des maisons et des appartements ont évolué sur un an.'}

Au ${p} ${scope}, les premières estimations donnent sur un an…

Appartements • ${signed(v[0], 1)} %
Maisons • ${signed(v[1], 1)} %

${v[0] === v[1] ? 'Même évolution sur un an pour les deux.' : 'L’écart entre maisons et appartements est de ' + f(Math.abs(v[0] - v[1])) + (Math.abs(v[0] - v[1]) < 2 ? ' point.' : ' points.')} À l’échelle de votre quartier, les prix peuvent suivre une tout autre trajectoire.`
    case 'P63':
      return `${b} ventes de logements anciens en un an. Pour savoir ce qui s’est vendu en trois mois, peut-on soustraire le total précédent ?

${labels[0]}, on estimait à ${a} le nombre de transactions sur douze mois ${scope}. ${labels[1]}, on arrivait à ${b}.

Les deux périodes ont neuf mois en commun. Un trimestre sort du compteur quand le suivant y entre. Ces estimations restent provisoires.`
    case 'P67':
      return `${a} € bruts par mois de retraite en moyenne, rien que pour les droits acquis au cours de sa propre carrière.

En ${p}, chez les retraités de droit direct résidant en France, la moyenne tous régimes confondus atteignait ${b} € pour les femmes et ${c} € pour les hommes.

Une éventuelle pension de réversion du conjoint vient en plus.`
    case 'P68':
      return `${f(v[1] - v[0])} € bruts par mois d’écart quand on ajoute la réversion. Est-ce ce que touche une veuve en moyenne ?

En ${p}, chez les femmes retraitées de droit direct résidant en France, la pension mensuelle moyenne passait de ${a} € à ${b} € en ajoutant les droits dérivés.

Le calcul inclut toutes les retraitées de droit direct, même celles qui ne perçoivent aucune réversion. Pour connaître le montant moyen versé aux bénéficiaires, il faudrait compter seulement celles qui la touchent.`
    case 'P69': {
      const tenth = (n) => (Math.sign(n) * Math.round(Math.abs(n) * 10)) / 10
      const nominal = tenth(years ? a.at(-1) : v[0])
      const real = tenth(years ? b.at(-1) : v[1])
      const trend = nominal > 0 ? 'augmente' : nominal < 0 ? 'baisse' : 'reste stable'
      const basket =
        real > 0
          ? 'elle permet d’acheter davantage'
          : real < 0
            ? 'elle permet d’acheter moins'
            : 'son pouvoir d’achat est stable à la précision publiée'
      const line = (year, nominal, real) => {
        const rounded = tenth(real)
        const effect =
          rounded > 0
            ? 'gain de pouvoir d’achat'
            : rounded < 0
              ? 'perte de pouvoir d’achat'
              : 'pouvoir d’achat stable à la précision publiée'
        return (
          year +
          ' • ' +
          signed(tenth(nominal), 1) +
          ' % en euros courants, ' +
          signed(rounded, 1) +
          ' % après inflation (' +
          effect +
          ').'
        )
      }
      return `🧾 En ${years ? years.at(-1) : p}, la pension moyenne ${trend} en euros courants. Une fois les prix pris en compte, ${basket}.

Voici comment évolue sur un an la pension brute moyenne de droit direct des retraités qui vivent en France 👇

${years ? years.map((year, i) => line(year, a[i], b[i])).join('\n') : line(p, ...v)}

Et si vous ressortez vos relevés, vous trouverez peut-être un autre chiffre. Chaque année, de nouveaux retraités entrent dans la moyenne et d’autres en sortent.`
    }
    case 'P70':
      return `Sur l’équivalent de 100 € de richesse produite en un an, combien représentent les pensions ?

En ${p}, environ ${f(v[0], 2)} € en France et ${f(v[1], 2)} € en Allemagne. Les chiffres sont provisoires.

Le calcul couvre aussi certaines prestations d’invalidité et de survie. Pour comparer ce que touchent les retraités, il faudrait isoler les retraites et tenir compte du nombre de bénéficiaires.`
    case 'P71':
      return `Sur votre relevé de carrière, vous pouvez avoir validé plus de trimestres que vous n’en avez cotisé.

${p}, en Provence-Alpes-Côte d’Azur, les retraitées de droit direct avaient cotisé ${a} trimestres en moyenne et en avaient validé ${b}.

Des périodes de chômage ou des droits liés aux enfants peuvent notamment entrer dans le second total. Avez-vous déjà eu à faire corriger une période manquante sur votre relevé ?`
    case 'P72':
      return `À 65 ans, combien de personnes touchent à la fois un revenu du travail et une retraite ?

En Auvergne-Rhône-Alpes en ${p}, c’était le cas de ${c} % des personnes de cet âge. À 69 ans, la part était de ${e} %.

On compte tous les habitants de chaque âge. Si vous avez continué à travailler après avoir pris votre retraite, avez-vous gardé le même métier ?`
    case 'P73':
      return `Pour 100 € de revenu disponible, ${a} € de pensions et ${b} € de revenus d’activité. Comment faire rentrer tout ça dans 100 € ?

En Auvergne-Rhône-Alpes en ${p}, chez les ménages dont le référent fiscal avait de 62 à 69 ans, le patrimoine apportait aussi ${c} € et les prestations sociales ${e} €.

Il reste à déduire environ ${f(Math.abs(v[4]))} € d’impôts directs. Les montants sont arrondis à l’euro.`
    case 'P74':
      return `${f(Math.abs(v[0] - v[3]))} € d’écart à la retraite. C’est ce qui sépare le patrimoine ${mode.endsWith('nette') ? 'net' : 'brut'} ${mode.startsWith('Médiane') ? 'médian' : 'moyen'} des ménages d’anciens cadres et professions libérales de celui des anciens employés et ouvriers.

Et pour les autres retraités ? Voici les montants ${scope} ${date}, ${mode.endsWith('nette') ? 'une fois les dettes déduites' : 'avant déduction des dettes'} 👇

${rows()}

Vous étiez cadre et votre conjoint employé ? Vos biens entrent dans le même total. C’est l’ancienne profession de la personne qui apporte le plus de revenus au ménage qui détermine la ligne.`
    case 'P75':
      return `La maison est payée depuis dix ans. À la retraite, un prêt pour changer de voiture suffit pour vous compter parmi les ménages endettés.

${p} ${scope}, ${a} % des ménages d’anciens cadres et professions libérales étaient endettés, contre ${c} % chez les anciens employés et ouvriers. On retient l’ancienne profession de la personne de référence du foyer.`
    case 'P76':
      return `Votre pension peut suivre les prix et perdre du terrain par rapport aux salaires.

Dans deux scénarios pour la France en ${p.slice(-4)}, la pension moyenne représenterait ${a} % du salaire moyen avec une productivité en hausse de 0,4 % par an, contre ${b} % avec une hausse de 1,3 %.

Les pensions sont ici indexées sur les prix. Ces projections comparent deux moyennes. Elles ne disent pas quelle part de votre dernier salaire vous toucherez à la retraite.`
    case 'P79':
      return `🚗 Le garagiste vous appelle. Il y en a pour 1 000 € de réparations.

Pour certains, ça veut dire piocher dans le Livret A. Pour d’autres, c’est se demander comment aller travailler lundi.

${p} ${metro}, ${a} % des personnes vivant dans une famille monoparentale étaient dans un foyer qui ne pouvait pas faire face à un imprévu d’environ 1 000 €. Chez les couples sans enfant au domicile, cette part était de ${h} %.

Un parent et ses deux enfants, ça fait une seule facture à payer, mais trois personnes concernées.`
    case 'P80':
      return `Deux voisins n’ont pas de voiture. Le premier préfère prendre le bus. Le second aimerait en acheter une, mais son budget ne le permet pas.

${p} ${metro}, ${b} % des personnes seules ne pouvaient pas se payer une voiture personnelle, contre ${c} % des personnes vivant en couple sans enfant au domicile.

Dans votre commune, quel trajet serait le plus compliqué à faire sans voiture ?`
    case 'P81':
      return `Quand on doit déjà renoncer à plusieurs dépenses du quotidien, où en est-on trois ans plus tard ?

Parmi les personnes en situation de privation matérielle et sociale en ${p.slice(0, 4)} ${metro}, ${c} % l’étaient aussi en ${p.slice(-4)}. Cela suppose au moins cinq difficultés sur treize, comme renoncer aux vacances ou manquer d’argent pour se chauffer.

Certaines ont pu souffler entre les deux dates avant de se retrouver en difficulté.`
    case 'P82':
      return `Votre fiche de paie ne suffit pas à dire si vous vivez sous le seuil de pauvreté.

En ${p} ${metro}, ${a} % des personnes en emploi vivaient sous ce seuil. Parmi les seuls salariés, la proportion était de ${b} %.

Pour savoir où se situe un foyer, il faut connaître l’ensemble de ses revenus disponibles et le nombre de personnes qui en vivent.`
    case 'P83':
      return `Deux enfants vivent sous le même toit. Si leur famille passe sous le seuil de pauvreté, les deux comptent dans les chiffres.

En ${p} ${metro}, ${b} % des moins de 18 ans vivaient sous ce seuil, contre ${a} % de l’ensemble de la population en logement ordinaire.

Les enfants se voient attribuer le niveau de vie de leur ménage.`
    case 'P84':
      return `Si le seuil de pauvreté valait ${a} €, à combien se situerait le milieu du classement des personnes qui vivent en dessous ?

En ${p} ${metro}, la moitié des personnes sous le seuil auraient eu un niveau de vie inférieur à ${b} € sur cette échelle.

L’écart entre ces deux repères représente ${f(100 * (1 - v[1] / v[0]))} % du seuil. C’est ce qu’on appelle l’intensité de la pauvreté.`
    case 'P85':
      return `${a} € de dettes par dossier de surendettement. C’est la médiane en France hexagonale en ${p}.

Sur les ${d.caption.split(' • ')[0]}, la moitié se situait au-dessus de ce montant. Les dossiers reprenant les mêmes dettes sont exclus.

Un découvert, trois crédits et des factures en retard peuvent tenir dans un seul dossier.`
    case 'P86':
      return `Un loyer en retard, des impôts ou une facture d’énergie impayée… En ${p}, des dettes de charges courantes figuraient dans ${a} % des dossiers de surendettement étudiés en France hexagonale.

Elles représentaient ${b} % du montant total des dettes.

Une même facture compte dans les deux calculs. Dans le premier, on regarde si elle est là. Dans le second, on regarde combien il reste à payer. Les dossiers reprenant les mêmes dettes sont exclus.`
    case 'X01':
      return `Un seul loyer en retard, quatre personnes concernées. C’est ce qui se passe quand un couple avec deux enfants ne peut pas payer à temps.

${p} ${metro}, ${a} % des personnes vivant en logement ordinaire appartenaient à un foyer avec des impayés.

Il peut s’agir du loyer, d’une mensualité de prêt ou encore d’une facture d’eau, de gaz ou d’électricité.`
    default:
      throw Error('Texte absent pour ' + code)
  }
}
