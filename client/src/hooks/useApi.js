import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../api/http.js';

export function useApi(fetcher, deps = [], options = {}) {
  const { enabled = true, initialData = null } = options;
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState(null);
  const controllerRef = useRef(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const execute = useCallback(async () => {
    if (!enabled) {
      setLoading(false);
      return null;
    }

    if (controllerRef.current) {
      controllerRef.current.abort();
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);

    try {
      const result = await fetcherRef.current(controller.signal);
      if (!controller.signal.aborted) {
        setData(result);
        setLoading(false);
      }
      return result;
    } catch (err) {
      if (controller.signal.aborted) {
        return null;
      }
      const message = getErrorMessage(err);
      if (message) {
        setError(message);
      }
      setLoading(false);
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  useEffect(() => {
    execute();
    return () => {
      if (controllerRef.current) {
        controllerRef.current.abort();
      }
    };
  }, [execute]);

  return {
    data,
    loading,
    error,
    refetch: execute
  };
}
