"use client";

import { useRef, useEffect, useCallback } from "react";

interface SafeMediaHandle {
  signal: AbortSignal;
  safeFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  createObjectURL: (source: Blob | MediaSource) => string;
  revokeAll: () => void;
}

export function useSafeMedia(): SafeMediaHandle {
  const controllerRef = useRef<AbortController>(new AbortController());
  const objectUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;

    return () => {
      controller.abort();
      for (const url of objectUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      objectUrlsRef.current.clear();
    };
  }, []);

  const safeFetch = useCallback(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const merged: RequestInit = {
        ...init,
        signal: controllerRef.current.signal,
      };
      try {
        return await fetch(input, merged);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return new Response(null, { status: 0, statusText: "aborted" });
        }
        throw err;
      }
    },
    []
  );

  const createObjectURL = useCallback((source: Blob | MediaSource): string => {
    const url = URL.createObjectURL(source);
    objectUrlsRef.current.add(url);
    return url;
  }, []);

  const revokeAll = useCallback(() => {
    for (const url of objectUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    objectUrlsRef.current.clear();
  }, []);

  return {
    get signal() {
      return controllerRef.current.signal;
    },
    safeFetch,
    createObjectURL,
    revokeAll,
  };
}
