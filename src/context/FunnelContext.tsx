import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

const STORAGE_KEY = 'maquina-do-tempo:funnel:v1';

export type UploadedPhoto = {
  name: string;
  size: number;
  type: string;
  lastModified: number;
};

export type GenerationResult = {
  id: string;
  imageUrl: string;
  createdAt: string;
};

export type FunnelState = {
  photo: UploadedPhoto | null;
  styleId: string | null;
  generationResult: GenerationResult | null;
  email: string;
  selectedPlan: string;
};

type FunnelContextValue = FunnelState & {
  setPhoto: (photo: UploadedPhoto | null) => void;
  setStyleId: (styleId: string | null) => void;
  setGenerationResult: (result: GenerationResult | null) => void;
  setEmail: (email: string) => void;
  setSelectedPlan: (plan: string) => void;
};

const initialState: FunnelState = {
  photo: null,
  styleId: null,
  generationResult: null,
  email: '',
  selectedPlan: 'month',
};

const FunnelContext = createContext<FunnelContextValue | null>(null);

function readStoredState(): FunnelState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState;
    return { ...initialState, ...JSON.parse(raw) };
  } catch {
    return initialState;
  }
}

export function FunnelProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FunnelState>(() => {
    if (typeof window === 'undefined') return initialState;
    return readStoredState();
  });

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const patch = useCallback((next: Partial<FunnelState>) => {
    setState((current) => ({ ...current, ...next }));
  }, []);

  const value = useMemo<FunnelContextValue>(
    () => ({
      ...state,
      setPhoto: (photo) => patch({ photo }),
      setStyleId: (styleId) => patch({ styleId }),
      setGenerationResult: (generationResult) => patch({ generationResult }),
      setEmail: (email) => patch({ email }),
      setSelectedPlan: (selectedPlan) => patch({ selectedPlan }),
    }),
    [patch, state],
  );

  return <FunnelContext.Provider value={value}>{children}</FunnelContext.Provider>;
}

export function useFunnel() {
  const context = useContext(FunnelContext);
  if (!context) {
    throw new Error('useFunnel must be used inside FunnelProvider');
  }
  return context;
}
