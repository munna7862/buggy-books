import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { API_ROUTES, resolveMobileTestId } from '@buggybooks/contracts';
import type { ChaosConfig } from '@buggybooks/types';
import { apiRequest, setSimulatedOffline } from '../api/client';

export interface MobileChaosState {
  mobileObfuscatedIds: boolean;
  mobileKeyboardOcclusion: boolean;
  mobileAddToCartDelayMs: number;
  mobileSimulatedOffline: boolean;
  mobileLandscapeShift: boolean;
}

export const DEFAULT_MOBILE_CHAOS: MobileChaosState = {
  mobileObfuscatedIds: false,
  mobileKeyboardOcclusion: false,
  mobileAddToCartDelayMs: 0,
  mobileSimulatedOffline: false,
  mobileLandscapeShift: false,
};

export function isQaVariant(): boolean {
  if (process.env.EXPO_PUBLIC_APP_VARIANT === 'qa' || process.env.APP_VARIANT === 'qa') {
    return true;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy check avoids bundler issues in tests
    const mod = require('expo-constants') as { default?: { expoConfig?: { extra?: { appVariant?: string } } } };
    return mod?.default?.expoConfig?.extra?.appVariant === 'qa';
  } catch {
    return false;
  }
}

function normalizeMobileChaos(raw: Partial<ChaosConfig> | undefined): MobileChaosState {
  return {
    mobileObfuscatedIds: Boolean(raw?.mobileObfuscatedIds),
    mobileKeyboardOcclusion: Boolean(raw?.mobileKeyboardOcclusion),
    mobileAddToCartDelayMs:
      typeof raw?.mobileAddToCartDelayMs === 'number' && raw.mobileAddToCartDelayMs > 0
        ? raw.mobileAddToCartDelayMs
        : 0,
    mobileSimulatedOffline: Boolean(raw?.mobileSimulatedOffline),
    mobileLandscapeShift: Boolean(raw?.mobileLandscapeShift),
  };
}

export interface ChaosContextValue {
  config: MobileChaosState;
  isQa: boolean;
  refreshChaosConfig: () => Promise<void>;
  updateChaosConfig: (patch: Partial<ChaosConfig>) => Promise<void>;
  resetChaos: () => Promise<void>;
  /** Returns obfuscated testID when mobileObfuscatedIds chaos is active. */
  tid: (cleanId: string) => string;
}

const ChaosContext = createContext<ChaosContextValue | null>(null);

export function useChaos(): ChaosContextValue {
  const ctx = useContext(ChaosContext);
  if (!ctx) {
    throw new Error('useChaos must be used within a ChaosProvider');
  }
  return ctx;
}

export function ChaosProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<MobileChaosState>(DEFAULT_MOBILE_CHAOS);
  const fetchSeq = useRef(0);
  const isQa = isQaVariant();

  const applyConfig = useCallback((next: MobileChaosState) => {
    setSimulatedOffline(next.mobileSimulatedOffline);
    setConfig(next);
  }, []);

  const refreshChaosConfig = useCallback(async () => {
    const seq = ++fetchSeq.current;
    try {
      const remote = await apiRequest<Partial<ChaosConfig>>(API_ROUTES.testConfig);
      if (seq === fetchSeq.current) {
        applyConfig(normalizeMobileChaos(remote));
      }
    } catch {
      // If config endpoint cannot be reached (e.g. cold boot or offline), retain current flags.
    }
  }, [applyConfig]);

  const updateChaosConfig = useCallback(
    async (patch: Partial<ChaosConfig>) => {
      const seq = ++fetchSeq.current;
      const res = await apiRequest<{ config?: Partial<ChaosConfig> }>(API_ROUTES.updateTestConfig, { body: patch });
      if (seq === fetchSeq.current) {
        applyConfig(normalizeMobileChaos(res?.config ?? patch));
      }
    },
    [applyConfig],
  );

  const resetChaos = useCallback(async () => {
    const seq = ++fetchSeq.current;
    await apiRequest(API_ROUTES.testReset, { body: {} });
    if (seq === fetchSeq.current) {
      applyConfig(DEFAULT_MOBILE_CHAOS);
    }
  }, [applyConfig]);

  // Read mobile chaos flags on launch and on resume.
  useEffect(() => {
    let active = true;
    const seq = ++fetchSeq.current;
    apiRequest<Partial<ChaosConfig>>(API_ROUTES.testConfig)
      .then((remote) => {
        if (active && seq === fetchSeq.current) {
          applyConfig(normalizeMobileChaos(remote));
        }
      })
      .catch(() => undefined);

    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        void refreshChaosConfig();
      }
    });

    return () => {
      active = false;
      subscription?.remove();
      setSimulatedOffline(false);
    };
  }, [applyConfig, refreshChaosConfig]);

  const tid = useCallback(
    (cleanId: string) => resolveMobileTestId(cleanId, config.mobileObfuscatedIds),
    [config.mobileObfuscatedIds],
  );

  const value = useMemo(
    () => ({
      config,
      isQa,
      refreshChaosConfig,
      updateChaosConfig,
      resetChaos,
      tid,
    }),
    [config, isQa, refreshChaosConfig, updateChaosConfig, resetChaos, tid],
  );

  return <ChaosContext.Provider value={value}>{children}</ChaosContext.Provider>;
}
