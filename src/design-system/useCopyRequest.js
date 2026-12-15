import { useCallback, useLayoutEffect, useRef } from 'react'

// A pending clipboard write cannot be undone. Ignore its result after edits,
// navigation or a newer request, including a return to the same selection.
export default function useCopyRequest(selection, text) {
  const request = useRef(null)
  const cancel = useCallback(() => request.current?.abort(), [])
  useLayoutEffect(() => cancel, [cancel, selection, text])
  return useCallback(() => {
    cancel()
    request.current = new AbortController()
    return request.current.signal
  }, [cancel])
}
