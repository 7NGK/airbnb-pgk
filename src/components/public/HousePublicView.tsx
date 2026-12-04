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
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { HouseListing } from '../../types';
import { ASSETS } from '../../utils/assets';
import { calculateStayPricing, findNextAvailableDates, formatShortDateRange } from '../../utils/bookingIntelligence';
import { usePageShield } from '../../utils/pageShield';

interface HousePublicViewProps {
  house: HouseListing;
  onOpenBooking: () => void;
  onOpenReviews: () => void;
  onBackToAdmin?: () => void;
  isInsideFrame?: boolean;
  isPreview?: boolean;
}

export const HousePublicView: React.FC<HousePublicViewProps> = ({
  house,
  onOpenBooking,
  onOpenReviews,
  onBackToAdmin,
  isInsideFrame = false,
  isPreview = false,
}) => {
  const { recordHouseView, recordBookingClick, leads, currentLeadAccount } = useApp();
  usePageShield(!isPreview);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const carouselRef = React.useRef<HTMLDivElement>(null);
  const isDraggingPhoto = React.useRef(false);
  const photoStartX = React.useRef(0);
  const photoScrollLeft = React.useRef(0);
  const detailsStripRef = React.useRef<HTMLDivElement>(null);
  const isDraggingDetails = React.useRef(false);
  const detailsStartX = React.useRef(0);
  const detailsScrollLeft = React.useRef(0);

  const handleDetailsPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!detailsStripRef.current) return;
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

  const scrollDetailsBy = (delta: number) => {
    detailsStripRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  // Automatically record view count on mount (only for real public visits, never editor/iPhone previews)
  useEffect(() => {
    if (house?.id && !isPreview && !isInsideFrame) {
      recordHouseView(house.id);
    }
  }, [house?.id, isPreview, isInsideFrame, recordHouseView]);

  const handleBookingClick = () => {
    if (house?.id && !isPreview && !isInsideFrame) {
      recordBookingClick(house.id);
    }
    onOpenBooking();
  };

  // Fallback images if list is empty
  const images = house.images && house.images.length > 0 ? house.images : [ASSETS.DEFAULT_HOUSE_COVER];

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
    }
  };

  const handlePhotoPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!carouselRef.current || e.pointerType === 'touch') return;
    isDraggingPhoto.current = true;
    photoStartX.current = e.pageX - carouselRef.current.offsetLeft;
    photoScrollLeft.current = carouselRef.current.scrollLeft;
  };

  const handlePhotoPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingPhoto.current || !carouselRef.current) return;
    const x = e.pageX - carouselRef.current.offsetLeft;
    const walk = (x - photoStartX.current) * 1.25;
    carouselRef.current.scrollLeft = photoScrollLeft.current - walk;
  };

  const handlePhotoPointerUp = () => {
    if (!isDraggingPhoto.current || !carouselRef.current) return;
    isDraggingPhoto.current = false;
    const idx = Math.round(carouselRef.current.scrollLeft / carouselRef.current.clientWidth);
    scrollToPhoto(idx);
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  // Real calculated total based on house pricing & next available window
  const sampleNights = Math.max(3, house.pricing.minNights || 2);
  const nextAvailable = findNextAvailableDates(house.id, leads, sampleNights);
  const sampleDateLabel = formatShortDateRange(nextAvailable.checkIn, nextAvailable.checkOut);
  const samplePricing = calculateStayPricing(house.pricing, sampleNights);
  const sampleTotal = samplePricing.amountDueNow;

  const totalReviews = house.reviews && house.reviews.length > 0 ? house.reviews.length : house.reviewsCount;

  const getAmenityIcon = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.includes('wi-fi') || lower.includes('internet')) return <Wifi className="w-5 h-5 text-gray-700" />;
    if (lower.includes('piscina') || lower.includes('spa') || lower.includes('jacuzzi')) return <Waves className="w-5 h-5 text-gray-700" />;
    if (lower.includes('tv') || lower.includes('netflix')) return <Tv className="w-5 h-5 text-gray-700" />;
    if (lower.includes('estacionamento') || lower.includes('garagem') || lower.includes('carro')) return <Car className="w-5 h-5 text-gray-700" />;
    if (lower.includes('cozinha') || lower.includes('chef') || lower.includes('cafeteira')) return <UtensilsCrossed className="w-5 h-5 text-gray-700" />;
    if (lower.includes('ar-condicionado') || lower.includes('aquecimento')) return <Wind className="w-5 h-5 text-gray-700" />;
    if (lower.includes('fogueira') || lower.includes('churrasqueira') || lower.includes('lareira')) return <Flame className="w-5 h-5 text-gray-700" />;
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

          {/* Real Photo Counter */}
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
                  Olá, {currentLeadAccount.fullName.split(' ')[0]} · Auto-login ativo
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
            {house.specs.guests} hóspedes · {house.specs.bedrooms} quarto{house.specs.bedrooms > 1 ? 's' : ''} · {house.specs.beds} cama{house.specs.beds > 1 ? 's' : ''} · {house.specs.baths} banheiro{house.specs.baths > 1 ? 's' : ''}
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
                {house.rating.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="flex items-center justify-center gap-0.5 mt-1 text-gray-900">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} className="w-2.5 h-2.5 fill-gray-900 text-gray-900" />
                ))}
              </div>
            </button>

            {/* Vertical Divider */}
            <div className="h-10 w-[1px] bg-gray-200" />

            {/* Column 2: Guest Favorite with High-Fidelity SVG Laurel Branches */}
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
                src={house.host.photoUrl || ASSETS.HOST_JESSICA}
                alt={house.host.name}
                className="w-12 h-12 rounded-full object-cover ring-1 ring-gray-200"
                referrerPolicy="no-referrer"
              />
              {house.host.isSuperhost && (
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
                Anfitriã(o): {house.host.name}
              </h3>
              <p className="text-[13px] text-gray-500 mt-0.5">
                {house.host.isSuperhost ? 'Superhost · ' : ''}
                {house.host.experience}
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
            {house.highlights.filter((h) => h.icon !== 'door').map((highlight) => (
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

          {/* Description Section */}
          <div>
            <h3 className="text-[18px] font-bold text-gray-900 mb-2">Sobre este espaço</h3>
            <p className={`text-[14px] text-gray-600 leading-relaxed ${showFullDesc ? '' : 'line-clamp-3'}`}>
              {house.description}
            </p>
            <button
              type="button"
              onClick={() => setShowFullDesc(!showFullDesc)}
              className="mt-2 text-[13px] font-semibold text-gray-900 underline flex items-center gap-1 cursor-pointer"
            >
              {showFullDesc ? 'Mostrar menos' : 'Mostrar mais'}
            </button>
          </div>

          {/* Hairline Divider */}
          <div className="my-6 border-b border-gray-100" />

          {/* Amenities Section */}
          <div>
            <h3 className="text-[18px] font-bold text-gray-900 mb-3.5">O que este lugar oferece</h3>
            <div className="grid grid-cols-1 gap-3">
              {house.amenities.slice(0, 6).map((item, idx) => (
                <div key={idx} className="flex items-center gap-3 text-[14px] text-gray-700">
                  {getAmenityIcon(item)}
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Horizontal Swipeable & Draggable Quick Info Cards for Mobile Leads */}
          <div className="mt-6">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-[15px] font-bold text-gray-900 tracking-tight">
                Detalhes rápidos da estadia
              </h4>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollDetailsBy(-164)}
                  className="w-7 h-7 rounded-full border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 flex items-center justify-center shadow-2xs active:scale-95 transition-all cursor-pointer"
                  title="Anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollDetailsBy(164)}
                  className="w-7 h-7 rounded-full border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 flex items-center justify-center shadow-2xs active:scale-95 transition-all cursor-pointer"
                  title="Próximo"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative">
              <div
                ref={detailsStripRef}
                onPointerDown={handleDetailsPointerDown}
                onPointerMove={handleDetailsPointerMove}
                onPointerUp={handleDetailsPointerUp}
                onPointerLeave={handleDetailsPointerUp}
                className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory touch-pan-x pb-1 pr-6 scrollbar-none cursor-grab active:cursor-grabbing"
              >
                <div className="snap-start shrink-0 w-[152px] p-3.5 rounded-2xl bg-white border border-gray-200/90 shadow-2xs flex flex-col justify-between gap-2.5">
                  <div className="w-7 h-7 rounded-xl bg-rose-50 text-[#E61E4D] flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                      Check-in / Out
                    </span>
                    <div className="text-[13px] font-bold text-gray-900 mt-0.5">
                      {house.houseRules.checkInTime} – {house.houseRules.checkOutTime}
                    </div>
                    <div className="text-[11px] text-gray-500 mt-0.5">Self check-in</div>
                  </div>
                </div>

                <div className="snap-start shrink-0 w-[152px] p-3.5 rounded-2xl bg-white border border-gray-200/90 shadow-2xs flex flex-col justify-between gap-2.5">
                  <div className="w-7 h-7 rounded-xl bg-rose-50 text-[#E61E4D] flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                      Estadia Mínima
                    </span>
                    <div className="text-[13px] font-bold text-gray-900 mt-0.5">
                      {house.pricing.minNights} {house.pricing.minNights === 1 ? 'noite' : 'noites'}
                    </div>
                    <div className="text-[11px] text-gray-500 mt-0.5">Reserva direta</div>
                  </div>
                </div>

                <div className="snap-start shrink-0 w-[152px] p-3.5 rounded-2xl bg-white border border-gray-200/90 shadow-2xs flex flex-col justify-between gap-2.5">
                  <div className="w-7 h-7 rounded-xl bg-slate-100 text-gray-700 flex items-center justify-center">
                    <Info className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                      Capacidade
                    </span>
                    <div className="text-[13px] font-bold text-gray-900 mt-0.5">
                      Até {house.specs.guests} hóspedes
                    </div>
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      {house.specs.bedrooms} quartos · {house.specs.baths} banh.
                    </div>
                  </div>
                </div>
              </div>

              {/* Subtle right-edge fade so peeking card never looks abruptly cut */}
              <div className="pointer-events-none absolute top-0 right-0 bottom-1 w-6 bg-gradient-to-l from-white to-transparent" />
            </div>
          </div>

          {/* Hairline Divider */}
          <div className="my-6 border-b border-gray-100" />

          {/* Location Details */}
          <div>
            <h3 className="text-[18px] font-bold text-gray-900 mb-2">Onde você estará</h3>
            <p className="text-[13px] text-gray-600 mb-3 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-gray-500 shrink-0" />
              <span>{house.location.city}, {house.location.state}, {house.location.country}</span>
            </p>
            <div className="bg-slate-50 rounded-xl p-3.5 text-[13px] text-slate-700 flex items-start gap-2.5 border border-slate-100">
              <Info className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
              <span>{house.location.neighborhoodDescription || 'Localização privativa e exclusiva. O endereço exato e mapa completo serão disponibilizados após a confirmação da reserva.'}</span>
            </div>
          </div>

          {/* House Rules */}
          <div className="mt-5">
            <h4 className="text-[14px] font-bold text-gray-900 mb-2">Regras da casa</h4>
            <div className="text-[13px] text-gray-600 space-y-1.5">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-gray-400" />
                <span>Check-in: após às {house.houseRules.checkInTime} · Check-out: até às {house.houseRules.checkOutTime}</span>
              </div>
              <div>• Máximo de {house.houseRules.maxGuests} hóspedes permitidos</div>
              <div>• {house.houseRules.petsAllowed ? 'Animais de estimação são bem-vindos' : 'Não são permitidos animais de estimação'}</div>
              <div>• {house.houseRules.partiesAllowed ? 'Festas permitidas' : 'Não são permitidas festas ou eventos'}</div>
            </div>
          </div>
        </div>
      </div>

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

        {/* Right Side: Magenta / Crimson Gradient "Reservar" Button */}
        <button
          type="button"
          onClick={handleBookingClick}
          className="bg-gradient-to-r from-[#E61E4D] via-[#E31C5F] to-[#D70466] text-white text-[15px] font-bold px-7 py-3 rounded-xl shadow-md hover:brightness-105 active:scale-95 transition-all cursor-pointer"
        >
          Reservar
        </button>
      </div>
    </div>
  );
};
