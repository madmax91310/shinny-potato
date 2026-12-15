import { useEffect, useState } from 'react'

// Keep the original file intact. Preview, full size and download share the
// very same marked blob. Never fall back to the unmarked URL on decode error.
export default function ArchiveImage({ image }) {
  const [url, setUrl] = useState()
  useEffect(() => {
    let disposed = false, blobUrl
    const source = new Image()
    source.src = import.meta.env.BASE_URL + image.src
    source.decode().then(() => {
      if (disposed) return
      const canvas = document.createElement('canvas')
      canvas.width = source.naturalWidth
      canvas.height = source.naturalHeight
      const ctx = canvas.getContext('2d')
      ctx.drawImage(source, 0, 0)
      ctx.fillStyle = '#06172b'
      ctx.fillRect(400, 1496, 624, 40)
      ctx.fillStyle = '#ffd16b'
      ctx.font = 'bold 32px Arial'
      ctx.fillText('ARCHIVE · FRAIS NON VALIDÉS', 422, 1527)
      canvas.toBlob(blob => {
        if (disposed) return
        blobUrl = blob && URL.createObjectURL(blob)
        setUrl(blobUrl)
      })
    }).catch(() => { if (!disposed) setUrl(null) })
    return () => {
      disposed = true
      if (blobUrl) URL.revokeObjectURL(blobUrl)
    }
  }, [image.src])
  return <figure className="tb-tweet-image">
    {url && <a href={url} target="_blank" rel="noreferrer" aria-label="Ouvrir l’image en taille réelle">
      <img src={url} alt={image.alt} width={1024} height={1536} />
    </a>}
    <figcaption><p>{image.note} Sans date d’effet des frais, la copie pour publication reste bloquée, même après modification.</p>
      {url ? <a href={url} download={'archive-non-validee-' + image.filename}>Télécharger l’image PNG · archive non validée</a>
        : url === null ? 'Archive indisponible' : 'Préparation de l’archive…'}
    </figcaption>
  </figure>
}
