import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Edit,
  ExternalLink,
  Home,
  Link2,
  Lock,
  LogOut,
  Plus,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Activity,
  RefreshCw,
  User,
  Calendar,
  CreditCard,
  KeyRound,
  Send,
  UserCheck,
  ArrowRight,
  Hourglass,
  Award,
  Share2,
  Users,
  Ban,
  Percent,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { HouseListing } from '../../types';
import { ASSETS } from '../../utils/assets';
import { buildHouseLeadPath } from '../../utils/security';
import { usePageShield } from '../../utils/pageShield';
import { HouseEditorModal } from '../admin/HouseEditorModal';
import { ConfirmModal } from '../ui/ConfirmModal';
import { BrandLogo } from '../ui/BrandLogo';

export const CreatorPortal: React.FC = () => {
  const {
    houses,
    leads,
    liveLeadSessions,
    leadAccounts,
    siteSettings,
    currentLeadAccount,
    upsertLeadAccount,
    logoutLeadAccount,
    requestCreatorAccess,
    approveUserByManager,
    setActiveView,
    setSelectedHouseId,
    updateHouseStatus,
    deleteHouse,
    sendManualPixToLiveSession,
    syncNow,
  } = useApp();
  usePageShield(true);

  // Simple identification label + custom avatar/GIF + referral code
  const [displayAlias, setDisplayAlias] = useState('');
  const [avatarDraft, setAvatarDraft] = useState('');
  const [referralCodeDraft, setReferralCodeDraft] = useState<string>(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      return (p.get('ref') || p.get('aff') || sessionStorage.getItem('hospedapro_ref_code') || '')
        .trim()
        .toUpperCase();
    } catch {
      return '';
    }
  });

  // Creator workspace state
  const [editingHouse, setEditingHouse] = useState<HouseListing | null | 'new'>(null);
  const [creatorTab, setCreatorTab] = useState<'links' | 'tracking' | 'affiliates' | 'team'>('links');
  const [selectedTraceHouseId, setSelectedTraceHouseId] = useState<string>('all');
  const [isSyncing, setIsSyncing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HouseListing | null>(null);
  const [manualPixDrafts, setManualPixDrafts] = useState<Record<string, string>>({});
  const [teamConfirm, setTeamConfirm] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'brand' | 'warning';
    onConfirm: () => void;
  } | null>(null);

  // Automatic real-time cloud sync every 4s while creator is in the portal
  React.useEffect(() => {
    if (!currentLeadAccount) return;
    const timer = setInterval(() => {
      syncNow();
    }, 4000);
    return () => clearInterval(timer);
  }, [currentLeadAccount, syncNow]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const handleAvatarFileSelect = (e: React.ChangeEvent<HTMLInputElement>, updateExisting = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Selecione uma imagem ou GIF válido (PNG, JPG, WEBP ou GIF).');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      showToast('O avatar deve ter no máximo 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      if (updateExisting && currentLeadAccount) {
        upsertLeadAccount({
          id: currentLeadAccount.id,
          fullName: currentLeadAccount.fullName,
          avatarUrl: dataUrl,
          cpf: currentLeadAccount.cpf || '',
          whatsapp: currentLeadAccount.whatsapp || '',
          email: currentLeadAccount.email || '',
        });
        showToast('Avatar atualizado e sincronizado!');
      } else {
        setAvatarDraft(dataUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDirectPermissionRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const chosenName = displayAlias.trim() || `Novo Lead #${randomCode}`;
    const cleanRef = referralCodeDraft.trim().toUpperCase();
    const acc = upsertLeadAccount({
      fullName: chosenName,
      avatarUrl: avatarDraft.trim() || undefined,
      cpf: '',
      whatsapp: '',
      email: '',
      referredByCode: cleanRef || undefined,
    });
    if ((acc.creatorStatus || 'none') === 'none') {
      requestCreatorAccess(acc.id, cleanRef || undefined);
    }
    showToast('Pedido de permissão enviado!');
  };

  const copyHouseLink = (house: HouseListing) => {
    const url = `${window.location.origin}${buildHouseLeadPath(house)}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(house.id);
    showToast(`Link de "${house.title}" copiado!`);
    setTimeout(() => setCopiedId(null), 2200);
  };

  const myHouses = currentLeadAccount
    ? houses.filter((h) => h.createdByProfileId === currentLeadAccount.id)
    : [];
  const myHouseIds = new Set(myHouses.map((h) => h.id));
  const myLeads = leads.filter((l) => myHouseIds.has(l.houseId));
  const myLiveSessions = liveLeadSessions.filter((s) => myHouseIds.has(s.houseId));
  const myRevenue = myLeads
    .filter((l) => l.status === 'confirmada' || l.paymentStatus === 'pago')
    .reduce((sum, l) => sum + l.pricing.total, 0);
  const myViews = myHouses.reduce((sum, h) => sum + (h.metrics?.views || 0), 0);
  const myClicks = myHouses.reduce((sum, h) => sum + (h.metrics?.bookingClicks || 0), 0);

  const filteredLiveSessions =
    selectedTraceHouseId === 'all'
      ? myLiveSessions
      : myLiveSessions.filter((s) => s.houseId === selectedTraceHouseId);
  const filteredTraceLeads =
    selectedTraceHouseId === 'all'
      ? myLeads
      : myLeads.filter((l) => l.houseId === selectedTraceHouseId);

  const getStepLabel = (step: number) => {
    if (step <= 0) return 'Navegando no anúncio';
    if (step === 1) return 'Etapa 1/4: Datas & Hóspedes';
    if (step === 2) return 'Etapa 2/4: Cadastro & Dados';
    if (step === 3) return 'Etapa 3/4: Pagamento';
    return 'Etapa 4/4: Voucher & Confirmação';
  };

  const creatorStatus = currentLeadAccount?.creatorStatus || 'none';
  const isManager = Boolean(
    currentLeadAccount &&
      creatorStatus === 'approved' &&
      (currentLeadAccount.canApproveUsers || currentLeadAccount.creatorRole === 'manager')
  );
  const myAffiliateCode = currentLeadAccount?.affiliateCode || '';
  const myDirectRate =
    currentLeadAccount?.affiliateCommissionRate ?? siteSettings.defaultAffiliateCommissionPercent ?? 10;
  const myNetworkRate =
    currentLeadAccount?.networkCommissionRate ?? siteSettings.defaultNetworkOverridePercent ?? 5;

  const myNetworkUsers = currentLeadAccount
    ? leadAccounts.filter((a) => a.referredByProfileId === currentLeadAccount.id)
    : [];
  const myNetworkIds = new Set(myNetworkUsers.map((u) => u.id));
  const myNetworkHouseIds = new Set(
    houses.filter((h) => h.createdByProfileId && myNetworkIds.has(h.createdByProfileId)).map((h) => h.id)
  );
  const confirmedBookings = leads.filter((l) => l.status === 'confirmada' || l.paymentStatus === 'pago');
  const myDirectAffBookings = currentLeadAccount
    ? confirmedBookings.filter((l) => l.affiliateProfileId === currentLeadAccount.id)
    : [];
  const myDirectAffCommission = myDirectAffBookings.reduce(
    (sum, l) => sum + (l.affiliateCommissionAmount ?? (l.pricing.total * myDirectRate) / 100),
    0
  );
  const myNetworkRevenue = confirmedBookings
    .filter((l) => myNetworkHouseIds.has(l.houseId))
    .reduce((sum, l) => sum + l.pricing.total, 0);
  const myNetworkCommission = (myNetworkRevenue * myNetworkRate) / 100;
  const myTotalAffCommission = myDirectAffCommission + myNetworkCommission;

  const pendingApprovals = leadAccounts.filter((a) => a.creatorStatus === 'pending');
  const manageableUsers = currentLeadAccount
    ? leadAccounts.filter(
        (a) =>
          a.id !== currentLeadAccount.id &&
          !a.canApproveUsers &&
          a.creatorRole !== 'manager' &&
          (a.creatorStatus === 'pending' || a.creatorStatus === 'approved' || a.creatorStatus === 'blocked')
      )
    : [];
  const matchedSponsorPreview = referralCodeDraft.trim()
    ? leadAccounts.find(
        (a) => a.creatorStatus === 'approved' && a.affiliateCode?.toUpperCase() === referralCodeDraft.trim().toUpperCase()
      )
    : undefined;

  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="bg-[#0f172a]/90 backdrop-blur-md border-b border-slate-800 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActiveView('public_view')}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Vitrine</span>
          </button>
          <BrandLogo size="sm" showWordmark={false} />
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold text-white truncate">
              Portal do Criador de Hospedagens
            </h1>
            <p className="text-[11px] text-slate-400 truncate">
              Painel de hospedagens sincronizado em tempo real
            </p>
          </div>
        </div>

        {currentLeadAccount && (
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={isSyncing}
              onClick={async () => {
                setIsSyncing(true);
                await syncNow();
                setIsSyncing(false);
                showToast('Métricas e rastro de leads sincronizados!');
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sincronizar</span>
            </button>
            <label
              className="hidden sm:inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer hover:border-[#E61E4D]/60 transition-colors"
              title="Alterar avatar (Foto ou GIF)"
            >
              {currentLeadAccount.avatarUrl ? (
                <img
                  src={currentLeadAccount.avatarUrl}
                  alt={currentLeadAccount.fullName}
                  className="w-6 h-6 rounded-full object-cover bg-slate-900"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-[#E61E4D]/20 text-[#E61E4D] flex items-center justify-center text-[11px] font-extrabold">
                  {(currentLeadAccount.fullName || 'U').slice(0, 1).toUpperCase()}
                </span>
              )}
              <span>{currentLeadAccount.fullName}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => handleAvatarFileSelect(e, true)}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={logoutLeadAccount}
              className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sair</span>
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 sm:pb-8">
        {!currentLeadAccount ? (
          <div className="max-w-xl mx-auto bg-gradient-to-b from-[#131c2e] to-[#0f172a] border border-slate-800/90 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
            <div className="text-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#E61E4D]/25 via-rose-500/15 to-indigo-500/20 text-[#E61E4D] flex items-center justify-center mx-auto border border-[#E61E4D]/30 shadow-lg shadow-pink-500/10">
                <KeyRound className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                  Solicitar Acesso ao Painel
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-md mx-auto">
                  Ambiente protegido. Peça autorização ao Admin Supremo para gerar seus próprios links e acompanhar seus leads ao vivo.
                </p>
              </div>
            </div>

            {/* Structured 3-Step Approval Flow with Action-Matched Vector Icons */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800/90 space-y-2">
                <div className="w-8 h-8 rounded-xl bg-[#E61E4D]/15 text-[#E61E4D] flex items-center justify-center">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#E61E4D]">
                    Passo 1
                  </div>
                  <div className="text-xs font-bold text-white">Pedir Permissão</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">Envio imediato em 1 clique.</div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800/90 space-y-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                    Passo 2
                  </div>
                  <div className="text-xs font-bold text-white">Aprovação Admin</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">O Admin Supremo libera seu perfil.</div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800/90 space-y-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                  <Link2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                    Passo 3
                  </div>
                  <div className="text-xs font-bold text-white">Painel Liberado</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">Crie links e veja métricas reais.</div>
                </div>
              </div>
            </div>

            <form onSubmit={handleDirectPermissionRequest} className="space-y-4">
              {/* Avatar / Foto / GIF customizado */}
              <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row items-center gap-3.5">
                <div className="w-14 h-14 rounded-full bg-slate-800 border border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                  {avatarDraft.trim() ? (
                    <img
                      src={avatarDraft.trim()}
                      alt="Preview do Avatar"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-6 h-6 text-slate-500" />
                  )}
                </div>
                <div className="flex-1 w-full space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                      Avatar (Foto ou GIF opcional)
                    </span>
                    <label className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-white cursor-pointer">
                      <span>Enviar Foto / GIF</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={(e) => handleAvatarFileSelect(e, false)}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <input
                    type="url"
                    value={avatarDraft.startsWith('data:') ? '' : avatarDraft}
                    onChange={(e) => setAvatarDraft(e.target.value)}
                    placeholder="Ou cole a URL de uma foto / GIF..."
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-[11px] text-white placeholder:text-slate-500 outline-none focus:border-[#E61E4D]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Como deseja ser identificado? (opcional)
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={displayAlias}
                    onChange={(e) => setDisplayAlias(e.target.value.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ0-9\s'-]/g, ''))}
                    placeholder="Ex: João Silva (ou deixe em branco)"
                    className="w-full pl-10 pr-4 py-3 bg-slate-900/90 border border-slate-700/80 rounded-xl text-xs text-white placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-[#E61E4D] focus:border-transparent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Código de Convite / Afiliado (opcional)
                </label>
                <div className="relative">
                  <Share2 className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={referralCodeDraft}
                    onChange={(e) =>
                      setReferralCodeDraft(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))
                    }
                    placeholder="Ex: JOAO-7K9M (se foi convidado por alguém)"
                    className="w-full pl-10 pr-4 py-3 bg-slate-900/90 border border-slate-700/80 rounded-xl text-xs font-mono text-white placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-[#E61E4D] focus:border-transparent"
                  />
                </div>
                {matchedSponsorPreview && (
                  <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 text-[11px] font-bold">
                    <Check className="w-3.5 h-3.5" />
                    <span>Indicado por {matchedSponsorPreview.fullName}</span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-3.5 bg-gradient-to-r from-[#E61E4D] to-[#D70466] hover:brightness-105 active:scale-98 text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-pink-500/20 transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Pedir Permissão ao Admin Supremo</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        ) : creatorStatus !== 'approved' ? (
          <div className="max-w-lg mx-auto bg-[#131c2e] border border-slate-800 rounded-3xl p-7 text-center space-y-4 shadow-2xl">
            {creatorStatus === 'blocked' ? (
              <>
                <div className="w-14 h-14 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center mx-auto">
                  <ShieldAlert className="w-7 h-7" />
                </div>
                <h2 className="text-lg font-extrabold text-white">Acesso Bloqueado pelo Admin Supremo</h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Sua conta está bloqueada para criação de links de hospedagem no momento. Caso acredite que seja um engano, entre em contato com o administrador.
                </p>
              </>
            ) : creatorStatus === 'pending' ? (
              <>
                <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto border border-amber-500/25">
                  <Hourglass className="w-7 h-7" />
                </div>
                <h2 className="text-lg font-extrabold text-white">Aguardando Decisão do Admin Supremo</h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Olá, <strong className="text-white">{currentLeadAccount.fullName}</strong>! Sua solicitação foi enviada ao Admin Supremo. Assim que ele aprovar seu perfil no painel admin, seu acesso para criar links e ver métricas será liberado automaticamente.
                </p>
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={async () => {
                    setIsSyncing(true);
                    await syncNow();
                    setIsSyncing(false);
                    showToast('Status verificado junto ao Admin Supremo!');
                  }}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSyncing ? 'Verificando...' : 'Verificar Decisão Agora'}</span>
                </button>
              </>
            ) : (
              <>
                <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center mx-auto">
                  <Shield className="w-7 h-7" />
                </div>
                <h2 className="text-lg font-extrabold text-white">Permissão Necessária</h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Para manter a plataforma blindada, apenas perfis autorizados pelo Admin Supremo podem criar links próprios de hospedagem.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    requestCreatorAccess(currentLeadAccount.id);
                    showToast('Solicitação enviada ao Admin Supremo!');
                  }}
                  className="px-5 py-3 bg-[#E61E4D] hover:bg-[#D70466] text-white rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Solicitar Permissão ao Admin Supremo</span>
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Approved Creator Header */}
            <div className="p-5 bg-[#131c2e] border border-slate-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[11px] font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Perfil Autorizado</span>
                  </div>
                  {isManager && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 text-[11px] font-bold">
                      <Award className="w-3.5 h-3.5" />
                      <span>Cargo: Gestor (Aprova Usuários)</span>
                    </div>
                  )}
                  {myAffiliateCode && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(myAffiliateCode);
                        showToast(`Código ${myAffiliateCode} copiado!`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-500/15 text-purple-300 text-[11px] font-bold font-mono cursor-pointer hover:bg-purple-500/25"
                    >
                      <Share2 className="w-3 h-3" />
                      <span>Cód: {myAffiliateCode}</span>
                    </button>
                  )}
                </div>
                <h2 className="text-lg font-extrabold text-white">
                  Meus Links de Hospedagem ({myHouses.length})
                </h2>
                <p className="text-xs text-slate-400">
                  Crie suas próprias páginas de hospedagem, configure o tipo de cobrança (integral ou taxa online) e compartilhe seus links assinados.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setEditingHouse('new')}
                className="px-4 py-2.5 bg-[#E61E4D] hover:bg-[#D70466] text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Criar Novo Link de Hospedagem</span>
              </button>
            </div>

            {/* Creator Live KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 bg-[#131c2e] border border-slate-800 rounded-2xl">
                <div className="text-[11px] font-bold uppercase text-slate-400">Links Ativos</div>
                <div className="text-2xl font-extrabold text-white mt-1">
                  {myHouses.filter((h) => h.status !== 'draft').length}
                </div>
              </div>
              <div className="p-4 bg-[#131c2e] border border-slate-800 rounded-2xl">
                <div className="text-[11px] font-bold uppercase text-slate-400">Visualizações / Cliques</div>
                <div className="text-2xl font-extrabold text-white mt-1">
                  {myViews} <span className="text-xs font-semibold text-slate-400">/ {myClicks}</span>
                </div>
              </div>
              <div className="p-4 bg-[#131c2e] border border-slate-800 rounded-2xl">
                <div className="text-[11px] font-bold uppercase text-slate-400">Reservas Recebidas</div>
                <div className="text-2xl font-extrabold text-indigo-400 mt-1">{myLeads.length}</div>
              </div>
              <div className="p-4 bg-[#131c2e] border border-slate-800 rounded-2xl">
                <div className="text-[11px] font-bold uppercase text-slate-400">Faturamento Confirmado</div>
                <div className="text-2xl font-extrabold text-emerald-400 mt-1 font-mono">
                  R$ {myRevenue.toLocaleString('pt-BR')}
                </div>
              </div>
            </div>

            {/* Creator Sub-Navigation: My Links vs Live Lead Tracking */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCreatorTab('links')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  creatorTab === 'links'
                    ? 'bg-[#E61E4D] text-white shadow-sm'
                    : 'bg-[#131c2e] border border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Link2 className="w-4 h-4" />
                <span>Meus Links & Métricas ({myHouses.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setCreatorTab('tracking')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  creatorTab === 'tracking'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-[#131c2e] border border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Activity className="w-4 h-4" />
                <span>Rastro dos Leads Ao Vivo</span>
                {(myLiveSessions.length > 0 || myLeads.length > 0) && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-extrabold">
                    {myLiveSessions.length > 0 ? `${myLiveSessions.length} ao vivo` : myLeads.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setCreatorTab('affiliates')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  creatorTab === 'affiliates'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'bg-[#131c2e] border border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Share2 className="w-4 h-4" />
                <span>Afiliados & Rede</span>
                {myNetworkUsers.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-purple-400/20 text-purple-200 text-[10px] font-extrabold">
                    {myNetworkUsers.length}
                  </span>
                )}
              </button>

              {isManager && (
                <button
                  type="button"
                  onClick={() => setCreatorTab('team')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    creatorTab === 'team'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-[#131c2e] border border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>Aprovar Usuários</span>
                  {pendingApprovals.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-extrabold">
                      {pendingApprovals.length}
                    </span>
                  )}
                </button>
              )}
            </div>

            {creatorTab === 'links' ? (
              <>
            {/* Creator Houses Grid */}
            {myHouses.length === 0 ? (
              <div className="p-12 bg-[#131c2e] border border-dashed border-slate-700 rounded-3xl text-center space-y-3">
                <Home className="w-10 h-10 text-slate-500 mx-auto" />
                <h3 className="text-sm font-bold text-white">Você ainda não criou nenhum link</h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Clique em "Criar Novo Link de Hospedagem" acima para publicar seu primeiro imóvel com link exclusivo e checkout inteligente.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myHouses.map((h) => {
                  const hLeads = leads.filter((l) => l.houseId === h.id);
                  return (
                    <div
                      key={h.id}
                      className="p-4 bg-[#131c2e] border border-slate-800 rounded-2xl flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5">
                        <img
                          src={h?.images?.[0] || ASSETS.DEFAULT_HOUSE_COVER}
                          alt={h.title}
                          className="w-20 h-20 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-white truncate">{h.title}</h3>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                h.status === 'draft'
                                  ? 'bg-amber-500/15 text-amber-400'
                                  : 'bg-emerald-500/15 text-emerald-400'
                              }`}
                            >
                              {h.status === 'draft' ? 'Pausado' : 'Ativo'}
                            </span>
                          </div>
                          <div className="text-xs text-slate-400 truncate">{h.subtitle}</div>
                          <div className="text-[11px] font-mono text-indigo-400 truncate">
                            {buildHouseLeadPath(h).split('?')[0]}
                          </div>
                          <div className="text-[11px] text-slate-400 flex flex-wrap gap-2 pt-0.5">
                            <span>R$ {h.pricing.pricePerNight.toLocaleString('pt-BR')}/noite</span>
                            <span>· {h.metrics?.views || 0} views</span>
                            <span>· {h.metrics?.bookingClicks || 0} cliques</span>
                            <span>· {hLeads.length} lead(s)</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800">
                        <button
                          type="button"
                          data-allow-copy="true"
                          onClick={() => copyHouseLink(h)}
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedId === h.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Link2 className="w-3.5 h-3.5 text-[#E61E4D]" />
                          )}
                          <span>{copiedId === h.id ? 'Copiado!' : 'Copiar Link'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedHouseId(h.id);
                            setActiveView('public_view');
                          }}
                          className="px-3 py-1.5 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-400 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Visualizar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => updateHouseStatus(h.id, h.status === 'draft' ? 'published' : 'draft')}
                          className="px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 rounded-xl text-xs font-bold cursor-pointer"
                        >
                          {h.status === 'draft' ? 'Ativar' : 'Pausar'}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTraceHouseId(h.id);
                            setCreatorTab('tracking');
                          }}
                          className="px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Activity className="w-3.5 h-3.5" />
                          <span>Rastro ({hLeads.length})</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setEditingHouse(h)}
                          className="px-3 py-1.5 bg-slate-700/60 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(h)}
                          className="p-1.5 bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 rounded-xl cursor-pointer ml-auto"
                          title="Excluir Link"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
              </>
            ) : creatorTab === 'tracking' ? (
              <div className="space-y-5">
                {/* Filter by Link */}
                <div className="p-4 bg-[#131c2e] border border-slate-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Activity className="w-4 h-4 text-emerald-400" />
                      Rastro Completo & Etapas em Tempo Real
                    </h3>
                    <p className="text-xs text-slate-400">
                      Acompanhe cada visitante que abriu seu link, em qual etapa do funil ele está e o histórico de reservas.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedTraceHouseId('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                        selectedTraceHouseId === 'all'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-900 border border-slate-700 text-slate-300'
                      }`}
                    >
                      Todos os Links
                    </button>
                    {myHouses.map((mh) => (
                      <button
                        key={mh.id}
                        type="button"
                        onClick={() => setSelectedTraceHouseId(mh.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold truncate max-w-[160px] cursor-pointer ${
                          selectedTraceHouseId === mh.id
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-900 border border-slate-700 text-slate-300'
                        }`}
                      >
                        {mh.title}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Active Visitors */}
                <div className="p-5 bg-[#131c2e] border border-slate-800 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      Visitantes Preenchendo Agora ({filteredLiveSessions.length})
                    </h4>
                    <span className="text-[11px] text-slate-400">Atualizado ao vivo</span>
                  </div>

                  {filteredLiveSessions.length === 0 ? (
                    <div className="p-5 rounded-xl border border-dashed border-slate-800 text-center text-xs text-slate-500">
                      Nenhum visitante preenchendo o checkout neste momento. Assim que alguém abrir seu link e iniciar uma reserva, aparecerá aqui ao vivo.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {filteredLiveSessions.map((sess) => {
                        const pct = sess.step <= 0 ? 15 : Math.min(100, Math.max(25, sess.step * 25));
                        const badgeClass =
                          sess.status === 'pix_gerado'
                            ? 'bg-amber-500/15 text-amber-400'
                            : sess.status === 'concluido'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : sess.status === 'navegando'
                            ? 'bg-sky-500/15 text-sky-400'
                            : 'bg-[#E61E4D]/15 text-[#E61E4D]';
                        return (
                          <div
                            key={sess.sessionId}
                            className="p-4 rounded-xl bg-slate-900/90 border border-emerald-500/30 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                                <User className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                <span>{sess.fullName || 'Visitante Anônimo'}</span>
                              </strong>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${badgeClass}`}>
                                {getStepLabel(sess.step)}
                              </span>
                            </div>

                            {sess.currentAction && (
                              <div className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
                                <span className="truncate">{sess.currentAction}</span>
                              </div>
                            )}

                            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-[#E61E4D] via-[#FF385C] to-[#D70466] transition-all duration-300"
                                style={{ width: `${pct}%` }}
                              />
                            </div>

                            <div className="text-[11px] text-slate-400 space-y-1">
                              <div className="text-slate-300 font-semibold truncate">{sess.houseTitle}</div>
                              <div className="flex flex-wrap gap-x-3 gap-y-1">
                                {sess.whatsapp && <span className="font-mono">{sess.whatsapp}</span>}
                                {sess.email && <span>{sess.email}</span>}
                                {sess.city && (
                                  <span>
                                    {sess.city}
                                    {sess.state ? `/${sess.state}` : ''}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center justify-between pt-1 text-[11px]">
                                <span className="flex items-center gap-1 text-slate-400">
                                  <Calendar className="w-3 h-3" />
                                  {sess.checkIn} → {sess.checkOut} ({sess.guests} hósp.)
                                </span>
                                <span className="font-mono font-bold text-emerald-400">
                                  R$ {Number(sess.total || 0).toLocaleString('pt-BR')}
                                </span>
                              </div>
                            </div>

                            {sess.status === 'aguardando_pix_manual' && (
                              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-2">
                                <div className="text-[11px] font-bold text-amber-300">
                                  Nenhuma API respondeu · Envie um PIX Copia e Cola para este lead:
                                </div>
                                <div className="flex gap-1.5">
                                  <input
                                    type="text"
                                    value={manualPixDrafts[sess.sessionId] || ''}
                                    onChange={(e) =>
                                      setManualPixDrafts((p) => ({ ...p, [sess.sessionId]: e.target.value }))
                                    }
                                    placeholder="Cole o PIX Copia e Cola aqui..."
                                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-[11px] font-mono text-white outline-none focus:border-amber-400"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const code = (manualPixDrafts[sess.sessionId] || '').trim();
                                      if (code.length < 10) {
                                        showToast('Cole um código PIX Copia e Cola válido.');
                                        return;
                                      }
                                      sendManualPixToLiveSession(
                                        sess.sessionId,
                                        code,
                                        currentLeadAccount?.fullName || 'Criador'
                                      );
                                      setManualPixDrafts((p) => ({ ...p, [sess.sessionId]: '' }));
                                      showToast('PIX enviado para o lead ao vivo!');
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold shrink-0 cursor-pointer"
                                  >
                                    Enviar PIX
                                  </button>
                                </div>
                              </div>
                            )}

                            {sess.status === 'pix_manual_enviado' && (
                              <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">
                                PIX Copia e Cola enviado ao lead · Aguardando confirmação
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Registered Leads Trail */}
                <div className="p-5 bg-[#131c2e] border border-slate-800 rounded-2xl space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-indigo-400" />
                    Histórico de Leads & Etapas Alcançadas ({filteredTraceLeads.length})
                  </h4>

                  {filteredTraceLeads.length === 0 ? (
                    <div className="p-5 rounded-xl border border-dashed border-slate-800 text-center text-xs text-slate-500">
                      Nenhum lead registrou reserva nos seus links ainda.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredTraceLeads.map((lb) => {
                        const stageIndex =
                          lb.status === 'confirmada' || lb.status === 'concluida'
                            ? 4
                            : lb.status === 'em_analise'
                            ? 3
                            : lb.status === 'aguardando_pagamento'
                            ? 2
                            : 1;
                        return (
                          <div
                            key={lb.id}
                            className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-3"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <strong className="text-xs font-bold text-white">{lb.lead.fullName}</strong>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      lb.status === 'confirmada'
                                        ? 'bg-emerald-500/15 text-emerald-400'
                                        : lb.status === 'em_analise'
                                        ? 'bg-sky-500/15 text-sky-400'
                                        : lb.status === 'cancelada'
                                        ? 'bg-rose-500/15 text-rose-400'
                                        : 'bg-amber-500/15 text-amber-400'
                                    }`}
                                  >
                                    {lb.status.replace('_', ' ').toUpperCase()}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                  {lb.houseTitle} · {lb.dates.checkIn} → {lb.dates.checkOut} · {lb.lead.whatsapp}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="text-sm font-extrabold font-mono text-emerald-400">
                                  R$ {lb.pricing.total.toLocaleString('pt-BR')}
                                </div>
                                <div className="text-[10px] text-slate-400 uppercase">{lb.payment.method}</div>
                              </div>
                            </div>

                            {/* 4-Step Funnel Trail */}
                            <div className="grid grid-cols-4 gap-1.5 text-[10px] font-bold">
                              {['1. Datas', '2. Cadastro', '3. Pagamento', '4. Confirmado'].map((stepName, idx) => {
                                const reached = stageIndex >= idx + 1;
                                return (
                                  <div
                                    key={stepName}
                                    className={`py-1.5 px-2 rounded-lg text-center border ${
                                      reached
                                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                                        : 'bg-slate-950 border-slate-800 text-slate-600'
                                    }`}
                                  >
                                    {stepName}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : creatorTab === 'affiliates' ? (
              <div className="space-y-5">
                {/* Affiliate Invite & Commission Banner */}
                <div className="p-5 bg-[#131c2e] border border-slate-800 rounded-2xl space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                        <Share2 className="w-4 h-4 text-purple-400" />
                        Seu Sistema de Afiliados & Rede Inteligente
                      </h3>
                      <p className="text-xs text-slate-400">
                        Convide novos criadores para sua rede ou divulgue qualquer imóvel com seu código{' '}
                        <strong className="text-purple-300 font-mono">{myAffiliateCode || 'GERANDO...'}</strong> e ganhe{' '}
                        <strong className="text-emerald-400">{myDirectRate}%</strong> por reserva indicada e{' '}
                        <strong className="text-indigo-400">{myNetworkRate}%</strong> de bônus sobre os imóveis da sua rede.
                      </p>
                    </div>
                    {myAffiliateCode && (
                      <button
                        type="button"
                        data-allow-copy="true"
                        onClick={() => {
                          const inviteUrl = `${window.location.origin}/?portal=criador&ref=${encodeURIComponent(myAffiliateCode)}`;
                          navigator.clipboard?.writeText(inviteUrl);
                          setCopiedId('aff-invite');
                          showToast('Link de convite de afiliado copiado!');
                          setTimeout(() => setCopiedId(null), 2200);
                        }}
                        className="px-4 py-2.5 bg-gradient-to-r from-[#E61E4D] to-[#D70466] hover:brightness-105 text-white rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer"
                      >
                        {copiedId === 'aff-invite' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        <span>{copiedId === 'aff-invite' ? 'Link Copiado!' : 'Copiar Link de Convite'}</span>
                      </button>
                    )}
                  </div>

                  {/* Affiliate KPIs */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
                    <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Indicados na Rede</div>
                      <div className="text-xl font-extrabold text-purple-400 mt-0.5">{myNetworkUsers.length}</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Reservas Indicadas</div>
                      <div className="text-xl font-extrabold text-sky-400 mt-0.5">{myDirectAffBookings.length}</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Volume da Rede</div>
                      <div className="text-xl font-extrabold text-white font-mono mt-0.5">
                        R$ {myNetworkRevenue.toLocaleString('pt-BR')}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Comissão Acumulada</div>
                      <div className="text-xl font-extrabold text-emerald-400 font-mono mt-0.5">
                        R$ {Math.round(myTotalAffCommission).toLocaleString('pt-BR')}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Promote Any Published House as Affiliate */}
                <div className="p-5 bg-[#131c2e] border border-slate-800 rounded-2xl space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <Percent className="w-4 h-4 text-[#E61E4D]" />
                    Links de Divulgação para Reservas ({myDirectRate}% comissão)
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {houses
                      .filter((h) => h.status !== 'draft')
                      .map((h) => {
                        const basePath = buildHouseLeadPath(h);
                        const sep = basePath.includes('?') ? '&' : '?';
                        const affUrl = `${window.location.origin}${basePath}${sep}aff=${encodeURIComponent(myAffiliateCode)}`;
                        return (
                          <div
                            key={h.id}
                            className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={h.images?.[0] || ASSETS.DEFAULT_HOUSE_COVER}
                                alt={h.title}
                                className="w-12 h-12 rounded-lg object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">{h.title}</div>
                                <div className="text-[11px] text-slate-400">
                                  R$ {h.pricing.pricePerNight.toLocaleString('pt-BR')}/noite ·{' '}
                                  <span className="text-emerald-400 font-semibold">
                                    ~R$ {Math.round((h.pricing.pricePerNight * myDirectRate) / 100)}/noite
                                  </span>
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              data-allow-copy="true"
                              onClick={() => {
                                navigator.clipboard?.writeText(affUrl);
                                setCopiedId(`aff-house-${h.id}`);
                                showToast(`Link de afiliado de "${h.title}" copiado!`);
                                setTimeout(() => setCopiedId(null), 2000);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center gap-1.5 shrink-0 cursor-pointer"
                            >
                              {copiedId === `aff-house-${h.id}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-[#E61E4D]" />
                              )}
                              <span>{copiedId === `aff-house-${h.id}` ? 'Copiado' : 'Copiar'}</span>
                            </button>
                          </div>
                        );
                      })}
                  </div>
                </div>

                {/* Network Downline List */}
                <div className="p-5 bg-[#131c2e] border border-slate-800 rounded-2xl space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <Users className="w-4 h-4 text-purple-400" />
                    Minha Rede de Criadores Indicados ({myNetworkUsers.length})
                  </h4>
                  {myNetworkUsers.length === 0 ? (
                    <div className="p-6 rounded-xl border border-dashed border-slate-800 text-center text-xs text-slate-500">
                      Nenhum criador entrou pelo seu link de convite ainda. Compartilhe seu link acima para montar sua equipe!
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {myNetworkUsers.map((u) => {
                        const uHouses = houses.filter((h) => h.createdByProfileId === u.id);
                        const uHouseIds = new Set(uHouses.map((h) => h.id));
                        const uRev = confirmedBookings
                          .filter((l) => uHouseIds.has(l.houseId))
                          .reduce((s, l) => s + l.pricing.total, 0);
                        return (
                          <div
                            key={u.id}
                            className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-3">
                              {u.avatarUrl ? (
                                <img
                                  src={u.avatarUrl}
                                  alt={u.fullName}
                                  className="w-8 h-8 rounded-full object-cover border border-slate-700"
                                />
                              ) : (
                                <span className="w-8 h-8 rounded-full bg-purple-500/20 text-purple-300 flex items-center justify-center text-xs font-bold">
                                  {(u.fullName || 'U').slice(0, 1).toUpperCase()}
                                </span>
                              )}
                              <div>
                                <div className="text-xs font-bold text-white flex items-center gap-2">
                                  <span>{u.fullName}</span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                      u.creatorStatus === 'approved'
                                        ? 'bg-emerald-500/15 text-emerald-400'
                                        : u.creatorStatus === 'pending'
                                        ? 'bg-amber-500/15 text-amber-400'
                                        : 'bg-rose-500/15 text-rose-400'
                                    }`}
                                  >
                                    {u.creatorStatus === 'approved'
                                      ? 'Ativo'
                                      : u.creatorStatus === 'pending'
                                      ? 'Pendente'
                                      : 'Bloqueado'}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {uHouses.length} link(s) · Faturamento: R$ {uRev.toLocaleString('pt-BR')}
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-[10px] uppercase font-bold text-slate-400">Seu Bônus ({myNetworkRate}%)</div>
                              <div className="text-sm font-extrabold font-mono text-emerald-400">
                                R$ {Math.round((uRev * myNetworkRate) / 100).toLocaleString('pt-BR')}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : creatorTab === 'team' && isManager ? (
              <div className="space-y-4">
                <div className="p-5 bg-[#131c2e] border border-slate-800 rounded-2xl space-y-2">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-indigo-400" />
                    <h3 className="text-base font-extrabold text-white">
                      Gestão de Acessos & Aprovação de Usuários
                    </h3>
                  </div>
                  <p className="text-xs text-slate-400">
                    Você possui o cargo de <strong className="text-indigo-300">Gestor</strong> autorizado pelo Admin Supremo. Aprove ou bloqueie pedidos de acesso em tempo real — todas as decisões sincronizam automaticamente com o Painel Admin.
                  </p>
                </div>

                {manageableUsers.length === 0 ? (
                  <div className="p-8 bg-[#131c2e] border border-dashed border-slate-800 rounded-2xl text-center text-xs text-slate-500">
                    Nenhum usuário aguardando aprovação ou gerenciável no momento.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {manageableUsers
                      .sort((a, b) => (a.creatorStatus === 'pending' ? -1 : b.creatorStatus === 'pending' ? 1 : 0))
                      .map((u) => {
                        const uStatus = u.creatorStatus || 'none';
                        return (
                          <div
                            key={u.id}
                            className="p-4 bg-[#131c2e] border border-slate-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {u.avatarUrl ? (
                                <img
                                  src={u.avatarUrl}
                                  alt={u.fullName}
                                  className="w-10 h-10 rounded-full object-cover border border-slate-700 shrink-0"
                                />
                              ) : (
                                <span className="w-10 h-10 rounded-full bg-[#E61E4D]/15 text-[#E61E4D] flex items-center justify-center text-sm font-extrabold shrink-0">
                                  {(u.fullName || 'U').slice(0, 1).toUpperCase()}
                                </span>
                              )}
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <strong className="text-sm font-bold text-white truncate">{u.fullName}</strong>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                      uStatus === 'approved'
                                        ? 'bg-emerald-500/15 text-emerald-400'
                                        : uStatus === 'pending'
                                        ? 'bg-amber-500/15 text-amber-400'
                                        : 'bg-rose-500/15 text-rose-400'
                                    }`}
                                  >
                                    {uStatus === 'approved'
                                      ? 'Aprovado'
                                      : uStatus === 'pending'
                                      ? 'Solicitou Acesso'
                                      : 'Bloqueado'}
                                  </span>
                                  {u.referredByProfileId === currentLeadAccount?.id && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-300">
                                      Seu Indicado
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                  Entrou em {new Date(u.creatorRequestedAt || u.createdAt).toLocaleDateString('pt-BR')}
                                  {u.approvedByName ? ` · Aprovado por ${u.approvedByName}` : ''}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {uStatus !== 'approved' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setTeamConfirm({
                                      title: 'Aprovar usuário para criar links?',
                                      description: `"${u.fullName}" receberá permissão para criar links de hospedagem e um código próprio de afiliado.`,
                                      confirmLabel: 'Aprovar Usuário',
                                      variant: 'brand',
                                      onConfirm: () => {
                                        if (!currentLeadAccount) return;
                                        const res = approveUserByManager(currentLeadAccount.id, u.id, 'approved');
                                        setTeamConfirm(null);
                                        showToast(res.message);
                                      },
                                    })
                                  }
                                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>Aceitar Usuário</span>
                                </button>
                              )}

                              {uStatus !== 'blocked' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setTeamConfirm({
                                      title: 'Bloquear acesso deste usuário?',
                                      description: `"${u.fullName}" não poderá acessar o Portal do Criador até ser liberado novamente.`,
                                      confirmLabel: 'Bloquear',
                                      variant: 'warning',
                                      onConfirm: () => {
                                        if (!currentLeadAccount) return;
                                        const res = approveUserByManager(currentLeadAccount.id, u.id, 'blocked');
                                        setTeamConfirm(null);
                                        showToast(res.message);
                                      },
                                    })
                                  }
                                  className="px-3 py-2 bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                  <span>Bloquear</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}
      </main>

      {/* House Editor Modal scoped to current approved creator */}
      {editingHouse !== null && currentLeadAccount && (
        <HouseEditorModal
          isOpen={true}
          house={editingHouse === 'new' ? null : editingHouse}
          creatorProfile={{ id: currentLeadAccount.id, name: currentLeadAccount.fullName }}
          onClose={() => setEditingHouse(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          isOpen={true}
          title="Excluir seu link de hospedagem?"
          description={`O anúncio "${deleteTarget.title}" será removido permanentemente.`}
          confirmLabel="Excluir"
          variant="danger"
          onConfirm={() => {
            deleteHouse(deleteTarget.id);
            setDeleteTarget(null);
            showToast('Link removido com sucesso.');
          }}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {teamConfirm && (
        <ConfirmModal
          isOpen={true}
          title={teamConfirm.title}
          description={teamConfirm.description}
          confirmLabel={teamConfirm.confirmLabel}
          variant={teamConfirm.variant}
          onConfirm={teamConfirm.onConfirm}
          onCancel={() => setTeamConfirm(null)}
        />
      )}

      {toast && (
        <div className="fixed bottom-20 sm:bottom-5 right-5 z-50 px-4 py-2.5 bg-slate-900 border border-slate-700 text-white text-xs font-bold rounded-xl shadow-2xl flex items-center gap-2">
          <Copy className="w-3.5 h-3.5 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar for Approved Creators */}
      {currentLeadAccount && creatorStatus === 'approved' && (
        <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0f172a]/95 backdrop-blur-md border-t border-slate-800 px-3 py-2 flex items-center justify-around">
          <button
            type="button"
            onClick={() => setCreatorTab('links')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-bold cursor-pointer ${
              creatorTab === 'links' ? 'text-[#E61E4D]' : 'text-slate-400'
            }`}
          >
            <Link2 className="w-4 h-4" />
            <span>Meus Links</span>
          </button>
          <button
            type="button"
            onClick={() => setCreatorTab('tracking')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-bold cursor-pointer relative ${
              creatorTab === 'tracking' ? 'text-indigo-400' : 'text-slate-400'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Rastro</span>
            {myLiveSessions.length > 0 && (
              <span className="absolute top-0.5 right-1 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setCreatorTab('affiliates')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-bold cursor-pointer ${
              creatorTab === 'affiliates' ? 'text-purple-400' : 'text-slate-400'
            }`}
          >
            <Share2 className="w-4 h-4" />
            <span>Afiliados</span>
          </button>
          {isManager && (
            <button
              type="button"
              onClick={() => setCreatorTab('team')}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-bold cursor-pointer relative ${
                creatorTab === 'team' ? 'text-emerald-400' : 'text-slate-400'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Equipe</span>
              {pendingApprovals.length > 0 && (
                <span className="absolute -top-0.5 right-1 w-4 h-4 rounded-full bg-amber-500 text-slate-950 text-[9px] font-extrabold flex items-center justify-center">
                  {pendingApprovals.length}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setEditingHouse('new')}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E61E4D] text-white text-xs font-bold shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Link</span>
          </button>
        </nav>
      )}
    </div>
  );
};
