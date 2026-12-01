import React, { useState, useEffect, useRef } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { HousePublicView } from './components/public/HousePublicView';
import { HouseReviewsView } from './components/public/HouseReviewsView';
import { BookingFlowModal } from './components/public/BookingFlowModal';
import { IPhoneDeviceFrame } from './components/preview/IPhoneDeviceFrame';
import { CustomSelect } from './components/ui/CustomSelect';
import { verifyHouseAccessKey } from './utils/security';
import { ArrowLeft, LayoutDashboard, Smartphone, ExternalLink, MessageSquare, ShieldAlert } from 'lucide-react';

function AppContent() {
  const {
    houses,
    selectedHouseId,
    setSelectedHouseId,
    activeView,
    setActiveView,
  } = useApp();

  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [showingReviews, setShowingReviews] = useState(false);
  const [isDirectLead, setIsDirectLead] = useState(false);
  const [blockedSlugMessage, setBlockedSlugMessage] = useState<string | null>(null);
  const hasSyncedInitialUrl = useRef(false);

  // Active selected house
  const selectedHouse = houses.find((h) => h.id === selectedHouseId) || houses[0];

  // Sync URL path (/casa/<slug>) and query params (?casa=<slug>&k=<sig>) once on mount
  useEffect(() => {
    if (hasSyncedInitialUrl.current) return;
    hasSyncedInitialUrl.current = true;

    const params = new URLSearchParams(window.location.search);
    const pathMatch = window.location.pathname.match(/^\/casa\/([^/]+)\/?$/);
    const slugParam = pathMatch ? decodeURIComponent(pathMatch[1]) : params.get('casa');
    const keyParam = params.get('k');
    const viewParam = params.get('view');
    const tabParam = params.get('tab');
    const adminParam = params.get('admin');

    if (slugParam) {
      const match = houses.find((h) => h.slug === slugParam);
      if (!match) {
        setBlockedSlugMessage('Este link exclusivo não existe ou foi removido pelo anfitrião.');
        setIsDirectLead(true);
        setActiveView('public_view');
      } else if (match.status === 'draft' && !adminParam) {
        setBlockedSlugMessage('Este anúncio está temporariamente pausado pelo anfitrião.');
        setIsDirectLead(true);
        setActiveView('public_view');
      } else if (!verifyHouseAccessKey(match, keyParam) && !adminParam) {
        setBlockedSlugMessage('Assinatura criptográfica inválida ou link adulterado.');
        setIsDirectLead(true);
        setActiveView('public_view');
      } else {
        setSelectedHouseId(match.id);
        setActiveView('public_view');
        if (!adminParam) {
          setIsDirectLead(true);
        }
      }
    } else if (viewParam === 'public') {
      setActiveView('public_view');
    } else if (viewParam === 'preview') {
      setActiveView('device_preview');
    } else if (window.innerWidth <= 768) {
      // Mobile device (Android/iOS) default to mobile lead view
      setActiveView('public_view');
    }

    if (tabParam === 'avaliacoes' || tabParam === 'reviews') {
      setShowingReviews(true);
    }
  }, [houses, setSelectedHouseId, setActiveView]);

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      {/* 1. ADMIN DASHBOARD VIEW */}
      {activeView === 'admin_dashboard' && <AdminDashboard />}

      {/* 2. DEVICE PREVIEW (IPHONE FRAME IDÊNTICO À IMAGEM) */}
      {activeView === 'device_preview' && (
        <div className="min-h-screen bg-slate-900 flex flex-col">
          {/* Top Return Bar */}
          <div className="bg-slate-950/80 backdrop-blur-md border-b border-slate-800 px-4 py-3 flex items-center justify-between text-white shrink-0 z-50">
            <button
              onClick={() => {
                setShowingReviews(false);
                setActiveView('admin_dashboard');
              }}
              className="px-3.5 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar ao Painel Admin</span>
            </button>

            {/* House & Screen Switcher */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 hidden sm:inline">Imóvel:</span>
              <CustomSelect
                size="sm"
                className="w-56"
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
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                  showingReviews
                    ? 'bg-amber-500 text-white font-bold'
                    : 'bg-white/10 hover:bg-white/20 text-slate-300'
                }`}
                title="Alternar entre Anúncio e Avaliações (Imagem 3)"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{showingReviews ? 'Ver Anúncio' : 'Ver Avaliações (Img 3)'}</span>
              </button>
            </div>

            <button
              onClick={() => setActiveView('public_view')}
              className="px-3 py-1.5 bg-[#E61E4D] hover:bg-[#D70466] text-white rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ver Tela Cheia</span>
            </button>
          </div>

          {/* Frame Container */}
          <div className="flex-1 overflow-auto flex items-center justify-center p-2 sm:p-4">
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
                />
              )}

              {/* Booking flow contained strictly inside iPhone display frame */}
              {isBookingOpen && (
                <BookingFlowModal
                  house={selectedHouse}
                  isOpen={isBookingOpen}
                  onClose={() => setIsBookingOpen(false)}
                  isInsideFrame={true}
                />
              )}
            </IPhoneDeviceFrame>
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

          {/* Mobile Container (Full-width on Android/iOS, centered max-w-md on desktop) */}
          <div className="w-full sm:max-w-md min-h-[100dvh] relative bg-white shadow-2xl sm:border-x sm:border-gray-200/80 overflow-x-hidden">
            {blockedSlugMessage ? (
              <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center bg-slate-950 text-white space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-[#E61E4D]/15 border border-[#E61E4D]/30 flex items-center justify-center text-[#E61E4D]">
                  <ShieldAlert className="w-8 h-8" />
                </div>
                <h1 className="text-xl font-extrabold tracking-tight">Página Protegida</h1>
                <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                  {blockedSlugMessage}
                </p>
                <div className="text-[11px] font-mono text-slate-500 pt-2">
                  HostSmart · Acesso Blindado
                </div>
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
              />
            )}

            {/* Mobile native full-screen booking flow for leads */}
            {isBookingOpen && (
              <BookingFlowModal
                house={selectedHouse}
                isOpen={isBookingOpen}
                onClose={() => setIsBookingOpen(false)}
                isInsideFrame={false}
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
