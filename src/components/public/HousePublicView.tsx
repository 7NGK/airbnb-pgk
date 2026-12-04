import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  Share2,
  Heart,
  ChevronRight,
  Wifi,
  Waves,
  Tv,
  Car,
  UtensilsCrossed,
  Wind,
  Flame,
  CheckCircle2,
  MapPin,
  Clock,
  Check,
  Info,
  Star,
  Search,
  Maximize2,
  Home,
  ShieldCheck,
  ClipboardList,
  Calendar,
  AlarmClock,
  DoorOpen,
  Briefcase,
  Lightbulb,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { HouseListing } from '../../types';
import { ASSETS } from '../../utils/assets';
import {
  addDays,
  calculateStayPricing,
  diffNights,
  findBookingConflict,
  findNextAvailableDates,
  formatShortDateRange,
  getOrCreateLiveSessionId,
  parseLocalDate,
  toIsoDate,
} from '../../utils/bookingIntelligence';
import { usePageShield } from '../../utils/pageShield';

interface HousePublicViewProps {
  house: HouseListing;
  onOpenBooking: () => void;
  onOpenReviews: () => void;
  onBackToAdmin?: () => void;
  isInsideFrame?: boolean;
  isPreview?: boolean;
  selectedDates?: { checkIn: string; checkOut: string } | null;
  onDatesChange?: (dates: { checkIn: string; checkOut: string }) => void;
}

export const HousePublicView: React.FC<HousePublicViewProps> = ({
  house,
  onOpenBooking,
  onOpenReviews,
  onBackToAdmin,
  isInsideFrame = false,
  isPreview = false,
  selectedDates,
  onDatesChange,
}) => {
  const { recordHouseView, recordBookingClick, leads, currentLeadAccount, upsertLiveLeadSession } = useApp();
  usePageShield(!isPreview);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [showAllAmenities, setShowAllAmenities] = useState(false);
  const carouselRef = React.useRef<HTMLDivElement>(null);
  const isDraggingPhoto = React.useRef(false);
  const photoStartX = React.useRef(0);
  const photoScrollLeft = React.useRef(0);
  const photoMovedPx = React.useRef(0);
  const detailsStripRef = React.useRef<HTMLDivElement>(null);
  const isDraggingDetails = React.useRef(false);
  const detailsStartX = React.useRef(0);
  const detailsScrollLeft = React.useRef(0);
  const bedroomsStripRef = React.useRef<HTMLDivElement>(null);
  const isDraggingBedrooms = React.useRef(false);
  const bedroomsStartX = React.useRef(0);
  const bedroomsScrollLeft = React.useRef(0);
  const reviewsStripRef = React.useRef<HTMLDivElement>(null);
  const isDraggingReviews = React.useRef(false);
  const reviewsStartX = React.useRef(0);
  const reviewsScrollLeft = React.useRef(0);
  const liveSessionIdRef = React.useRef<string>(getOrCreateLiveSessionId());
  const [liveAction, setLiveAction] = useState<string>('Visualizando anúncio');

  const createDragHandlers = (
    ref: React.RefObject<HTMLDivElement | null>,
    isDragging: React.MutableRefObject<boolean>,
    startX: React.MutableRefObject<number>,
    scrollLeft: React.MutableRefObject<number>
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!ref.current || e.pointerType === 'touch') return;
      isDragging.current = true;
      startX.current = e.pageX - ref.current.offsetLeft;
      scrollLeft.current = ref.current.scrollLeft;
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDragging.current || !ref.current) return;
      const x = e.pageX - ref.current.offsetLeft;
      const walk = (x - startX.current) * 1.35;
      ref.current.scrollLeft = scrollLeft.current - walk;
    },
    onPointerUp: () => {
      isDragging.current = false;
    },
    onPointerLeave: () => {
      isDragging.current = false;
    },
    onPointerCancel: () => {
      isDragging.current = false;
    },
  });

  const handleDetailsPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!detailsStripRef.current || e.pointerType === 'touch') return;
    isDraggingDetails.current = true;
    detailsStartX.current = e.pageX - detailsStripRef.current.offsetLeft;
    detailsScrollLeft.current = detailsStripRef.current.scrollLeft;
  };

  const handleDetailsPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingDetails.current || !detailsStripRef.current) return;
    const x = e.pageX - detailsStripRef.current.offsetLeft;
    const walk = (x - detailsStartX.current) * 1.4;
    detailsStripRef.current.scrollLeft = detailsScrollLeft.current - walk;
  };

  const handleDetailsPointerUp = () => {
    isDraggingDetails.current = false;
  };

  const bedroomsDragHandlers = createDragHandlers(
    bedroomsStripRef,
    isDraggingBedrooms,
    bedroomsStartX,
    bedroomsScrollLeft
  );
  const reviewsDragHandlers = createDragHandlers(
    reviewsStripRef,
    isDraggingReviews,
    reviewsStartX,
    reviewsScrollLeft
  );

  const scrollDetailsBy = (delta: number) => {
    detailsStripRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  // Automatically record view count on mount (only for real public visits, never editor/iPhone previews)
  useEffect(() => {
    if (house?.id && !isPreview && !isInsideFrame) {
      recordHouseView(house.id);
    }
  }, [house?.id, isPreview, isInsideFrame, recordHouseView]);

  // Fallback images if list is empty
  const images = Array.isArray(house?.images) && house.images.length > 0 ? house.images : [ASSETS.DEFAULT_HOUSE_COVER];
  if (!house) return null;
  const safeRating = Number(house.rating ?? 5) || 5;
  const safeAmenities = Array.isArray(house.amenities) ? house.amenities : [];
  const safeHighlights = Array.isArray(house.highlights) ? house.highlights : [];
  const safeSpecs = house.specs || { guests: 2, bedrooms: 1, beds: 1, baths: 1 };
  const safeLocation = house.location || { address: '', city: '', state: '', country: 'Brasil', neighborhoodDescription: '' };
  const safeHost = house.host || { name: 'Anfitrião', photoUrl: '', isSuperhost: false, experience: '', bio: '' };
  const safeRules = house.houseRules || { checkInTime: '15:00', checkOutTime: '11:00', maxGuests: safeSpecs.guests || 2, petsAllowed: false, partiesAllowed: false, smokingAllowed: false };

  const scrollToPhoto = (index: number) => {
    const wrapped = (index + images.length) % images.length;
    setActivePhotoIndex(wrapped);
    if (carouselRef.current) {
      carouselRef.current.scrollTo({
        left: wrapped * carouselRef.current.clientWidth,
        behavior: 'smooth',
      });
    }
  };

  const nextPhoto = (e: React.MouseEvent) => {
    e.stopPropagation();
    scrollToPhoto(activePhotoIndex + 1);
  };

  const prevPhoto = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    scrollToPhoto(activePhotoIndex - 1);
  };

  const handleCarouselScroll = () => {
    if (!carouselRef.current || carouselRef.current.clientWidth === 0) return;
    const idx = Math.round(carouselRef.current.scrollLeft / carouselRef.current.clientWidth);
    if (idx >= 0 && idx < images.length && idx !== activePhotoIndex) {
      setActivePhotoIndex(idx);
      setLiveAction(`Vendo foto ${idx + 1} de ${images.length}`);
    }
  };

  const handlePhotoPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!carouselRef.current || e.pointerType === 'touch') return;
    isDraggingPhoto.current = true;
    photoMovedPx.current = 0;
    photoStartX.current = e.pageX - carouselRef.current.offsetLeft;
    photoScrollLeft.current = carouselRef.current.scrollLeft;
  };

  const handlePhotoPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingPhoto.current || !carouselRef.current) return;
    const x = e.pageX - carouselRef.current.offsetLeft;
    const delta = x - photoStartX.current;
    photoMovedPx.current = Math.abs(delta);
    carouselRef.current.scrollLeft = photoScrollLeft.current - delta * 1.25;
  };

  const handlePhotoPointerUp = () => {
    if (!isDraggingPhoto.current || !carouselRef.current) return;
    isDraggingPhoto.current = false;
    const width = carouselRef.current.clientWidth || 1;
    const currentOffset = carouselRef.current.scrollLeft - activePhotoIndex * width;
    if (Math.abs(currentOffset) > 36) {
      const targetIdx = currentOffset > 0 ? activePhotoIndex + 1 : activePhotoIndex - 1;
      scrollToPhoto(Math.max(0, Math.min(images.length - 1, targetIdx)));
    } else {
      scrollToPhoto(activePhotoIndex);
    }
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  // Real synchronized & intelligent calendar dates
  const minNights = Math.max(1, house.pricing.minNights || 2);
  const defaultWindow = React.useMemo(
    () => findNextAvailableDates(house.id, leads, Math.max(3, minNights)),
    [house.id, leads, minNights]
  );

  const [internalDates, setInternalDates] = useState<{ checkIn: string; checkOut: string }>(defaultWindow);
  const [selectionPhase, setSelectionPhase] = useState<'idle' | 'picking_out'>('idle');
  const [calendarFeedback, setCalendarFeedback] = useState<string | null>(null);

  const activeDates = selectedDates?.checkIn && selectedDates?.checkOut ? selectedDates : internalDates;

  // Keep internal dates synced if external selectedDates changes or if a new booking conflicts
  useEffect(() => {
    if (selectedDates?.checkIn && selectedDates?.checkOut) {
      setInternalDates(selectedDates);
    }
  }, [selectedDates]);

  useEffect(() => {
    if (selectionPhase === 'idle' && activeDates.checkIn && activeDates.checkOut) {
      const conflict = findBookingConflict(house.id, activeDates.checkIn, activeDates.checkOut, leads);
      if (conflict) {
        const next = findNextAvailableDates(house.id, leads, Math.max(3, minNights));
        setInternalDates(next);
        onDatesChange?.(next);
      }
    }
  }, [house.id, leads, activeDates.checkIn, activeDates.checkOut, selectionPhase, minNights, onDatesChange]);

  const initialCalDate = parseLocalDate(activeDates.checkIn || toIsoDate(new Date()));
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>({
    year: initialCalDate.getFullYear(),
    month: initialCalDate.getMonth(),
  });

  const todayIso = toIsoDate(new Date());

  const isIsoDateBooked = (iso: string): boolean => {
    return leads.some((b) => {
      if (b.houseId !== house.id) return false;
      if (b.status === 'cancelada' || b.status === 'lead_iniciado') return false;
      return iso >= b.dates.checkIn && iso < b.dates.checkOut;
    });
  };

  const handleSelectCalendarDay = (clickedIso: string) => {
    if (clickedIso < todayIso || isIsoDateBooked(clickedIso)) return;
    setCalendarFeedback(null);

    if (selectionPhase === 'idle') {
      setInternalDates({ checkIn: clickedIso, checkOut: '' });
      setSelectionPhase('picking_out');
      setLiveAction(`Escolhendo check-in: ${clickedIso}`);
      return;
    }

    if (clickedIso <= internalDates.checkIn) {
      setInternalDates({ checkIn: clickedIso, checkOut: '' });
      setLiveAction(`Alterou check-in para: ${clickedIso}`);
      return;
    }

    const nightsPicked = diffNights(internalDates.checkIn, clickedIso);
    if (nightsPicked < minNights) {
      const autoOut = addDays(internalDates.checkIn, minNights);
      const conflict = findBookingConflict(house.id, internalDates.checkIn, autoOut, leads);
      if (conflict) {
        setCalendarFeedback(`Estadia mínima de ${minNights} noites conflita com uma reserva.`);
        return;
      }
      const nextRange = { checkIn: internalDates.checkIn, checkOut: autoOut };
      setInternalDates(nextRange);
      onDatesChange?.(nextRange);
      setSelectionPhase('idle');
      setCalendarFeedback(`Ajustado automaticamente para o mínimo de ${minNights} noites.`);
      setLiveAction(`Selecionou datas: ${formatShortDateRange(nextRange.checkIn, nextRange.checkOut)}`);
      return;
    }

    const conflict = findBookingConflict(house.id, internalDates.checkIn, clickedIso, leads);
    if (conflict) {
      setCalendarFeedback('Esse período inclui dias já reservados. Escolha outro intervalo.');
      return;
    }

    const nextRange = { checkIn: internalDates.checkIn, checkOut: clickedIso };
    setInternalDates(nextRange);
    onDatesChange?.(nextRange);
    setSelectionPhase('idle');
    setLiveAction(`Selecionou datas: ${formatShortDateRange(nextRange.checkIn, nextRange.checkOut)}`);
  };

  const effectiveCheckIn = activeDates.checkIn || defaultWindow.checkIn;
  const effectiveCheckOut = activeDates.checkOut || addDays(effectiveCheckIn, Math.max(3, minNights));
  const sampleNights = Math.max(1, diffNights(effectiveCheckIn, effectiveCheckOut));
  const sampleDateLabel = formatShortDateRange(effectiveCheckIn, effectiveCheckOut);
  const samplePricing = calculateStayPricing(house.pricing, sampleNights);
  const sampleTotal = samplePricing.amountDueNow;

  // Stream real-time visitor activity to Creator Portal & Admin Dashboard
  useEffect(() => {
    if (!house?.id || isPreview || isInsideFrame) return;
    upsertLiveLeadSession({
      sessionId: liveSessionIdRef.current,
      houseId: house.id,
      houseTitle: house.title,
      step: 0,
      status: 'navegando',
      currentAction: liveAction,
      fullName: currentLeadAccount?.fullName || '',
      whatsapp: currentLeadAccount?.whatsapp || '',
      email: currentLeadAccount?.email || '',
      cpf: currentLeadAccount?.cpf || '',
      city: currentLeadAccount?.city || '',
      state: currentLeadAccount?.state || '',
      checkIn: effectiveCheckIn,
      checkOut: effectiveCheckOut,
      guests: Math.min(safeSpecs.guests || 2, 2),
      total: sampleTotal,
      paymentMethod: 'pix',
      updatedAt: new Date().toISOString(),
    });
  }, [
    house.id,
    house.title,
    safeSpecs.guests,
    isPreview,
    isInsideFrame,
    liveAction,
    effectiveCheckIn,
    effectiveCheckOut,
    sampleTotal,
    currentLeadAccount,
    upsertLiveLeadSession,
  ]);

  const handleBookingClick = () => {
    if (house?.id && !isPreview && !isInsideFrame) {
      setLiveAction('Clicou em Reservar');
      recordBookingClick(house.id);
    }
    onDatesChange?.({ checkIn: effectiveCheckIn, checkOut: effectiveCheckOut });
    onOpenBooking();
  };

  const totalReviews = house.reviews && house.reviews.length > 0 ? house.reviews.length : house.reviewsCount;

  const getAmenityIcon = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.includes('wi-fi') || lower.includes('wifi') || lower.includes('internet')) return <Wifi className="w-5 h-5 text-gray-700" />;
    if (lower.includes('piscina') || lower.includes('spa') || lower.includes('jacuzzi') || lower.includes('mar')) return <Waves className="w-5 h-5 text-gray-700" />;
    if (lower.includes('tv') || lower.includes('netflix') || lower.includes('streaming')) return <Tv className="w-5 h-5 text-gray-700" />;
    if (lower.includes('estacionamento') || lower.includes('garagem') || lower.includes('carro') || lower.includes('vaga')) return <Car className="w-5 h-5 text-gray-700" />;
    if (lower.includes('cozinha') || lower.includes('chef') || lower.includes('cafeteira') || lower.includes('gourmet')) return <UtensilsCrossed className="w-5 h-5 text-gray-700" />;
    if (lower.includes('ar-condicionado') || lower.includes('aquecimento') || lower.includes('climatiz')) return <Wind className="w-5 h-5 text-gray-700" />;
    if (lower.includes('fogueira') || lower.includes('churrasqueira') || lower.includes('lareira')) return <Flame className="w-5 h-5 text-gray-700" />;
    if (lower.includes('fechadura') || lower.includes('self check-in')) return <DoorOpen className="w-5 h-5 text-gray-700" />;
    if (lower.includes('varanda') || lower.includes('terraço') || lower.includes('quintal')) return <Home className="w-5 h-5 text-gray-700" />;
    if (lower.includes('segurança') || lower.includes('câmera')) return <ShieldCheck className="w-5 h-5 text-gray-700" />;
    return <CheckCircle2 className="w-5 h-5 text-gray-700" />;
  };

  return (
    <div
      className={`w-full bg-white text-[#222222] antialiased flex flex-col justify-between select-none relative ${
        isInsideFrame ? 'h-full overflow-hidden' : 'min-h-screen pb-24'
      }`}
    >
      {/* 1. SCROLLABLE CONTENT BODY */}
      <div
        className={`w-full overflow-x-hidden ${
          isInsideFrame ? 'flex-1 overflow-y-auto scrollbar-none pb-4' : ''
        }`}
      >
        {/* Top Image Carousel Area (Real Scroll-Snap Swipe + Mouse Drag + Arrows) */}
        <div
          className={`relative w-full bg-neutral-900 overflow-hidden shrink-0 ${
            isInsideFrame ? 'aspect-[4/3]' : 'aspect-[4/3] md:aspect-[16/9]'
          }`}
        >
          <div
            ref={carouselRef}
            onScroll={handleCarouselScroll}
            onPointerDown={handlePhotoPointerDown}
            onPointerMove={handlePhotoPointerMove}
            onPointerUp={handlePhotoPointerUp}
            onPointerLeave={handlePhotoPointerUp}
            onPointerCancel={handlePhotoPointerUp}
            className="w-full h-full flex overflow-x-auto snap-x snap-mandatory touch-pan-x scrollbar-none cursor-grab active:cursor-grabbing"
          >
            {images.map((imgUrl, idx) => (
              <div key={idx} className="w-full h-full shrink-0 snap-center">
                <img
                  src={imgUrl}
                  alt={`${house.title} - Foto ${idx + 1}`}
                  className="w-full h-full object-cover pointer-events-none select-none"
                  referrerPolicy="no-referrer"
                  draggable={false}
                />
              </div>
            ))}
          </div>

          {/* Top Floating Action Buttons (Identical to reference image) */}
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-10 pointer-events-auto">
            {onBackToAdmin ? (
              <button
                type="button"
                onClick={onBackToAdmin}
                className="w-9 h-9 rounded-full bg-white/95 backdrop-blur-sm text-gray-800 flex items-center justify-center shadow-md active:scale-90 transition-transform cursor-pointer"
                title="Voltar ao Painel Admin"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            ) : (
              <div className="w-9 h-9" />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleShare}
                className="w-9 h-9 rounded-full bg-white/95 backdrop-blur-sm text-gray-800 flex items-center justify-center shadow-md active:scale-90 transition-transform cursor-pointer"
                title="Compartilhar Link da Casa"
              >
                {copiedShare ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsLiked(!isLiked)}
                className="w-9 h-9 rounded-full bg-white/95 backdrop-blur-sm text-gray-800 flex items-center justify-center shadow-md active:scale-90 transition-transform cursor-pointer"
                title="Salvar nos Favoritos"
              >
                <Heart
                  className={`w-4 h-4 ${isLiked ? 'fill-[#E61E4D] text-[#E61E4D]' : 'text-gray-800'}`}
                />
              </button>
            </div>
          </div>

          {/* Carousel Arrows */}
          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={prevPhoto}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center backdrop-blur-xs hover:bg-black/60 transition-colors cursor-pointer z-10"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={nextPhoto}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center backdrop-blur-xs hover:bg-black/60 transition-colors cursor-pointer z-10"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}

          {/* Carousel Dot Indicators + Real Photo Counter */}
          {images.length > 1 && (
            <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10">
              {images.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    scrollToPhoto(idx);
                  }}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === activePhotoIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/50'
                  }`}
                />
              ))}
            </div>
          )}

          {/* Swipe Hint + Real Photo Counter */}
          {images.length > 1 && activePhotoIndex === 0 && (
            <div className="pointer-events-none absolute bottom-3.5 left-3.5 bg-black/60 backdrop-blur-xs text-white text-[10px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1">
              <span>Arraste para ver mais</span>
              <ChevronRight className="w-3 h-3" />
            </div>
          )}
          <div className="absolute bottom-3.5 right-3.5 bg-black/70 backdrop-blur-xs text-white text-[11px] font-medium px-2.5 py-0.5 rounded-md tracking-wider font-mono">
            {activePhotoIndex + 1} / {images.length}
          </div>
        </div>

        {/* Text Details Area */}
        <div className="px-5 pt-5 pb-6">
          {/* Auto-Login Recognized Lead Pill */}
          {!isPreview && currentLeadAccount && (
            <button
              type="button"
              onClick={handleBookingClick}
              className="mb-3 w-full px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-emerald-100/70 transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="text-[12px] font-bold text-emerald-950 truncate">
                  Olá, {(currentLeadAccount.fullName || 'Visitante').split(' ')[0]} · Auto-login ativo
                </span>
              </div>
              <span className="text-[11px] font-semibold text-emerald-700 shrink-0 inline-flex items-center gap-1">
                <span>Dados salvos</span>
                <Check className="w-3.5 h-3.5" />
              </span>
            </button>
          )}

          {/* Title */}
          <h1 className="text-[25px] leading-[29px] font-bold text-[#222222] tracking-tight">
            {house.title}
          </h1>

          {/* Subtitle */}
          <p className="text-[15px] font-semibold text-[#222222] mt-1.5 leading-snug">
            {house.subtitle}
          </p>

          {/* Specs: 4 hóspedes · 2 quartos · 2 camas · 1 banheiro */}
          <p className="text-[14px] text-gray-600 mt-1">
            {safeSpecs.guests} hóspedes · {safeSpecs.bedrooms} quarto{safeSpecs.bedrooms > 1 ? 's' : ''} · {safeSpecs.beds} cama{safeSpecs.beds > 1 ? 's' : ''} · {safeSpecs.baths} banheiro{safeSpecs.baths > 1 ? 's' : ''}
          </p>

          {/* 3-COLUMN RATING & GUEST FAVORITE CARD (IDENTICAL TO IMAGE) */}
          <div className="mt-5 border border-gray-200/90 rounded-2xl p-4 flex items-center justify-between text-center bg-white shadow-xs">
            {/* Column 1: Rating */}
            <button
              type="button"
              onClick={onOpenReviews}
              className="flex-1 px-1 text-center hover:opacity-80 transition-opacity cursor-pointer"
              title="Ver todas as avaliações"
            >
              <div className="text-[19px] font-bold text-gray-900 leading-none">
                {safeRating.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="flex items-center justify-center gap-0.5 mt-1 text-gray-900">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} className="w-2.5 h-2.5 fill-gray-900 text-gray-900" />
                ))}
              </div>
            </button>

            {/* Column 2: Guest Favorite with High-Fidelity SVG Laurel Branches (controlled by house.isGuestFavorite) */}
            {house.isGuestFavorite && (
              <>
                <div className="h-10 w-[1px] bg-gray-200" />
                <div className="flex-[1.5] px-2 flex items-center justify-center gap-2">
                  {/* Left Laurel Branch Vector (Organic Laurel Wreath) */}
                  <svg
                    className="w-5 h-9 text-[#222222] shrink-0"
                    viewBox="0 0 24 38"
                    fill="currentColor"
                    stroke="currentColor"
                  >
                    {/* Central Curved Stem */}
                    <path
                      d="M19 3 C13 11 11 25 18 35"
                      fill="none"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                    {/* Leaf pairs angled along the curve */}
                    <path d="M17.5 3.5 C15.5 2 12.5 3 13 5 C13.5 7 16.5 6 17.5 3.5 Z" strokeWidth="0.5" />
                    <path d="M14.5 9 C11 8 8 10 9.5 12 C11 14 14 11.5 14.5 9 Z" strokeWidth="0.5" />
                    <path d="M17 10.5 C19 9 22 9.5 21.5 12 C21 14 18 13 17 10.5 Z" strokeWidth="0.5" />
                    <path d="M12 17 C8.5 16.5 6.5 19 8.5 21 C10.5 23 12.5 19.5 12 17 Z" strokeWidth="0.5" />
                    <path d="M15 18 C17.5 16.5 20.5 17.5 20 20 C19.5 22 16.5 20.5 15 18 Z" strokeWidth="0.5" />
                    <path d="M11 25 C8 25 7 28 9.5 29.5 C12 31 13 27.5 11 25 Z" strokeWidth="0.5" />
                    <path d="M14.5 25.5 C17 24.5 20 26 19 28.5 C18 30.5 15.5 28.5 14.5 25.5 Z" strokeWidth="0.5" />
                    <path d="M13.5 32 C10.5 33 10.5 36.5 13.5 36.5 C16 36.5 16.5 33.5 13.5 32 Z" strokeWidth="0.5" />
                  </svg>

                  <div className="text-center">
                    <div className="text-[13px] font-bold text-gray-900 leading-tight">
                      Preferido
                    </div>
                    <div className="text-[13px] font-bold text-gray-900 leading-tight">
                      dos hóspedes
                    </div>
                  </div>

                  {/* Right Laurel Branch Vector (Mirrored) */}
                  <svg
                    className="w-5 h-9 text-[#222222] shrink-0"
                    viewBox="0 0 24 38"
                    fill="currentColor"
                    stroke="currentColor"
                  >
                    {/* Central Curved Stem (Mirrored) */}
                    <path
                      d="M5 3 C11 11 13 25 6 35"
                      fill="none"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                    {/* Leaf pairs angled along the curve */}
                    <path d="M6.5 3.5 C8.5 2 11.5 3 11 5 C10.5 7 7.5 6 6.5 3.5 Z" strokeWidth="0.5" />
                    <path d="M9.5 9 C13 8 16 10 14.5 12 C13 14 10 11.5 9.5 9 Z" strokeWidth="0.5" />
                    <path d="M7 10.5 C5 9 2 9.5 2.5 12 C3 14 6 13 7 10.5 Z" strokeWidth="0.5" />
                    <path d="M12 17 C15.5 16.5 17.5 19 15.5 21 C13.5 23 11.5 19.5 12 17 Z" strokeWidth="0.5" />
                    <path d="M9 18 C6.5 16.5 3.5 17.5 4 20 C4.5 22 7.5 20.5 9 18 Z" strokeWidth="0.5" />
                    <path d="M13 25 C16 25 17 28 14.5 29.5 C12 31 11 27.5 13 25 Z" strokeWidth="0.5" />
                    <path d="M9.5 25.5 C7 24.5 4 26 5 28.5 C6 30.5 8.5 28.5 9.5 25.5 Z" strokeWidth="0.5" />
                    <path d="M10.5 32 C13.5 33 13.5 36.5 10.5 36.5 C8 36.5 7.5 33.5 10.5 32 Z" strokeWidth="0.5" />
                  </svg>
                </div>
              </>
            )}

            {/* Vertical Divider */}
            <div className="h-10 w-[1px] bg-gray-200" />

            {/* Column 3: Reviews (Clickable) */}
            <button
              type="button"
              onClick={onOpenReviews}
              className="flex-1 px-1 text-center hover:opacity-80 transition-opacity cursor-pointer group"
              title="Ver todas as avaliações"
            >
              <div className="text-[19px] font-bold text-gray-900 leading-none">
                {totalReviews}
              </div>
              <div className="text-[12px] font-medium text-gray-900 underline mt-1 leading-none group-hover:text-[#E61E4D] transition-colors">
                Comentários
              </div>
            </button>
          </div>

          {/* Host Section */}
          <div className="mt-6 flex items-center gap-3.5">
            <div className="relative shrink-0">
              <img
                src={safeHost.photoUrl || ASSETS.HOST_JESSICA}
                alt={safeHost.name}
                className="w-12 h-12 rounded-full object-cover ring-1 ring-gray-200"
                referrerPolicy="no-referrer"
              />
              {safeHost.isSuperhost && (
                <div
                  className="absolute -bottom-1 -right-1 w-6 h-6 flex items-center justify-center drop-shadow-sm"
                  title="Superhost Verificado"
                >
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
                    <path
                      d="M5 3.5C5 2.67 5.67 2 6.5 2H17.5C18.33 2 19 2.67 19 3.5V12.5L12 16.5L5 12.5V3.5Z"
                      fill="#E61E4D"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    <circle cx="15.5" cy="17.5" r="3.2" fill="#E61E4D" stroke="#FFFFFF" strokeWidth="1.5" />
                  </svg>
                </div>
              )}
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-gray-900 leading-tight">
                Anfitriã(o): {safeHost.name || 'Anfitrião'}
              </h3>
              <p className="text-[13px] text-gray-500 mt-0.5">
                {safeHost.isSuperhost ? 'Superhost · ' : ''}
                {safeHost.experience}
              </p>
            </div>
          </div>

          {/* Hairline Divider */}
          <div className="my-5 border-b border-gray-100" />

          {/* Highlights Section */}
          <div className="space-y-4">
            {/* Self Check-in with Clean Vector SVG Door Icon */}
            <div className="flex items-start gap-3.5">
              <div className="text-gray-900 mt-0.5 shrink-0">
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="5" y="3" width="14" height="18" rx="1.5" />
                  <path d="M9 12h.01" strokeWidth="2.5" />
                  <path d="M5 21h14" />
                </svg>
              </div>
              <div>
                <h4 className="text-[15px] font-bold text-gray-900 leading-snug">
                  Self check-in
                </h4>
                <p className="text-[13px] text-gray-500 leading-relaxed mt-0.5">
                  Faça check-in sozinho com a fechadura inteligente.
                </p>
              </div>
            </div>

            {/* Other highlights */}
            {safeHighlights.filter((h) => h.icon !== 'door').map((highlight) => (
              <div key={highlight.id} className="flex items-start gap-3.5">
                <div className="text-gray-900 mt-0.5 shrink-0">
                  <Waves className="w-5 h-5 text-gray-900" />
                </div>
                <div>
                  <h4 className="text-[15px] font-bold text-gray-900 leading-snug">
                    {highlight.title}
                  </h4>
                  <p className="text-[13px] text-gray-500 leading-relaxed mt-0.5">
                    {highlight.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Hairline Divider */}
          <div className="my-6 border-b border-gray-100" />

          {/* Description Section (Image 2 Style) */}
          <div>
            <p className={`text-[14px] text-gray-800 leading-relaxed whitespace-pre-line ${showFullDesc ? '' : 'line-clamp-5'}`}>
              {house.description}
            </p>
            <button
              type="button"
              onClick={() => setShowFullDesc(!showFullDesc)}
              className="mt-4 w-full py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-[14px] font-semibold text-gray-900 transition-colors cursor-pointer"
            >
              {showFullDesc ? 'Mostrar menos' : 'Mostrar mais'}
            </button>
          </div>

          {/* Hairline Divider */}
          <div className="my-6 border-b border-gray-100" />

          {/* Onde você vai dormir (Image 3 Style) */}
          <div>
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-[19px] font-bold text-gray-900">Onde você vai dormir</h3>
              {safeSpecs.bedrooms > 1 && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-gray-400">
                  <span>Deslize</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              )}
            </div>
            <div
              ref={bedroomsStripRef}
              {...bedroomsDragHandlers}
              className="flex gap-3 overflow-x-auto snap-x snap-proximity touch-pan-x pb-2 scrollbar-none cursor-grab active:cursor-grabbing select-none"
            >
              {Array.from({ length: Math.max(1, safeSpecs.bedrooms || 1) }).map((_, idx) => {
                const roomImg = images[(idx + 1) % images.length] || images[0];
                const bedDesc = idx === 0 ? '1 cama king' : idx === 1 ? '1 cama queen' : '2 camas de solteiro';
                return (
                  <div key={idx} className="snap-start shrink-0 w-[168px] space-y-2">
                    <img
                      src={roomImg}
                      alt={`Quarto ${idx + 1}`}
                      draggable={false}
                      className="w-full h-[112px] rounded-xl object-cover bg-gray-100 pointer-events-none select-none"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <div className="text-[14px] font-bold text-gray-900">Quarto {idx + 1}</div>
                      <div className="text-[12px] text-gray-500">{bedDesc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Hairline Divider */}
          <div className="my-6 border-b border-gray-100" />

          {/* O que esse lugar oferece (Image 3 & 4 Style) */}
          <div>
            <h3 className="text-[19px] font-bold text-gray-900 mb-4">O que esse lugar oferece</h3>
            <div className="grid grid-cols-1 gap-3.5">
              {(showAllAmenities ? safeAmenities : safeAmenities.slice(0, 7)).map((item, idx) => (
                <div key={idx} className="flex items-center gap-3.5 text-[14px] text-gray-800">
                  {getAmenityIcon(item)}
                  <span>{item}</span>
                </div>
              ))}
            </div>
            {safeAmenities.length > 7 && (
              <button
                type="button"
                onClick={() => setShowAllAmenities((v) => !v)}
                className="mt-5 w-full py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-[14px] font-semibold text-gray-900 transition-colors cursor-pointer"
              >
                {showAllAmenities
                  ? 'Mostrar menos comodidades'
                  : `Mostrar todas as ${safeAmenities.length} comodidades`}
              </button>
            )}
          </div>

          {/* Hairline Divider */}
          <div className="my-6 border-b border-gray-100" />

          {/* Onde você estará — Real Synchronized Map (Image 4 & 5 Style) */}
          {(() => {
            const mapQuery = [
              house.location.address,
              house.location.city,
              house.location.state,
              house.location.country,
            ]
              .filter(Boolean)
              .join(', ');
            const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(
              mapQuery || 'Brasil'
            )}&t=&z=13&ie=UTF8&iwloc=&output=embed`;
            const externalMapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              mapQuery || 'Brasil'
            )}`;

            return (
              <div className="space-y-3">
                <h3 className="text-[19px] font-bold text-gray-900">Onde você estará</h3>
                <p className="text-[14px] text-gray-700">
                  {house.location.city}, {house.location.state}, {house.location.country}
                </p>

                <div className="relative w-full h-[230px] rounded-2xl overflow-hidden border border-gray-200 bg-slate-100">
                  <iframe
                    title={`Mapa de ${house.location.city}`}
                    src={embedUrl}
                    className="w-full h-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                  {/* Overlaid Search Pill & Expand Button matching Image 4 */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                    <a
                      href={externalMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pointer-events-auto flex-1 max-w-[230px] bg-white/95 backdrop-blur-xs shadow-md rounded-full px-3.5 py-2 flex items-center gap-2 text-[12px] font-medium text-gray-600 hover:text-gray-900"
                    >
                      <Search className="w-3.5 h-3.5 text-gray-700 shrink-0" />
                      <span className="truncate">Encontre coisas para fazer</span>
                    </a>
                    <a
                      href={externalMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pointer-events-auto w-9 h-9 rounded-full bg-white/95 shadow-md flex items-center justify-center text-gray-800 hover:bg-white"
                      title="Abrir mapa completo"
                    >
                      <Maximize2 className="w-4 h-4" />
                    </a>
                  </div>
                  {/* Central House Pin Indicator */}
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-11 h-11 rounded-full bg-gray-900/95 text-white flex items-center justify-center shadow-xl ring-4 ring-white/80">
                      <Home className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                <p className="text-[13px] text-gray-600 pt-1">
                  A localização exata será fornecida após a confirmação da reserva.
                </p>

                <div className="pt-2 space-y-1">
                  <h4 className="text-[15px] font-bold text-gray-900">Destaques do bairro</h4>
                  <p className="text-[13px] text-gray-600 leading-relaxed">
                    {house.location.neighborhoodDescription ||
                      `A localização em ${house.location.city} permite explorar os principais atrativos da região com privacidade e praticidade.`}
                  </p>
                </div>
              </div>
            );
          })()}

          {/* Hairline Divider */}
          <div className="my-6 border-b border-gray-100" />

          {/* Inline Interactive Calendar (100% Real, Synchronized & Intelligent) */}
          {(() => {
            const now = new Date();
            const curYear = now.getFullYear();
            const curMonth = now.getMonth();
            const viewYear = calendarMonth.year;
            const viewMonth = calendarMonth.month;
            const monthDate = new Date(viewYear, viewMonth, 1);
            const monthName = monthDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
            const firstWeekday = monthDate.getDay();
            const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
            const isAtCurrentMonth = viewYear === curYear && viewMonth === curMonth;

            const goPrevMonth = () => {
              if (isAtCurrentMonth) return;
              const prev = new Date(viewYear, viewMonth - 1, 1);
              setCalendarMonth({ year: prev.getFullYear(), month: prev.getMonth() });
            };

            const goNextMonth = () => {
              const next = new Date(viewYear, viewMonth + 1, 1);
              setCalendarMonth({ year: next.getFullYear(), month: next.getMonth() });
            };

            const selectedInIso = selectionPhase === 'picking_out' ? internalDates.checkIn : effectiveCheckIn;
            const selectedOutIso = selectionPhase === 'picking_out' ? '' : effectiveCheckOut;

            return (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[19px] font-bold text-gray-900">
                      {selectionPhase === 'picking_out'
                        ? 'Escolha o check-out'
                        : `${sampleNights} ${sampleNights === 1 ? 'noite' : 'noites'} em ${house.location.city}`}
                    </h3>
                    <p className="text-[13px] text-gray-500 mt-0.5">
                      {selectionPhase === 'picking_out'
                        ? `Check-in: ${internalDates.checkIn.split('-').reverse().join('/')} · Mín. ${minNights} noites`
                        : sampleDateLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const suggested = findNextAvailableDates(house.id, leads, Math.max(3, minNights));
                      setInternalDates(suggested);
                      onDatesChange?.(suggested);
                      setSelectionPhase('idle');
                      setCalendarFeedback(null);
                      const d = parseLocalDate(suggested.checkIn);
                      setCalendarMonth({ year: d.getFullYear(), month: d.getMonth() });
                    }}
                    className="text-[11px] font-bold text-gray-700 hover:text-[#E61E4D] underline shrink-0 pt-1 cursor-pointer"
                  >
                    Sugerir datas
                  </button>
                </div>

                {calendarFeedback && (
                  <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
                    {calendarFeedback}
                  </div>
                )}

                <div className="p-4 rounded-2xl border border-gray-200/80 bg-white">
                  <div className="flex items-center justify-between mb-3">
                    <button
                      type="button"
                      disabled={isAtCurrentMonth}
                      onClick={goPrevMonth}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-gray-700 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      title="Mês anterior"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="text-center text-[14px] font-bold text-gray-900 capitalize">
                      {monthName}
                    </div>
                    <button
                      type="button"
                      onClick={goNextMonth}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-gray-700 hover:bg-gray-100 cursor-pointer transition-colors"
                      title="Próximo mês"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-gray-400 mb-2">
                    {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
                      <span key={i}>{d}</span>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-y-1 text-center text-[12px] font-semibold">
                    {Array.from({ length: firstWeekday }).map((_, i) => (
                      <span key={`empty-${i}`} />
                    ))}
                    {Array.from({ length: daysInMonth }).map((_, idx) => {
                      const day = idx + 1;
                      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                      const isPast = iso < todayIso;
                      const isBooked = isIsoDateBooked(iso);
                      const isUnavailable = isPast || isBooked;
                      const isSelectedEdge = iso === selectedInIso || (Boolean(selectedOutIso) && iso === selectedOutIso);
                      const isInRange = Boolean(selectedOutIso) && iso > selectedInIso && iso < selectedOutIso;
                      return (
                        <button
                          key={day}
                          type="button"
                          disabled={isUnavailable}
                          onClick={() => handleSelectCalendarDay(iso)}
                          title={isBooked ? 'Data já reservada' : isPast ? 'Data passada' : 'Selecionar data'}
                          className={`h-9 w-9 mx-auto flex items-center justify-center rounded-full transition-colors ${
                            isUnavailable
                              ? 'text-gray-300 line-through cursor-default'
                              : isSelectedEdge
                              ? 'bg-gray-900 text-white font-bold cursor-pointer shadow-xs'
                              : isInRange
                              ? 'bg-gray-100 text-gray-900 cursor-pointer'
                              : 'text-gray-800 hover:bg-gray-100 cursor-pointer'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-gray-900 inline-block" />
                        Selecionado
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-gray-200 inline-block" />
                        Ocupado
                      </span>
                    </div>
                    <span className="font-semibold text-gray-700">Mín. {minNights} noites</span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Hairline Divider */}
          <div className="my-6 border-b border-gray-100" />

          {/* Reviews Summary Strip (Swipeable Carousel) */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[19px] font-bold text-gray-900">
                <Star className="w-5 h-5 fill-gray-900 text-gray-900" />
                <span>
                  {safeRating.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} · {totalReviews} avaliações
                </span>
              </div>
              {(house.reviews || []).length > 1 && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-gray-400 shrink-0">
                  <span>Deslize</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              )}
            </div>

            {(house.reviews || []).length > 0 && (
              <div
                ref={reviewsStripRef}
                {...reviewsDragHandlers}
                className="flex gap-4 overflow-x-auto snap-x snap-proximity touch-pan-x pb-2 scrollbar-none cursor-grab active:cursor-grabbing select-none"
              >
                {(house.reviews || []).map((rev) => (
                  <div
                    key={rev.id}
                    className="snap-start shrink-0 w-[260px] pr-4 border-r border-gray-200/80 last:border-r-0 space-y-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <img
                        src={rev.authorAvatarUrl || ASSETS.DEFAULT_HOUSE_COVER}
                        alt={rev.authorName}
                        draggable={false}
                        className="w-10 h-10 rounded-full object-cover bg-gray-100 pointer-events-none select-none"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0">
                        <div className="text-[14px] font-bold text-gray-900 truncate">{rev.authorName}</div>
                        <div className="text-[11px] text-gray-500 truncate">{rev.authorLocation}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-gray-600">
                      <div className="flex items-center gap-0.5 text-gray-900">
                        {Array.from({ length: rev.rating }).map((_, i) => (
                          <Star key={i} className="w-2.5 h-2.5 fill-gray-900 text-gray-900" />
                        ))}
                      </div>
                      <span>·</span>
                      <span>{rev.dateText}</span>
                    </div>
                    <p className="text-[13px] text-gray-700 leading-relaxed line-clamp-4">{rev.comment}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setLiveAction('Lendo avaliações dos hóspedes');
                        onOpenReviews();
                      }}
                      className="text-[13px] font-semibold text-gray-900 underline cursor-pointer"
                    >
                      Mostrar mais
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setLiveAction('Lendo todas as avaliações');
                onOpenReviews();
              }}
              className="w-full py-3 rounded-full bg-gray-100 hover:bg-gray-200 text-[14px] font-semibold text-gray-900 transition-colors cursor-pointer"
            >
              Mostrar todas as {totalReviews} avaliações
            </button>
          </div>

          {/* Hairline Divider */}
          <div className="my-6 border-b border-gray-100" />

          {/* Conheça seu anfitrião Card (Image 6 & 7 Style) */}
          <div className="space-y-4">
            <h3 className="text-[19px] font-bold text-gray-900">Conheça seu anfitrião</h3>

            <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-[0_6px_24px_rgba(0,0,0,0.08)] flex items-center justify-between gap-4">
              <div className="flex flex-col items-center text-center flex-1">
                <div className="relative">
                  <img
                    src={safeHost.photoUrl || ASSETS.HOST_JESSICA}
                    alt={safeHost.name || 'Anfitrião'}
                    className="w-24 h-24 rounded-full object-cover ring-1 ring-gray-200"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#E61E4D] text-white flex items-center justify-center ring-2 ring-white shadow-sm">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-[20px] font-extrabold text-gray-900 mt-3 leading-tight">
                  {safeHost.name || 'Anfitrião'}
                </div>
                <div className="text-[12px] font-semibold text-gray-500 mt-0.5">
                  {safeHost.isSuperhost ? 'Superhost' : 'Anfitrião'}
                </div>
              </div>

              <div className="w-[115px] shrink-0 divide-y divide-gray-200/80 text-left">
                <div className="pb-2.5">
                  <div className="text-[18px] font-extrabold text-gray-900 leading-none">
                    {safeHost.totalReviewsCount ?? totalReviews}
                  </div>
                  <div className="text-[10px] font-semibold text-gray-500 mt-1">avaliações</div>
                </div>
                <div className="py-2.5">
                  <div className="text-[18px] font-extrabold text-gray-900 leading-none flex items-center gap-1">
                    <span>
                      {(Number(safeHost.hostRating ?? safeRating) || 5).toLocaleString('pt-BR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                    <Star className="w-3.5 h-3.5 fill-gray-900 text-gray-900" />
                  </div>
                  <div className="text-[10px] font-semibold text-gray-500 mt-1">estrelas</div>
                </div>
                <div className="pt-2.5">
                  <div className="text-[13px] font-bold text-gray-900 leading-tight">{safeHost.experience || 'Anfitrião verificado'}</div>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 text-[14px] text-gray-700">
              <div className="flex items-center gap-3">
                <Briefcase className="w-5 h-5 text-gray-700 shrink-0" />
                <span>{safeHost.work || 'Anfitrião profissional · Gestão de estadias exclusivas'}</span>
              </div>
              <div className="flex items-center gap-3">
                <Lightbulb className="w-5 h-5 text-gray-700 shrink-0" />
                <span>{safeHost.curiosity || 'Self check-in automatizado & suporte dedicado'}</span>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <h4 className="text-[15px] font-bold text-gray-900">Informações do anfitrião</h4>
              <p className="text-[13px] text-gray-600">
                Taxa de resposta: {safeHost.responseRate || '100%'} · {safeHost.responseTime || 'Responde em até 1 hora'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleBookingClick}
              className="w-full py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-[14px] font-semibold text-gray-900 transition-colors cursor-pointer"
            >
              Enviar mensagem ao anfitrião
            </button>

            <div className="flex items-start gap-2.5 text-[11px] text-gray-500 pt-1">
              <ShieldCheck className="w-4 h-4 text-[#E61E4D] shrink-0 mt-0.5" />
              <span>Para ajudar a se proteger, realize sua reserva e pagamento diretamente pela página oficial verificada.</span>
            </div>
          </div>

          {/* Hairline Divider */}
          <div className="my-6 border-b border-gray-100" />

          {/* O que você deve saber (Image 8 Style) */}
          <div className="space-y-4">
            <h3 className="text-[19px] font-bold text-gray-900">O que você deve saber</h3>
            <div className="space-y-4">
              <div className="flex items-start gap-3.5">
                <DoorOpen className="w-5 h-5 text-gray-800 mt-0.5 shrink-0" />
                <div className="text-[13px]">
                  <div className="font-bold text-gray-900">Check-in depois das {safeRules.checkInTime}</div>
                  <div className="text-gray-500">Checkout antes das {safeRules.checkOutTime}</div>
                </div>
              </div>

              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <ClipboardList className="w-5 h-5 text-gray-800 mt-0.5 shrink-0" />
                  <div className="text-[13px]">
                    <div className="font-bold text-gray-900">Regras da Casa</div>
                    <div className="text-gray-500">
                      Máximo de {safeRules.maxGuests} hóspedes · {safeRules.petsAllowed ? 'Aceita pets' : 'Sem pets'} · {safeRules.partiesAllowed ? 'Eventos permitidos' : 'Sem festas'}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0 mt-1" />
              </div>

              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <ShieldCheck className="w-5 h-5 text-[#E61E4D] mt-0.5 shrink-0" />
                  <div className="text-[13px]">
                    <div className="font-bold text-gray-900">Segurança e propriedade</div>
                    <div className="text-gray-500">Fechadura eletrônica verificada e instruções exclusivas pós-reserva.</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0 mt-1" />
              </div>

              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <Calendar className="w-5 h-5 text-gray-800 mt-0.5 shrink-0" />
                  <div className="text-[13px]">
                    <div className="font-bold text-gray-900">Política de reserva</div>
                    <div className="text-gray-500">Estadia mínima de {house.pricing.minNights} {house.pricing.minNights === 1 ? 'noite' : 'noites'}.</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0 mt-1" />
              </div>
            </div>

            {/* Location Breadcrumb Footer */}
            <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center gap-1.5 text-[12px] text-gray-500">
              <span>{safeLocation.country}</span>
              <ChevronRight className="w-3 h-3" />
              <span>{safeLocation.state}</span>
              <ChevronRight className="w-3 h-3" />
              <span className="font-semibold text-gray-800">{safeLocation.city}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Urgency Pill above Bottom Bar */}
      {!isInsideFrame && (
        <div className="fixed bottom-[76px] left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className="bg-gray-100/95 backdrop-blur-xs border border-gray-200/80 shadow-sm rounded-full px-3.5 py-1 flex items-center gap-1.5 text-[11px] font-semibold text-gray-800 whitespace-nowrap">
            <AlarmClock className="w-3.5 h-3.5 text-gray-700" />
            <span>{house.urgencyBadgeText || `Reserva direta garantida · ${sampleDateLabel}`}</span>
          </div>
        </div>
      )}

      {/* 2. PINNED BOTTOM RESERVATION BAR (NEVER JUMPS OR FLOATS INTO CONTENT) */}
      <div
        className={
          isInsideFrame
            ? 'shrink-0 w-full bg-white border-t border-gray-200/90 px-5 py-3.5 flex items-center justify-between z-30 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]'
            : 'fixed bottom-0 left-0 right-0 sm:max-w-xl md:max-w-2xl lg:max-w-3xl sm:mx-auto w-full bg-white border-t border-gray-200/90 px-4 sm:px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex items-center justify-between gap-3 z-40 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]'
        }
      >
        {/* Left Side: Price + Total + Underlined Dates */}
        <div>
          <div className="text-[19px] font-extrabold text-gray-900 tracking-tight leading-none font-mono">
            R${sampleTotal.toLocaleString('pt-BR')}
          </div>
          <div className="text-[11px] text-gray-500 mt-0.5">
            {samplePricing.paymentMode === 'fee_online_rest_at_property'
              ? `Taxa agora · R$ ${samplePricing.amountDueAtProperty.toLocaleString('pt-BR')} no local`
              : 'Total (sem impostos)'}
          </div>
          <button
            type="button"
            onClick={handleBookingClick}
            className="text-[12px] font-bold text-gray-900 underline mt-0.5 block hover:text-[#E61E4D] transition-colors cursor-pointer"
          >
            {sampleDateLabel}
          </button>
        </div>

        {/* Right Side: Magenta / Crimson Gradient "Reservar" Button (Rounded Pill) */}
        <button
          type="button"
          onClick={handleBookingClick}
          className="bg-gradient-to-r from-[#E61E4D] via-[#E31C5F] to-[#D70466] text-white text-[15px] font-bold px-8 py-3 rounded-full shadow-md hover:brightness-105 active:scale-95 transition-all cursor-pointer"
        >
          Reservar
        </button>
      </div>
    </div>
  );
};
