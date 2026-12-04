import React, { useState } from 'react';
import {
  LayoutDashboard,
  Home,
  Users,
  CreditCard,
  Send,
  Settings,
  Plus,
  Eye,
  Smartphone,
  ExternalLink,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  TrendingUp,
  Copy,
  Edit,
  Trash2,
  Download,
  UploadCloud,
  RefreshCw,
  Sparkles,
  Sun,
  Moon,
  Link2,
  Shield,
  Check,
  Menu,
  X,
  ChevronRight,
  SlidersHorizontal,
  Lock,
  Unlock,
  UserPlus,
  UserCheck,
  Ban,
  Award,
  Percent,
  Share2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BookingStatus, CreatorPermissionStatus, HouseListing, LeadBooking } from '../../types';
import { ASSETS } from '../../utils/assets';
import { createElitePayPix } from '../../services/elitePayService';
import { createUniaoPayPix } from '../../services/uniaoPayService';
import { createSyncPayPix } from '../../services/syncPayService';
import {
  formatCpf,
  formatWhatsapp,
  validateCpf,
  validateEmail,
  validateFullName,
  validateWhatsapp,
} from '../../services/validationService';
import {
  buildHouseLeadPath,
  decryptVaultValue,
  encryptVaultValue,
} from '../../utils/security';
import { ConfirmModal } from '../ui/ConfirmModal';
import { CustomSelect } from '../ui/CustomSelect';
import { BrandLogo } from '../ui/BrandLogo';
import { HouseEditorModal } from './HouseEditorModal';
import { LeadEditorModal } from './LeadEditorModal';
import { PaymentsPanel } from './PaymentsPanel';
import { TelegramPanel } from './TelegramPanel';

export const AdminDashboard: React.FC = () => {
  const {
    houses,
    leads,
    liveLeadSessions,
    leadAccounts,
    cloudSyncStatus,
    paymentSettings,
    telegramSettings,
    lastSyncedAt,
    selectedHouseId,
    setSelectedHouseId,
    activeTab,
    setActiveTab,
    setActiveView,
    duplicateHouse,
    deleteHouse,
    approveBooking,
    exportDatabase,
    importDatabase,
    resetToInitialData,
    clearAllLeadsAndMetrics,
    syncNow,
    sendManualPixToLiveSession,
    removeLiveLeadSession,
    siteSettings,
    updateSiteSettings,
    theme,
    toggleTheme,
    updateHouseStatus,
    upsertLeadAccount,
    updateCreatorPermission,
    updateCreatorRoleAndAffiliate,
    renameLeadAccount,
    deleteLeadAccount,
  } = useApp();

  // Modals & Drawers
  const [editingHouse, setEditingHouse] = useState<HouseListing | null | 'new'>(null);
  const [editingLead, setEditingLead] = useState<LeadBooking | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel?: string;
    variant?: 'danger' | 'warning' | 'brand';
    onConfirm: () => void;
  } | null>(null);

  // Admin Shield / Encrypted PIN Lock
  const [adminPin, setAdminPin] = useState<string>(() => {
    try {
      const raw = localStorage.getItem('hostsmart_admin_pin_v1');
      return decryptVaultValue<string>(raw, '');
    } catch {
      return '';
    }
  });
  const [isAdminLocked, setIsAdminLocked] = useState<boolean>(() => {
    try {
      const savedPin = decryptVaultValue<string>(localStorage.getItem('hostsmart_admin_pin_v1'), '');
      const unlocked = sessionStorage.getItem('hostsmart_admin_unlocked_v1') === 'true';
      return Boolean(savedPin) && !unlocked;
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [newPinDraft, setNewPinDraft] = useState('');
  const [adminManualPixDrafts, setAdminManualPixDrafts] = useState<Record<string, string>>({});
  const [faviconDraftUrl, setFaviconDraftUrl] = useState(siteSettings.faviconUrl || '');
  const [faviconShapeDraft, setFaviconShapeDraft] = useState<'rounded' | 'square'>(siteSettings.faviconShape || 'rounded');
  const [brandDraftName, setBrandDraftName] = useState(siteSettings.brandName || 'HostSmart');
  const [faviconPreviewError, setFaviconPreviewError] = useState(false);

  const handleFaviconFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Selecione um arquivo de imagem válido (PNG, JPG, SVG, ICO ou WEBP).');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setFaviconDraftUrl(reader.result);
        setFaviconPreviewError(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFaviconPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          e.preventDefault();
          const file = item.getAsFile();
          if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
              if (typeof reader.result === 'string') {
                setFaviconDraftUrl(reader.result);
                setFaviconPreviewError(false);
                showToast('Imagem colada da área de transferência!');
              }
            };
            reader.readAsDataURL(file);
          }
          return;
        }
      }
    }
    const pastedText = e.clipboardData?.getData('text')?.trim();
    if (pastedText && (pastedText.startsWith('https://') || pastedText.startsWith('http://') || pastedText.startsWith('data:image/'))) {
      e.preventDefault();
      setFaviconDraftUrl(pastedText);
      setFaviconPreviewError(false);
      showToast('URL de imagem colada!');
    }
  };

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('todos');
  const [houseStatusFilter, setHouseStatusFilter] = useState<'todos' | 'published' | 'draft'>('todos');
  const [profileFilter, setProfileFilter] = useState<'todos' | CreatorPermissionStatus>('todos');
  const [profileSearch, setProfileSearch] = useState('');
  const [expandedProfileId, setExpandedProfileId] = useState<string | null>(null);
  const [showNewProfileForm, setShowNewProfileForm] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileCpf, setNewProfileCpf] = useState('');
  const [newProfileWhatsapp, setNewProfileWhatsapp] = useState('');
  const [newProfileEmail, setNewProfileEmail] = useState('');
  const [newProfileError, setNewProfileError] = useState('');
  const [renamingProfileId, setRenamingProfileId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [editingAffiliateId, setEditingAffiliateId] = useState<string | null>(null);
  const [affiliateDraft, setAffiliateDraft] = useState<{
    affiliateCode: string;
    affiliateCommissionRate: string;
    networkCommissionRate: string;
  }>({ affiliateCode: '', affiliateCommissionRate: '10', networkCommissionRate: '5' });
  const [globalAffDirect, setGlobalAffDirect] = useState<string>(
    String(siteSettings.defaultAffiliateCommissionPercent ?? 10)
  );
  const [globalAffNetwork, setGlobalAffNetwork] = useState<string>(
    String(siteSettings.defaultNetworkOverridePercent ?? 5)
  );
  const [copiedPortalLink, setCopiedPortalLink] = useState(false);
  const [isSyncingManual, setIsSyncingManual] = useState(false);
  const [realTestStatus, setRealTestStatus] = useState<{
    running: boolean;
    summary?: string;
    checks?: Array<{ label: string; ok: boolean; detail: string }>;
  }>({ running: false });

  const handleManualSync = async () => {
    setIsSyncingManual(true);
    const res = await syncNow();
    setIsSyncingManual(false);
    showToast(
      res.ok
        ? 'Sincronização em tempo real concluída com sucesso!'
        : 'Dados sincronizados localmente (modo offline/estático).'
    );
  };

  const handleRunRealPaymentAndLinkTest = async () => {
    setRealTestStatus({ running: true });
    const checks: Array<{ label: string; ok: boolean; detail: string }> = [];

    // 1. Sync state
    const syncRes = await syncNow();
    checks.push({
      label: 'Sincronização Cloud & Broadcast',
      ok: true,
      detail: syncRes.ok
        ? `Sincronizado na nuvem (${new Date(syncRes.syncedAt).toLocaleTimeString('pt-BR')})`
        : `Sincronizado localmente (${new Date(syncRes.syncedAt).toLocaleTimeString('pt-BR')})`,
    });

    // 2. Check links cryptographic signatures
    const activeLinks = houses.filter((h) => h.status !== 'draft');
    const validSigned = activeLinks.every((h) => Boolean(h.securityFingerprint?.hash) && h.pricing.pricePerNight > 0);
    checks.push({
      label: `Integridade dos Links (${activeLinks.length} ativos)`,
      ok: activeLinks.length > 0 && validSigned,
      detail:
        activeLinks.length === 0
          ? 'Nenhum link ativo publicado no momento.'
          : validSigned
            ? 'Todos os links possuem assinatura criptográfica e tarifação válida.'
            : 'Há links sem assinatura ou com diária inválida.',
    });

    // 3. Test Elite PAYbr if enabled
    if (paymentSettings.elitePay?.enabled) {
      const epRes = await createElitePayPix({
        apiKey: paymentSettings.elitePay.apiKey || '',
        apiSecret: paymentSettings.elitePay.apiSecret,
        endpointUrl: paymentSettings.elitePay.endpointUrl,
        amount: 1.0,
        description: 'Teste Real Admin Supremo - Elite PAYbr',
        external_id: `admin_test_ep_${Date.now()}`,
        webhook_url: paymentSettings.elitePay.webhookUrl,
      });
      checks.push({
        label: 'Gateway Elite PAYbr (PIX)',
        ok: epRes.success && Boolean(epRes.pix_code),
        detail:
          epRes.success && epRes.pix_code
            ? `PIX real gerado com sucesso! ID: ${epRes.transaction_id}`
            : epRes.error || 'Falha ao conectar na Elite PAYbr.',
      });
    }

    // 4. Test União 7 Pay if enabled
    if (paymentSettings.uniaoPay?.enabled) {
      const upRes = await createUniaoPayPix({
        apiKey: paymentSettings.uniaoPay.apiKey || '',
        amount: 1.0,
        description: 'Teste Real Admin Supremo - União 7 Pay',
        external_id: `admin_test_up_${Date.now()}`,
        webhook_url: paymentSettings.uniaoPay.webhookUrl,
      });
      checks.push({
        label: 'Gateway União 7 Pay (PIX)',
        ok: upRes.success && Boolean(upRes.pix_code),
        detail:
          upRes.success && upRes.pix_code
            ? `PIX real gerado com sucesso! ID: ${upRes.transaction_id}`
            : upRes.error || 'Falha ao conectar na União 7 Pay.',
      });
    }

    // 4.5. Test SyncPay if enabled
    if (paymentSettings.syncPay?.enabled) {
      const spRes = await createSyncPayPix({
        clientId: paymentSettings.syncPay.clientId || '',
        clientSecret: paymentSettings.syncPay.clientSecret || '',
        amount: 1.0,
        description: 'Teste Real Admin Supremo - SyncPay',
        external_id: `admin_test_sp_${Date.now()}`,
        webhook_url: paymentSettings.syncPay.webhookUrl,
      });
      checks.push({
        label: 'Gateway SyncPay (PIX)',
        ok: spRes.success && Boolean(spRes.pix_code),
        detail:
          spRes.success && spRes.pix_code
            ? `PIX real gerado com sucesso! ID: ${spRes.transaction_id}`
            : spRes.error || 'Falha ao conectar na SyncPay.',
      });
    }

    // 5. Fallback / Manual PIX & Card
    const hasAnyPayment =
      Boolean(paymentSettings.elitePay?.enabled) ||
      Boolean(paymentSettings.uniaoPay?.enabled) ||
      Boolean(paymentSettings.syncPay?.enabled) ||
      Boolean(paymentSettings.pix?.enabled) ||
      Boolean(paymentSettings.creditCard?.enabled);
    checks.push({
      label: 'Checkout Pronto para Visitantes',
      ok: hasAnyPayment,
      detail: hasAnyPayment
        ? 'Visitantes conseguem finalizar pagamentos normalmente em todos os links.'
        : 'Nenhuma forma de pagamento está ativada!',
    });

    const allOk = checks.every((c) => c.ok);
    setRealTestStatus({
      running: false,
      summary: allOk
        ? 'Sistema 100% sincronizado e pronto para pagamentos reais!'
        : 'Verifique os alertas abaixo antes de liberar novos links.',
      checks,
    });
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const copyLeadLink = (house: HouseListing) => {
    const url = `${window.location.origin}${buildHouseLeadPath(house)}`;
    navigator.clipboard?.writeText(url);
    setCopiedLinkId(house.id);
    showToast(`Link único e criptografado de "${house.title}" copiado!`);
    setTimeout(() => setCopiedLinkId(null), 2500);
  };

  // 100% Real metrics calculated purely from state
  const totalRevenue = leads
    .filter((l) => l.status === 'confirmada' || l.paymentStatus === 'pago')
    .reduce((acc, curr) => acc + curr.pricing.total, 0);

  const confirmedCount = leads.filter((l) => l.status === 'confirmada').length;
  const pendingPaymentCount = leads.filter((l) => l.status === 'aguardando_pagamento' || l.status === 'lead_iniciado').length;
  const inReviewCount = leads.filter((l) => l.status === 'em_analise' || l.paymentStatus === 'em_analise').length;
  const activeHousesCount = houses.filter((h) => (h.status || 'published') === 'published').length;
  const pendingCreatorsCount = leadAccounts.filter((a) => a.creatorStatus === 'pending').length;
  const activeLiveSessions = liveLeadSessions.filter((s) => {
    const ageMs = Date.now() - new Date(s.updatedAt).getTime();
    const hasContact = Boolean(s.fullName?.trim() || s.whatsapp?.trim() || s.email?.trim());
    return hasContact ? ageMs < 24 * 60 * 60 * 1000 : ageMs < 10 * 60 * 1000;
  });

  // Filtered Leads
  const filteredLeads = leads.filter((lead) => {
    const matchesSearch =
      lead.lead.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.lead.whatsapp.includes(searchQuery) ||
      lead.houseTitle.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (statusFilter === 'todos') return true;
    if (statusFilter === 'confirmada') return lead.status === 'confirmada';
    if (statusFilter === 'em_analise') return lead.status === 'em_analise' || lead.paymentStatus === 'em_analise';
    if (statusFilter === 'aguardando_pagamento') return lead.status === 'aguardando_pagamento' || lead.status === 'lead_iniciado';
    return true;
  });

  // Filtered Houses
  const filteredHouses = houses.filter((h) => {
    if (houseStatusFilter === 'todos') return true;
    if (houseStatusFilter === 'published') return (h.status || 'published') === 'published';
    if (houseStatusFilter === 'draft') return h.status === 'draft';
    return true;
  });

  const handleQuickPreview = (houseId: string) => {
    setSelectedHouseId(houseId);
    setActiveView('device_preview');
  };

  const handleOpenPublic = (houseId: string) => {
    setSelectedHouseId(houseId);
    setActiveView('public_view');
  };

  // Active house selected (null when none created yet)
  const activeHouse = houses.find((h) => h.id === selectedHouseId) || houses[0] || null;

  const navItems: Array<{
    id: 'overview' | 'houses' | 'leads' | 'profiles' | 'payments' | 'telegram' | 'settings';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    hasAlert?: boolean;
  }> = [
      { id: 'overview', label: 'Visão Geral', icon: LayoutDashboard },
      { id: 'houses', label: 'Minhas Casas', icon: Home, badge: houses.length },
      { id: 'leads', label: 'Leads & Reservas', icon: Users, badge: leads.length, hasAlert: inReviewCount > 0 },
      { id: 'profiles', label: 'Perfis & Permissões', icon: Shield, badge: leadAccounts.length, hasAlert: pendingCreatorsCount > 0 },
      { id: 'payments', label: 'Formas de Pagamento', icon: CreditCard },
      { id: 'telegram', label: 'Bot Telegram', icon: Send },
      { id: 'settings', label: 'Sincronização & Backup', icon: Settings },
    ];

  const isDark = theme === 'dark';

  return (
    <div
      className={`min-h-screen flex antialiased transition-colors duration-200 ${isDark ? 'bg-[#0b0f19] text-slate-100' : 'bg-slate-50 text-slate-800'
        }`}
    >
      {/* =========================================================================
          1. BARRA LATERAL (SIDEBAR DE NAVEGAÇÃO MODERNA DO SISTEMA)
      ========================================================================= */}

      {/* Mobile Backdrop */}
      {mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 z-40 md:hidden backdrop-blur-xs"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed md:sticky top-0 h-screen w-64 z-50 flex flex-col justify-between shrink-0 transition-transform duration-200 border-r ${mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
          } ${isDark
            ? 'bg-[#0f172a] border-slate-800 text-slate-200'
            : 'bg-white border-slate-200/90 text-slate-700'
          }`}
      >
        {/* Top Header & Brand */}
        <div className="p-4 sm:p-5 flex flex-col gap-4 border-b border-slate-200/60 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <BrandLogo size="md" subtitle="Gestão de Locações" />

            <button
              onClick={() => setMobileSidebarOpen(false)}
              className="p-1 rounded-lg md:hidden text-slate-400 hover:text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick House Selector */}
          <div className="pt-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Imóvel Ativo
            </label>
            {houses.length === 0 ? (
              <button
                type="button"
                onClick={() => setEditingHouse('new')}
                className="w-full py-2 px-3 rounded-xl border border-dashed border-slate-700 text-xs font-semibold text-slate-400 hover:text-white hover:border-[#E61E4D] transition-colors text-left cursor-pointer"
              >
                + Criar primeiro imóvel
              </button>
            ) : (
              <CustomSelect
                size="sm"
                value={selectedHouseId}
                onChange={(val) => setSelectedHouseId(val)}
                options={houses.map((h) => ({
                  value: h.id,
                  label: h.title,
                  subtitle: `${h.location.city} · R$ ${h.pricing.pricePerNight.toLocaleString('pt-BR')}/noite`,
                }))}
              />
            )}
          </div>
        </div>

        {/* Navigation Menu Links */}
        <div className="p-3 flex-1 overflow-y-auto space-y-1">
          <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Navegação Principal
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileSidebarOpen(false);
                }}
                className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${isActive
                    ? isDark
                      ? 'bg-[#E61E4D]/15 text-pink-400 border border-[#E61E4D]/30 shadow-xs'
                      : 'bg-pink-50 text-[#E61E4D] border border-pink-200/60 shadow-xs'
                    : isDark
                      ? 'hover:bg-slate-800/70 text-slate-300 hover:text-white'
                      : 'hover:bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#E61E4D]' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  {item.hasAlert && (
                    <span className="w-2 h-2 rounded-full bg-[#E61E4D] animate-ping" />
                  )}
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${isActive
                          ? 'bg-[#E61E4D] text-white'
                          : isDark
                            ? 'bg-slate-800 text-slate-400'
                            : 'bg-slate-200/70 text-slate-600'
                        }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
              </button>
            );
          })}

          <div className="pt-4 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Ações Rápidas
          </div>

          {/* Quick Action: Criar Nova Casa */}
          <button
            onClick={() => setEditingHouse('new')}
            className="w-full py-2.5 px-3 bg-gradient-to-r from-[#E61E4D] to-[#D70466] hover:brightness-105 active:scale-98 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Criar Novo Anúncio</span>
          </button>

          {/* Quick Action: Ver Mockup iPhone */}
          <button
            disabled={!activeHouse}
            onClick={() => activeHouse && handleQuickPreview(activeHouse.id)}
            className={`w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-all cursor-pointer disabled:opacity-40 ${isDark
                ? 'bg-slate-800/60 hover:bg-slate-800 border-slate-700/80 text-slate-200'
                : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
              }`}
          >
            <Smartphone className="w-3.5 h-3.5 text-[#FF5A5F]" />
            <span>Preview no iPhone</span>
          </button>

          {/* Quick Action: Ver como Lead */}
          <button
            disabled={!activeHouse}
            onClick={() => activeHouse && handleOpenPublic(activeHouse.id)}
            className={`w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-all cursor-pointer disabled:opacity-40 ${isDark
                ? 'bg-slate-800/60 hover:bg-slate-800 border-slate-700/80 text-slate-200'
                : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
              }`}
          >
            <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
            <span>Página do Lead</span>
          </button>
        </div>

        {/* Sidebar Footer: Real-time Sync & Theme Switch */}
        <div className="p-4 border-t border-slate-200/60 dark:border-slate-800 space-y-3">
          {/* Real-time sync badge */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  {cloudSyncStatus === 'cloud_kv'
                    ? 'Nuvem Vercel KV Ativa'
                    : cloudSyncStatus === 'cloud_memory'
                      ? 'Nuvem Vercel Ativa'
                      : 'Sincronização 100% Ativa'}
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">
                {new Date(lastSyncedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
          </div>

          {/* Black vs White Mode Toggle */}
          <div className="pt-1">
            <div className={`p-1 rounded-xl flex items-center gap-1 border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
              }`}>
              <button
                type="button"
                onClick={() => {
                  if (theme === 'dark') toggleTheme();
                }}
                className={`flex-1 py-1 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${!isDark
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-400 hover:text-white'
                  }`}
              >
                <Sun className="w-3 h-3 text-amber-500" />
                <span>White</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (theme === 'light') toggleTheme();
                }}
                className={`flex-1 py-1 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${isDark
                    ? 'bg-slate-800 text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                  }`}
              >
                <Moon className="w-3 h-3 text-sky-400" />
                <span>Black</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* =========================================================================
          2. MAIN CONTENT VIEWPORT
      ========================================================================= */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top Header Bar */}
        <header
          className={`h-16 px-4 sm:px-6 border-b flex items-center justify-between sticky top-0 z-30 transition-colors backdrop-blur-md ${isDark
              ? 'bg-[#0f172a]/95 border-slate-800 text-white'
              : 'bg-white/95 border-slate-200/90 text-slate-900'
            }`}
        >
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="p-2 rounded-xl md:hidden text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <span>HostSmart</span>
                <ChevronRight className="w-3 h-3" />
                <span className="text-slate-600 dark:text-slate-300 font-semibold capitalize">
                  {activeTab === 'overview' && 'Visão Geral'}
                  {activeTab === 'houses' && 'Casas & Anúncios'}
                  {activeTab === 'leads' && 'Leads & Reservas'}
                  {activeTab === 'profiles' && 'Perfis & Permissões'}
                  {activeTab === 'payments' && 'Formas de Pagamento'}
                  {activeTab === 'telegram' && 'Bot Telegram'}
                  {activeTab === 'settings' && 'Configurações'}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-bold leading-tight">
                {activeTab === 'overview' && 'Painel de Controle'}
                {activeTab === 'houses' && 'Gerenciamento de Imóveis'}
                {activeTab === 'leads' && 'Pipeline de Reservas & Leads'}
                {activeTab === 'profiles' && 'Perfis, Permissões & Links Próprios'}
                {activeTab === 'payments' && 'Configuração de Recebimento'}
                {activeTab === 'telegram' && 'Notificações Telegram em Tempo Real'}
                {activeTab === 'settings' && 'Backup & Sincronização Local'}
              </h1>
            </div>
          </div>

          {/* Quick Header Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncingManual}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer disabled:opacity-60 ${isDark
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                }`}
              title="Sincronizar todos os dados, links e gateways agora"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingManual ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isSyncingManual ? 'Sincronizando...' : 'Sincronizar'}</span>
            </button>
            <button
              disabled={!activeHouse}
              onClick={() => activeHouse && copyLeadLink(activeHouse)}
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer disabled:opacity-40 ${isDark
                  ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                }`}
              title="Copiar link do imóvel ativo"
            >
              <Link2 className="w-3.5 h-3.5 text-[#E61E4D]" />
              <span>Copiar Link do Lead</span>
            </button>

            <button
              disabled={!activeHouse}
              onClick={() => activeHouse && handleQuickPreview(activeHouse.id)}
              className="px-3 py-1.5 bg-[#E61E4D] hover:bg-[#D70466] active:scale-95 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-40"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Mockup iPhone</span>
            </button>
          </div>
        </header>

        {/* Main Content Body */}
        <main className="p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 flex-1 overflow-y-auto space-y-6">
          {/* =========================================================================
              TAB 1: VISÃO GERAL
          ========================================================================= */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Alert: Comprovantes pendentes */}
              {inReviewCount > 0 && (
                <div className="p-4 bg-amber-500/10 border border-amber-300 rounded-2xl flex items-center justify-between gap-3 text-amber-950 dark:text-amber-300">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <strong className="block text-sm font-bold">
                        {inReviewCount} comprovante{inReviewCount > 1 ? 's' : ''} aguardando conferência!
                      </strong>
                      <span className="text-xs text-amber-800 dark:text-amber-400">
                        O cliente realizou o pagamento e anexou o comprovante. Confira para liberar o voucher e a fechadura.
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setActiveTab('leads');
                      setStatusFilter('em_analise');
                    }}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer"
                  >
                    Conferir Agora
                  </button>
                </div>
              )}

              {/* 4 KPI Cards Strip (100% Real Synchronized Figures) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Faturamento Confirmado */}
                <div
                  className={`p-5 rounded-2xl border shadow-xs transition-colors ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                    }`}
                >
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                    Faturamento Confirmado
                  </span>
                  <div className="text-2xl font-extrabold mt-1 font-mono text-emerald-500 tabular-nums">
                    R$ {totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-emerald-600 mt-1 font-medium">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>Em reservas pagas</span>
                  </div>
                </div>

                {/* 2. Reservas Confirmadas */}
                <div
                  className={`p-5 rounded-2xl border shadow-xs transition-colors ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                    }`}
                >
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                    Reservas Confirmadas
                  </span>
                  <div className="text-2xl font-extrabold mt-1 font-mono text-slate-900 dark:text-white tabular-nums">
                    {confirmedCount}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 font-medium">
                    Com voucher e fechadura liberada
                  </div>
                </div>

                {/* 3. Leads em Andamento */}
                <div
                  className={`p-5 rounded-2xl border shadow-xs transition-colors ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                    }`}
                >
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                    Leads em Andamento
                  </span>
                  <div className="text-2xl font-extrabold mt-1 font-mono text-amber-500 tabular-nums">
                    {inReviewCount + pendingPaymentCount}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 font-medium">
                    {inReviewCount} em análise · {pendingPaymentCount} aguardando
                  </div>
                </div>

                {/* 4. Casas Cadastradas */}
                <div
                  className={`p-5 rounded-2xl border shadow-xs transition-colors ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                    }`}
                >
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                    Casas Cadastradas
                  </span>
                  <div className="text-2xl font-extrabold mt-1 font-mono text-slate-900 dark:text-white tabular-nums">
                    {houses.length}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 font-medium">
                    {activeHousesCount} ativas · {houses.length - activeHousesCount} rascunhos
                  </div>
                </div>
              </div>

              {/* Leads em Tempo Real (Preenchimento ao Vivo) */}
              {activeLiveSessions.length > 0 && (
                <div
                  className={`p-5 rounded-2xl border shadow-xs space-y-3 transition-colors ${isDark
                      ? 'bg-[#131c2e] border-emerald-500/30'
                      : 'bg-white border-emerald-200'
                    }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Preenchimentos ao Vivo ({activeLiveSessions.length})
                      </h3>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-500">
                      Sincronizado em Tempo Real
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {activeLiveSessions.map((session) => (
                      <div
                        key={session.sessionId}
                        className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-slate-50 border-slate-200'
                          }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-slate-900 dark:text-white truncate">
                            {session.fullName || 'Visitante no anúncio...'}
                          </strong>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="px-2 py-0.5 rounded-full bg-[#E61E4D]/15 text-[#E61E4D] font-bold text-[10px]">
                              {session.step <= 0 ? 'Navegando' : `Etapa ${session.step}/4`}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeLiveLeadSession(session.sessionId)}
                              className="p-0.5 rounded text-slate-400 hover:text-rose-500 cursor-pointer"
                              title="Remover sessão"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {session.currentAction && (
                          <div className="text-[11px] font-semibold text-emerald-500 truncate">
                            {session.currentAction}
                          </div>
                        )}
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {session.houseTitle} · {session.checkIn} → {session.checkOut}
                        </div>
                        <div className="flex items-center justify-between text-[11px] pt-1">
                          <span className="font-mono text-slate-600 dark:text-slate-300 truncate">
                            {session.whatsapp || session.email || (session.city ? `${session.city}/${session.state}` : 'Aguardando contato')}
                          </span>
                          <strong className="font-mono text-emerald-500 shrink-0">
                            R$ {session.total.toLocaleString('pt-BR')}
                          </strong>
                        </div>
                        {session.status === 'aguardando_pix_manual' && (
                          <div className="mt-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-2">
                            <div className="text-[11px] font-bold text-amber-400">
                              APIs offline · Envie um PIX Copia e Cola válido para o lead:
                            </div>
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                value={adminManualPixDrafts[session.sessionId] || ''}
                                onChange={(e) =>
                                  setAdminManualPixDrafts((p) => ({ ...p, [session.sessionId]: e.target.value }))
                                }
                                placeholder="Cole o PIX Copia e Cola..."
                                className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-[11px] font-mono text-white outline-none focus:border-amber-400"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const code = (adminManualPixDrafts[session.sessionId] || '').trim();
                                  if (code.length < 10) {
                                    showToast('Cole um código PIX Copia e Cola válido.');
                                    return;
                                  }
                                  sendManualPixToLiveSession(session.sessionId, code, 'Admin Supremo');
                                  setAdminManualPixDrafts((p) => ({ ...p, [session.sessionId]: '' }));
                                  showToast('PIX Copia e Cola enviado ao lead em tempo real!');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold shrink-0 cursor-pointer"
                              >
                                Enviar PIX
                              </button>
                            </div>
                          </div>
                        )}
                        {session.status === 'pix_manual_enviado' && (
                          <div className="mt-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                            PIX manual enviado ao lead · Aguardando pagamento
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Featured House Highlight Box */}
              {activeHouse ? (
                <div
                  className={`p-5 rounded-2xl border shadow-xs flex flex-col md:flex-row items-center justify-between gap-5 transition-colors ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                    }`}
                >
                  <div className="flex items-center gap-4 w-full md:w-auto">
                    <img
                      src={activeHouse?.images?.[0] || ASSETS.DEFAULT_HOUSE_COVER}
                      alt={activeHouse.title}
                      className="w-20 h-20 rounded-xl object-cover ring-1 ring-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#E61E4D] uppercase">Imóvel Selecionado</span>
                        <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded font-mono truncate max-w-[150px]">
                          /{activeHouse.slug}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                        {activeHouse.title}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {activeHouse.subtitle} · R$ {activeHouse.pricing.pricePerNight} / noite
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 w-full md:w-auto">
                    <button
                      onClick={() => handleQuickPreview(activeHouse.id)}
                      className="flex-1 md:flex-none px-4 py-2.5 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Smartphone className="w-4 h-4 text-[#FF5A5F]" />
                      <span>Ver Mockup iPhone</span>
                    </button>

                    <button
                      onClick={() => setEditingHouse(activeHouse)}
                      className={`px-4 py-2.5 border rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${isDark
                          ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                          : 'border-slate-300 hover:bg-slate-50 text-slate-800'
                        }`}
                    >
                      <Edit className="w-4 h-4" />
                      <span>Editar Anúncio</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={`p-5 rounded-2xl border shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                    }`}
                >
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Nenhuma hospedagem criada ainda
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Crie seu primeiro imóvel para gerar links únicos e acompanhar leads ao vivo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingHouse('new')}
                    className="px-4 py-2.5 bg-[#E61E4D] hover:bg-[#D70466] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Criar Primeiro Imóvel</span>
                  </button>
                </div>
              )}

              {/* Recent Leads Table */}
              <div
                className={`p-5 rounded-2xl border shadow-xs space-y-4 transition-colors ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                  }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Últimos Leads & Reservas Registradas
                    </h3>
                    <p className="text-xs text-slate-500">
                      Sincronização em tempo real de contatos, comprovantes e valores
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab('leads')}
                    className="text-xs font-bold text-[#E61E4D] hover:underline cursor-pointer"
                  >
                    Ver Todos ({leads.length})
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead
                      className={`uppercase font-semibold text-[11px] border-b ${isDark ? 'bg-slate-800/50 text-slate-400 border-slate-800' : 'bg-slate-50 text-slate-500 border-slate-100'
                        }`}
                    >
                      <tr>
                        <th className="py-2.5 px-3">Código</th>
                        <th className="py-2.5 px-3">Hóspede</th>
                        <th className="py-2.5 px-3">Casa</th>
                        <th className="py-2.5 px-3">Período</th>
                        <th className="py-2.5 px-3">Total</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {leads.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-400">
                            Nenhum lead ou reserva registrada ainda. Todas as métricas no painel refletem 100% dados reais gerados pelos clientes.
                          </td>
                        </tr>
                      ) : (
                        leads.slice(0, 5).map((item) => (
                          <tr
                            key={item.id}
                            className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white">
                              #{item.id}
                            </td>
                            <td className="py-3 px-3">
                              <strong className="text-slate-900 dark:text-white block font-semibold">
                                {item.lead.fullName}
                              </strong>
                              <span className="text-[11px] text-slate-500">{item.lead.whatsapp}</span>
                            </td>
                            <td className="py-3 px-3 truncate max-w-[160px] text-slate-700 dark:text-slate-300">
                              {item.houseTitle}
                            </td>
                            <td className="py-3 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {item.dates.checkIn} a {item.dates.checkOut} ({item.dates.nights} noites)
                            </td>
                            <td className="py-3 px-3 font-bold font-mono text-slate-900 dark:text-white whitespace-nowrap tabular-nums">
                              R$ {item.pricing.total.toLocaleString('pt-BR')}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${item.status === 'confirmada'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                                    : item.status === 'em_analise'
                                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300'
                                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                                  }`}
                              >
                                {item.status === 'confirmada'
                                  ? 'Confirmada'
                                  : item.status === 'em_analise'
                                    ? 'Em Análise'
                                    : 'Aguardando Pagamento'}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              <button
                                onClick={() => setEditingLead(item)}
                                className="px-2.5 py-1 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
                              >
                                Gerenciar
                              </button>
                            </td>
                          </tr>
                        )))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 2: MINHAS CASAS (HOUSE CARDS MODERNOS COM MÉTRICAS REAIS)
          ========================================================================= */}
          {activeTab === 'houses' && (
            <div className="space-y-6">
              {/* Header and Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Anúncios Publicados & Rascunhos
                  </h2>
                  <p className="text-xs text-slate-500">
                    Cada casa possui link único criptografado, métricas exclusivas e sincronização imediata
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {/* Segmented Filter: Todos, Publicadas, Rascunhos */}
                  <div
                    className={`p-1 rounded-xl flex items-center border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
                      }`}
                  >
                    {(['todos', 'published', 'draft'] as const).map((filterType) => (
                      <button
                        key={filterType}
                        onClick={() => setHouseStatusFilter(filterType)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${houseStatusFilter === filterType
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-bold'
                            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                          }`}
                      >
                        {filterType === 'todos' ? 'Todas' : filterType === 'published' ? 'Publicadas' : 'Rascunhos'}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => setEditingHouse('new')}
                    className="px-4 py-2 bg-gradient-to-r from-[#E61E4D] to-[#D70466] hover:brightness-105 active:scale-95 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nova Casa</span>
                  </button>
                </div>
              </div>

              {/* Grid of House Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredHouses.map((house) => {
                  const houseLeads = leads.filter((l) => l.houseId === house.id);
                  const houseRevenue = houseLeads
                    .filter((l) => l.status === 'confirmada' || l.paymentStatus === 'pago')
                    .reduce((sum, l) => sum + l.pricing.total, 0);
                  const isPublished = (house.status || 'published') === 'published';
                  const isCopied = copiedLinkId === house.id;

                  return (
                    <div
                      key={house.id}
                      className={`rounded-3xl border shadow-sm overflow-hidden flex flex-col justify-between transition-all duration-200 hover:shadow-md ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                        }`}
                    >
                      {/* Top Image Area */}
                      <div className="relative aspect-[16/10] bg-slate-900 overflow-hidden">
                        <img
                          src={house?.images?.[0] || ASSETS.DEFAULT_HOUSE_COVER}
                          alt={house.title}
                          className="w-full h-full object-cover"
                        />

                        {/* Top Badges */}
                        <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            {/* Publish Status Toggle */}
                            <button
                              type="button"
                              onClick={() => updateHouseStatus(house.id, isPublished ? 'draft' : 'published')}
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-md shadow-xs flex items-center gap-1 transition-all cursor-pointer ${isPublished
                                  ? 'bg-emerald-600/90 text-white hover:bg-emerald-700'
                                  : 'bg-amber-500/90 text-white hover:bg-amber-600'
                                }`}
                              title="Clique para alternar status Publicada / Rascunho"
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                              <span>{isPublished ? 'Publicada' : 'Rascunho'}</span>
                            </button>

                            {house.isGuestFavorite && (
                              <span className="bg-white/95 backdrop-blur-xs text-slate-900 text-[10px] font-bold px-2 py-1 rounded-full shadow-xs">
                                Preferido
                              </span>
                            )}
                          </div>

                          <span className="bg-black/70 backdrop-blur-xs text-white text-[11px] px-2 py-0.5 rounded-md font-mono">
                            {house?.images?.length || 0} fotos
                          </span>
                        </div>
                      </div>

                      {/* Card Body */}
                      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                        <div>
                          <div className="flex items-center justify-between text-xs mb-1.5">
                            <span className="font-bold text-[#E61E4D] inline-flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>{house.rating}</span>
                              <span className="text-slate-400">({house.reviews?.length || house.reviewsCount} avaliações)</span>
                            </span>
                            <span className="text-slate-400">
                              {house.specs.guests} hóspedes · {house.specs.bedrooms} qtos
                            </span>
                          </div>

                          <h3 className="text-base font-bold text-slate-900 dark:text-white line-clamp-1">
                            {house.title}
                          </h3>
                          <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                            {house.subtitle}
                          </p>

                          {/* Live Metrics Grid */}
                          <div
                            className={`mt-4 p-2.5 rounded-2xl grid grid-cols-3 gap-2 text-center border ${isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-100'
                              }`}
                          >
                            <div>
                              <span className="text-[10px] text-slate-400 block font-semibold">Views</span>
                              <strong className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                                {house.metrics?.views || 0}
                              </strong>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block font-semibold">Leads</span>
                              <strong className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                                {houseLeads.length}
                              </strong>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block font-semibold">Faturamento</span>
                              <strong className="text-xs font-mono font-bold text-emerald-500 tabular-nums truncate block">
                                R${houseRevenue.toLocaleString('pt-BR')}
                              </strong>
                            </div>
                          </div>

                          {/* Link do Lead com 1-Click Copy */}
                          <div
                            className={`mt-3 p-2.5 rounded-xl border flex items-center justify-between gap-2 ${isDark ? 'bg-slate-800/80 border-slate-700/80' : 'bg-slate-50 border-slate-200'
                              }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Link2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                              <span className="text-[11px] font-mono text-slate-400 truncate">
                                {buildHouseLeadPath(house)}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => copyLeadLink(house)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 transition-all cursor-pointer ${isCopied
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-[#E61E4D] hover:bg-[#D70466] text-white shadow-xs'
                                }`}
                            >
                              {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                              <span>{isCopied ? 'Copiado!' : 'Copiar'}</span>
                            </button>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleQuickPreview(house.id)}
                              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-[#E61E4D] transition-colors cursor-pointer"
                              title="Ver no Mockup iPhone"
                            >
                              <Smartphone className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleOpenPublic(house.id)}
                              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-sky-400 transition-colors cursor-pointer"
                              title="Abrir página pública"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => duplicateHouse(house.id)}
                              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-amber-400 transition-colors cursor-pointer"
                              title="Duplicar casa"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                setConfirmState({
                                  title: 'Excluir Imóvel',
                                  description: `Deseja excluir permanentemente a casa "${house.title}"? Esta ação não pode ser desfeita.`,
                                  confirmLabel: 'Excluir Casa',
                                  variant: 'danger',
                                  onConfirm: () => {
                                    deleteHouse(house.id);
                                    setConfirmState(null);
                                    showToast(`Casa "${house.title}" excluída.`);
                                  },
                                });
                              }}
                              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-red-500 transition-colors cursor-pointer"
                              title="Excluir casa"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <button
                            onClick={() => setEditingHouse(house)}
                            className="px-3.5 py-1.5 bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 3: LEADS & RESERVAS (PIPELINE E GESTÃO DE ETAPAS)
          ========================================================================= */}
          {activeTab === 'leads' && (
            <div className="space-y-6">
              {/* Header and Search */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Leads, Comprovantes & Vouchers
                  </h2>
                  <p className="text-xs text-slate-500">
                    Acompanhe em tempo real os clientes que clicaram em reservar e enviaram comprovantes
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Buscar por nome, WhatsApp ou #RES..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className={`pl-9 pr-3 py-2 rounded-xl text-xs font-medium w-64 outline-none border transition-colors ${isDark
                          ? 'bg-[#131c2e] border-slate-800 text-slate-200 focus:border-[#E61E4D]'
                          : 'bg-white border-slate-200 text-slate-800 focus:border-[#E61E4D]'
                        }`}
                    />
                  </div>

                  {/* Status Filter */}
                  <CustomSelect
                    size="sm"
                    className="w-56"
                    value={statusFilter}
                    onChange={(val) => setStatusFilter(val)}
                    options={[
                      { value: 'todos', label: 'Todos os Status' },
                      { value: 'confirmada', label: 'Confirmadas (Pagas)' },
                      { value: 'em_analise', label: 'Em Análise (Comprovante)' },
                      { value: 'aguardando_pagamento', label: 'Aguardando Pagamento' },
                    ]}
                  />
                </div>
              </div>

              {/* Recognized Lead Accounts (Auto-Login & Cloud Synced) */}
              {leadAccounts.length > 0 && (
                <div
                  className={`p-5 rounded-2xl border shadow-xs space-y-3 transition-colors ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                    }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-emerald-500" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Contas de Leads Reconhecidas ({leadAccounts.length})
                      </h3>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-500">
                      Auto-Login Sincronizado
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {leadAccounts.map((acc) => {
                      const entryDate = new Date(acc.creatorRequestedAt || acc.createdAt);
                      const formattedEntry = Number.isFinite(entryDate.getTime())
                        ? entryDate.toLocaleDateString('pt-BR') +
                          ' às ' +
                          entryDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                        : '';
                      const isPanelUser = Boolean(acc.creatorStatus && acc.creatorStatus !== 'none');
                      return (
                        <div
                          key={acc.id}
                          className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-slate-50 border-slate-200'
                            }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {acc.avatarUrl ? (
                                <img
                                  src={acc.avatarUrl}
                                  alt={acc.fullName}
                                  className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-700"
                                />
                              ) : (
                                <span className="w-7 h-7 rounded-full bg-[#E61E4D]/15 text-[#E61E4D] flex items-center justify-center text-[11px] font-extrabold shrink-0">
                                  {(acc.fullName || 'U').slice(0, 1).toUpperCase()}
                                </span>
                              )}
                              <strong className="text-slate-900 dark:text-white truncate">{acc.fullName}</strong>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-bold text-[10px] shrink-0">
                              {acc.bookingIds.length} reserva(s)
                            </span>
                          </div>
                          {!isPanelUser && (acc.whatsapp || acc.cpf) && (
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                              {[acc.whatsapp, acc.cpf ? `CPF ${acc.cpf}` : ''].filter(Boolean).join(' · ')}
                            </div>
                          )}
                          {formattedEntry && (
                            <div className="text-[11px] text-slate-400 truncate">
                              Entrou em {formattedEntry}
                            </div>
                          )}
                          {acc.email && !acc.email.endsWith('@acesso.local') && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {acc.email} {acc.city ? `· ${acc.city}/${acc.state}` : ''}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Table of Leads */}
              <div
                className={`rounded-2xl border shadow-xs overflow-hidden transition-colors ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                  }`}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead
                      className={`uppercase font-semibold text-[11px] border-b ${isDark ? 'bg-slate-800/50 text-slate-400 border-slate-800' : 'bg-slate-50 text-slate-500 border-slate-100'
                        }`}
                    >
                      <tr>
                        <th className="py-3 px-4">Código</th>
                        <th className="py-3 px-4">Hóspede</th>
                        <th className="py-3 px-4">Imóvel</th>
                        <th className="py-3 px-4">Período</th>
                        <th className="py-3 px-4">Valor Total</th>
                        <th className="py-3 px-4">Comprovante</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredLeads.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-slate-400">
                            Nenhum lead encontrado para os critérios pesquisados.
                          </td>
                        </tr>
                      ) : (
                        filteredLeads.map((item) => (
                          <tr
                            key={item.id}
                            className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-white">
                              #{item.id}
                            </td>
                            <td className="py-3.5 px-4">
                              <strong className="text-slate-900 dark:text-white block font-bold text-xs">
                                {item.lead.fullName}
                              </strong>
                              <div className="text-[11px] text-slate-500 flex items-center gap-2">
                                <span>{item.lead.whatsapp}</span>
                                <span>·</span>
                                <span className="truncate max-w-[140px]">{item.lead.email}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate max-w-[180px]">
                                {item.houseTitle}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                {item.dates.guests} pessoas
                              </span>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap text-slate-700 dark:text-slate-300">
                              <div>{item.dates.checkIn} a {item.dates.checkOut}</div>
                              <span className="text-[11px] text-slate-400 font-medium">{item.dates.nights} noites</span>
                            </td>
                            <td className="py-3.5 px-4 font-bold font-mono text-slate-900 dark:text-white whitespace-nowrap tabular-nums">
                              R$ {item.pricing.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {item.payment.receiptUrl ? (
                                <button
                                  onClick={() => setEditingLead(item)}
                                  className="flex items-center gap-1.5 text-xs text-sky-500 font-bold hover:underline cursor-pointer"
                                >
                                  <img
                                    src={item.payment.receiptUrl}
                                    alt="Comprovante"
                                    className="w-7 h-7 rounded object-cover border border-slate-200"
                                  />
                                  <span>Ver Foto</span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-slate-400">Não enviado</span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase ${item.status === 'confirmada'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                                    : item.status === 'em_analise'
                                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300'
                                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                                  }`}
                              >
                                {item.status === 'confirmada'
                                  ? 'Confirmada'
                                  : item.status === 'em_analise'
                                    ? 'Em Análise'
                                    : 'Aguardando'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                {item.status !== 'confirmada' && (
                                  <button
                                    onClick={() => approveBooking(item.id)}
                                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
                                    title="Aprovar e liberar código da porta"
                                  >
                                    Aprovar
                                  </button>
                                )}
                                <button
                                  onClick={() => setEditingLead(item)}
                                  className="px-3 py-1 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
                                >
                                  Gerenciar
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 3.5: PERFIS & PERMISSÕES DE CRIADORES (ADMIN SUPREMO)
          ========================================================================= */}
          {activeTab === 'profiles' && (
            <div className="space-y-6">
              {/* Top Header & Portal Link */}
              <div
                className={`p-5 rounded-2xl border shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                  }`}
              >
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Shield className="w-5 h-5 text-[#E61E4D]" />
                    Perfis, Permissões & Links Próprios (Ao Vivo)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Aprove ou bloqueie usuários/leads para criar links próprios de hospedagem, e acompanhe cada anúncio e métrica em tempo real.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const portalUrl = `${window.location.origin}/?portal=criador`;
                      navigator.clipboard?.writeText(portalUrl);
                      setCopiedPortalLink(true);
                      showToast('Link do Portal do Criador copiado!');
                      setTimeout(() => setCopiedPortalLink(false), 2200);
                    }}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${isDark
                        ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                  >
                    {copiedPortalLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Link2 className="w-3.5 h-3.5 text-[#E61E4D]" />}
                    <span>{copiedPortalLink ? 'Link Copiado!' : 'Copiar Link Portal Criador'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowNewProfileForm((v) => !v)}
                    className="px-4 py-2 bg-[#E61E4D] hover:bg-[#D70466] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Pré-Autorizar Perfil</span>
                  </button>
                </div>
              </div>

              {/* Quick KPIs */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className={`p-4 rounded-2xl border ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'}`}>
                  <div className="text-[11px] font-bold uppercase text-slate-400">Total de Perfis</div>
                  <div className="text-2xl font-extrabold mt-1 text-slate-900 dark:text-white">{leadAccounts.length}</div>
                </div>
                <div className={`p-4 rounded-2xl border ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'}`}>
                  <div className="text-[11px] font-bold uppercase text-amber-500">Aguardando Aprovação</div>
                  <div className="text-2xl font-extrabold mt-1 text-amber-500">{pendingCreatorsCount}</div>
                </div>
                <div className={`p-4 rounded-2xl border ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'}`}>
                  <div className="text-[11px] font-bold uppercase text-emerald-500">Criadores & Gestores</div>
                  <div className="text-2xl font-extrabold mt-1 text-emerald-500">
                    {leadAccounts.filter((a) => a.creatorStatus === 'approved').length}
                    <span className="text-xs font-bold text-indigo-400 ml-2">
                      ({leadAccounts.filter((a) => a.creatorStatus === 'approved' && (a.canApproveUsers || a.creatorRole === 'manager')).length} gestores)
                    </span>
                  </div>
                </div>
                <div className={`p-4 rounded-2xl border ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'}`}>
                  <div className="text-[11px] font-bold uppercase text-indigo-400">Comissões Afiliados</div>
                  <div className="text-2xl font-extrabold mt-1 text-slate-900 dark:text-white font-mono">
                    {(() => {
                      const confirmed = leads.filter((l) => l.status === 'confirmada' || l.paymentStatus === 'pago');
                      const directTotal = confirmed.reduce((s, l) => s + (l.affiliateCommissionAmount || 0), 0);
                      const netTotal = leadAccounts.reduce((sum, acc) => {
                        const rate = acc.networkCommissionRate ?? siteSettings.defaultNetworkOverridePercent ?? 5;
                        const downlineIds = new Set(
                          leadAccounts.filter((d) => d.referredByProfileId === acc.id).map((d) => d.id)
                        );
                        if (downlineIds.size === 0) return sum;
                        const downHouseIds = new Set(
                          houses.filter((h) => h.createdByProfileId && downlineIds.has(h.createdByProfileId)).map((h) => h.id)
                        );
                        const rev = confirmed
                          .filter((l) => downHouseIds.has(l.houseId))
                          .reduce((rs, l) => rs + l.pricing.total, 0);
                        return sum + (rev * rate) / 100;
                      }, 0);
                      return `R$ ${Math.round(directTotal + netTotal).toLocaleString('pt-BR')}`;
                    })()}
                  </div>
                </div>
              </div>

              {/* Global Affiliate Commission Defaults */}
              <div
                className={`p-4 sm:p-5 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-[#E61E4D]" />
                    Regras Globais do Sistema de Afiliados & Cargos
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Defina as comissões padrão para reservas indicadas e sobre a rede de criadores convidados. Você pode personalizar por usuário abaixo.
                  </p>
                </div>
                <div className="flex flex-wrap items-end gap-3 shrink-0">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Comissão Direta (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      step={0.5}
                      value={globalAffDirect}
                      onChange={(e) => setGlobalAffDirect(e.target.value)}
                      className={`w-24 px-3 py-1.5 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-[#E61E4D] ${
                        isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Bônus de Rede (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      value={globalAffNetwork}
                      onChange={(e) => setGlobalAffNetwork(e.target.value)}
                      className={`w-24 px-3 py-1.5 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-[#E61E4D] ${
                        isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const dRate = Math.max(0, Math.min(50, Number(globalAffDirect) || 0));
                      const nRate = Math.max(0, Math.min(30, Number(globalAffNetwork) || 0));
                      setConfirmState({
                        title: 'Salvar regras globais de afiliados?',
                        description: `A comissão direta padrão será ${dRate}% e o bônus sobre a rede será ${nRate}% para novos afiliados.`,
                        confirmLabel: 'Salvar Regras',
                        variant: 'brand',
                        onConfirm: () => {
                          updateSiteSettings({
                            ...siteSettings,
                            defaultAffiliateCommissionPercent: dRate,
                            defaultNetworkOverridePercent: nRate,
                          });
                          setConfirmState(null);
                          showToast('Regras globais de afiliados atualizadas!');
                        },
                      });
                    }}
                    className="px-4 py-2 bg-[#E61E4D] hover:bg-[#D70466] text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Salvar Regras
                  </button>
                </div>
              </div>

              {/* Real Payment & Sync Diagnostic Box */}
              <div
                className={`p-5 rounded-2xl border space-y-3 ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                  }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      Sincronizar & Testar Pagamentos Reais nos Links
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Verifica em tempo real a sincronia, assinatura dos links criados e geração de PIX real para visitantes.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={realTestStatus.running}
                    onClick={handleRunRealPaymentAndLinkTest}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${realTestStatus.running ? 'animate-spin' : ''}`} />
                    <span>{realTestStatus.running ? 'Testando Sistema...' : 'Sincronizar & Testar Agora'}</span>
                  </button>
                </div>

                {realTestStatus.checks && (
                  <div className="pt-2 space-y-2 border-t border-slate-200/10">
                    <div className="text-xs font-bold text-emerald-500">{realTestStatus.summary}</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {realTestStatus.checks.map((c, idx) => (
                        <div
                          key={idx}
                          className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${c.ok
                              ? isDark
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                              : isDark
                                ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                                : 'bg-amber-50 border-amber-200 text-amber-900'
                            }`}
                        >
                          {c.ok ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div className="font-bold">{c.label}</div>
                            <div className="text-[11px] opacity-85 mt-0.5">{c.detail}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Pre-authorize new creator form */}
              {showNewProfileForm && (
                <div
                  className={`p-5 rounded-2xl border space-y-4 ${isDark ? 'bg-[#131c2e] border-emerald-500/40' : 'bg-white border-emerald-200'
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-emerald-500" />
                      Cadastrar e Liberar Novo Criador de Links
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowNewProfileForm(false)}
                      className="text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {newProfileError && (
                    <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-400 font-semibold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{newProfileError}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input
                      type="text"
                      placeholder="Nome e Sobrenome *"
                      value={newProfileName}
                      onChange={(e) => {
                        setNewProfileName(e.target.value.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ\s'-]/g, ''));
                        setNewProfileError('');
                      }}
                      className={`px-3 py-2 rounded-xl border text-xs outline-none focus:ring-2 focus:ring-[#E61E4D] ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={14}
                      placeholder="CPF (000.000.000-00)"
                      value={newProfileCpf}
                      onChange={(e) => {
                        setNewProfileCpf(formatCpf(e.target.value));
                        setNewProfileError('');
                      }}
                      className={`px-3 py-2 rounded-xl border text-xs font-mono outline-none focus:ring-2 focus:ring-[#E61E4D] ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={15}
                      placeholder="WhatsApp ((00) 00000-0000)"
                      value={newProfileWhatsapp}
                      onChange={(e) => {
                        setNewProfileWhatsapp(formatWhatsapp(e.target.value));
                        setNewProfileError('');
                      }}
                      className={`px-3 py-2 rounded-xl border text-xs font-mono outline-none focus:ring-2 focus:ring-[#E61E4D] ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                    />
                    <input
                      type="email"
                      placeholder="E-mail *"
                      value={newProfileEmail}
                      onChange={(e) => {
                        setNewProfileEmail(e.target.value.replace(/\s+/g, '').toLowerCase());
                        setNewProfileError('');
                      }}
                      className={`px-3 py-2 rounded-xl border text-xs outline-none focus:ring-2 focus:ring-[#E61E4D] ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        const nameCheck = validateFullName(newProfileName);
                        if (!nameCheck.isValid) {
                          setNewProfileError(nameCheck.error || 'Nome inválido.');
                          return;
                        }
                        if (newProfileCpf.trim()) {
                          const cpfCheck = validateCpf(newProfileCpf);
                          if (!cpfCheck.isValid) {
                            setNewProfileError(cpfCheck.error || 'CPF inválido.');
                            return;
                          }
                        }
                        if (newProfileWhatsapp.trim()) {
                          const waCheck = validateWhatsapp(newProfileWhatsapp);
                          if (!waCheck.isValid) {
                            setNewProfileError(waCheck.error || 'WhatsApp inválido.');
                            return;
                          }
                        }
                        if (newProfileEmail.trim()) {
                          const emailCheck = validateEmail(newProfileEmail);
                          if (!emailCheck.isValid) {
                            setNewProfileError(emailCheck.error || 'E-mail inválido.');
                            return;
                          }
                        }
                        if (!newProfileEmail.trim() && !newProfileCpf.trim() && !newProfileWhatsapp.trim()) {
                          setNewProfileError('Informe pelo menos um contato válido (E-mail, CPF ou WhatsApp).');
                          return;
                        }
                        const created = upsertLeadAccount({
                          fullName: newProfileName.trim(),
                          cpf: newProfileCpf.trim(),
                          whatsapp: newProfileWhatsapp.trim(),
                          email: newProfileEmail.trim(),
                        });
                        updateCreatorPermission(created.id, 'approved', 'Pré-autorizado pelo Admin Supremo');
                        setNewProfileName('');
                        setNewProfileCpf('');
                        setNewProfileWhatsapp('');
                        setNewProfileEmail('');
                        setNewProfileError('');
                        setShowNewProfileForm(false);
                        showToast(`Perfil "${created.fullName}" criado e autorizado a gerar links!`);
                      }}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Salvar e Autorizar Agora
                    </button>
                  </div>
                </div>
              )}

              {/* Search & Status Filters */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'todos', label: 'Todos' },
                      { id: 'pending', label: `Pendentes (${pendingCreatorsCount})` },
                      { id: 'approved', label: 'Aprovados' },
                      { id: 'blocked', label: 'Bloqueados' },
                      { id: 'none', label: 'Leads Normais' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setProfileFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${profileFilter === tab.id
                          ? 'bg-[#E61E4D] text-white shadow-xs'
                          : isDark
                            ? 'bg-[#131c2e] border border-slate-800 text-slate-300 hover:bg-slate-800'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar por nome, CPF, e-mail..."
                    value={profileSearch}
                    onChange={(e) => setProfileSearch(e.target.value)}
                    className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none focus:ring-2 focus:ring-[#E61E4D] ${isDark ? 'bg-[#131c2e] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                  />
                </div>
              </div>

              {/* Profiles List */}
              <div className="space-y-3">
                {leadAccounts
                  .filter((acc) => {
                    const status = acc.creatorStatus || 'none';
                    if (profileFilter !== 'todos' && status !== profileFilter) return false;
                    const q = profileSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      acc.fullName.toLowerCase().includes(q) ||
                      acc.email.toLowerCase().includes(q) ||
                      acc.cpf.includes(q) ||
                      acc.whatsapp.includes(q)
                    );
                  })
                  .map((acc) => {
                    const status = acc.creatorStatus || 'none';
                    const isManager = Boolean(acc.canApproveUsers || acc.creatorRole === 'manager');
                    const profileHouses = houses.filter((h) => h.createdByProfileId === acc.id);
                    const profileHouseIds = new Set(profileHouses.map((h) => h.id));
                    const profileLeads = leads.filter((l) => profileHouseIds.has(l.houseId));
                    const profileLiveSessions = activeLiveSessions.filter((s) => profileHouseIds.has(s.houseId));
                    const profileRevenue = profileLeads
                      .filter((l) => l.status === 'confirmada' || l.paymentStatus === 'pago')
                      .reduce((sum, l) => sum + l.pricing.total, 0);
                    const profileViews = profileHouses.reduce((sum, h) => sum + (h.metrics?.views || 0), 0);
                    const referredUsers = leadAccounts.filter((u) => u.referredByProfileId === acc.id);
                    const referredIds = new Set(referredUsers.map((u) => u.id));
                    const referredHouseIds = new Set(
                      houses.filter((h) => h.createdByProfileId && referredIds.has(h.createdByProfileId)).map((h) => h.id)
                    );
                    const confirmedAll = leads.filter((l) => l.status === 'confirmada' || l.paymentStatus === 'pago');
                    const directAffCommission = confirmedAll
                      .filter((l) => l.affiliateProfileId === acc.id)
                      .reduce((sum, l) => sum + (l.affiliateCommissionAmount || 0), 0);
                    const networkRev = confirmedAll
                      .filter((l) => referredHouseIds.has(l.houseId))
                      .reduce((sum, l) => sum + l.pricing.total, 0);
                    const netRate = acc.networkCommissionRate ?? siteSettings.defaultNetworkOverridePercent ?? 5;
                    const totalAffCommission = directAffCommission + (networkRev * netRate) / 100;
                    const isExpanded = expandedProfileId === acc.id;
                    const isEditingAff = editingAffiliateId === acc.id;

                    return (
                      <div
                        key={acc.id}
                        className={`rounded-2xl border overflow-hidden transition-colors ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                          }`}
                      >
                        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {renamingProfileId === acc.id ? (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={renameDraft}
                                    onChange={(e) =>
                                      setRenameDraft(e.target.value.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ\s'-]/g, ''))
                                    }
                                    placeholder="Novo nome do perfil"
                                    className={`px-2.5 py-1 rounded-lg border text-xs font-bold outline-none focus:ring-2 focus:ring-[#E61E4D] ${isDark
                                        ? 'bg-slate-900 border-slate-700 text-white'
                                        : 'bg-white border-slate-300 text-slate-900'
                                      }`}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const check = validateFullName(renameDraft);
                                      if (!check.isValid) {
                                        showToast(check.error || 'Informe nome e sobrenome válidos.');
                                        return;
                                      }
                                      renameLeadAccount(acc.id, renameDraft);
                                      setRenamingProfileId(null);
                                      showToast(`Perfil renomeado para "${renameDraft.trim()}"!`);
                                    }}
                                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                                  >
                                    Salvar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setRenamingProfileId(null)}
                                    className="px-2 py-1 bg-slate-700 text-slate-200 rounded-lg text-[11px] font-bold cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <>
                                  {acc.avatarUrl ? (
                                    <img
                                      src={acc.avatarUrl}
                                      alt={acc.fullName}
                                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-700"
                                    />
                                  ) : (
                                    <span className="w-8 h-8 rounded-full bg-[#E61E4D]/15 text-[#E61E4D] flex items-center justify-center text-xs font-extrabold shrink-0">
                                      {(acc.fullName || 'U').slice(0, 1).toUpperCase()}
                                    </span>
                                  )}
                                  <strong className="text-sm font-bold text-slate-900 dark:text-white">
                                    {acc.fullName}
                                  </strong>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRenamingProfileId(acc.id);
                                      setRenameDraft(acc.fullName);
                                    }}
                                    className="p-1 rounded-lg hover:bg-slate-500/15 text-slate-400 hover:text-indigo-400 transition-colors cursor-pointer"
                                    title="Renomear Perfil"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${status === 'approved'
                                    ? 'bg-emerald-500/15 text-emerald-500'
                                    : status === 'pending'
                                      ? 'bg-amber-500/15 text-amber-500'
                                      : status === 'blocked'
                                        ? 'bg-rose-500/15 text-rose-500'
                                        : 'bg-slate-500/15 text-slate-400'
                                  }`}
                              >
                                {status === 'approved'
                                  ? 'Aprovado p/ Criar Links'
                                  : status === 'pending'
                                    ? 'Solicitou Acesso'
                                    : status === 'blocked'
                                      ? 'Bloqueado'
                                      : 'Lead Normal'}
                              </span>
                              {status === 'approved' && isManager && (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-indigo-500/15 text-indigo-400 inline-flex items-center gap-1">
                                  <Award className="w-3 h-3" />
                                  Gestor (Aprova Usuários)
                                </span>
                              )}
                              {acc.affiliateCode && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(acc.affiliateCode || '');
                                    showToast(`Código ${acc.affiliateCode} copiado!`);
                                  }}
                                  className="px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono bg-slate-500/15 text-slate-300 hover:bg-slate-500/25 cursor-pointer"
                                  title="Copiar código de afiliado"
                                >
                                  Cód: {acc.affiliateCode}
                                </button>
                              )}
                            </div>

                            <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-1">
                              {acc.email && !acc.email.endsWith('@acesso.local') && <span>{acc.email}</span>}
                              {acc.whatsapp && <span className="font-mono">{acc.whatsapp}</span>}
                              {acc.referredByName && (
                                <span className="text-indigo-400 font-semibold">
                                  Indicado por {acc.referredByName}
                                </span>
                              )}
                              {acc.approvedByName && (
                                <span className="text-emerald-400/90">
                                  Aprovado por {acc.approvedByName}
                                </span>
                              )}
                              {(() => {
                                const dt = new Date(acc.creatorRequestedAt || acc.createdAt);
                                if (!Number.isFinite(dt.getTime())) return null;
                                return (
                                  <span>
                                    Entrou em {dt.toLocaleDateString('pt-BR')} às{' '}
                                    {dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                );
                              })()}
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2">
                              <div className={`px-3 py-2 rounded-xl border ${isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                                <div className="text-[10px] font-bold uppercase text-slate-400">Links Criados</div>
                                <div className="text-sm font-extrabold text-indigo-400">{profileHouses.length}</div>
                              </div>
                              <div className={`px-3 py-2 rounded-xl border ${isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                                <div className="text-[10px] font-bold uppercase text-slate-400">Visualizações</div>
                                <div className="text-sm font-extrabold text-slate-900 dark:text-white">{profileViews}</div>
                              </div>
                              <div className={`px-3 py-2 rounded-xl border ${isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                                <div className="text-[10px] font-bold uppercase text-slate-400">Leads / Reservas</div>
                                <div className="text-sm font-extrabold text-sky-400">{profileLeads.length}</div>
                              </div>
                              <div className={`px-3 py-2 rounded-xl border ${isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                                <div className="text-[10px] font-bold uppercase text-slate-400">Faturamento</div>
                                <div className="text-sm font-extrabold text-emerald-500 font-mono">
                                  R$ {profileRevenue.toLocaleString('pt-BR')}
                                </div>
                              </div>
                              <div className={`px-3 py-2 rounded-xl border ${isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                                <div className="text-[10px] font-bold uppercase text-slate-400">Rede Indicados</div>
                                <div className="text-sm font-extrabold text-purple-400">{referredUsers.length}</div>
                              </div>
                              <div className={`px-3 py-2 rounded-xl border ${isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                                <div className="text-[10px] font-bold uppercase text-slate-400">Comissão Afiliado</div>
                                <div className="text-sm font-extrabold text-amber-400 font-mono">
                                  R$ {Math.round(totalAffCommission).toLocaleString('pt-BR')}
                                </div>
                              </div>
                            </div>
                            {profileLiveSessions.length > 0 && (
                              <div className="pt-1">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                  {profileLiveSessions.length} visitante(s) ao vivo agora nos links deste perfil
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({
                                    title: 'Liberar permissão para criar links?',
                                    description: `"${acc.fullName}" poderá criar seus próprios links de hospedagem e receberá um código exclusivo de afiliado.`,
                                    confirmLabel: 'Permitir Criar Links',
                                    variant: 'brand',
                                    onConfirm: () => {
                                      updateCreatorPermission(acc.id, 'approved', undefined, {
                                        approvedByProfileId: 'admin_supremo',
                                        approvedByName: 'Admin Supremo',
                                      });
                                      setConfirmState(null);
                                      showToast(`Permissão liberada para "${acc.fullName}"!`);
                                    },
                                  })
                                }
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Permitir Criar Links</span>
                              </button>
                            )}

                            {status === 'approved' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({
                                    title: isManager ? 'Remover cargo de Gestor?' : 'Promover a Gestor de Usuários?',
                                    description: isManager
                                      ? `"${acc.fullName}" continuará podendo criar links, mas perderá a permissão de aprovar ou bloquear outros usuários.`
                                      : `"${acc.fullName}" terá o cargo de Gestor e poderá aceitar ou bloquear solicitações de acesso de novos usuários diretamente no Portal do Criador.`,
                                    confirmLabel: isManager ? 'Remover Cargo' : 'Dar Cargo de Gestor',
                                    variant: isManager ? 'warning' : 'brand',
                                    onConfirm: () => {
                                      updateCreatorRoleAndAffiliate(acc.id, {
                                        creatorRole: isManager ? 'creator' : 'manager',
                                        canApproveUsers: !isManager,
                                      });
                                      setConfirmState(null);
                                      showToast(
                                        isManager
                                          ? `Cargo de Gestor removido de "${acc.fullName}".`
                                          : `"${acc.fullName}" agora é Gestor e pode aceitar novos usuários!`
                                      );
                                    },
                                  })
                                }
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                                  isManager
                                    ? 'bg-indigo-500 text-white hover:bg-indigo-600'
                                    : 'bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-400'
                                }`}
                              >
                                <Award className="w-3.5 h-3.5" />
                                <span>{isManager ? 'Cargo: Gestor (Ativo)' : 'Dar Cargo Gestor'}</span>
                              </button>
                            )}

                            {status === 'approved' && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditingAff) {
                                    setEditingAffiliateId(null);
                                  } else {
                                    setEditingAffiliateId(acc.id);
                                    setAffiliateDraft({
                                      affiliateCode: acc.affiliateCode || '',
                                      affiliateCommissionRate: String(
                                        acc.affiliateCommissionRate ?? siteSettings.defaultAffiliateCommissionPercent ?? 10
                                      ),
                                      networkCommissionRate: String(
                                        acc.networkCommissionRate ?? siteSettings.defaultNetworkOverridePercent ?? 5
                                      ),
                                    });
                                  }
                                }}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                                  isEditingAff
                                    ? 'bg-purple-600 text-white'
                                    : 'bg-purple-500/15 hover:bg-purple-500/25 text-purple-400'
                                }`}
                              >
                                <Percent className="w-3.5 h-3.5" />
                                <span>Afiliado</span>
                              </button>
                            )}

                            {status !== 'blocked' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({
                                    title: 'Bloquear acesso deste usuário?',
                                    description: `"${acc.fullName}" perderá o acesso ao Portal do Criador e não poderá aprovar usuários.`,
                                    confirmLabel: 'Bloquear Acesso',
                                    variant: 'warning',
                                    onConfirm: () => {
                                      updateCreatorPermission(acc.id, 'blocked');
                                      setConfirmState(null);
                                      showToast(`Acesso bloqueado para "${acc.fullName}".`);
                                    },
                                  })
                                }
                                className="px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-500 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>Bloquear</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setExpandedProfileId(isExpanded ? null : acc.id)}
                              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${isExpanded
                                  ? 'bg-[#E61E4D] border-[#E61E4D] text-white'
                                  : isDark
                                    ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                                }`}
                            >
                              <Link2 className="w-3.5 h-3.5" />
                              <span>{isExpanded ? 'Ocultar Links' : `Ver Links (${profileHouses.length})`}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  title: 'Excluir perfil permanentemente?',
                                  description: `O perfil de "${acc.fullName}" será removido da lista de contas e perderá acesso ao portal.`,
                                  confirmLabel: 'Excluir Perfil',
                                  variant: 'danger',
                                  onConfirm: () => {
                                    deleteLeadAccount(acc.id);
                                    showToast(`Perfil "${acc.fullName}" removido.`);
                                  },
                                })
                              }
                              className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 cursor-pointer"
                              title="Excluir Perfil"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Inline Affiliate Config Editor */}
                        {isEditingAff && (
                          <div
                            className={`border-t p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3 ${
                              isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                              <div>
                                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                                  Código de Afiliado
                                </label>
                                <input
                                  type="text"
                                  value={affiliateDraft.affiliateCode}
                                  onChange={(e) =>
                                    setAffiliateDraft((p) => ({
                                      ...p,
                                      affiliateCode: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                                    }))
                                  }
                                  className={`w-full px-3 py-1.5 rounded-xl border text-xs font-mono font-bold outline-none focus:ring-2 focus:ring-[#E61E4D] ${
                                    isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                                  }`}
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                                  Comissão Direta (%)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={50}
                                  step={0.5}
                                  value={affiliateDraft.affiliateCommissionRate}
                                  onChange={(e) =>
                                    setAffiliateDraft((p) => ({ ...p, affiliateCommissionRate: e.target.value }))
                                  }
                                  className={`w-full px-3 py-1.5 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-[#E61E4D] ${
                                    isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                                  }`}
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                                  Bônus de Rede (%)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={30}
                                  step={0.5}
                                  value={affiliateDraft.networkCommissionRate}
                                  onChange={(e) =>
                                    setAffiliateDraft((p) => ({ ...p, networkCommissionRate: e.target.value }))
                                  }
                                  className={`w-full px-3 py-1.5 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-[#E61E4D] ${
                                    isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                                  }`}
                                />
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingAffiliateId(null)}
                                className="px-3 py-1.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({
                                    title: 'Salvar configuração de afiliado?',
                                    description: `Aplicar código "${affiliateDraft.affiliateCode}" (${affiliateDraft.affiliateCommissionRate}% direto / ${affiliateDraft.networkCommissionRate}% rede) para "${acc.fullName}".`,
                                    confirmLabel: 'Confirmar Alteração',
                                    variant: 'brand',
                                    onConfirm: () => {
                                      const res = updateCreatorRoleAndAffiliate(acc.id, {
                                        affiliateCode: affiliateDraft.affiliateCode,
                                        affiliateCommissionRate: Number(affiliateDraft.affiliateCommissionRate) || 0,
                                        networkCommissionRate: Number(affiliateDraft.networkCommissionRate) || 0,
                                      });
                                      setConfirmState(null);
                                      if (!res.ok) {
                                        showToast(res.message || 'Erro ao atualizar afiliado.');
                                        return;
                                      }
                                      setEditingAffiliateId(null);
                                      showToast(`Configuração de afiliado salva para "${acc.fullName}"!`);
                                    },
                                  })
                                }
                                className="px-4 py-1.5 bg-[#E61E4D] hover:bg-[#D70466] text-white rounded-xl text-xs font-bold cursor-pointer"
                              >
                                Salvar
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Expanded Links Section for this Profile */}
                        {isExpanded && (
                          <div
                            className={`border-t p-4 space-y-3 ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                              }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                Links de Hospedagem Criados por {acc.fullName}
                              </span>
                              <span className="text-[11px] text-emerald-500 font-semibold">
                                Sincronizado ao vivo
                              </span>
                            </div>

                            {profileHouses.length === 0 ? (
                              <div className="p-4 rounded-xl border border-dashed border-slate-700/50 text-center text-xs text-slate-500">
                                Este perfil ainda não criou nenhum link de hospedagem próprio.
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {profileHouses.map((h) => {
                                  const hLeads = leads.filter((l) => l.houseId === h.id);
                                  const hRev = hLeads
                                    .filter((l) => l.status === 'confirmada' || l.paymentStatus === 'pago')
                                    .reduce((s, l) => s + l.pricing.total, 0);
                                  return (
                                    <div
                                      key={h.id}
                                      className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                                        }`}
                                    >
                                      <div className="flex items-start gap-3">
                                        <img
                                          src={h?.images?.[0] || ASSETS.DEFAULT_HOUSE_COVER}
                                          alt={h.title}
                                          className="w-14 h-14 rounded-lg object-cover shrink-0"
                                        />
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center justify-between gap-2">
                                            <strong className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                              {h.title}
                                            </strong>
                                            <span
                                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${h.status === 'draft'
                                                  ? 'bg-amber-500/15 text-amber-500'
                                                  : 'bg-emerald-500/15 text-emerald-500'
                                                }`}
                                            >
                                              {h.status === 'draft' ? 'Pausada' : 'Ativa'}
                                            </span>
                                          </div>
                                          <div className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                                            {buildHouseLeadPath(h).split('?')[0]}
                                          </div>
                                          <div className="text-[11px] text-slate-500 dark:text-slate-300 mt-1 flex flex-wrap gap-2">
                                            <span>{h.metrics?.views || 0} views</span>
                                            <span>· {h.metrics?.bookingClicks || 0} cliques</span>
                                            <span>· {hLeads.length} leads</span>
                                            <span className="text-emerald-500 font-bold">
                                              · R$ {hRev.toLocaleString('pt-BR')}
                                            </span>
                                          </div>
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/10">
                                        <button
                                          type="button"
                                          onClick={() => copyLeadLink(h)}
                                          className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                        >
                                          <Copy className="w-3 h-3" />
                                          <span>Copiar Link</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleOpenPublic(h.id)}
                                          className="px-2.5 py-1.5 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-400 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                        >
                                          <ExternalLink className="w-3 h-3" />
                                          <span>Abrir</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateHouseStatus(h.id, h.status === 'draft' ? 'published' : 'draft')
                                          }
                                          className="px-2.5 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-500 rounded-lg text-[11px] font-bold cursor-pointer"
                                        >
                                          {h.status === 'draft' ? 'Ativar' : 'Pausar'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setEditingHouse(h)}
                                          className="px-2.5 py-1.5 bg-slate-500/15 hover:bg-slate-500/25 text-slate-300 rounded-lg text-[11px] font-bold cursor-pointer"
                                        >
                                          Editar
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmState({
                                              title: 'Excluir link do criador?',
                                              description: `O anúncio "${h.title}" será removido permanentemente.`,
                                              confirmLabel: 'Excluir',
                                              variant: 'danger',
                                              onConfirm: () => deleteHouse(h.id),
                                            })
                                          }
                                          className="px-2.5 py-1.5 bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 rounded-lg text-[11px] font-bold cursor-pointer"
                                        >
                                          Excluir
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Live Lead Trail for this Profile (Admin Supremo Monitoring) */}
                            <div className="pt-3 border-t border-slate-200/10 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
                                  Rastro Ao Vivo & Leads nos Links de {acc.fullName}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {profileLiveSessions.length} ao vivo · {profileLeads.length} lead(s)
                                </span>
                              </div>

                              {profileLiveSessions.map((sess) => {
                                const pct = Math.min(100, Math.max(25, (sess.step || 1) * 25));
                                const stepText =
                                  sess.step <= 1
                                    ? 'Etapa 1/4: Datas'
                                    : sess.step === 2
                                      ? 'Etapa 2/4: Cadastro'
                                      : sess.step === 3
                                        ? 'Etapa 3/4: Pagamento'
                                        : 'Etapa 4/4: Voucher';
                                return (
                                  <div
                                    key={sess.sessionId}
                                    className={`p-3 rounded-xl border text-xs space-y-2 ${isDark
                                        ? 'bg-emerald-500/10 border-emerald-500/30'
                                        : 'bg-emerald-50 border-emerald-200'
                                      }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <strong className="text-slate-900 dark:text-white truncate">
                                        {sess.fullName || 'Visitante Anônimo'} — {sess.houseTitle}
                                      </strong>
                                      <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold shrink-0">
                                        AO VIVO · {stepText}
                                      </span>
                                    </div>
                                    <div className="w-full h-1.5 bg-slate-800/40 rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-emerald-500 transition-all"
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-300 flex flex-wrap justify-between gap-2">
                                      <span>
                                        {sess.whatsapp || 'Sem WhatsApp'} {sess.city ? `· ${sess.city}` : ''} · {sess.checkIn} → {sess.checkOut}
                                      </span>
                                      <strong className="font-mono text-emerald-500">
                                        R$ {Number(sess.total || 0).toLocaleString('pt-BR')}
                                      </strong>
                                    </div>
                                  </div>
                                );
                              })}

                              {profileLeads.length > 0 && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                  {profileLeads.map((lb) => (
                                    <div
                                      key={lb.id}
                                      className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                                        }`}
                                    >
                                      <div className="min-w-0">
                                        <div className="font-bold text-slate-900 dark:text-white truncate">
                                          {lb.lead.fullName}
                                        </div>
                                        <div className="text-[11px] text-slate-400 truncate">
                                          {lb.houseTitle} · {lb.status.replace('_', ' ')}
                                        </div>
                                        <div className="text-[11px] font-mono text-emerald-500 font-bold">
                                          R$ {lb.pricing.total.toLocaleString('pt-BR')} ({lb.payment.method})
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => setEditingLead(lb)}
                                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                                      >
                                        Gerenciar
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {profileLiveSessions.length === 0 && profileLeads.length === 0 && (
                                <div className="text-[11px] text-slate-500">
                                  Nenhum visitante ou lead registrado nos links deste perfil ainda.
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}

                {leadAccounts.length === 0 && (
                  <div
                    className={`p-10 rounded-2xl border text-center space-y-2 ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                      }`}
                  >
                    <Shield className="w-8 h-8 text-slate-400 mx-auto" />
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      Nenhum perfil registrado ainda
                    </div>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Quando um lead se cadastrar ou solicitar acesso pelo Portal do Criador, ou quando você pré-autorizar um perfil acima, ele aparecerá aqui ao vivo.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =========================================================================
              TAB 4: FORMAS DE PAGAMENTO
          ========================================================================= */}
          {activeTab === 'payments' && <PaymentsPanel />}

          {/* =========================================================================
              TAB 5: BOT TELEGRAM
          ========================================================================= */}
          {activeTab === 'telegram' && <TelegramPanel />}

          {/* =========================================================================
              TAB 6: CONFIGURAÇÕES & BACKUP
          ========================================================================= */}
          {activeTab === 'settings' && (
            <div className="max-w-2xl mx-auto space-y-6">
              {/* Universal Site Favicon & Browser Identity Card */}
              <div
                className={`p-6 rounded-2xl border shadow-xs space-y-4 ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                  }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#E61E4D]" />
                      <span>Favicon Universal & Identidade do Navegador</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Altere o ícone da aba do navegador para todo o site. Anexe uma imagem, cole uma URL válida ou dê Ctrl+V na caixa abaixo.
                    </p>
                  </div>
                </div>

                {/* 100% Real Browser Tab Preview */}
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Preview 100% Real na Aba do Navegador
                  </div>
                  <div className="flex items-center gap-2.5 bg-slate-900 border border-slate-700/80 rounded-t-xl px-3 py-2 max-w-md">
                    {faviconDraftUrl.trim() && !faviconPreviewError ? (
                      <img
                        src={faviconDraftUrl.trim()}
                        alt="Favicon Preview"
                        onLoad={() => setFaviconPreviewError(false)}
                        onError={() => setFaviconPreviewError(true)}
                        className={`w-4 h-4 object-cover shrink-0 ${faviconShapeDraft === 'rounded' ? 'rounded-full' : 'rounded-sm'}`}
                      />
                    ) : (
                      <div className={`w-4 h-4 bg-[#E61E4D] flex items-center justify-center shrink-0 ${faviconShapeDraft === 'rounded' ? 'rounded-full' : 'rounded-sm'}`}>
                        <Home className="w-2.5 h-2.5 text-white" />
                      </div>
                    )}
                    <span className="text-xs font-semibold text-white truncate">
                      {activeHouse
                        ? activeHouse.title
                        : `${brandDraftName || 'HostSmart'} · Gestor de Hospedagens`}
                    </span>
                  </div>
                  {faviconPreviewError && (
                    <div className="text-[11px] font-semibold text-rose-400">
                      Não foi possível carregar esta imagem. Verifique a URL ou envie um arquivo válido.
                    </div>
                  )}
                </div>

                {/* Brand Name + Image URL + Shape */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                      Nome da Marca (Título)
                    </label>
                    <input
                      type="text"
                      value={brandDraftName}
                      onChange={(e) => setBrandDraftName(e.target.value)}
                      placeholder="Ex: HostSmart"
                      className={`w-full px-3 py-2 rounded-xl border text-xs outline-none focus:ring-2 focus:ring-[#E61E4D] ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                      URL da Imagem do Favicon (https://...)
                    </label>
                    <input
                      type="url"
                      value={faviconDraftUrl}
                      onChange={(e) => {
                        setFaviconDraftUrl(e.target.value);
                        setFaviconPreviewError(false);
                      }}
                      placeholder="https://site.com/favicon.png"
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none focus:ring-2 focus:ring-[#E61E4D] ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                    />
                  </div>
                </div>

                {/* Favicon Shape Selector (Redondo vs Quadrado) */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase text-slate-400">
                    Modelo / Formato do Favicon
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setFaviconShapeDraft('rounded')}
                      className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                        faviconShapeDraft === 'rounded'
                          ? 'bg-[#E61E4D]/15 border-[#E61E4D] text-white'
                          : isDark
                          ? 'bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span className="w-7 h-7 rounded-full bg-[#E61E4D] flex items-center justify-center shrink-0">
                        <Home className="w-3.5 h-3.5 text-white" />
                      </span>
                      <div>
                        <div className="text-xs font-bold">Redondo</div>
                        <div className="text-[10px] opacity-75">Circular elegante</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFaviconShapeDraft('square')}
                      className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                        faviconShapeDraft === 'square'
                          ? 'bg-[#E61E4D]/15 border-[#E61E4D] text-white'
                          : isDark
                          ? 'bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span className="w-7 h-7 rounded-lg bg-[#E61E4D] flex items-center justify-center shrink-0">
                        <Home className="w-3.5 h-3.5 text-white" />
                      </span>
                      <div>
                        <div className="text-xs font-bold">Quadrado</div>
                        <div className="text-[10px] opacity-75">Cantos levemente suaves</div>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Paste Zone + Upload Button */}
                <div
                  tabIndex={0}
                  onPaste={handleFaviconPaste}
                  className={`p-4 rounded-xl border-2 border-dashed text-center space-y-2.5 outline-none transition-colors focus:border-[#E61E4D] ${isDark ? 'border-slate-700 bg-slate-900/50' : 'border-slate-300 bg-slate-50'
                    }`}
                >
                  <div className="text-xs font-semibold text-slate-300">
                    Clique aqui e pressione <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-white font-mono text-[10px]">Ctrl+V</kbd> para colar uma imagem ou URL, ou anexe um arquivo:
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <label className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                      <UploadCloud className="w-3.5 h-3.5 text-[#E61E4D]" />
                      <span>Anexar Imagem</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/svg+xml,image/x-icon,image/webp"
                        onChange={handleFaviconFileUpload}
                        className="hidden"
                      />
                    </label>
                    {faviconDraftUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Restaurar Favicon Padrão?',
                            description: 'O ícone personalizado será removido e voltará ao padrão do sistema.',
                            confirmLabel: 'Confirmar',
                            variant: 'warning',
                            onConfirm: () => {
                              setFaviconDraftUrl('');
                              setFaviconPreviewError(false);
                              updateSiteSettings({
                                faviconUrl: '',
                                faviconShape: faviconShapeDraft,
                                brandName: brandDraftName.trim() || 'HostSmart',
                              });
                              showToast('Favicon padrão restaurado!');
                            },
                          })
                        }
                        className="px-3.5 py-2 bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 rounded-xl text-xs font-bold cursor-pointer"
                      >
                        Restaurar Padrão
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={faviconPreviewError}
                      onClick={() =>
                        setConfirmState({
                          title: 'Confirmar Alterações de Identidade?',
                          description: 'O favicon, formato e nome da marca serão aplicados e sincronizados em todo o sistema.',
                          confirmLabel: 'Confirmar',
                          variant: 'brand',
                          onConfirm: () => {
                            updateSiteSettings({
                              faviconUrl: faviconDraftUrl.trim(),
                              faviconShape: faviconShapeDraft,
                              brandName: brandDraftName.trim() || 'HostSmart',
                            });
                            showToast('Favicon universal e identidade aplicados em todo o site!');
                          },
                        })
                      }
                      className="px-4 py-2 bg-[#E61E4D] hover:bg-[#D70466] text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      Salvar Favicon Universal
                    </button>
                  </div>
                </div>
              </div>

              <div
                className={`p-6 rounded-2xl border shadow-xs space-y-4 ${isDark ? 'bg-[#131c2e] border-slate-800' : 'bg-white border-slate-200'
                  }`}
              >
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Exportar & Importar Dados
                </h2>
                <p className="text-xs text-slate-500">
                  Faça backup de todos os seus anúncios, fotos, leads e configurações em formato JSON.
                </p>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => {
                      const json = exportDatabase();
                      const blob = new Blob([json], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `hostsmart-backup-${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      showToast('Backup baixado com sucesso!');
                    }}
                    className="flex-1 py-2.5 px-4 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Baixar Backup Completo (JSON)</span>
                  </button>

                  <label
                    className={`flex-1 py-2.5 px-4 border rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${isDark
                        ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                        : 'border-slate-300 hover:bg-slate-50 text-slate-800'
                      }`}
                  >
                    <UploadCloud className="w-4 h-4 text-slate-500" />
                    <span>Restaurar Backup</span>
                    <input
                      type="file"
                      accept=".json"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = (event) => {
                          const content = event.target?.result as string;
                          if (content && importDatabase(content)) {
                            showToast('Banco de dados restaurado com sucesso!');
                          } else {
                            showToast('Arquivo JSON inválido. Verifique o arquivo selecionado.');
                          }
                        };
                        reader.readAsText(file);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Zerar Métricas & Leads para 100% Real */}
              <div className="p-6 bg-slate-900 text-white rounded-2xl border border-slate-800 space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-sm font-bold">Zerar Leads e Iniciar Métricas 100% Reais</h3>
                </div>
                <p className="text-xs text-slate-300">
                  Esta ação remove quaisquer leads de teste anteriores e zera os contadores de visualizações, faturamento e reservas (R$ 0,00 e 0 leads). Os dados passarão a contabilizar estritamente os acessos e reservas reais que entrarem no seu site.
                </p>
                <button
                  onClick={() =>
                    setConfirmState({
                      title: 'Zerar Métricas e Leads?',
                      description: 'Esta ação remove os leads e zera os contadores atuais para iniciar a contagem do zero.',
                      confirmLabel: 'Confirmar',
                      variant: 'warning',
                      onConfirm: () => {
                        clearAllLeadsAndMetrics();
                        showToast('Métricas e leads zerados! O painel agora reflete apenas dados 100% reais.');
                      },
                    })
                  }
                  className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Zerar Métricas para Iniciar Produção
                </button>
              </div>

              {/* Blindagem do Painel Admin (PIN de Acesso) */}
              <div className="p-6 bg-white dark:bg-[#131c2e] rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#E61E4D]" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Blindagem do Painel Admin (PIN de Acesso)
                    </h3>
                  </div>
                  {adminPin && (
                    <button
                      type="button"
                      onClick={() => {
                        sessionStorage.removeItem('hostsmart_admin_unlocked_v1');
                        setIsAdminLocked(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5 text-[#E61E4D]" />
                      <span>Bloquear Agora</span>
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Proteja seu painel de gerenciamento com um PIN criptografado (4 a 6 dígitos). Sistema 100% blindado sem banco de dados externo, com retenção temporária automática de até 3 dias para registros de pesquisa.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder={adminPin ? 'Alterar PIN (4-6 dígitos)' : 'Definir PIN (ex: 1234)'}
                    value={newPinDraft}
                    onChange={(e) => setNewPinDraft(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="flex-1 px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono outline-none focus:ring-2 focus:ring-[#E61E4D]"
                  />
                  <button
                    type="button"
                    disabled={newPinDraft.length < 4}
                    onClick={() =>
                      setConfirmState({
                        title: adminPin ? 'Atualizar PIN de Acesso?' : 'Ativar PIN de Acesso?',
                        description: 'O novo PIN criptografado será exigido ao abrir o painel administrativo.',
                        confirmLabel: 'Confirmar',
                        variant: 'brand',
                        onConfirm: () => {
                          localStorage.setItem('hostsmart_admin_pin_v1', encryptVaultValue(newPinDraft));
                          sessionStorage.setItem('hostsmart_admin_unlocked_v1', 'true');
                          setAdminPin(newPinDraft);
                          setNewPinDraft('');
                          showToast('PIN criptografado do Painel Admin ativado!');
                        },
                      })
                    }
                    className="px-4 py-2.5 bg-gradient-to-r from-[#E61E4D] to-[#D70466] text-white rounded-xl text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    {adminPin ? 'Atualizar PIN' : 'Ativar Blindagem'}
                  </button>
                  {adminPin && (
                    <button
                      type="button"
                      onClick={() => {
                        localStorage.removeItem('hostsmart_admin_pin_v1');
                        sessionStorage.removeItem('hostsmart_admin_unlocked_v1');
                        setAdminPin('');
                        showToast('PIN de acesso removido.');
                      }}
                      className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Remover PIN
                    </button>
                  )}
                </div>
              </div>

              <div className="p-6 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-2xl space-y-3">
                <h3 className="text-sm font-bold text-red-900 dark:text-red-300">
                  Restaurar Imóveis Padrão
                </h3>
                <p className="text-xs text-red-700 dark:text-red-400">
                  Limpa os dados locais e restaura as configurações iniciais padrão do sistema.
                </p>
                <button
                  onClick={() => {
                    setConfirmState({
                      title: 'Restaurar Configurações Padrão',
                      description: 'Isso restaurará os imóveis e configurações originais e limpará as personalizações locais. Deseja continuar?',
                      confirmLabel: 'Restaurar Padrão',
                      variant: 'danger',
                      onConfirm: () => {
                        resetToInitialData();
                        setConfirmState(null);
                        showToast('Dados restaurados para o padrão inicial!');
                      },
                    });
                  }}
                  className="py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Restaurar Padrão
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* =========================================================================
          3. TOAST NOTIFICATION
      ========================================================================= */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl bg-slate-900 text-white shadow-2xl text-xs font-semibold animate-in slide-in-from-bottom duration-200 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* House Editor Modal */}
      {editingHouse && (
        <HouseEditorModal
          house={editingHouse === 'new' ? null : editingHouse}
          isOpen={!!editingHouse}
          onClose={() => setEditingHouse(null)}
        />
      )}

      {/* Lead Editor Modal */}
      {editingLead && (
        <LeadEditorModal
          lead={editingLead}
          isOpen={!!editingLead}
          onClose={() => setEditingLead(null)}
        />
      )}

      {/* Branded Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />

      {/* Admin Shield PIN Lock Screen */}
      {isAdminLocked && adminPin && (
        <div className="fixed inset-0 z-[150] bg-[#0b0f19]/95 backdrop-blur-xl flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#131c2e] border border-slate-800 p-6 text-center shadow-2xl space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#E61E4D] to-[#FF5A5F] text-white flex items-center justify-center mx-auto shadow-lg shadow-pink-500/25">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">Painel Admin Blindado</h2>
              <p className="text-xs text-slate-400 mt-1">
                Digite seu PIN de segurança para acessar o gerenciamento.
              </p>
            </div>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              autoFocus
              placeholder="••••"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                setPinError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (pinInput === adminPin) {
                    sessionStorage.setItem('hostsmart_admin_unlocked_v1', 'true');
                    setIsAdminLocked(false);
                    setPinInput('');
                  } else {
                    setPinError('PIN incorreto. Tente novamente.');
                  }
                }
              }}
              className="w-full px-4 py-3 rounded-2xl bg-slate-900 border border-slate-700 text-center text-lg font-mono tracking-[0.4em] text-white outline-none focus:border-[#E61E4D] focus:ring-2 focus:ring-[#E61E4D]/30"
            />
            {pinError && <p className="text-xs text-red-400 font-semibold">{pinError}</p>}
            <button
              type="button"
              onClick={() => {
                if (pinInput === adminPin) {
                  sessionStorage.setItem('hostsmart_admin_unlocked_v1', 'true');
                  setIsAdminLocked(false);
                  setPinInput('');
                } else {
                  setPinError('PIN incorreto. Tente novamente.');
                }
              }}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#E61E4D] to-[#D70466] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md hover:brightness-105 cursor-pointer"
            >
              <Unlock className="w-4 h-4" />
              <span>Desbloquear Painel</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar (Instant 1-Tap Access on Phones) */}
      <nav
        className={`md:hidden fixed bottom-0 left-0 right-0 z-30 border-t px-2 py-1.5 flex items-center justify-around backdrop-blur-md ${isDark
            ? 'bg-[#0f172a]/95 border-slate-800 text-slate-400'
            : 'bg-white/95 border-slate-200 text-slate-500'
          }`}
      >
        {(
          [
            { id: 'overview', label: 'Visão', icon: LayoutDashboard },
            { id: 'houses', label: 'Casas', icon: Home },
            { id: 'leads', label: 'Leads', icon: Users, alert: inReviewCount > 0 },
            { id: 'profiles', label: 'Perfis', icon: Shield, alert: pendingCreatorsCount > 0 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-bold cursor-pointer ${active ? 'text-[#E61E4D]' : ''
                }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
              {'alert' in item && item.alert && (
                <span className="absolute top-1 right-2 w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(true)}
          className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-bold cursor-pointer"
        >
          <Menu className="w-4 h-4" />
          <span>Mais</span>
        </button>
      </nav>
    </div>
  );
};
