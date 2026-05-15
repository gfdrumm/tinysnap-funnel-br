type MetaEventName = 'Lead' | 'InitiateCheckout';

type MetaCustomData = {
  currency?: 'BRL';
  value?: number;
  content_name?: string;
  content_category?: string;
  content_ids?: string[];
  num_items?: number;
  plan?: string;
};

type MetaEventPayload = {
  eventName: MetaEventName;
  eventId: string;
  sourceUrl: string;
  email?: string;
  fbp?: string;
  fbc?: string;
  customData?: MetaCustomData;
};

type Fbq = {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  loaded?: boolean;
  version?: string;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

const UTM_STORAGE_KEY = 'maquina-do-tempo:tracking-params:v1';
const FBC_STORAGE_KEY = 'maquina-do-tempo:fbc:v1';
const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;

let pixelLoaded = false;

function getEnv(name: string) {
  return ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.[name] ?? '').trim();
}

function getCookie(name: string) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&')}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key: string, value: Record<string, string>) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Tracking storage is best effort.
  }
}

function getFbclidFromUrl() {
  return new URLSearchParams(window.location.search).get('fbclid')?.trim() || '';
}

function getFbc() {
  const cookieFbc = getCookie('_fbc');
  if (cookieFbc) return cookieFbc;

  const fbclid = getFbclidFromUrl();
  if (fbclid) {
    const fbc = `fb.1.${Date.now()}.${fbclid}`;
    try {
      window.localStorage.setItem(FBC_STORAGE_KEY, fbc);
    } catch {
      // Tracking storage is best effort.
    }
    return fbc;
  }

  try {
    return window.localStorage.getItem(FBC_STORAGE_KEY) || undefined;
  } catch {
    return undefined;
  }
}

function ensurePixel() {
  const pixelId = getEnv('VITE_META_PIXEL_ID');
  if (!pixelId || pixelLoaded) return Boolean(pixelId);

  const fbq: Fbq = (...args: unknown[]) => {
    if (fbq.callMethod) {
      fbq.callMethod(...args);
    } else {
      fbq.queue?.push(args);
    }
  };
  fbq.queue = [];
  fbq.loaded = true;
  fbq.version = '2.0';
  window.fbq = fbq;
  window._fbq = fbq;

  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);

  window.fbq('init', pixelId);
  pixelLoaded = true;
  return true;
}

function postCapiEvent(payload: MetaEventPayload) {
  const body = JSON.stringify(payload);

  if (navigator.sendBeacon) {
    const blob = new Blob([body], { type: 'application/json' });
    if (navigator.sendBeacon('/api/meta-event', blob)) return;
  }

  void fetch('/api/meta-event', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => undefined);
}

export function rememberTrackingParams() {
  const search = new URLSearchParams(window.location.search);
  const current = readJsonStorage<Record<string, string>>(UTM_STORAGE_KEY, {});
  const next = { ...current };

  utmKeys.forEach((key) => {
    const value = search.get(key);
    if (value) next[key] = value;
  });

  const fbclid = search.get('fbclid');
  if (fbclid) next.fbclid = fbclid;

  writeJsonStorage(UTM_STORAGE_KEY, next);
  getFbc();
}

export function getStoredTrackingParams() {
  return readJsonStorage<Record<string, string>>(UTM_STORAGE_KEY, {});
}

export function createEventId(eventName: MetaEventName) {
  const random = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${eventName.toLowerCase()}-${random}`;
}

export function trackPageView() {
  rememberTrackingParams();
  if (!ensurePixel()) return;
  window.fbq?.('track', 'PageView');
}

export function trackMetaEvent(eventName: MetaEventName, options: { eventId: string; email?: string; customData?: MetaCustomData }) {
  const sourceUrl = window.location.href;
  ensurePixel();
  window.fbq?.('track', eventName, options.customData ?? {}, { eventID: options.eventId });

  postCapiEvent({
    eventName,
    eventId: options.eventId,
    sourceUrl,
    email: options.email,
    fbp: getCookie('_fbp'),
    fbc: getFbc(),
    customData: options.customData,
  });
}

export function getCheckoutUrl(options: { email: string; plan: string; value: number; currency: 'BRL' }) {
  const configuredUrl = getEnv('VITE_CHECKOUT_URL');
  if (!configuredUrl) return '';

  const url = new URL(configuredUrl, window.location.origin);
  url.searchParams.set('email', options.email);
  url.searchParams.set('plan', options.plan);
  url.searchParams.set('value', options.value.toFixed(2));
  url.searchParams.set('currency', options.currency);

  const params = getStoredTrackingParams();
  [...utmKeys, 'fbclid'].forEach((key) => {
    const value = params[key];
    if (value) url.searchParams.set(key, value);
  });

  return url.toString();
}
