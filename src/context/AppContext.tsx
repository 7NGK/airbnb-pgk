import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  INITIAL_HOUSES,
  INITIAL_LEADS,
  INITIAL_PAYMENT_SETTINGS,
  INITIAL_SITE_SETTINGS,
  INITIAL_TELEGRAM_SETTINGS,
} from '../data/initialData';
import {
  formatBookingConfirmedMessage,
  formatNewLeadMessage,
  formatPaymentUploadedMessage,
  formatTestTelegramMessage,
  sendTelegramNotification,
} from '../services/telegramService';
import {
  CreatorPermissionStatus,
  CreatorRole,
  HouseListing,
  HouseReview,
  LeadAccount,
  LeadBooking,
  LiveLeadSession,
  NotificationLog,
  PaymentSettings,
  SiteSettings,
  TelegramSettings,
} from '../types';
import { normalizeAssetUrl } from '../utils/assets';
import { recalculateHouseRatings, syncHouseMetricsFromLeads } from '../utils/bookingIntelligence';
import {
  decryptVaultValue,
  encryptVaultValue,
  ensureUniqueSlug,
  filterWithinThreeDays,
  generateSecurityHash,
  generateUniquePageToken,
} from '../utils/security';

interface AppContextType {
  houses: HouseListing[];
  leads: LeadBooking[];
  paymentSettings: PaymentSettings;
  telegramSettings: TelegramSettings;
  siteSettings: SiteSettings;
  notificationLogs: NotificationLog[];
  liveLeadSessions: LiveLeadSession[];
  leadAccounts: LeadAccount[];
  currentLeadAccount: LeadAccount | null;
  cloudSyncStatus: 'local' | 'cloud_memory' | 'cloud_kv' | 'syncing';
  selectedHouseId: string;
  activeView: 'admin_dashboard' | 'public_view' | 'device_preview' | 'checkout' | 'reviews_view' | 'creator_portal';
  activeTab: 'overview' | 'houses' | 'leads' | 'profiles' | 'payments' | 'telegram' | 'settings';
  deviceMode: 'iphone' | 'desktop';
  activeBookingId: string | null;
  lastSyncedAt: string;

  // Navigation
  setSelectedHouseId: (id: string) => void;
  setActiveView: (view: 'admin_dashboard' | 'public_view' | 'device_preview' | 'checkout' | 'reviews_view' | 'creator_portal') => void;
  setActiveTab: (tab: 'overview' | 'houses' | 'leads' | 'profiles' | 'payments' | 'telegram' | 'settings') => void;
  setDeviceMode: (mode: 'iphone' | 'desktop') => void;
  setActiveBookingId: (id: string | null) => void;

  // House operations
  createHouse: (house: Omit<HouseListing, 'id' | 'createdAt' | 'updatedAt' | 'securityFingerprint'>) => HouseListing;
  updateHouse: (id: string, updates: Partial<HouseListing>) => void;
  deleteHouse: (id: string) => void;
  duplicateHouse: (id: string) => void;
  getHouse: (id: string) => HouseListing | undefined;

  // Review operations
  addHouseReview: (houseId: string, review: Omit<HouseReview, 'id' | 'createdAt'>) => void;
  updateHouseReview: (houseId: string, reviewId: string, updates: Partial<HouseReview>) => void;
  deleteHouseReview: (houseId: string, reviewId: string) => void;

  // Lead / Booking operations
  createLeadBooking: (
    data: Omit<LeadBooking, 'id' | 'createdAt' | 'updatedAt'>,
    options?: { triggerTelegram?: boolean }
  ) => Promise<LeadBooking>;
  updateLeadBooking: (
    id: string,
    updates: Partial<LeadBooking>,
    options?: { triggerTelegram?: boolean }
  ) => Promise<void>;
  deleteLeadBooking: (id: string) => void;
  approveBooking: (id: string) => Promise<{ success: boolean; message: string }>;
  upsertLiveLeadSession: (session: LiveLeadSession) => void;
  sendManualPixToLiveSession: (sessionId: string, pixCode: string, sentBy?: string) => void;
  removeLiveLeadSession: (sessionId: string) => void;
  upsertLeadAccount: (data: {
    id?: string;
    fullName: string;
    avatarUrl?: string;
    cpf: string;
    whatsapp: string;
    email: string;
    cep?: string;
    street?: string;
    number?: string;
    complement?: string;
    neighborhood?: string;
    city?: string;
    state?: string;
    lastHouseSlug?: string;
    bookingId?: string;
    referredByCode?: string;
    skipSessionSwitch?: boolean;
  }) => LeadAccount;
  recognizeLeadAccount: (query: { cpf?: string; email?: string; whatsapp?: string }) => LeadAccount | null;
  logoutLeadAccount: () => void;
  requestCreatorAccess: (profileId: string, referredByCode?: string) => void;
  updateCreatorPermission: (
    profileId: string,
    status: CreatorPermissionStatus,
    notes?: string,
    options?: {
      role?: CreatorRole;
      canApproveUsers?: boolean;
      approvedByProfileId?: string;
      approvedByName?: string;
      referredByProfileId?: string;
      referredByName?: string;
      referredByCode?: string;
    }
  ) => void;
  updateCreatorRoleAndAffiliate: (
    profileId: string,
    config: {
      creatorRole?: CreatorRole;
      canApproveUsers?: boolean;
      affiliateCode?: string;
      affiliateCommissionRate?: number;
      networkCommissionRate?: number;
    }
  ) => { ok: boolean; message?: string };
  approveUserByManager: (
    managerId: string,
    targetId: string,
    decision: 'approved' | 'blocked',
    notes?: string
  ) => { ok: boolean; message: string };
  renameLeadAccount: (profileId: string, newFullName: string) => void;
  deleteLeadAccount: (profileId: string) => void;

  theme: 'dark' | 'light';
  toggleTheme: () => void;
  recordHouseView: (houseId: string) => void;
  recordBookingClick: (houseId: string) => void;
  updateHouseStatus: (houseId: string, status: 'published' | 'draft') => void;

  // Settings
  updatePaymentSettings: (settings: PaymentSettings) => void;
  updateTelegramSettings: (settings: TelegramSettings) => void;
  updateSiteSettings: (settings: SiteSettings) => void;
  testTelegramConnection: () => Promise<{ success: boolean; message: string }>;
  clearNotificationLogs: () => void;
  resetToInitialData: () => void;
  clearAllLeadsAndMetrics: () => void;
  syncNow: () => Promise<{ ok: boolean; syncedAt: string; persistent: boolean }>;
  exportDatabase: () => string;
  importDatabase: (jsonString: string) => boolean;
}

const STORAGE_KEYS = {
  HOUSES: 'hostsmart_houses_v2',
  LEADS: 'hostsmart_leads_v2',
  PAYMENTS: 'hostsmart_payments_v2',
  TELEGRAM: 'hostsmart_telegram_v2',
  LOGS: 'hostsmart_logs_v2',
  LIVE_LEADS: 'hostsmart_live_leads_v1',
  LEAD_ACCOUNTS: 'hostsmart_lead_accounts_v1',
  LEAD_SESSION: 'hostsmart_lead_session_v1',
  SITE: 'hostsmart_site_v1',
  THEME: 'hostsmart_theme_v1',
} as const;

const SYNC_CHANNEL_NAME = 'hostsmart_realtime_sync_v1';
const TAB_ID = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

type SyncMessage = {
  sourceTabId: string;
  key: string;
  payload: unknown;
  timestamp: string;
};

function normalizeHouseAssets(house: HouseListing): HouseListing {
  if (!house || typeof house !== 'object') {
    return house;
  }
  const normalizedImages = Array.from(new Set((house.images || []).map(normalizeAssetUrl)));
  const reviews = (house.reviews || []).map((r) => ({
    ...r,
    authorAvatarUrl: normalizeAssetUrl(r.authorAvatarUrl),
  }));
  const recalc = recalculateHouseRatings(reviews, house.categoryRatings, house.rating);

  return {
    ...house,
    images: normalizedImages,
    rating: recalc.rating,
    reviewsCount: recalc.reviewsCount,
    categoryRatings: recalc.categoryRatings,
    host: {
      ...house.host,
      photoUrl: normalizeAssetUrl(house.host?.photoUrl),
    },
    reviews,
  };
}

function normalizeLeadAssets(lead: LeadBooking): LeadBooking {
  return {
    ...lead,
    houseCoverImage: lead.houseCoverImage ? normalizeAssetUrl(lead.houseCoverImage) : undefined,
  };
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return decryptVaultValue<T>(stored, fallback);
  } catch {
    return fallback;
  }
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isApplyingRemoteSync = useRef(false);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const [lastSyncedAt, setLastSyncedAt] = useState<string>(() => new Date().toISOString());

  const [leads, setLeads] = useState<LeadBooking[]>(() => {
    const loaded = readStorage<LeadBooking[]>(STORAGE_KEYS.LEADS, INITIAL_LEADS).map(normalizeLeadAssets);
    // Keep confirmed/paid/active bookings permanently; purge abandoned temporary search leads older than 3 days
    const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;
    return loaded.filter(
      (l) => l.status !== 'lead_iniciado' || new Date(l.updatedAt).getTime() >= cutoff
    );
  });

  const [houses, setHouses] = useState<HouseListing[]>(() => {
    const LEGACY_DEMO_IDS = new Set(['casa-yucca-oasis', 'casa-buzios-infinita']);
    const loaded = readStorage<HouseListing[]>(STORAGE_KEYS.HOUSES, INITIAL_HOUSES)
      .filter((h): h is HouseListing => Boolean(h && typeof h === 'object' && h.id && !LEGACY_DEMO_IDS.has(h.id)))
      .map(normalizeHouseAssets);
    const initialLeads = readStorage<LeadBooking[]>(STORAGE_KEYS.LEADS, INITIAL_LEADS);
    return syncHouseMetricsFromLeads(loaded, initialLeads);
  });

  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(() => {
    const parsed = readStorage<Partial<PaymentSettings>>(STORAGE_KEYS.PAYMENTS, {});
    return {
      ...INITIAL_PAYMENT_SETTINGS,
      ...parsed,
      uniaoPay: {
        ...INITIAL_PAYMENT_SETTINGS.uniaoPay,
        ...(parsed.uniaoPay || {}),
        apiKey: parsed.uniaoPay?.apiKey || INITIAL_PAYMENT_SETTINGS.uniaoPay.apiKey,
      },
      elitePay: {
        ...INITIAL_PAYMENT_SETTINGS.elitePay,
        ...(parsed.elitePay || {}),
      },
      syncPay: {
        ...INITIAL_PAYMENT_SETTINGS.syncPay,
        ...(parsed.syncPay || {}),
      },
      gatewayPriority: Array.isArray(parsed.gatewayPriority) && parsed.gatewayPriority.length > 0
        ? parsed.gatewayPriority
        : INITIAL_PAYMENT_SETTINGS.gatewayPriority,
      autoFallback: parsed.autoFallback ?? INITIAL_PAYMENT_SETTINGS.autoFallback,
      pix: {
        ...INITIAL_PAYMENT_SETTINGS.pix,
        ...(parsed.pix || {}),
      },
      creditCard: {
        ...INITIAL_PAYMENT_SETTINGS.creditCard,
        ...(parsed.creditCard || {}),
      },
      bankTransfer: {
        ...INITIAL_PAYMENT_SETTINGS.bankTransfer,
        ...(parsed.bankTransfer || {}),
      },
    };
  });

  const [telegramSettings, setTelegramSettings] = useState<TelegramSettings>(() =>
    readStorage<TelegramSettings>(STORAGE_KEYS.TELEGRAM, INITIAL_TELEGRAM_SETTINGS)
  );

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() =>
    readStorage<SiteSettings>(STORAGE_KEYS.SITE, INITIAL_SITE_SETTINGS)
  );

  const [notificationLogs, setNotificationLogs] = useState<NotificationLog[]>(() =>
    filterWithinThreeDays(
      readStorage<NotificationLog[]>(STORAGE_KEYS.LOGS, []),
      (log) => log.timestamp
    )
  );

  const [liveLeadSessions, setLiveLeadSessions] = useState<LiveLeadSession[]>(() =>
    filterWithinThreeDays(
      readStorage<LiveLeadSession[]>(STORAGE_KEYS.LIVE_LEADS, []),
      (s) => s.updatedAt
    )
  );

  const [leadAccounts, setLeadAccounts] = useState<LeadAccount[]>(() =>
    readStorage<LeadAccount[]>(STORAGE_KEYS.LEAD_ACCOUNTS, [])
  );

  const [currentLeadAccount, setCurrentLeadAccount] = useState<LeadAccount | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LEAD_SESSION);
      if (!saved) return null;
      const parsed = decryptVaultValue<{ id?: string; token?: string }>(saved, {});
      const accounts = readStorage<LeadAccount[]>(STORAGE_KEYS.LEAD_ACCOUNTS, []);
      return accounts.find((a) => a.id === parsed.id && a.autoLoginToken === parsed.token) || null;
    } catch {
      return null;
    }
  });

  const [cloudSyncStatus, setCloudSyncStatus] = useState<'local' | 'cloud_memory' | 'cloud_kv' | 'syncing'>('local');

  const [selectedHouseId, setSelectedHouseId] = useState<string>(() => {
    const LEGACY_DEMO_IDS = new Set(['casa-yucca-oasis', 'casa-buzios-infinita']);
    const loaded = readStorage<HouseListing[]>(STORAGE_KEYS.HOUSES, INITIAL_HOUSES).filter(
      (h) => !LEGACY_DEMO_IDS.has(h.id)
    );
    return loaded[0]?.id || '';
  });

  const [activeView, setActiveView] = useState<'admin_dashboard' | 'public_view' | 'device_preview' | 'checkout' | 'reviews_view' | 'creator_portal'>('admin_dashboard');
  const [activeTab, setActiveTab] = useState<'overview' | 'houses' | 'leads' | 'profiles' | 'payments' | 'telegram' | 'settings'>('overview');
  const [deviceMode, setDeviceMode] = useState<'iphone' | 'desktop'>('iphone');
  const [activeBookingId, setActiveBookingId] = useState<string | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.THEME);
      return stored === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  // Sync Tailwind `dark` class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
    } catch {
      // ignore storage quota errors
    }
  }, [theme]);

  const broadcastChange = useCallback((key: string, payload: unknown) => {
    if (isApplyingRemoteSync.current) return;
    const now = new Date().toISOString();
    setLastSyncedAt(now);
    try {
      localStorage.setItem(key, encryptVaultValue(payload));
    } catch {
      // ignore storage quota errors
    }
    try {
      channelRef.current?.postMessage({
        sourceTabId: TAB_ID,
        key,
        payload,
        timestamp: now,
      } satisfies SyncMessage);
    } catch {
      // ignore BroadcastChannel errors
    }
  }, []);

  // Persist each state slice & broadcast to other open tabs
  useEffect(() => {
    broadcastChange(STORAGE_KEYS.HOUSES, houses);
  }, [houses, broadcastChange]);

  useEffect(() => {
    broadcastChange(STORAGE_KEYS.LEADS, leads);
    // Keep house.metrics (leadsCount & revenue) in sync with leads
    setHouses((prev) => syncHouseMetricsFromLeads(prev, leads));
  }, [leads, broadcastChange]);

  useEffect(() => {
    broadcastChange(STORAGE_KEYS.PAYMENTS, paymentSettings);
  }, [paymentSettings, broadcastChange]);

  // Dynamically apply Universal Site Favicon (Redondo or Quadrado) to <head>
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const shape = siteSettings.faviconShape === 'square' ? 'square' : 'rounded';
    const rx = shape === 'rounded' ? '32' : '12';
    const defaultSvg =
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${rx}" fill="#E61E4D"/><path d="M32 14L14 30h6v18h10V36h4v12h10V30h6L32 14z" fill="#ffffff"/></svg>`
      );

    const applyHref = (finalHref: string) => {
      let iconLink = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
      if (!iconLink) {
        iconLink = document.createElement('link');
        iconLink.rel = 'icon';
        document.head.appendChild(iconLink);
      }
      iconLink.href = finalHref;

      let appleLink = document.querySelector("link[rel='apple-touch-icon']") as HTMLLinkElement | null;
      if (!appleLink) {
        appleLink = document.createElement('link');
        appleLink.rel = 'apple-touch-icon';
        document.head.appendChild(appleLink);
      }
      appleLink.href = finalHref;
    };

    const rawUrl = siteSettings.faviconUrl?.trim();
    if (!rawUrl) {
      applyHref(defaultSvg);
      return;
    }

    // Clip uploaded/external favicon into circular or square shape using offscreen Canvas
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          applyHref(rawUrl);
          return;
        }
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        if (shape === 'rounded') {
          ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        } else {
          const r = 10;
          ctx.moveTo(r, 0);
          ctx.lineTo(size - r, 0);
          ctx.quadraticCurveTo(size, 0, size, r);
          ctx.lineTo(size, size - r);
          ctx.quadraticCurveTo(size, size, size - r, size);
          ctx.lineTo(r, size);
          ctx.quadraticCurveTo(0, size, 0, size - r);
          ctx.lineTo(0, r);
          ctx.quadraticCurveTo(0, 0, r, 0);
        }
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, 0, 0, size, size);
        ctx.restore();
        applyHref(canvas.toDataURL('image/png'));
      } catch {
        applyHref(rawUrl);
      }
    };
    img.onerror = () => {
      if (!cancelled) applyHref(rawUrl);
    };
    img.src = rawUrl;

    return () => {
      cancelled = true;
    };
  }, [siteSettings.faviconUrl, siteSettings.faviconShape]);

  useEffect(() => {
    broadcastChange(STORAGE_KEYS.SITE, siteSettings);
  }, [siteSettings, broadcastChange]);

  useEffect(() => {
    broadcastChange(STORAGE_KEYS.TELEGRAM, telegramSettings);
  }, [telegramSettings, broadcastChange]);

  useEffect(() => {
    broadcastChange(STORAGE_KEYS.LOGS, notificationLogs);
  }, [notificationLogs, broadcastChange]);

  useEffect(() => {
    broadcastChange(STORAGE_KEYS.LIVE_LEADS, liveLeadSessions);
  }, [liveLeadSessions, broadcastChange]);

  useEffect(() => {
    broadcastChange(STORAGE_KEYS.LEAD_ACCOUNTS, leadAccounts);
  }, [leadAccounts, broadcastChange]);

  // Vercel Cloud Sync: pull on mount & every 8s + debounced push on state change
  const hasPulledCloudRef = useRef(false);
  const cloudPushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingAuthoritativeRef = useRef<{
    houses?: boolean;
    leads?: boolean;
    leadAccounts?: boolean;
  }>({});

  const mergeCollectionByUpdatedAt = <T extends Record<string, any>>(
    local: T[],
    remote: T[],
    keyField: string
  ): T[] => {
    const map = new Map<string, T>();
    for (const item of remote) {
      const k = String(item?.[keyField] || '');
      if (k) map.set(k, item);
    }
    for (const item of local) {
      const k = String(item?.[keyField] || '');
      if (!k) continue;
      const existing = map.get(k);
      if (!existing) {
        map.set(k, item);
        continue;
      }
      const localTs = new Date(item.updatedAt || item.createdAt || 0).getTime() || 0;
      const remoteTs = new Date(existing.updatedAt || existing.createdAt || 0).getTime() || 0;
      if (localTs > remoteTs) {
        map.set(k, item);
      }
    }
    return Array.from(map.values());
  };

  useEffect(() => {
    let active = true;
    const pullCloud = async () => {
      try {
        const res = await fetch('/api/sync');
        if (!res.ok) return;
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) return;
        const json = await res.json();
        if (!active || !json?.ok || !json?.store) return;

        setCloudSyncStatus(json.persistent ? 'cloud_kv' : 'cloud_memory');
        const store = json.store;
        isApplyingRemoteSync.current = true;
        try {
          if (Array.isArray(store.houses) && !pendingAuthoritativeRef.current.houses) {
            const LEGACY_DEMO_IDS = new Set(['casa-yucca-oasis', 'casa-buzios-infinita']);
            const remoteHouses = (store.houses as HouseListing[])
              .filter((h): h is HouseListing => Boolean(h && typeof h === 'object' && h.id && !LEGACY_DEMO_IDS.has(h.id)))
              .map(normalizeHouseAssets);
            setHouses((prev) => mergeCollectionByUpdatedAt(prev, remoteHouses, 'id'));
          }
          if (Array.isArray(store.leads) && !pendingAuthoritativeRef.current.leads) {
            const remoteLeads = (store.leads as LeadBooking[]).map(normalizeLeadAssets);
            setLeads((prev) => mergeCollectionByUpdatedAt(prev, remoteLeads, 'id'));
          }
          if (Array.isArray(store.leadAccounts) && !pendingAuthoritativeRef.current.leadAccounts) {
            const remoteAccounts = store.leadAccounts as LeadAccount[];
            setLeadAccounts((prev) => mergeCollectionByUpdatedAt(prev, remoteAccounts, 'id'));
          }
          if (Array.isArray(store.liveLeadSessions)) {
            const remoteSessions = store.liveLeadSessions as LiveLeadSession[];
            setLiveLeadSessions((prev) => mergeCollectionByUpdatedAt(prev, remoteSessions, 'sessionId'));
          }
          if (store.paymentSettings) {
            const remotePay = store.paymentSettings as PaymentSettings;
            setPaymentSettings((prev) => ({
              ...prev,
              ...remotePay,
              uniaoPay: {
                ...prev.uniaoPay,
                ...(remotePay.uniaoPay || {}),
                apiKey: remotePay.uniaoPay?.apiKey || prev.uniaoPay?.apiKey || '',
              },
              elitePay: {
                ...prev.elitePay,
                ...(remotePay.elitePay || {}),
                apiKey: remotePay.elitePay?.apiKey || prev.elitePay?.apiKey || '',
                apiSecret: remotePay.elitePay?.apiSecret || prev.elitePay?.apiSecret || '',
              },
              syncPay: {
                ...prev.syncPay,
                ...(remotePay.syncPay || {}),
                clientId: remotePay.syncPay?.clientId || prev.syncPay?.clientId || '',
                clientSecret: remotePay.syncPay?.clientSecret || prev.syncPay?.clientSecret || '',
              },
            }));
          }
          if (store.telegramSettings) {
            const remoteTg = store.telegramSettings as TelegramSettings;
            setTelegramSettings((prev) => ({
              ...prev,
              ...remoteTg,
              botToken: remoteTg.botToken || prev.botToken,
            }));
          }
          if (store.siteSettings) {
            setSiteSettings((prev) => ({ ...prev, ...(store.siteSettings as SiteSettings) }));
          }
          if (Array.isArray(store.notificationLogs)) {
            setNotificationLogs(store.notificationLogs as NotificationLog[]);
          }
          setLastSyncedAt(new Date().toISOString());
        } finally {
          queueMicrotask(() => {
            isApplyingRemoteSync.current = false;
            hasPulledCloudRef.current = true;
          });
        }
      } catch {
        hasPulledCloudRef.current = true;
      }
    };

    pullCloud();
    const interval = setInterval(pullCloud, 8000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (isApplyingRemoteSync.current || !hasPulledCloudRef.current) return;
    if (cloudPushTimerRef.current) clearTimeout(cloudPushTimerRef.current);

    cloudPushTimerRef.current = setTimeout(async () => {
      try {
        const authFlags = { ...pendingAuthoritativeRef.current };
        const res = await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            houses,
            leads,
            leadAccounts,
            liveLeadSessions,
            paymentSettings,
            telegramSettings,
            siteSettings,
            notificationLogs,
            authoritativeHouses: Boolean(authFlags.houses),
            authoritativeLeads: Boolean(authFlags.leads),
            authoritativeAccounts: Boolean(authFlags.leadAccounts),
          }),
        });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.ok) {
            if (authFlags.houses) pendingAuthoritativeRef.current.houses = false;
            if (authFlags.leads) pendingAuthoritativeRef.current.leads = false;
            if (authFlags.leadAccounts) pendingAuthoritativeRef.current.leadAccounts = false;
            setCloudSyncStatus(data.persistent ? 'cloud_kv' : 'cloud_memory');
          }
        }
      } catch {
        // Local mode continues seamlessly
      }
    }, 600);

    return () => {
      if (cloudPushTimerRef.current) clearTimeout(cloudPushTimerRef.current);
    };
  }, [houses, leads, leadAccounts, liveLeadSessions, paymentSettings, telegramSettings, siteSettings, notificationLogs]);

  // Listen for updates from other tabs via BroadcastChannel + window storage event
  useEffect(() => {
    const applyRemoteUpdate = (key: string, payload: unknown) => {
      isApplyingRemoteSync.current = true;
      try {
        if (key === STORAGE_KEYS.HOUSES && Array.isArray(payload)) {
          setHouses((payload as HouseListing[]).map(normalizeHouseAssets));
        } else if (key === STORAGE_KEYS.LEADS && Array.isArray(payload)) {
          setLeads((payload as LeadBooking[]).map(normalizeLeadAssets));
        } else if (key === STORAGE_KEYS.PAYMENTS && payload && typeof payload === 'object') {
          setPaymentSettings(payload as PaymentSettings);
        } else if (key === STORAGE_KEYS.TELEGRAM && payload && typeof payload === 'object') {
          setTelegramSettings(payload as TelegramSettings);
        } else if (key === STORAGE_KEYS.SITE && payload && typeof payload === 'object') {
          setSiteSettings(payload as SiteSettings);
        } else if (key === STORAGE_KEYS.LOGS && Array.isArray(payload)) {
          setNotificationLogs(payload as NotificationLog[]);
        } else if (key === STORAGE_KEYS.LIVE_LEADS && Array.isArray(payload)) {
          setLiveLeadSessions(payload as LiveLeadSession[]);
        } else if (key === STORAGE_KEYS.LEAD_ACCOUNTS && Array.isArray(payload)) {
          setLeadAccounts(payload as LeadAccount[]);
        } else if (key === STORAGE_KEYS.THEME && (payload === 'dark' || payload === 'light')) {
          setTheme(payload);
        }
        setLastSyncedAt(new Date().toISOString());
      } finally {
        queueMicrotask(() => {
          isApplyingRemoteSync.current = false;
        });
      }
    };

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (event: MessageEvent<SyncMessage>) => {
        const msg = event.data;
        if (!msg || msg.sourceTabId === TAB_ID) return;
        applyRemoteUpdate(msg.key, msg.payload);
      };
    }

    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.newValue === null) return;
      if (e.key === STORAGE_KEYS.THEME) {
        applyRemoteUpdate(e.key, e.newValue);
        return;
      }
      try {
        applyRemoteUpdate(e.key, decryptVaultValue(e.newValue, null));
      } catch {
        // ignore invalid JSON
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const recordHouseView = useCallback((houseId: string) => {
    setHouses((prev) =>
      prev.map((h) => {
        if (h.id !== houseId) return h;
        const currentViews = h.metrics?.views || 0;
        return {
          ...h,
          metrics: {
            views: currentViews + 1,
            bookingClicks: h.metrics?.bookingClicks || 0,
            leadsCount: h.metrics?.leadsCount || 0,
            revenue: h.metrics?.revenue || 0,
          },
        };
      })
    );
    fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'metric', houseId, metric: 'views' }),
      keepalive: true,
    }).catch(() => {});
  }, []);

  const recordBookingClick = useCallback((houseId: string) => {
    setHouses((prev) =>
      prev.map((h) => {
        if (h.id !== houseId) return h;
        const clicks = h.metrics?.bookingClicks || 0;
        return {
          ...h,
          metrics: {
            views: h.metrics?.views || 1,
            bookingClicks: clicks + 1,
            leadsCount: h.metrics?.leadsCount || 0,
            revenue: h.metrics?.revenue || 0,
          },
        };
      })
    );
    fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'metric', houseId, metric: 'bookingClicks' }),
      keepalive: true,
    }).catch(() => {});
  }, []);

  const updateHouseStatus = (houseId: string, status: 'published' | 'draft') => {
    setHouses((prev) =>
      prev.map((h) => (h.id === houseId ? { ...h, status, updatedAt: new Date().toISOString() } : h))
    );
  };

  const addLog = (type: string, message: string, status: 'sent' | 'failed' | 'simulated', details?: string) => {
    const newLog: NotificationLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      type,
      message,
      status,
      details,
    };
    setNotificationLogs((prev) => [newLog, ...prev.slice(0, 49)]);
  };

  const getHouse = (id: string) => houses.find((h) => h.id === id);

  const createHouse = (houseData: Omit<HouseListing, 'id' | 'createdAt' | 'updatedAt' | 'securityFingerprint'>) => {
    const id = `casa-${Date.now()}`;
    const baseSlug = (houseData.slug || id).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/(^-|-$)/g, '');
    const slugExists = houses.some((h) => h.slug === baseSlug);
    const uniqueSlug = slugExists ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;
    const token = generateUniquePageToken(uniqueSlug);
    const createdAt = new Date().toISOString();
    const fallbackHash = `sha256_${Date.now().toString(16)}${Math.random().toString(36).slice(2, 10)}`;
    const computedRatings = recalculateHouseRatings(houseData.reviews || [], houseData.categoryRatings, houseData.rating || 5);

    const newHouse: HouseListing = {
      ...houseData,
      id,
      slug: uniqueSlug,
      rating: computedRatings.rating,
      reviewsCount: houseData.reviews?.length ? computedRatings.reviewsCount : houseData.reviewsCount || 0,
      categoryRatings: computedRatings.categoryRatings,
      reviews: houseData.reviews || [],
      securityFingerprint: {
        hash: fallbackHash,
        token,
        algorithm: 'SHA-256 + AES-256-GCM',
        createdAt,
        isEncrypted: true,
      },
      createdAt,
      updatedAt: createdAt,
    };
    setHouses((prev) => [newHouse, ...prev]);
    setSelectedHouseId(id);

    // Upgrade to authentic Web Crypto SHA-256 digest asynchronously
    generateSecurityHash(`${id}:${uniqueSlug}:${token}:${createdAt}`).then((realHash) => {
      setHouses((prev) =>
        prev.map((h) =>
          h.id === id
            ? { ...h, securityFingerprint: { ...h.securityFingerprint, hash: realHash } }
            : h
        )
      );
    });

    return newHouse;
  };

  const updateHouse = (id: string, updates: Partial<HouseListing>) => {
    setHouses((prev) =>
      prev.map((h) => {
        if (h.id !== id) return h;
        const uniqueSlug = updates.slug ? ensureUniqueSlug(updates.slug, prev, id) : h.slug;
        const updatedReviews = updates.reviews !== undefined ? updates.reviews : h.reviews;
        const shouldRecalc = updates.reviews !== undefined;
        const recalc = shouldRecalc
          ? recalculateHouseRatings(updatedReviews, updates.categoryRatings || h.categoryRatings, updates.rating || h.rating)
          : null;

        return {
          ...h,
          ...updates,
          slug: uniqueSlug,
          rating: updates.rating ?? (recalc ? recalc.rating : h.rating),
          reviewsCount: recalc ? recalc.reviewsCount : updates.reviewsCount ?? h.reviewsCount,
          categoryRatings: updates.categoryRatings ?? (recalc ? recalc.categoryRatings : h.categoryRatings),
          updatedAt: new Date().toISOString(),
        };
      })
    );
  };

  const addHouseReview = (houseId: string, reviewData: Omit<HouseReview, 'id' | 'createdAt'>) => {
    const reviewId = `rev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const newReview: HouseReview = {
      ...reviewData,
      id: reviewId,
      createdAt: new Date().toISOString(),
    };

    setHouses((prev) =>
      prev.map((h) => {
        if (h.id !== houseId) return h;
        const updatedReviews = [newReview, ...(h.reviews || [])];
        const recalc = recalculateHouseRatings(updatedReviews, h.categoryRatings, h.rating);
        return {
          ...h,
          reviews: updatedReviews,
          rating: recalc.rating,
          reviewsCount: recalc.reviewsCount,
          categoryRatings: recalc.categoryRatings,
          updatedAt: new Date().toISOString(),
        };
      })
    );
  };

  const updateHouseReview = (houseId: string, reviewId: string, updates: Partial<HouseReview>) => {
    setHouses((prev) =>
      prev.map((h) => {
        if (h.id !== houseId) return h;
        const updatedReviews = (h.reviews || []).map((r) =>
          r.id === reviewId ? { ...r, ...updates } : r
        );
        const recalc = recalculateHouseRatings(updatedReviews, h.categoryRatings, h.rating);
        return {
          ...h,
          reviews: updatedReviews,
          rating: recalc.rating,
          reviewsCount: recalc.reviewsCount,
          categoryRatings: recalc.categoryRatings,
          updatedAt: new Date().toISOString(),
        };
      })
    );
  };

  const deleteHouseReview = (houseId: string, reviewId: string) => {
    setHouses((prev) =>
      prev.map((h) => {
        if (h.id !== houseId) return h;
        const updatedReviews = (h.reviews || []).filter((r) => r.id !== reviewId);
        const recalc = recalculateHouseRatings(updatedReviews, h.categoryRatings, h.rating);
        return {
          ...h,
          reviews: updatedReviews,
          rating: recalc.rating,
          reviewsCount: recalc.reviewsCount,
          categoryRatings: recalc.categoryRatings,
          updatedAt: new Date().toISOString(),
        };
      })
    );
  };

  const deleteHouse = (id: string) => {
    pendingAuthoritativeRef.current.houses = true;
    setHouses((prev) => {
      const remaining = prev.filter((h) => h.id !== id);
      if (selectedHouseId === id && remaining.length > 0) {
        setSelectedHouseId(remaining[0].id);
      }
      return remaining;
    });
  };

  const duplicateHouse = (id: string) => {
    const original = getHouse(id);
    if (!original) return;
    const newId = `casa-${Date.now()}`;
    const newSlug = `${original.slug}-copia-${Date.now().toString().slice(-4)}`;
    const copy: HouseListing = {
      ...original,
      id: newId,
      slug: newSlug,
      title: `${original.title} (Cópia)`,
      securityFingerprint: {
        ...original.securityFingerprint,
        token: generateUniquePageToken(newSlug),
        createdAt: new Date().toISOString(),
      },
      metrics: { views: 0, bookingClicks: 0, leadsCount: 0, revenue: 0 },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setHouses((prev) => [copy, ...prev]);
    setSelectedHouseId(newId);
  };

  const createLeadBooking = async (
    data: Omit<LeadBooking, 'id' | 'createdAt' | 'updatedAt'>,
    options?: { triggerTelegram?: boolean }
  ) => {
    const id = `RES-${Math.floor(1000 + Math.random() * 9000)}`;
    const newBooking: LeadBooking = {
      ...data,
      id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setLeads((prev) => [newBooking, ...prev]);
    setActiveBookingId(id);

    // Automatically create/sync Lead Account (do not hijack active Creator/Gestor session)
    const isCreatorSession = Boolean(
      currentLeadAccount &&
        (currentLeadAccount.creatorStatus === 'approved' || currentLeadAccount.creatorStatus === 'pending')
    );
    upsertLeadAccount({
      ...data.lead,
      lastHouseSlug: data.houseSlug,
      bookingId: id,
      skipSessionSwitch: isCreatorSession,
    });

    if (options?.triggerTelegram !== false && telegramSettings.enabled && telegramSettings.events.onNewLead) {
      const house = getHouse(data.houseId) || houses[0] || INITIAL_HOUSES[0];
      const message = formatNewLeadMessage(newBooking, house);
      const res = await sendTelegramNotification(telegramSettings, message);
      addLog(
        'Novo Lead',
        `Lead ${newBooking.lead.fullName} cadastrado para ${house.title}`,
        res.success ? 'sent' : res.simulated ? 'simulated' : 'failed',
        res.error
      );
    }

    return newBooking;
  };

  const updateLeadBooking = async (
    id: string,
    updates: Partial<LeadBooking>,
    options?: { triggerTelegram?: boolean }
  ) => {
    const existing = leads.find((l) => l.id === id);
    const updatedBooking: LeadBooking | undefined = existing
      ? {
          ...existing,
          ...updates,
          updatedAt: new Date().toISOString(),
        }
      : undefined;

    setLeads((prev) =>
      prev.map((lead) =>
        lead.id === id
          ? {
              ...lead,
              ...updates,
              updatedAt: new Date().toISOString(),
            }
          : lead
      )
    );

    if (updatedBooking && options?.triggerTelegram && telegramSettings.enabled) {
      const house = getHouse(updatedBooking.houseId) || houses[0] || INITIAL_HOUSES[0];
      if (updates.payment?.receiptUrl && telegramSettings.events.onReceiptUploaded) {
        const msg = formatPaymentUploadedMessage(updatedBooking, house);
        const res = await sendTelegramNotification(telegramSettings, msg);
        addLog(
          'Comprovante Enviado',
          `Comprovante de ${updatedBooking.lead.fullName} para #${updatedBooking.id}`,
          res.success ? 'sent' : res.simulated ? 'simulated' : 'failed',
          res.error
        );
      }
    }
  };

  const deleteLeadBooking = (id: string) => {
    pendingAuthoritativeRef.current.leads = true;
    setLeads((prev) => prev.filter((l) => l.id !== id));
    if (activeBookingId === id) setActiveBookingId(null);
  };

  const approveBooking = async (id: string) => {
    const booking = leads.find((l) => l.id === id);
    if (!booking) return { success: false, message: 'Reserva não encontrada.' };

    const house = getHouse(booking.houseId) || houses[0] || INITIAL_HOUSES[0];

    const updated: LeadBooking = {
      ...booking,
      status: 'confirmada',
      paymentStatus: 'pago',
      updatedAt: new Date().toISOString(),
      adminNotes: `${booking.adminNotes ? booking.adminNotes + ' | ' : ''}Aprovado pelo Admin em ${new Date().toLocaleString('pt-BR')}`,
    };

    setLeads((prev) => prev.map((l) => (l.id === id ? updated : l)));

    if (telegramSettings.enabled && telegramSettings.events.onBookingConfirmed) {
      const msg = formatBookingConfirmedMessage(updated, house);
      const res = await sendTelegramNotification(telegramSettings, msg);
      addLog(
        'Reserva Aprovada',
        `Reserva #${booking.id} (${booking.lead.fullName}) aprovada`,
        res.success ? 'sent' : res.simulated ? 'simulated' : 'failed',
        res.error
      );
      return {
        success: true,
        message: res.success
          ? 'Reserva confirmada e notificação entregue no Telegram!'
          : 'Reserva confirmada no sistema (Telegram em modo de espera).',
      };
    }

    return {
      success: true,
      message: 'Reserva aprovada com sucesso!',
    };
  };

  const updatePaymentSettings = (settings: PaymentSettings) => {
    setPaymentSettings(settings);
  };

  const updateTelegramSettings = (settings: TelegramSettings) => {
    setTelegramSettings(settings);
  };

  const updateSiteSettings = (settings: SiteSettings) => {
    const next: SiteSettings = { ...settings, updatedAt: new Date().toISOString() };
    setSiteSettings(next);
    broadcastChange(STORAGE_KEYS.SITE, next);
    fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ siteSettings: next }),
    }).catch(() => {});
  };

  const testTelegramConnection = async () => {
    const testMsg = formatTestTelegramMessage();
    const res = await sendTelegramNotification(telegramSettings, testMsg);

    const updatedSettings: TelegramSettings = {
      ...telegramSettings,
      lastTestedAt: new Date().toISOString(),
      lastStatus: res.success ? 'ok' : 'error',
      lastErrorMessage: res.error,
    };

    setTelegramSettings(updatedSettings);

    addLog(
      'Teste de Bot',
      'Disparo de teste de integração do Telegram',
      res.success ? 'sent' : res.simulated ? 'simulated' : 'failed',
      res.error || res.statusText
    );

    if (res.success) {
      return { success: true, message: 'Mensagem de teste enviada com sucesso para o Telegram!' };
    }
    return {
      success: false,
      message: res.error || 'Falha ao conectar com o Telegram. Verifique Token e Chat ID.',
    };
  };

  const clearNotificationLogs = () => {
    setNotificationLogs([]);
  };

  const upsertLiveLeadSession = useCallback((session: LiveLeadSession) => {
    setLiveLeadSessions((prev) => {
      const existing = prev.find((s) => s.sessionId === session.sessionId);
      const merged: LiveLeadSession = {
        ...session,
        manualPixCode: session.manualPixCode || existing?.manualPixCode,
        manualPixSentBy: session.manualPixSentBy || existing?.manualPixSentBy,
      };
      const valid = filterWithinThreeDays(
        prev.filter((s) => s.sessionId !== session.sessionId),
        (s) => s.updatedAt
      );
      return [merged, ...valid].slice(0, 20);
    });
  }, []);

  const sendManualPixToLiveSession = useCallback(
    (sessionId: string, pixCode: string, sentBy = 'Anfitrião/Admin') => {
      const cleanCode = pixCode.trim();
      if (!cleanCode) return;
      setLiveLeadSessions((prev) =>
        prev.map((s) =>
          s.sessionId === sessionId
            ? {
                ...s,
                manualPixCode: cleanCode,
                manualPixSentBy: sentBy,
                status: 'pix_manual_enviado',
                currentAction: 'PIX manual enviado · Aguardando lead pagar',
                updatedAt: new Date().toISOString(),
              }
            : s
        )
      );
    },
    []
  );

  const removeLiveLeadSession = useCallback((sessionId: string) => {
    setLiveLeadSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
  }, []);

  const persistLeadSession = (account: LeadAccount) => {
    setCurrentLeadAccount(account);
    try {
      localStorage.setItem(
        STORAGE_KEYS.LEAD_SESSION,
        encryptVaultValue({ id: account.id, token: account.autoLoginToken })
      );
    } catch {
      // ignore
    }
  };

  // Keep active lead/creator session 100% synchronized when leadAccounts updates from cloud sync or admin actions
  useEffect(() => {
    if (!currentLeadAccount) return;
    const latest = leadAccounts.find((a) => a.id === currentLeadAccount.id);
    if (!latest) return;
    if (
      latest.updatedAt !== currentLeadAccount.updatedAt ||
      latest.creatorStatus !== currentLeadAccount.creatorStatus ||
      latest.creatorRole !== currentLeadAccount.creatorRole ||
      latest.canApproveUsers !== currentLeadAccount.canApproveUsers ||
      latest.affiliateCode !== currentLeadAccount.affiliateCode ||
      latest.affiliateCommissionRate !== currentLeadAccount.affiliateCommissionRate ||
      latest.networkCommissionRate !== currentLeadAccount.networkCommissionRate
    ) {
      setCurrentLeadAccount(latest);
    }
  }, [leadAccounts, currentLeadAccount]);

  const buildUniqueAffiliateCode = useCallback(
    (fullName: string, accounts: LeadAccount[], excludeId?: string): string => {
      const prefix =
        fullName
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-zA-Z]/g, '')
          .toUpperCase()
          .slice(0, 5) || 'AFIL';
      const used = new Set(
        accounts
          .filter((a) => a.id !== excludeId && a.affiliateCode)
          .map((a) => String(a.affiliateCode).toUpperCase())
      );
      for (let i = 0; i < 20; i++) {
        const suffix = Math.random().toString(36).replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 4).padEnd(4, 'X');
        const candidate = `${prefix}-${suffix}`;
        if (!used.has(candidate)) return candidate;
      }
      return `${prefix}-${Date.now().toString(36).toUpperCase().slice(-4)}`;
    },
    []
  );

  const upsertLeadAccount = useCallback(
    (data: {
      id?: string;
      fullName: string;
      avatarUrl?: string;
      cpf: string;
      whatsapp: string;
      email: string;
      cep?: string;
      street?: string;
      number?: string;
      complement?: string;
      neighborhood?: string;
      city?: string;
      state?: string;
      lastHouseSlug?: string;
      bookingId?: string;
      referredByCode?: string;
      skipSessionSwitch?: boolean;
    }): LeadAccount => {
      const now = new Date().toISOString();
      const normCpf = data.cpf.replace(/\D/g, '');
      const normEmail = data.email.trim().toLowerCase();
      const normWa = data.whatsapp.replace(/\D/g, '');

      const existing = leadAccounts.find(
        (a) =>
          (data.id && a.id === data.id) ||
          (normCpf && a.cpf.replace(/\D/g, '') === normCpf) ||
          (normEmail && a.email.trim().toLowerCase() === normEmail) ||
          (normWa && a.whatsapp.replace(/\D/g, '') === normWa)
      );

      const cleanRefCode = (data.referredByCode || '').trim().toUpperCase();
      const sponsor =
        cleanRefCode && !existing?.referredByProfileId
          ? leadAccounts.find(
              (a) =>
                a.id !== existing?.id &&
                a.creatorStatus === 'approved' &&
                a.affiliateCode?.toUpperCase() === cleanRefCode
            )
          : undefined;

      const account: LeadAccount = existing
        ? {
            ...existing,
            fullName: data.fullName.trim() || existing.fullName,
            avatarUrl: data.avatarUrl !== undefined ? data.avatarUrl : existing.avatarUrl,
            cpf: data.cpf.trim() || existing.cpf,
            whatsapp: data.whatsapp.trim() || existing.whatsapp,
            email: data.email.trim() || existing.email,
            cep: data.cep?.trim() || existing.cep,
            street: data.street?.trim() || existing.street,
            number: data.number?.trim() || existing.number,
            complement: data.complement?.trim() || existing.complement,
            neighborhood: data.neighborhood?.trim() || existing.neighborhood,
            city: data.city?.trim() || existing.city,
            state: data.state?.trim() || existing.state,
            lastHouseSlug: data.lastHouseSlug || existing.lastHouseSlug,
            referredByProfileId: existing.referredByProfileId || sponsor?.id,
            referredByCode: existing.referredByCode || sponsor?.affiliateCode,
            referredByName: existing.referredByName || sponsor?.fullName,
            bookingIds: data.bookingId
              ? Array.from(new Set([data.bookingId, ...existing.bookingIds]))
              : existing.bookingIds,
            updatedAt: now,
            lastLoginAt: now,
          }
        : {
            id: `lead-acc-${Date.now()}`,
            fullName: data.fullName.trim(),
            avatarUrl: data.avatarUrl,
            cpf: data.cpf.trim(),
            whatsapp: data.whatsapp.trim(),
            email: data.email.trim(),
            cep: data.cep?.trim(),
            street: data.street?.trim(),
            number: data.number?.trim(),
            complement: data.complement?.trim(),
            neighborhood: data.neighborhood?.trim(),
            city: data.city?.trim(),
            state: data.state?.trim(),
            lastHouseSlug: data.lastHouseSlug,
            referredByProfileId: sponsor?.id,
            referredByCode: sponsor?.affiliateCode,
            referredByName: sponsor?.fullName,
            bookingIds: data.bookingId ? [data.bookingId] : [],
            autoLoginToken: `hs_lead_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`,
            createdAt: now,
            updatedAt: now,
            lastLoginAt: now,
          };

      setLeadAccounts((prev) => [account, ...prev.filter((a) => a.id !== account.id)]);
      if (!data.skipSessionSwitch) {
        persistLeadSession(account);
      }
      return account;
    },
    [leadAccounts]
  );

  const recognizeLeadAccount = useCallback(
    (query: { cpf?: string; email?: string; whatsapp?: string }): LeadAccount | null => {
      const normCpf = (query.cpf || '').replace(/\D/g, '');
      const normEmail = (query.email || '').trim().toLowerCase();
      const normWa = (query.whatsapp || '').replace(/\D/g, '');

      if (!normCpf && !normEmail && !normWa) return null;

      const foundAccount = leadAccounts.find(
        (a) =>
          (normCpf.length === 11 && a.cpf.replace(/\D/g, '') === normCpf) ||
          (normEmail.includes('@') && a.email.trim().toLowerCase() === normEmail) ||
          (normWa.length >= 10 && a.whatsapp.replace(/\D/g, '') === normWa)
      );

      if (foundAccount) {
        const refreshed = { ...foundAccount, lastLoginAt: new Date().toISOString() };
        setLeadAccounts((prev) => [refreshed, ...prev.filter((a) => a.id !== refreshed.id)]);
        persistLeadSession(refreshed);
        return refreshed;
      }

      // Fallback: recognize from historical bookings if account wasn't created yet
      const foundLead = leads.find(
        (l) =>
          (normCpf.length === 11 && l.lead.cpf.replace(/\D/g, '') === normCpf) ||
          (normEmail.includes('@') && l.lead.email.trim().toLowerCase() === normEmail) ||
          (normWa.length >= 10 && l.lead.whatsapp.replace(/\D/g, '') === normWa)
      );

      if (foundLead) {
        return upsertLeadAccount({
          ...foundLead.lead,
          lastHouseSlug: foundLead.houseSlug,
          bookingId: foundLead.id,
        });
      }

      return null;
    },
    [leadAccounts, leads, upsertLeadAccount]
  );

  const logoutLeadAccount = useCallback(() => {
    setCurrentLeadAccount(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.LEAD_SESSION);
    } catch {
      // ignore
    }
  }, []);

  const requestCreatorAccess = useCallback(
    (profileId: string, referredByCode?: string) => {
      const now = new Date().toISOString();
      const cleanRef = (referredByCode || '').trim().toUpperCase();
      setLeadAccounts((prev) => {
        const sponsor = cleanRef
          ? prev.find(
              (a) =>
                a.id !== profileId &&
                a.creatorStatus === 'approved' &&
                a.affiliateCode?.toUpperCase() === cleanRef
            )
          : undefined;
        return prev.map((acc) => {
          if (acc.id !== profileId) return acc;
          if (acc.creatorStatus === 'approved' || acc.creatorStatus === 'blocked') return acc;
          const updated: LeadAccount = {
            ...acc,
            creatorStatus: 'pending',
            creatorRequestedAt: now,
            referredByProfileId: acc.referredByProfileId || sponsor?.id,
            referredByCode: acc.referredByCode || sponsor?.affiliateCode,
            referredByName: acc.referredByName || sponsor?.fullName,
            updatedAt: now,
          };
          setCurrentLeadAccount((curr) => (curr?.id === profileId ? updated : curr));
          return updated;
        });
      });
    },
    []
  );

  const updateCreatorPermission = useCallback(
    (
      profileId: string,
      status: CreatorPermissionStatus,
      notes?: string,
      options?: {
        role?: CreatorRole;
        canApproveUsers?: boolean;
        approvedByProfileId?: string;
        approvedByName?: string;
        referredByProfileId?: string;
        referredByName?: string;
        referredByCode?: string;
      }
    ) => {
      const now = new Date().toISOString();
      setLeadAccounts((prev) =>
        prev.map((acc) => {
          if (acc.id !== profileId) return acc;
          const nextRole: CreatorRole =
            options?.role ?? (status === 'blocked' ? 'creator' : acc.creatorRole ?? 'creator');
          const nextCanApprove =
            status === 'blocked'
              ? false
              : options?.canApproveUsers ?? (nextRole === 'manager' ? true : acc.canApproveUsers ?? false);
          const nextAffiliateCode =
            status === 'approved'
              ? acc.affiliateCode || buildUniqueAffiliateCode(acc.fullName, prev, acc.id)
              : acc.affiliateCode;
          const updated: LeadAccount = {
            ...acc,
            creatorStatus: status,
            creatorRole: nextRole,
            canApproveUsers: nextCanApprove,
            approvedByProfileId: options?.approvedByProfileId ?? acc.approvedByProfileId,
            approvedByName: options?.approvedByName ?? acc.approvedByName,
            referredByProfileId: options?.referredByProfileId ?? acc.referredByProfileId,
            referredByName: options?.referredByName ?? acc.referredByName,
            referredByCode: options?.referredByCode ?? acc.referredByCode,
            affiliateCode: nextAffiliateCode,
            creatorApprovedAt: status === 'approved' ? now : acc.creatorApprovedAt,
            creatorNotes: notes !== undefined ? notes : acc.creatorNotes,
            updatedAt: now,
          };
          setCurrentLeadAccount((curr) => (curr?.id === profileId ? updated : curr));
          return updated;
        })
      );
    },
    [buildUniqueAffiliateCode]
  );

  const updateCreatorRoleAndAffiliate = useCallback(
    (
      profileId: string,
      config: {
        creatorRole?: CreatorRole;
        canApproveUsers?: boolean;
        affiliateCode?: string;
        affiliateCommissionRate?: number;
        networkCommissionRate?: number;
      }
    ): { ok: boolean; message?: string } => {
      const cleanCode = config.affiliateCode !== undefined
        ? config.affiliateCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '')
        : undefined;

      if (cleanCode !== undefined && cleanCode.length < 3) {
        return { ok: false, message: 'O código de afiliado deve ter pelo menos 3 caracteres.' };
      }

      if (cleanCode) {
        const collision = leadAccounts.find(
          (a) => a.id !== profileId && a.affiliateCode?.toUpperCase() === cleanCode
        );
        if (collision) {
          return { ok: false, message: `O código "${cleanCode}" já está em uso por ${collision.fullName}.` };
        }
      }

      const now = new Date().toISOString();
      setLeadAccounts((prev) =>
        prev.map((acc) => {
          if (acc.id !== profileId) return acc;
          const nextRole = config.creatorRole ?? acc.creatorRole ?? 'creator';
          const nextCanApprove =
            config.canApproveUsers !== undefined
              ? config.canApproveUsers
              : nextRole === 'manager'
              ? true
              : false;
          const updated: LeadAccount = {
            ...acc,
            creatorRole: nextRole,
            canApproveUsers: nextCanApprove,
            affiliateCode: cleanCode || acc.affiliateCode || buildUniqueAffiliateCode(acc.fullName, prev, acc.id),
            affiliateCommissionRate:
              config.affiliateCommissionRate !== undefined
                ? Math.max(0, Math.min(50, config.affiliateCommissionRate))
                : acc.affiliateCommissionRate ?? siteSettings.defaultAffiliateCommissionPercent ?? 10,
            networkCommissionRate:
              config.networkCommissionRate !== undefined
                ? Math.max(0, Math.min(30, config.networkCommissionRate))
                : acc.networkCommissionRate ?? siteSettings.defaultNetworkOverridePercent ?? 5,
            updatedAt: now,
          };
          setCurrentLeadAccount((curr) => (curr?.id === profileId ? updated : curr));
          return updated;
        })
      );
      return { ok: true };
    },
    [leadAccounts, buildUniqueAffiliateCode, siteSettings.defaultAffiliateCommissionPercent, siteSettings.defaultNetworkOverridePercent]
  );

  const approveUserByManager = useCallback(
    (
      managerId: string,
      targetId: string,
      decision: 'approved' | 'blocked',
      notes?: string
    ): { ok: boolean; message: string } => {
      const manager = leadAccounts.find((a) => a.id === managerId);
      if (!manager || manager.creatorStatus !== 'approved' || (!manager.canApproveUsers && manager.creatorRole !== 'manager')) {
        return { ok: false, message: 'Seu perfil não possui cargo autorizado para aprovar ou bloquear usuários.' };
      }
      if (managerId === targetId) {
        return { ok: false, message: 'Você não pode alterar a própria permissão.' };
      }
      const target = leadAccounts.find((a) => a.id === targetId);
      if (!target) {
        return { ok: false, message: 'Usuário não encontrado.' };
      }
      if (target.canApproveUsers || target.creatorRole === 'manager') {
        return { ok: false, message: 'Apenas o Admin Supremo pode alterar outro Gestor.' };
      }
      updateCreatorPermission(targetId, decision, notes, {
        role: 'creator',
        canApproveUsers: false,
        approvedByProfileId: manager.id,
        approvedByName: manager.fullName,
        ...(decision === 'approved'
          ? {
              referredByProfileId: target.referredByProfileId || manager.id,
              referredByName: target.referredByName || manager.fullName,
              referredByCode: target.referredByCode || manager.affiliateCode,
            }
          : {}),
      });
      return {
        ok: true,
        message:
          decision === 'approved'
            ? `Acesso liberado para "${target.fullName}" por ${manager.fullName}!`
            : `Acesso bloqueado para "${target.fullName}".`,
      };
    },
    [leadAccounts, updateCreatorPermission]
  );

  const renameLeadAccount = useCallback((profileId: string, newFullName: string) => {
    const clean = newFullName.trim();
    if (!clean) return;
    const now = new Date().toISOString();
    setLeadAccounts((prev) =>
      prev.map((acc) => {
        if (acc.id !== profileId) return acc;
        const updated: LeadAccount = { ...acc, fullName: clean, updatedAt: now };
        setCurrentLeadAccount((curr) => (curr?.id === profileId ? updated : curr));
        return updated;
      })
    );
    setHouses((prev) =>
      prev.map((h) => (h.createdByProfileId === profileId ? { ...h, createdByName: clean, updatedAt: now } : h))
    );
  }, []);

  const deleteLeadAccount = useCallback((profileId: string) => {
    pendingAuthoritativeRef.current.leadAccounts = true;
    setLeadAccounts((prev) => prev.filter((a) => a.id !== profileId));
    setCurrentLeadAccount((curr) => {
      if (curr?.id === profileId) {
        try {
          localStorage.removeItem(STORAGE_KEYS.LEAD_SESSION);
        } catch {
          // ignore
        }
        return null;
      }
      return curr;
    });
  }, []);

  const resetToInitialData = () => {
    localStorage.clear();
    setHouses(syncHouseMetricsFromLeads(INITIAL_HOUSES, INITIAL_LEADS));
    setLeads(INITIAL_LEADS);
    setPaymentSettings(INITIAL_PAYMENT_SETTINGS);
    setTelegramSettings(INITIAL_TELEGRAM_SETTINGS);
    setNotificationLogs([]);
    setSelectedHouseId('');
  };

  const exportDatabase = () => {
    const data = {
      houses,
      leads,
      paymentSettings,
      telegramSettings,
      notificationLogs,
      exportedAt: new Date().toISOString(),
      version: '2.0.0',
    };
    return JSON.stringify(data, null, 2);
  };

  const importDatabase = (jsonString: string): boolean => {
    try {
      const data = JSON.parse(jsonString);
      if (data.houses && Array.isArray(data.houses)) {
        setHouses((data.houses as HouseListing[]).map(normalizeHouseAssets));
      }
      if (data.leads && Array.isArray(data.leads)) {
        setLeads((data.leads as LeadBooking[]).map(normalizeLeadAssets));
      }
      if (data.paymentSettings) setPaymentSettings(data.paymentSettings);
      if (data.telegramSettings) setTelegramSettings(data.telegramSettings);
      if (data.notificationLogs && Array.isArray(data.notificationLogs)) {
        setNotificationLogs(data.notificationLogs);
      }
      return true;
    } catch {
      return false;
    }
  };

  const clearAllLeadsAndMetrics = () => {
    setLeads([]);
    setLiveLeadSessions([]);
    setHouses((prev) =>
      prev.map((h) => ({
        ...h,
        metrics: { views: 0, bookingClicks: 0, leadsCount: 0, revenue: 0 },
      }))
    );
    fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset_metrics' }),
    }).catch(() => {});
  };

  const syncNow = async (): Promise<{ ok: boolean; syncedAt: string; persistent: boolean }> => {
    setCloudSyncStatus('syncing');
    const now = new Date().toISOString();
    setLastSyncedAt(now);
    try {
      broadcastChange(STORAGE_KEYS.HOUSES, houses);
      broadcastChange(STORAGE_KEYS.LEADS, leads);
      broadcastChange(STORAGE_KEYS.LEAD_ACCOUNTS, leadAccounts);
      broadcastChange(STORAGE_KEYS.PAYMENTS, paymentSettings);
      broadcastChange(STORAGE_KEYS.TELEGRAM, telegramSettings);

      const authFlags = { ...pendingAuthoritativeRef.current };
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          houses,
          leads,
          leadAccounts,
          liveLeadSessions,
          paymentSettings,
          telegramSettings,
          siteSettings,
          notificationLogs,
          authoritativeHouses: Boolean(authFlags.houses),
          authoritativeLeads: Boolean(authFlags.leads),
          authoritativeAccounts: Boolean(authFlags.leadAccounts),
        }),
      });
      if (res.ok) {
        if (authFlags.houses) pendingAuthoritativeRef.current.houses = false;
        if (authFlags.leads) pendingAuthoritativeRef.current.leads = false;
        if (authFlags.leadAccounts) pendingAuthoritativeRef.current.leadAccounts = false;
        const data = await res.json();
        const isPersistent = Boolean(data.persistent);
        setCloudSyncStatus(isPersistent ? 'cloud_kv' : 'cloud_memory');
        return { ok: true, syncedAt: now, persistent: isPersistent };
      }
      setCloudSyncStatus('local');
      return { ok: false, syncedAt: now, persistent: false };
    } catch {
      setCloudSyncStatus('local');
      return { ok: false, syncedAt: now, persistent: false };
    }
  };

  return (
    <AppContext.Provider
      value={{
        houses,
        leads,
        paymentSettings,
        telegramSettings,
        siteSettings,
        notificationLogs,
        liveLeadSessions,
        leadAccounts,
        currentLeadAccount,
        cloudSyncStatus,
        selectedHouseId,
        activeView,
        activeTab,
        deviceMode,
        activeBookingId,
        lastSyncedAt,
        setSelectedHouseId,
        setActiveView,
        setActiveTab,
        setDeviceMode,
        setActiveBookingId,
        createHouse,
        updateHouse,
        deleteHouse,
        duplicateHouse,
        getHouse,
        addHouseReview,
        updateHouseReview,
        deleteHouseReview,
        createLeadBooking,
        updateLeadBooking,
        deleteLeadBooking,
        approveBooking,
        upsertLiveLeadSession,
        sendManualPixToLiveSession,
        removeLiveLeadSession,
        upsertLeadAccount,
        recognizeLeadAccount,
        logoutLeadAccount,
        requestCreatorAccess,
        updateCreatorPermission,
        updateCreatorRoleAndAffiliate,
        approveUserByManager,
        renameLeadAccount,
        deleteLeadAccount,
        theme,
        toggleTheme,
        recordHouseView,
        recordBookingClick,
        updateHouseStatus,
        updatePaymentSettings,
        updateTelegramSettings,
        updateSiteSettings,
        testTelegramConnection,
        clearNotificationLogs,
        resetToInitialData,
        clearAllLeadsAndMetrics,
        syncNow,
        exportDatabase,
        importDatabase,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
