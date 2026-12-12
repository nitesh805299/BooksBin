"use client";

/**
 * Chhota data-loading hook: URL do, aur `data`, `error`, `loading`, `reload` lo.
 * URL badalte hi naya data aata hai; purane request ka jawab ignore hota hai.
 */
import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/services/api";
import type { PaginationMeta } from "@/types/api";

export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    api
      .get<T>(path)
      .then((result) => {
        if (cancelled) return;
        setError(null);
        setData(result);
      })
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { data, setData, error, loading: data === null && error === null, reload };
}

export function usePagedApi<T>(path: string) {
  const [data, setData] = useState<{ items: T[]; meta: PaginationMeta } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .getPage<T>(path)
      .then(({ data: items, meta }) => {
        if (cancelled) return;
        setError(null);
        setData({ items, meta });
      })
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { data, error, reload };
}

/** Search box ke liye: type rukne ke baad hi value badalti hai. */
export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
