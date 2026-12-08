import { useCallback, useEffect, useRef, useState } from 'react'

export interface AsyncState<T> {
  data?: T
  error?: Error
  loading: boolean
}

export function useAsync<T>(factory: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<AsyncState<T>>({ loading: true })
  const [nonce, setNonce] = useState(0)
  const factoryRef = useRef(factory)
  factoryRef.current = factory

  useEffect(() => {
    let alive = true
    setState((prev) => ({ data: prev.data, loading: true, error: undefined }))
    factoryRef
      .current()
      .then((data) => {
        if (alive) setState({ data, loading: false })
      })
      .catch((error: unknown) => {
        if (alive) {
          setState({ loading: false, error: error instanceof Error ? error : new Error(String(error)) })
        }
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  return { ...state, reload, setData: (data: T) => setState({ data, loading: false }) }
}
