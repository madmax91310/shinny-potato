let ready
export function loadBudgetFonts() {
  if (!ready) {
    const inter = import.meta.env.BASE_URL + 'asset-art/investor-type/inter-latin.woff2'
    const roboto = new URL('./fonts/Roboto.ttf', import.meta.url).href
    const condensed = new URL('./fonts/robotocondensed.ttf', import.meta.url).href
    ready = Promise.all(
      [
        ['I', inter],
        ['N', roboto, 86],
        ['W', roboto, 98],
        ['R', condensed],
      ].map(([key, url, width]) =>
        new FontFace('BudgetD' + key, 'url("' + url + '")', {
          weight: '100 900',
          ...(width ? { variationSettings: '"wdth" ' + width } : {}),
        }).load(),
      ),
    )
      .then((faces) => faces.forEach((face) => document.fonts.add(face)))
      .catch(() => {
        ready = undefined
        throw new Error('Polices du budget indisponibles. Vérifie ta connexion puis réessaie.')
      })
  }
  return ready
}
