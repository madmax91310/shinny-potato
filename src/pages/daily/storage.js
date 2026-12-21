// One transaction per change. Editing text never rewrites the PNG series.
let connection
function database() {
  return (connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('el-daily', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('cards')
      request.result.createObjectStore('images')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = request.onblocked = () => reject(Error('Stockage indisponible'))
  }))
}

export async function restore(keys) {
  const db = await database()
  const tx = db.transaction(['cards', 'images'])
  return Promise.all(
    keys.map(
      (key) =>
        new Promise((resolve, reject) => {
          const data = tx.objectStore('cards').get(key)
          const images = tx.objectStore('images').get(key)
          data.onerror = images.onerror = reject
          images.onsuccess = () => {
            if (!data.result) return resolve({})
            if (
              typeof data.result.text !== 'string' ||
              !Array.isArray(images.result) ||
              images.result.some(
                (image) => typeof image !== 'string' || !image.startsWith('data:image/png;base64,'),
              )
            )
              return reject(Error('Brouillon illisible'))
            resolve({ ...data.result, images: images.result })
          }
        }),
    ),
  )
}

export async function save(key, { images = [], ...data }, includeImages) {
  const db = await database()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['cards', 'images'], 'readwrite')
    tx.oncomplete = resolve
    tx.onabort = reject
    tx.objectStore('cards').put(data, key)
    if (includeImages) tx.objectStore('images').put(images, key)
  })
}
