import Constants from 'expo-constants';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import { useSettings } from '@/lib/settings';

/**
 * Subscriptions run through RevenueCat, which wraps StoreKit. The native module
 * is only present in a real build, so every call is guarded — in Expo Go the app
 * still runs, it just reports the store as unavailable instead of crashing.
 */
type PurchasesModule = typeof import('react-native-purchases');
type Pkg = import('react-native-purchases').PurchasesPackage;
type CustomerInfo = import('react-native-purchases').CustomerInfo;

let Purchases: PurchasesModule['default'] | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  Purchases = require('react-native-purchases').default;
} catch {
  Purchases = null;
}

export const ENTITLEMENT_ID = 'pro';
export const TRIAL_DAYS = 7;

function apiKey(): string {
  const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string>;
  if (Platform.OS === 'ios') {
    return process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || extra.revenueCatIosKey || '';
  }
  return process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || extra.revenueCatAndroidKey || '';
}

export interface Plan {
  id: string;
  title: string;
  price: string;
  /** e.g. "per month" */
  period: string;
  /** e.g. "$4.16/mo — save 30%" */
  subtitle?: string;
  badge?: string;
  pkg: Pkg | null;
}

interface Ctx {
  ready: boolean;
  /** Full access: paid, or still inside the free trial window. */
  isPro: boolean;
  isSubscriber: boolean;
  inTrial: boolean;
  trialDaysLeft: number;
  plans: Plan[];
  storeAvailable: boolean;
  busy: boolean;
  error: string | null;
  purchase: (plan: Plan) => Promise<boolean>;
  restore: () => Promise<boolean>;
  refresh: () => Promise<void>;
}

const SubscriptionContext = createContext<Ctx>({
  ready: false,
  isPro: false,
  isSubscriber: false,
  inTrial: false,
  trialDaysLeft: 0,
  plans: [],
  storeAvailable: false,
  busy: false,
  error: null,
  purchase: async () => false,
  restore: async () => false,
  refresh: async () => {},
});

function planFromPackage(pkg: Pkg): Plan {
  const product = pkg.product;
  const identifier = pkg.packageType;
  const isAnnual = identifier === 'ANNUAL' || /year|annual/i.test(product.identifier);
  const isWeekly = identifier === 'WEEKLY';
  const period = isAnnual ? 'per year' : isWeekly ? 'per week' : 'per month';

  let subtitle: string | undefined;
  if (isAnnual && product.price) {
    const monthly = product.price / 12;
    subtitle = `About ${product.currencyCode ?? ''} ${monthly.toFixed(2)} a month`;
  }

  return {
    id: pkg.identifier,
    title: isAnnual ? 'Yearly' : isWeekly ? 'Weekly' : 'Monthly',
    price: product.priceString,
    period,
    subtitle,
    badge: isAnnual ? 'Best value' : undefined,
    pkg,
  };
}

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { settings, ready: settingsReady } = useSettings();
  const [ready, setReady] = useState(false);
  const [isSubscriber, setIsSubscriber] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [storeAvailable, setStoreAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const configured = useRef(false);

  const applyCustomerInfo = useCallback((info: CustomerInfo | null) => {
    const active = info?.entitlements?.active ?? {};
    setIsSubscriber(Boolean(active[ENTITLEMENT_ID]));
  }, []);

  const load = useCallback(async () => {
    const key = apiKey();
    if (!Purchases || !key) {
      setStoreAvailable(false);
      setReady(true);
      return;
    }
    try {
      if (!configured.current) {
        Purchases.configure({ apiKey: key });
        configured.current = true;
      }
      const [info, offerings] = await Promise.all([
        Purchases.getCustomerInfo(),
        Purchases.getOfferings(),
      ]);
      applyCustomerInfo(info);
      const available = offerings.current?.availablePackages ?? [];
      setPlans(
        available
          .map(planFromPackage)
          .sort((a, b) => (a.title === 'Yearly' ? -1 : b.title === 'Yearly' ? 1 : 0))
      );
      setStoreAvailable(true);
      setError(null);
    } catch (e) {
      setStoreAvailable(false);
      setError(e instanceof Error ? e.message : 'Could not reach the App Store.');
    } finally {
      setReady(true);
    }
  }, [applyCustomerInfo]);

  useEffect(() => {
    load();
    if (!Purchases) return;
    try {
      Purchases.addCustomerInfoUpdateListener(applyCustomerInfo);
    } catch {
      /* module unavailable outside a native build */
    }
  }, [load, applyCustomerInfo]);

  const purchase = useCallback(
    async (plan: Plan) => {
      if (!Purchases || !plan.pkg) {
        setError('Purchases are not available on this device yet.');
        return false;
      }
      setBusy(true);
      setError(null);
      try {
        const { customerInfo } = await Purchases.purchasePackage(plan.pkg);
        applyCustomerInfo(customerInfo);
        return Boolean(customerInfo.entitlements.active[ENTITLEMENT_ID]);
      } catch (e: any) {
        if (!e?.userCancelled) {
          setError(e?.message ?? 'That purchase did not go through.');
        }
        return false;
      } finally {
        setBusy(false);
      }
    },
    [applyCustomerInfo]
  );

  const restore = useCallback(async () => {
    if (!Purchases) {
      setError('Purchases are not available on this device yet.');
      return false;
    }
    setBusy(true);
    setError(null);
    try {
      const info = await Purchases.restorePurchases();
      applyCustomerInfo(info);
      const ok = Boolean(info.entitlements.active[ENTITLEMENT_ID]);
      if (!ok) setError('No previous subscription was found for this Apple ID.');
      return ok;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Restore failed.');
      return false;
    } finally {
      setBusy(false);
    }
  }, [applyCustomerInfo]);

  const trialEndsAt = settings.installedAt
    ? settings.installedAt + TRIAL_DAYS * 86_400_000
    : Date.now() + TRIAL_DAYS * 86_400_000;
  const trialDaysLeft = Math.max(0, Math.ceil((trialEndsAt - Date.now()) / 86_400_000));
  const inTrial = settingsReady && !isSubscriber && trialDaysLeft > 0;

  const value = useMemo<Ctx>(
    () => ({
      ready: ready && settingsReady,
      isPro: isSubscriber || inTrial,
      isSubscriber,
      inTrial,
      trialDaysLeft,
      plans,
      storeAvailable,
      busy,
      error,
      purchase,
      restore,
      refresh: load,
    }),
    [
      ready,
      settingsReady,
      isSubscriber,
      inTrial,
      trialDaysLeft,
      plans,
      storeAvailable,
      busy,
      error,
      purchase,
      restore,
      load,
    ]
  );

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
}

export function useSubscription() {
  return useContext(SubscriptionContext);
}
