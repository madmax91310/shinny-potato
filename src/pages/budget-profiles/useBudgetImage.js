import { useEffect, useMemo, useState } from 'react'
import { startPublicationDownload } from '../../design-system/publicationActions.js'

export function useBudgetImage(profile, enabled) {
  const key = JSON.stringify(profile)
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const request = useMemo(() => ({ key, enabled, attempt }), [key, enabled, attempt])

  useEffect(() => {
    setResult(null)
    if (!request.enabled) return
    let active = true
    const pages = []
    function release() {
      for (const page of pages.splice(0)) URL.revokeObjectURL(page.url)
    }
    const timer = setTimeout(async () => {
      try {
        const { renderBudgetImages } = await import('./image.js')
        if (!active) return
        const canvases = await renderBudgetImages(JSON.parse(request.key), true)
        try {
          for (const entry of canvases) {
            if (!active) return
            const canvas = typeof entry === 'function' ? entry() : entry
            const blob = await new Promise((resolve, reject) => {
              canvas.toBlob((value) => (value ? resolve(value) : reject(new Error('PNG indisponible.'))), 'image/png')
            })
            canvas.width = 0
            if (!active) return
            pages.push({ blob, url: URL.createObjectURL(blob) })
          }
          setResult({ request, pages })
        } finally {
          for (const canvas of canvases) if (typeof canvas !== 'function') canvas.width = 0
        }
      } catch (error) {
        release()
        if (active) setResult({ request, error: error.message || 'L’image n’a pas pu être préparée. Réessaie.' })
      }
    }, 200)
    return () => {
      active = false
      clearTimeout(timer)
      release()
    }
  }, [request])

  const current = enabled && result?.request === request ? result : null
  return {
    pages: current?.pages || [],
    error: current?.error || '',
    busy: enabled && !current,
    retry: () => setAttempt((n) => n + 1),
    download(filename, index) {
      const page = current?.pages?.[index]
      if (!page) throw new Error('L’image est en cours de préparation.')
      const link = document.createElement('a')
      link.href = page.url
      link.download = filename
      document.body.append(link)
      try {
        startPublicationDownload(link)
      } finally {
        link.remove()
      }
    },
  }
}
