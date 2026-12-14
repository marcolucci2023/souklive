import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { DataService } from '../services/DataService';
import { MockDataService } from '../services/MockDataService';

interface DataContextValue {
  service: DataService;
  revision: number;
  notifyChange: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const service = useMemo<DataService>(() => new MockDataService(), []);
  const [revision, setRevision] = useState(0);

  const notifyChange = useCallback(() => {
    setRevision((r) => r + 1);
  }, []);

  return (
    <DataContext.Provider value={{ service, revision, notifyChange }}>
      {children}
    </DataContext.Provider>
  );
}

export function useDataService(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) {
    throw new Error('useDataService must be used within DataProvider');
  }
  return ctx;
}
