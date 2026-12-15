const loads = new Map()

// Both widths of Roboto use the same bytes, even with a cold/disabled HTTP cache.
function loadFaces(url, variants) {
  if (!loads.has(url)) {
    const loading = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error('HTTP ' + response.status)
        return response.arrayBuffer()
      })
      .then((bytes) =>
        Promise.all(
          variants.map(([key, width]) =>
            new FontFace('BudgetD' + key, bytes, {
              weight: '100 900',
              ...(width ? { variationSettings: '"wdth" ' + width } : {}),
            }).load(),
          ),
        ),
      )
      .then((faces) => faces.forEach((face) => document.fonts.add(face)))
      .catch(() => {
        loads.delete(url)
        throw new Error('Polices du budget indisponibles. Vérifie ta connexion puis réessaie.')
      })
    loads.set(url, loading)
  }
  return loads.get(url)
}

export function loadBudgetFonts() {
  return Promise.all([
    loadFaces(import.meta.env.BASE_URL + 'asset-art/investor-type/inter-latin.woff2', [['I']]),
    loadFaces(new URL('./fonts/Roboto.woff2', import.meta.url).href, [
      ['N', 86],
      ['W', 98],
    ]),
  ])
}

export function loadCondensed() {
  return loadFaces(new URL('./fonts/robotocondensed.woff2', import.meta.url).href, [['R']])
}
