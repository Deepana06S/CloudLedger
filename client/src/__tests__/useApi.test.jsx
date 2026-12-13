import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useApi } from '../hooks/useApi.js';

describe('useApi hook', () => {
  it('tracks loading state, resolves data, and supports refetch', async () => {
    let count = 0;
    const fetcher = vi.fn(async () => {
      count += 1;
      return { value: count };
    });

    const { result } = renderHook(() => useApi(fetcher, []));
    expect(result.current.loading).toBe(true);

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toEqual({ value: 1 });
    expect(result.current.error).toBeNull();

    await act(async () => {
      await result.current.refetch();
    });
    expect(result.current.data).toEqual({ value: 2 });
  });

  it('captures error state and aborts in-flight requests on unmount', async () => {
    let capturedSignal;
    const pendingFetcher = vi.fn(
      (signal) =>
        new Promise((_resolve, reject) => {
          capturedSignal = signal;
          signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        })
    );

    const { unmount } = renderHook(() => useApi(pendingFetcher, []));
    expect(capturedSignal.aborted).toBe(false);
    unmount();
    expect(capturedSignal.aborted).toBe(true);

    const failingFetcher = vi.fn(async () => {
      throw { response: { data: { error: { message: 'Failed to load metrics' } } } };
    });

    const { result } = renderHook(() => useApi(failingFetcher, []));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('Failed to load metrics');
  });
});
