import React, { useState } from 'react';
import {
  ChevronLeft,
  Search,
  ChevronDown,
  KeyRound,
  MessageCircle,
  MapPin,
  Tag,
  Sparkles,
  CheckCircle2,
  Star,
} from 'lucide-react';
import { HouseListing } from '../../types';
import { ASSETS } from '../../utils/assets';
import { usePageShield } from '../../utils/pageShield';

interface HouseReviewsViewProps {
  house: HouseListing;
  onBack: () => void;
  isInsideFrame?: boolean;
}

export const HouseReviewsView: React.FC<HouseReviewsViewProps> = ({
  house,
  onBack,
  isInsideFrame = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  usePageShield(true);
  const [sortBy, setSortBy] = useState<'recentes' | 'melhores' | 'antigos'>('recentes');
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const stripRef = React.useRef<HTMLDivElement>(null);
  const isDragging = React.useRef(false);
  const startX = React.useRef(0);
  const scrollLeftStart = React.useRef(0);

  const handleStripPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stripRef.current) return;
    isDragging.current = true;
    startX.current = e.pageX - stripRef.current.offsetLeft;
    scrollLeftStart.current = stripRef.current.scrollLeft;
  };

  const handleStripPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging.current || !stripRef.current) return;
    const x = e.pageX - stripRef.current.offsetLeft;
    const walk = (x - startX.current) * 1.4;
    stripRef.current.scrollLeft = scrollLeftStart.current - walk;
  };

  const handleStripPointerUp = () => {
    isDragging.current = false;
  };

  const reviews = house.reviews && house.reviews.length > 0 ? house.reviews : [];

  // Filter and sort reviews
  const filteredReviews = reviews
    .filter((rev) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        rev.authorName.toLowerCase().includes(q) ||
        rev.comment.toLowerCase().includes(q) ||
        rev.authorLocation.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (sortBy === 'melhores') return b.rating - a.rating;
      if (sortBy === 'antigos') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  // 100% Real Dynamic Rating & Distribution Calculation
  const totalReviewsCount = reviews.length;
  const ratingCounts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sumRating = 0;
  reviews.forEach((r) => {
    const rounded = Math.min(5, Math.max(1, Math.round(r.rating || 5)));
    ratingCounts[rounded] = (ratingCounts[rounded] || 0) + 1;
    sumRating += (r.rating || 5);
  });

  const computedOverall = totalReviewsCount > 0 ? (sumRating / totalReviewsCount) : house.rating;

  const cat = house.categoryRatings || {
    overallRating: computedOverall,
    cleanliness: 5.0,
    accuracy: 5.0,
    checkIn: 5.0,
    communication: 5.0,
    location: 4.9,
    value: 4.9,
    ratingDistribution: { 5: 96, 4: 4, 3: 0, 2: 0, 1: 0 },
  };

  const getStarPercentage = (stars: number) => {
    if (totalReviewsCount === 0) {
      return (cat.ratingDistribution as any)?.[stars] ?? (stars === 5 ? 100 : 0);
    }
    return Math.round((ratingCounts[stars] / totalReviewsCount) * 100);
  };

  return (
    <div
      className={`w-full bg-white text-[#222222] antialiased flex flex-col select-none ${
        isInsideFrame ? 'h-full overflow-hidden' : 'min-h-screen'
      }`}
    >
      {/* Top Header Bar with Back Arrow (Identical to Image 3) */}
      <div className="px-4 py-3.5 flex items-center justify-between border-b border-gray-100 bg-white sticky top-0 z-30 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="w-9 h-9 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-800 transition-colors cursor-pointer"
          title="Voltar ao anúncio"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="text-xs font-semibold text-gray-500 font-mono truncate max-w-[200px]">
          {house.title}
        </span>
        <div className="w-9 h-9" />
      </div>

      {/* Scrollable Reviews Area */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden pb-10 scrollbar-none">
        {/* TOP LAUREL RATING HERO (Identical to Reference Image 2) */}
        <div className="px-6 pt-5 pb-6 text-center border-b border-gray-100">
          <div className="flex items-center justify-center gap-3">
            {/* Left Laurel */}
            <svg className="w-10 h-16 text-[#222222] shrink-0" viewBox="0 0 24 38" fill="currentColor" stroke="currentColor">
              <path d="M19 3 C13 11 11 25 18 35" fill="none" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M17.5 3.5 C15.5 2 12.5 3 13 5 C13.5 7 16.5 6 17.5 3.5 Z" strokeWidth="0.5" />
              <path d="M14.5 9 C11 8 8 10 9.5 12 C11 14 14 11.5 14.5 9 Z" strokeWidth="0.5" />
              <path d="M17 10.5 C19 9 22 9.5 21.5 12 C21 14 18 13 17 10.5 Z" strokeWidth="0.5" />
              <path d="M12 17 C8.5 16.5 6.5 19 8.5 21 C10.5 23 12.5 19.5 12 17 Z" strokeWidth="0.5" />
              <path d="M15 18 C17.5 16.5 20.5 17.5 20 20 C19.5 22 16.5 20.5 15 18 Z" strokeWidth="0.5" />
              <path d="M11 25 C8 25 7 28 9.5 29.5 C12 31 13 27.5 11 25 Z" strokeWidth="0.5" />
              <path d="M14.5 25.5 C17 24.5 20 26 19 28.5 C18 30.5 15.5 28.5 14.5 25.5 Z" strokeWidth="0.5" />
              <path d="M13.5 32 C10.5 33 10.5 36.5 13.5 36.5 C16 36.5 16.5 33.5 13.5 32 Z" strokeWidth="0.5" />
            </svg>

            <span className="text-[52px] font-extrabold text-[#222222] tracking-tight leading-none">
              {computedOverall.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>

            {/* Right Laurel */}
            <svg className="w-10 h-16 text-[#222222] shrink-0" viewBox="0 0 24 38" fill="currentColor" stroke="currentColor">
              <path d="M5 3 C11 11 13 25 6 35" fill="none" strokeWidth="1.6" strokeLinecap="round" />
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

          <h2 className="text-[17px] font-bold text-[#222222] mt-2">
            {house.isGuestFavorite ? 'Preferido dos hóspedes' : 'Avaliação dos hóspedes'}
          </h2>
          <p className="text-[12px] text-gray-500 mt-1 max-w-[260px] mx-auto leading-relaxed">
            Uma das acomodações mais bem avaliadas, com base em avaliações, comentários e confiabilidade
          </p>
        </div>

        {/* HORIZONTAL CATEGORY BREAKDOWN STRIP (Swipe & Drag-to-Scroll Enabled) */}
        <div className="border-b border-gray-200 relative">
          <div className="px-5 pt-2.5 flex items-center justify-between text-[10px] font-semibold text-gray-400">
            <span>Notas por categoria</span>
            <span>Arraste para o lado →</span>
          </div>
          <div
            ref={stripRef}
            onPointerDown={handleStripPointerDown}
            onPointerMove={handleStripPointerMove}
            onPointerUp={handleStripPointerUp}
            onPointerLeave={handleStripPointerUp}
            className="overflow-x-auto touch-pan-x snap-x scrollbar-none py-3 px-5 cursor-grab active:cursor-grabbing"
          >
          <div className="flex items-center min-w-[580px] gap-6">
            {/* 1. Avaliação Geral with 5 dynamic rating bars */}
            <div className="shrink-0 w-36">
              <span className="text-[13px] font-bold text-gray-900 block mb-1.5">
                Avaliação geral
              </span>
              <div className="space-y-1 text-[11px] text-gray-600 font-mono">
                {[5, 4, 3, 2, 1].map((stars) => {
                  const pct = getStarPercentage(stars);
                  return (
                    <div key={stars} className="flex items-center gap-1.5 leading-none">
                      <span className="w-2.5 text-right font-sans text-[10px] text-gray-500">{stars}</span>
                      <div className="flex-1 h-1 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gray-900 rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Divider */}
            <div className="h-16 w-[1px] bg-gray-200 shrink-0" />

            {/* 2. Limpeza */}
            <div className="shrink-0 flex flex-col justify-between min-h-[82px] min-w-[76px]">
              <div>
                <span className="text-[13px] font-bold text-gray-900 block leading-tight">
                  Limpeza
                </span>
                <span className="text-[13px] font-bold text-gray-900 block mt-0.5">
                  {cat.cleanliness.toFixed(1).replace('.', ',')}
                </span>
              </div>
              <Sparkles className="w-5 h-5 text-gray-800 shrink-0 mt-2" strokeWidth={1.8} />
            </div>

            {/* Divider */}
            <div className="h-16 w-[1px] bg-gray-200 shrink-0" />

            {/* 3. Exatidão do Anúncio */}
            <div className="shrink-0 flex flex-col justify-between min-h-[82px] min-w-[100px]">
              <div>
                <span className="text-[13px] font-bold text-gray-900 block leading-tight">
                  Exatidão
                </span>
                <span className="text-[13px] font-bold text-gray-900 block mt-0.5">
                  {cat.accuracy.toFixed(1).replace('.', ',')}
                </span>
              </div>
              <CheckCircle2 className="w-5 h-5 text-gray-800 shrink-0 mt-2" strokeWidth={1.8} />
            </div>

            {/* Divider */}
            <div className="h-16 w-[1px] bg-gray-200 shrink-0" />

            {/* 4. Check-in */}
            <div className="shrink-0 flex flex-col justify-between min-h-[82px] min-w-[76px]">
              <div>
                <span className="text-[13px] font-bold text-gray-900 block leading-tight">
                  Check-in
                </span>
                <span className="text-[13px] font-bold text-gray-900 block mt-0.5">
                  {cat.checkIn.toFixed(1).replace('.', ',')}
                </span>
              </div>
              <KeyRound className="w-5 h-5 text-gray-800 shrink-0 mt-2" strokeWidth={1.8} />
            </div>

            {/* Divider */}
            <div className="h-16 w-[1px] bg-gray-200 shrink-0" />

            {/* 5. Comunicação */}
            <div className="shrink-0 flex flex-col justify-between min-h-[82px] min-w-[92px]">
              <div>
                <span className="text-[13px] font-bold text-gray-900 block leading-tight">
                  Comunicação
                </span>
                <span className="text-[13px] font-bold text-gray-900 block mt-0.5">
                  {cat.communication.toFixed(1).replace('.', ',')}
                </span>
              </div>
              <MessageCircle className="w-5 h-5 text-gray-800 shrink-0 mt-2" strokeWidth={1.8} />
            </div>

            {/* Divider */}
            <div className="h-16 w-[1px] bg-gray-200 shrink-0" />

            {/* 6. Localização */}
            <div className="shrink-0 flex flex-col justify-between min-h-[82px] min-w-[84px]">
              <div>
                <span className="text-[13px] font-bold text-gray-900 block leading-tight">
                  Localização
                </span>
                <span className="text-[13px] font-bold text-gray-900 block mt-0.5">
                  {cat.location.toFixed(1).replace('.', ',')}
                </span>
              </div>
              <MapPin className="w-5 h-5 text-gray-800 shrink-0 mt-2" strokeWidth={1.8} />
            </div>

            {/* Divider */}
            <div className="h-16 w-[1px] bg-gray-200 shrink-0" />

            {/* 7. Custo-benefício */}
            <div className="shrink-0 flex flex-col justify-between min-h-[82px] min-w-[104px]">
              <div>
                <span className="text-[13px] font-bold text-gray-900 block leading-tight whitespace-nowrap">
                  Custo-benefício
                </span>
                <span className="text-[13px] font-bold text-gray-900 block mt-0.5">
                  {cat.value.toFixed(1).replace('.', ',')}
                </span>
              </div>
              <Tag className="w-5 h-5 text-gray-800 shrink-0 mt-2" strokeWidth={1.8} />
            </div>
          </div>
          </div>
        </div>

        {/* Reviews Section Header & Controls */}
        <div className="px-5 pt-6 space-y-4">
          {/* Count + Sort Button (Identical to Image 3) */}
          <div className="flex items-center justify-between">
            <h2 className="text-[22px] font-bold text-gray-900 tracking-tight leading-tight">
              {reviews.length} comentários
            </h2>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSortDropdown(!showSortDropdown)}
                className="px-3 py-1.5 border border-gray-300 rounded-full text-[13px] font-semibold text-gray-800 flex items-center gap-1.5 hover:bg-gray-50 transition-colors cursor-pointer"
              >
                <span>
                  {sortBy === 'recentes'
                    ? 'Mais recentes'
                    : sortBy === 'melhores'
                    ? 'Melhor avaliação'
                    : 'Mais antigos'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-gray-600" />
              </button>

              {showSortDropdown && (
                <div className="absolute right-0 top-full mt-1.5 w-44 bg-white border border-gray-200 rounded-2xl shadow-xl py-1.5 z-30 text-xs font-semibold">
                  {[
                    { id: 'recentes' as const, label: 'Mais recentes' },
                    { id: 'melhores' as const, label: 'Melhor avaliação' },
                    { id: 'antigos' as const, label: 'Mais antigos' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSortBy(opt.id);
                        setShowSortDropdown(false);
                      }}
                      className={`w-full text-left px-3.5 py-2 flex items-center justify-between transition-colors cursor-pointer ${
                        sortBy === opt.id
                          ? 'bg-pink-50 text-[#E61E4D] font-bold'
                          : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {sortBy === opt.id && <span className="w-1.5 h-1.5 rounded-full bg-[#E61E4D]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Search Bar (Identical to Image 3 pill input) */}
          <div className="relative">
            <Search className="w-4 h-4 text-gray-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar nos comentários"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-gray-50/80 border border-gray-300 rounded-full text-[14px] text-gray-900 outline-none focus:bg-white focus:border-gray-800 transition-colors"
            />
          </div>

          {/* REVIEWS LIST */}
          <div className="space-y-4 pt-2">
            {filteredReviews.length === 0 ? (
              <div className="py-10 text-center text-gray-400 text-sm">
                Nenhum comentário encontrado com o termo "{searchQuery}".
              </div>
            ) : (
              filteredReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 rounded-2xl bg-slate-50/70 border border-gray-100 space-y-2.5"
                >
                  {/* Author Info */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={rev.authorAvatarUrl || ASSETS.REVIEWER_ERIC}
                        alt={rev.authorName}
                        className="w-11 h-11 rounded-full object-cover ring-2 ring-white shadow-2xs shrink-0"
                      />
                      <div className="min-w-0">
                        <h4 className="text-[15px] font-bold text-gray-900 leading-tight truncate">
                          {rev.authorName}
                        </h4>
                        <p className="text-[12px] text-gray-500 mt-0.5 truncate">
                          {rev.authorLocation}
                        </p>
                      </div>
                    </div>
                    {rev.tripType && (
                      <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-white border border-gray-200 text-gray-600 shrink-0">
                        {rev.tripType}
                      </span>
                    )}
                  </div>

                  {/* Rating Stars + Time Ago */}
                  <div className="flex items-center gap-1.5 text-[12px] text-gray-800 font-medium">
                    <div className="flex items-center gap-0.5 text-gray-900">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3 h-3 fill-gray-900 text-gray-900" />
                      ))}
                    </div>
                    <span className="text-gray-400">·</span>
                    <span className="text-gray-600">{rev.dateText}</span>
                  </div>

                  {/* Comment Text */}
                  <p className="text-[14px] leading-[21px] text-gray-800 font-normal">
                    {rev.comment}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
