'use client';

import { createContext, useContext, type ReactNode } from 'react';

/**
 * Data fetched on the server for the first render. Client pages read it so the HTML
 * already contains the article, scooter list and prices: search engines and AI
 * crawlers (GPTBot, ClaudeBot, YandexBot...) that do not run JavaScript see the content.
 * Keys include the language, e.g. `news:ru:<slug>`; a missing key means "load in the browser".
 */
type Store = Record<string, unknown>;

const InitialDataContext = createContext<Store>({});

export function InitialDataProvider({ value, children }: { value: Store; children: ReactNode }) {
  const parent = useContext(InitialDataContext);
  return <InitialDataContext.Provider value={{ ...parent, ...value }}>{children}</InitialDataContext.Provider>;
}

export function useInitialData<T>(key: string): T | undefined {
  return useContext(InitialDataContext)[key] as T | undefined;
}
