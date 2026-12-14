// Validation éditoriale limitée aux quinze sujets ci-dessous.
const ranks = [10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99]

export function salaryText(item, upper, f) {
  if (!upper || upper.period !== item.period || upper.source !== item.source ||
      item.values.length !== 9 || upper.values?.length !== 2)
    throw Error('Seuils manquants ou millésimes incompatibles')
  const values = [...item.values, ...upper.values]
  if (!values.every((x, i) => Number.isFinite(x) && x > 0 && (!i || x > values[i - 1])))
    throw Error('Seuils manquants ou incohérents')
  const hook = values[6] < 3000 && 3000 < values[7] && values[8] < 4500 && 4500 < values[9]
    ? `💶 Vous pensez que gagner 3 000 € nets par mois est un salaire plutôt banal en France ?

Pourtant, plus de 70 % des salariés du privé gagnent moins que vous.
Et avec 4 500 € nets par mois, vous faites déjà partie des 10 % les mieux payés.

Voilà de quoi remettre certaines choses en perspective 👇`
    : `💶 Combien faut-il gagner pour faire partie des 10 % des salariés du privé les mieux payés en France ?

Le seuil se situe à ${f(values[8])} € nets par mois. La moitié des salariés du privé gagnent moins de ${f(values[4])} €.`
  return `${hook}

🇫🇷 Les salaires nets mensuels en France en ${item.period}

${values.map((x, i) => ranks[i] + ' % gagnent moins de ' + f(x) + ' €').join('\n')}

À force de traîner sur X, on pourrait presque croire que tout le monde gagne 5 000 € par mois et investit 2 000 € en DCA 😅

La réalité est quand même bien différente.

💬 Et vous, à partir de quel salaire considérez-vous qu’on gagne bien sa vie en France ?`
}

const writers = {
  N01: (d, f, upper) => salaryText(d, upper, f),

  N08: ({ years, values }, f) => {
    const [life, home] = values
    const line = row => {
      const diff = row.at(-1) - row[0]
      return `${f(row[0])} % → ${f(row.at(-1))} % (${diff < 0 ? '−' : diff > 0 ? '+' : ''}${f(Math.abs(diff))} point${Math.abs(diff) >= 2 ? 's' : ''})`
    }
    return `📊 Assurance-vie ou épargne logement, quel placement était le plus répandu en ${years[0]} ? Et en ${years.at(-1)} ?

En France métropolitaine, voici la part des ménages qui en détenaient en ${years[0]} puis en ${years.at(-1)} 👇

Assurance-vie • ${line(life)}
PEL ou CEL • ${line(home)}

Vous pouvez garder un vieux PEL et ouvrir une assurance-vie. Dans ce cas, votre ménage compte dans les deux lignes.`
  },
  N15: ({ period, values: [spent, saved] }, f) =>
    `Vous épargnez ${f(saved)} % de vos revenus. Vous êtes pile au milieu du classement en France ?

Impossible à dire. Au ${period}, sur 100 € de revenu disponible brut, l’ensemble des ménages a consommé ${f(spent, 2)} € et épargné ${f(saved, 2)} €.

Imaginez deux foyers qui gagnent 2 000 € et 8 000 € par mois. Le premier dépense tout, le second met ${f(saved * 100)} € de côté.

À eux deux, ils épargnent ${f(saved)} % de leurs revenus. Pourtant, aucun des deux n’épargne à ce rythme.

Les chiffres du trimestre peuvent encore être révisés.`,
  P07: ({ years, values: [row] }, f) =>
    `⏱️ La même semaine de 35 heures au Smic en ${years[0]} et en ${years.at(-1)}, ça fait combien d’écart sur la fiche de paie ?

${f(Math.abs(row.at(-1) - row[0]) * 35, 2)} € bruts pour une semaine.

En France hors Mayotte, une heure au Smic valait en moyenne ${f(row[0], 2)} € bruts en ${years[0]}, contre ${f(row.at(-1), 2)} € en ${years.at(-1)}.

Et pour savoir ce que vous pouviez acheter avec cette heure de travail, il faudrait aussi comparer les prix du panier de courses.`,
  P18: ({ mode, period, values }, f) => {
    const net = mode === 'Net'
    return `🏠 Votre logement vaut 250 000 € et vous devez encore 100 000 € à la banque. Vous comptez combien dans votre patrimoine ${net ? 'net' : 'brut'} ?

${net ? '150 000 €. Vous retirez le capital restant dû.' : '250 000 €. Le crédit sera déduit pour passer au net.'}

${period}, en France hors Mayotte, voilà comment se répartissait le patrimoine ${net ? 'net' : 'brut'} des ménages, tous biens et placements compris 👇

${values.map((v, i) => (i + 1) * 10 + ' % avaient moins de ' + f(v) + ' €').join('\n')}

Si vous vivez à deux, c’est le patrimoine du ménage qu’il faut comparer à ces seuils.`
  },
  P40: ({ values: [a, b], period }, f) =>
    `📈 Vous achetez un ETF en janvier et vous le revendez en avril. Combien de fois êtes-vous compté ?

Deux fois ! Au ${period}, chaque trimestre a son propre décompte des particuliers français qui ont acheté ou vendu des ETF en France ou ailleurs dans l’Union européenne.

• ${f(a)} au premier trimestre
• ${f(b)} au deuxième

Pour connaître le nombre d’investisseurs sur six mois, il manque une information. Combien ont passé un ordre exécuté aux deux trimestres ?`,
  P43: ({ values: [a, b], period }, f) =>
    `Assurance-vie et épargne retraite en France, où sont allés les milliards des ménages au ${period} ?

${f(a)} milliards d’euros vers les unités de compte et ${f(b)} milliards vers les supports en euros, en flux nets corrigés des variations saisonnières.

Vous pensiez que les ${f(a)} milliards étaient investis en actions ? Une unité de compte peut aussi contenir de l’immobilier ou des obligations.`,
  P47: ({ values: [a, b], period }, f) =>
    `💡 Votre Livret A peut-il dépasser 22 950 € ?

Oui, et fin ${period}, ${f(a)} % des Livrets A des particuliers en France dépassaient ce plafond. À eux seuls, ils représentaient ${f(b)} % de l’argent placé sur ces livrets.

À 22 950 €, vous ne pouvez plus verser un euro. Les intérêts, eux, continuent de s’ajouter au solde chaque année.`,
  P54: ({ values, period, labels }, f) =>
    `À la trentaine, combien reste-t-il à rembourser quand on a des dettes ?

${period}, en France hors Mayotte, la médiane atteignait ${f(values[1])} € chez les ménages endettés dont la personne de référence avait entre 30 et 39 ans.

Et aux autres âges, toutes dettes comprises ?

${labels.map((age, i) => age + ' • ' + f(values[i]) + ' €').join('\n')}

Attention à la tentation de soustraire deux lignes pour calculer ce qu’on rembourse en dix ans. On compare des générations différentes.`,
  P69: ({ years, text, period, values: [a, b] }, f) => years ? text :
    `🧾 ${a > 0 ? "+" : ""}${f(a)} % sur le papier, ${b > 0 ? "+" : ""}${f(b)} % en pouvoir d’achat. Comment expliquer cet écart sur les pensions ?

En ${period}, la pension brute moyenne de droit direct des retraités résidant en France a évolué ${a > b ? 'moins vite que les prix' : a === b ? 'au même rythme que les prix' : 'plus vite que les prix'}.

Et si vous ressortez vos relevés, vous trouverez peut-être encore un autre chiffre. Chaque année, de nouveaux retraités entrent dans la moyenne et d’autres en sortent.`,
  P74: ({ mode, period, values, labels }, f) => {
    const median = mode.startsWith('Médiane')
    const net = mode.endsWith('nette')
    return `À la retraite, ${f(Math.abs(values[0] - values[3]))} € de patrimoine séparent les anciens cadres et professions libérales des anciens employés et ouvriers. Et entre les deux ?

${period}, en France hors Mayotte, voici le patrimoine ${net ? 'net' : 'brut'} ${median ? 'médian' : 'moyen'} des ménages de retraités, ${net ? 'dettes déduites' : 'avant déduction des dettes'} 👇

${labels.map((l, i) => l + ' • ' + f(values[i]) + ' €').join('\n')}

Vous étiez cadre et votre conjoint employé ? Vos biens entrent dans le même total. C’est l’ancienne profession de la personne qui apporte le plus de revenus au ménage qui détermine la ligne.`
  },
  P79: ({ period, values }, f) =>
    `🚗 Le garage vous annonce 1 000 € de réparations. Qui aurait du mal à régler un imprévu de cet ordre ?

${period}, en France métropolitaine, ${f(values[0])} % des personnes vivant dans une famille monoparentale appartenaient à un foyer qui n’en avait pas les moyens. Chez les couples sans enfant à la maison, cette part était de ${f(values[5])} %.

Un parent et ses deux enfants, ça fait une seule facture à payer, mais trois personnes concernées.`,
  P85: ({ period, values: [v], caption }, f) =>
    `💳 ${f(v)} € de dettes. Combien de dossiers de surendettement dépassaient cette somme en ${period} ?

La moitié. C’est la médiane des ${caption.split(' • ')[0]} en France hexagonale, après exclusion des dossiers reprenant les mêmes dettes.

Un découvert, trois crédits et des factures en retard peuvent tenir dans un seul dossier.`,
}

export const inPilot = code => code === 'N06' || code === 'P90' || Object.hasOwn(writers, code)
export function applyPilot(data, format, upper) {
  if (Object.hasOwn(writers, data.code)) data.text = writers[data.code](data, format, upper)
}
