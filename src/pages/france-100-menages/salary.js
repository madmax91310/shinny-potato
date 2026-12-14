const ranks = [10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99]

export function salaryText(item, upper, f) {
  if (
    !upper ||
    upper.period !== item.period ||
    upper.source !== item.source ||
    item.values.length !== 9 ||
    upper.values?.length !== 2
  )
    throw Error('Seuils manquants ou millésimes incompatibles')
  const values = [...item.values, ...upper.values]
  if (!values.every((x, i) => Number.isFinite(x) && x > 0 && (!i || x > values[i - 1])))
    throw Error('Seuils manquants ou incohérents')
  const hook =
    values[6] < 3000 && 3000 < values[7] && values[8] < 4500 && 4500 < values[9]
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
