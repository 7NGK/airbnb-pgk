import React, { useState, useEffect, useRef } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { HousePublicView } from './components/public/HousePublicView';
import { HouseReviewsView } from './components/public/HouseReviewsView';
import { BookingFlowModal } from './components/public/BookingFlowModal';
import { CreatorPortal } from './components/public/CreatorPortal';
import { IPhoneDeviceFrame } from './components/preview/IPhoneDeviceFrame';
import { CustomSelect } from './components/ui/CustomSelect';
import { getHouseRoomCode, verifyHouseAccessKey } from './utils/security';
import { ArrowLeft, LayoutDashboard, Smartphone, ExternalLink, MessageSquare, ShieldAlert } from 'lucide-react';

function AppContent() {
  const {
    houses,
    selectedHouseId,
    setSelectedHouseId,
    activeView,
    setActiveView,
    siteSettings,
    cloudSyncStatus,
  } = useApp();

  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [selectedBookingDates, setSelectedBookingDates] = useState<{ checkIn: string; checkOut: string } | null>(null);
  const [showingReviews, setShowingReviews] = useState(false);
  const [isDirectLead, setIsDirectLead] = useState(false);
  const [blockedSlugMessage, setBlockedSlugMessage] = useState<string | null>(null);
  const hasSyncedInitialUrl = useRef(false);

  // Active selected house (null when no house has been created yet)
  const selectedHouse = houses.find((h) => h.id === selectedHouseId) || houses[0] || null;

  useEffect(() => {
    setSelectedBookingDates(null);
  }, [selectedHouse?.id]);

  // Intelligent Synchronized Browser Page Title per View & Created House
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const brand = siteSettings.brandName?.trim() || 'HostSmart';
    let nextTitle = `${brand} · Gestor de Hospedagens & Reservas`;

    if (activeView === 'admin_dashboard') {
      nextTitle = `Admin Supremo · ${brand}`;
    } else if (activeView === 'creator_portal') {
      nextTitle = `Portal do Criador · ${brand}`;
    } else if (activeView === 'public_view' || activeView === 'device_preview' || activeView === 'reviews_view') {
      if (blockedSlugMessage) {
        nextTitle = `Página Protegida · ${brand}`;
      } else if (selectedHouse) {
        if (showingReviews || activeView === 'reviews_view') {
          nextTitle = `${selectedHouse.title} · Avaliações`;
        } else {
          nextTitle = selectedHouse.title;
        }
      }
    }

    document.title = nextTitle;
    const ogTitle = document.querySelector("meta[property='og:title']");
    if (ogTitle) ogTitle.setAttribute('content', nextTitle);
  }, [activeView, showingReviews, blockedSlugMessage, selectedHouse, siteSettings.brandName]);

  // Sync URL path (/rooms/<code_or_slug> or /casa/<slug>) and query params once houses are available
  useEffect(() => {
    if (hasSyncedInitialUrl.current) return;

    const params = new URLSearchParams(window.location.search);
    const refParam = (params.get('ref') || params.get('aff') || '').trim().toUpperCase();
    if (refParam) {
      try {
        sessionStorage.setItem('hospedapro_ref_code', refParam);
      } catch {
        // ignore
      }
    }
    const pathMatch = window.location.pathname.match(/^\/(?:rooms|casa)\/([^/]+)\/?$/);
    const routeParam = pathMatch
      ? decodeURIComponent(pathMatch[1])
      : params.get('room') || params.get('casa');
    const keyParam = params.get('k');
    const viewParam = params.get('view');
    const portalParam = params.get('portal');
    const tabParam = params.get('tab');
    const adminParam = params.get('admin');

    if (portalParam === 'criador' || viewParam === 'creator_portal') {
      hasSyncedInitialUrl.current = true;
      setActiveView('creator_portal');
    } else if (routeParam) {
      const match = houses.find(
        (h) => getHouseRoomCode(h) === routeParam || h.slug === routeParam || h.id === routeParam
      );
      if (!match) {
        // Wait for cloud sync before locking into "not found"
        if (houses.length === 0 || cloudSyncStatus === 'local') {
          setIsDirectLead(true);
          setActiveView('public_view');
          return;
        }
        hasSyncedInitialUrl.current = true;
        setBlockedSlugMessage('Este link exclusivo não existe ou foi removido pelo anfitrião.');
        setIsDirectLead(true);
        setActiveView('public_view');
      } else {
        hasSyncedInitialUrl.current = true;
        if (match.status === 'draft' && !adminParam) {
          setBlockedSlugMessage('Este anúncio está temporariamente pausado pelo anfitrião.');
          setIsDirectLead(true);
          setActiveView('public_view');
        } else if (!verifyHouseAccessKey(match, keyParam) && !adminParam) {
          setBlockedSlugMessage('Assinatura criptográfica inválida ou link adulterado.');
          setIsDirectLead(true);
          setActiveView('public_view');
        } else {
          setBlockedSlugMessage(null);
          setSelectedHouseId(match.id);
          setActiveView('public_view');
          if (!adminParam) {
            setIsDirectLead(true);
          }
        }
      }
    } else {
      hasSyncedInitialUrl.current = true;
      if (viewParam === 'public') {
        setActiveView('public_view');
      } else if (viewParam === 'preview') {
        setActiveView('device_preview');
      } else if (window.innerWidth <= 768) {
        // Mobile device (Android/iOS) default to mobile lead view
        setActiveView('public_view');
      }
    }

    if (tabParam === 'avaliacoes' || tabParam === 'reviews') {
      setShowingReviews(true);
    }
  }, [houses, cloudSyncStatus, setSelectedHouseId, setActiveView]);

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      {/* 1. ADMIN DASHBOARD VIEW */}
      {activeView === 'admin_dashboard' && <AdminDashboard />}

      {/* 1.5. CREATOR PORTAL VIEW (SHIELDED PERMISSION SYSTEM) */}
      {activeView === 'creator_portal' && <CreatorPortal />}

      {/* 2. DEVICE PREVIEW (IPHONE FRAME IDÊNTICO À IMAGEM) */}
      {activeView === 'device_preview' && (
        <div className="min-h-[100dvh] bg-slate-900 flex flex-col overflow-x-hidden">
          {/* Top Return Bar (Responsive on Mobile & Desktop) */}
          <div className="bg-slate-950/90 backdrop-blur-md border-b border-slate-800 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-white shrink-0 z-50">
            <button
              onClick={() => {
                setShowingReviews(false);
                setActiveView('admin_dashboard');
              }}
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="sm:hidden">Voltar</span>
              <span className="hidden sm:inline">Voltar ao Painel Admin</span>
            </button>

            {/* House & Screen Switcher */}
            <div className="flex items-center gap-2 flex-1 sm:flex-initial min-w-0 justify-end sm:justify-center">
              <span className="text-xs text-slate-400 hidden sm:inline">Imóvel:</span>
              <CustomSelect
                size="sm"
                className="w-full max-w-[180px] sm:max-w-none sm:w-56"
                value={selectedHouseId}
                onChange={(val) => {
                  setSelectedHouseId(val);
                  setShowingReviews(false);
                }}
                options={houses.map((h) => ({
                  value: h.id,
                  label: h.title,
                  subtitle: `/${h.slug}`,
                }))}
              />

              <button
                onClick={() => setShowingReviews(!showingReviews)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0 ${
                  showingReviews
                    ? 'bg-amber-500 text-white font-bold'
                    : 'bg-white/10 hover:bg-white/20 text-slate-300'
                }`}
                title="Alternar entre Anúncio e Avaliações"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{showingReviews ? 'Ver Anúncio' : 'Ver Avaliações'}</span>
              </button>

              <button
                onClick={() => setActiveView('public_view')}
                className="px-2.5 sm:px-3 py-1.5 bg-[#E61E4D] hover:bg-[#D70466] text-white rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                title="Ver Tela Cheia"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Ver Tela Cheia</span>
              </button>
            </div>
          </div>

          {/* Frame Container */}
          <div className="flex-1 overflow-auto flex items-center justify-center p-2 sm:p-4">
            {!selectedHouse ? (
              <div className="max-w-sm p-6 rounded-2xl bg-slate-950 border border-slate-800 text-center text-white space-y-3">
                <h3 className="text-sm font-bold">Nenhuma hospedagem criada ainda</h3>
                <p className="text-xs text-slate-400">
                  Crie seu primeiro anúncio no Painel Admin ou Portal do Criador para visualizar no Preview iPhone.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveView('admin_dashboard')}
                  className="px-4 py-2 bg-[#E61E4D] hover:bg-[#D70466] rounded-xl text-xs font-bold cursor-pointer"
                >
                  Ir ao Painel Admin
                </button>
              </div>
            ) : (
            <IPhoneDeviceFrame
              onOpenNewTab={() => setActiveView('public_view')}
            >
              {showingReviews ? (
                <HouseReviewsView
                  house={selectedHouse}
                  onBack={() => setShowingReviews(false)}
                  isInsideFrame={true}
                />
              ) : (
                <HousePublicView
                  house={selectedHouse}
                  onOpenBooking={() => setIsBookingOpen(true)}
                  onOpenReviews={() => setShowingReviews(true)}
                  onBackToAdmin={() => setActiveView('admin_dashboard')}
                  isInsideFrame={true}
                  selectedDates={selectedBookingDates}
                  onDatesChange={setSelectedBookingDates}
                />
              )}

              {/* Booking flow contained strictly inside iPhone display frame */}
              {isBookingOpen && (
                <BookingFlowModal
                  house={selectedHouse}
                  isOpen={isBookingOpen}
                  onClose={() => setIsBookingOpen(false)}
                  isInsideFrame={true}
                  initialCheckIn={selectedBookingDates?.checkIn}
                  initialCheckOut={selectedBookingDates?.checkOut}
                  onDatesChange={setSelectedBookingDates}
                />
              )}
            </IPhoneDeviceFrame>
            )}
          </div>
        </div>
      )}

      {/* 3. RESPONSIVE PUBLIC CLIENT VIEW (CLEAN MOBILE/ANDROID/IOS EXPERIENCE) */}
      {(activeView === 'public_view' || activeView === 'reviews_view') && (
        <div className="min-h-screen bg-neutral-100/60 flex flex-col items-center">
          {/* Discreet Floating Admin Navigation Pill (Only for admin preview, completely hidden from leads) */}
          {!isDirectLead && (
            <div className="fixed top-3 right-3 z-50 flex items-center gap-1.5 bg-black/80 backdrop-blur-md text-white px-2.5 py-1 rounded-full shadow-lg text-[11px] font-medium border border-white/10 opacity-70 hover:opacity-100 transition-opacity">
              <button
                onClick={() => setActiveView('device_preview')}
                className="flex items-center gap-1 hover:text-pink-400 transition-colors px-1.5 py-0.5 cursor-pointer"
                title="Abrir no Mockup iPhone"
              >
                <Smartphone className="w-3 h-3" />
                <span className="hidden sm:inline">Mockup</span>
              </button>
              <div className="w-px h-3 bg-white/20" />
              <button
                onClick={() => {
                  setShowingReviews(false);
                  setActiveView('creator_portal');
                }}
                className="flex items-center gap-1 hover:text-emerald-400 transition-colors px-1.5 py-0.5 cursor-pointer"
                title="Abrir Portal do Criador"
              >
                <span>Criador</span>
              </button>
              <div className="w-px h-3 bg-white/20" />
              <button
                onClick={() => {
                  setShowingReviews(false);
                  setActiveView('admin_dashboard');
                }}
                className="flex items-center gap-1 hover:text-pink-400 transition-colors px-1.5 py-0.5 font-bold cursor-pointer"
                title="Ir ao Painel Admin"
              >
                <LayoutDashboard className="w-3 h-3" />
                <span>Painel</span>
              </button>
            </div>
          )}

          {/* Mobile & Desktop Responsive Container (Full-width on mobile, modern centered card on tablet/desktop) */}
          <div className="w-full sm:max-w-xl md:max-w-2xl lg:max-w-3xl min-h-[100dvh] lg:min-h-[calc(100dvh-2.5rem)] lg:my-5 lg:rounded-3xl relative bg-white shadow-2xl sm:border sm:border-gray-200/80 overflow-x-hidden">
            {blockedSlugMessage ? (
              <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center bg-slate-950 text-white space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-[#E61E4D]/15 border border-[#E61E4D]/30 flex items-center justify-center text-[#E61E4D]">
                  <ShieldAlert className="w-8 h-8" />
                </div>
                <h1 className="text-xl font-extrabold tracking-tight">Página Protegida</h1>
                <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                  {blockedSlugMessage}
                </p>
                <div className="text-[11px] text-slate-500 pt-2">
                  Verifique o endereço com o anfitrião.
                </div>
              </div>
            ) : !selectedHouse ? (
              <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center bg-slate-950 text-white space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-[#E61E4D]/15 border border-[#E61E4D]/30 flex items-center justify-center text-[#E61E4D]">
                  <LayoutDashboard className="w-8 h-8" />
                </div>
                <h1 className="text-xl font-extrabold tracking-tight">Nenhuma Hospedagem Publicada</h1>
                <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                  Ainda não existem links de hospedagem criados. Acesse o Painel Admin ou o Portal do Criador para publicar a primeira casa.
                </p>
                {!isDirectLead && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveView('admin_dashboard')}
                      className="px-4 py-2 bg-[#E61E4D] hover:bg-[#D70466] rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Painel Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveView('creator_portal')}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Portal do Criador
                    </button>
                  </div>
                )}
              </div>
            ) : showingReviews || activeView === 'reviews_view' ? (
              <HouseReviewsView
                house={selectedHouse}
                onBack={() => {
                  setShowingReviews(false);
                  setActiveView('public_view');
                }}
                isInsideFrame={false}
              />
            ) : (
              <HousePublicView
                house={selectedHouse}
                onOpenBooking={() => setIsBookingOpen(true)}
                onOpenReviews={() => setShowingReviews(true)}
                onBackToAdmin={isDirectLead ? undefined : () => setActiveView('admin_dashboard')}
                isInsideFrame={false}
                selectedDates={selectedBookingDates}
                onDatesChange={setSelectedBookingDates}
              />
            )}

            {/* Mobile native full-screen booking flow for leads */}
            {isBookingOpen && selectedHouse && (
              <BookingFlowModal
                house={selectedHouse}
                isOpen={isBookingOpen}
                onClose={() => setIsBookingOpen(false)}
                isInsideFrame={false}
                initialCheckIn={selectedBookingDates?.checkIn}
                initialCheckOut={selectedBookingDates?.checkOut}
                onDatesChange={setSelectedBookingDates}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
