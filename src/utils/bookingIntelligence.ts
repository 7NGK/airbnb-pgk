import { CategoryRatings, HouseListing, HouseReview, LeadBooking } from '../types';

/**
 * Formats an ISO date string (YYYY-MM-DD) into a short Brazilian Portuguese range label,
 * e.g. "11 – 14 dez." or "28 nov. – 02 dez."
 */
export function formatShortDateRange(checkIn: string, checkOut: string): string {
  const months = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
  const parse = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return { y, m: (m || 1) - 1, d: d || 1 };
  };
  const a = parse(checkIn);
  const b = parse(checkOut);
  if (a.m === b.m && a.y === b.y) {
    return `${a.d} – ${b.d} ${months[a.m]}`;
  }
  return `${a.d} ${months[a.m]} – ${b.d} ${months[b.m]}`;
}

/**
 * Parses YYYY-MM-DD as local midnight Date to avoid UTC timezone off-by-one shifts.
 */
export function parseLocalDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * Formats a Date as YYYY-MM-DD in local time.
 */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(isoDate: string, days: number): string {
  const d = parseLocalDate(isoDate);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

export function diffNights(checkIn: string, checkOut: string): number {
  const dIn = parseLocalDate(checkIn);
  const dOut = parseLocalDate(checkOut);
  return Math.round((dOut.getTime() - dIn.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Checks whether [checkIn, checkOut) overlaps any active booking for the given house.
 * Excludes cancelled bookings and optionally an excluded bookingId (when editing).
 */
export function findBookingConflict(
  houseId: string,
  checkIn: string,
  checkOut: string,
  leads: LeadBooking[],
  excludeBookingId?: string | null
): LeadBooking | undefined {
  const start = parseLocalDate(checkIn).getTime();
  const end = parseLocalDate(checkOut).getTime();
  if (end <= start) return undefined;

  return leads.find((b) => {
    if (b.houseId !== houseId) return false;
    if (excludeBookingId && b.id === excludeBookingId) return false;
    if (b.status === 'cancelada') return false;
    // Only block dates for confirmed or under-review bookings (not abandoned initial leads)
    if (b.status === 'lead_iniciado') return false;

    const bStart = parseLocalDate(b.dates.checkIn).getTime();
    const bEnd = parseLocalDate(b.dates.checkOut).getTime();
    return start < bEnd && end > bStart;
  });
}

/**
 * Finds the next available [checkIn, checkOut] window of `nights` starting from `startFrom` (default: tomorrow).
 */
export function findNextAvailableDates(
  houseId: string,
  leads: LeadBooking[],
  nights = 3,
  startFrom?: string,
  excludeBookingId?: string | null
): { checkIn: string; checkOut: string } {
  const tomorrow = addDays(toIsoDate(new Date()), 1);
  let candidateIn = startFrom && parseLocalDate(startFrom) >= parseLocalDate(tomorrow) ? startFrom : tomorrow;

  for (let i = 0; i < 120; i++) {
    const candidateOut = addDays(candidateIn, Math.max(1, nights));
    const conflict = findBookingConflict(houseId, candidateIn, candidateOut, leads, excludeBookingId);
    if (!conflict) {
      return { checkIn: candidateIn, checkOut: candidateOut };
    }
    // Jump past the conflicting booking's checkOut
    candidateIn = conflict.dates.checkOut > candidateIn ? conflict.dates.checkOut : addDays(candidateIn, 1);
  }

  return { checkIn: candidateIn, checkOut: addDays(candidateIn, Math.max(1, nights)) };
}

/**
 * Recalculates rating, reviewsCount, overallRating, and ratingDistribution from the house's reviews.
 */
export function recalculateHouseRatings(
  reviews: HouseReview[],
  existingCategoryRatings?: CategoryRatings,
  fallbackRating = 4.97
): { rating: number; reviewsCount: number; categoryRatings: CategoryRatings } {
  const baseCategories: CategoryRatings = existingCategoryRatings || {
    overallRating: fallbackRating,
    cleanliness: 5.0,
    accuracy: 5.0,
    checkIn: 5.0,
    communication: 5.0,
    location: 4.9,
    value: 4.9,
    ratingDistribution: { 5: 100, 4: 0, 3: 0, 2: 0, 1: 0 },
  };

  if (!reviews || reviews.length === 0) {
    return {
      rating: fallbackRating,
      reviewsCount: 0,
      categoryRatings: {
        ...baseCategories,
        overallRating: fallbackRating,
      },
    };
  }

  const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;

  for (const r of reviews) {
    const val = Math.min(5, Math.max(1, r.rating || 5));
    const bucket = Math.round(val) as 1 | 2 | 3 | 4 | 5;
    counts[bucket] += 1;
    sum += val;
  }

  const avg = Math.round((sum / reviews.length) * 100) / 100;
  const total = reviews.length;

  return {
    rating: avg,
    reviewsCount: total,
    categoryRatings: {
      ...baseCategories,
      overallRating: avg,
      ratingDistribution: {
        5: Math.round((counts[5] / total) * 100),
        4: Math.round((counts[4] / total) * 100),
        3: Math.round((counts[3] / total) * 100),
        2: Math.round((counts[2] / total) * 100),
        1: Math.round((counts[1] / total) * 100),
      },
    },
  };
}

/**
 * Syncs house.metrics.leadsCount and house.metrics.revenue from the current leads list.
 */
export function syncHouseMetricsFromLeads(houses: HouseListing[], leads: LeadBooking[]): HouseListing[] {
  return houses.map((house) => {
    const houseLeads = leads.filter((l) => l.houseId === house.id && l.status !== 'cancelada');
    const houseRevenue = houseLeads
      .filter((l) => l.status === 'confirmada' || l.paymentStatus === 'pago')
      .reduce((acc, l) => acc + (l.pricing?.total || 0), 0);

    const prevViews = house.metrics?.views || 0;
    const prevClicks = house.metrics?.bookingClicks || 0;

    if (
      house.metrics &&
      house.metrics.leadsCount === houseLeads.length &&
      house.metrics.revenue === houseRevenue
    ) {
      return house;
    }

    return {
      ...house,
      metrics: {
        views: prevViews,
        bookingClicks: prevClicks,
        leadsCount: houseLeads.length,
        revenue: houseRevenue,
      },
    };
  });
}

export interface StayPricingBreakdown {
  subtotal: number;
  cleaningFee: number;
  serviceFee: number;
  grandTotal: number;
  paymentMode: 'full_online' | 'fee_online_rest_at_property';
  amountDueNow: number;
  amountDueAtProperty: number;
}

/**
 * Computes stay pricing breakdown, splitting online reservation fee vs check-in balance
 * when the property creator configured `fee_online_rest_at_property`.
 */
export function calculateStayPricing(
  pricing: HouseListing['pricing'],
  nights: number
): StayPricingBreakdown {
  const safeNights = Math.max(1, nights);
  const subtotal = (pricing.pricePerNight || 0) * safeNights;
  const cleaningFee = pricing.cleaningFee || 0;
  const serviceFee = Math.round(subtotal * (pricing.serviceFeeRate || 0));
  const grandTotal = subtotal + cleaningFee + serviceFee;
  const paymentMode = pricing.paymentMode || 'full_online';

  if (paymentMode === 'fee_online_rest_at_property') {
    const customFee = pricing.onlineReservationFee || 0;
    const rawFee = customFee > 0 ? customFee : cleaningFee + serviceFee;
    const amountDueNow = Math.min(grandTotal, Math.max(0, rawFee));
    const amountDueAtProperty = Math.max(0, grandTotal - amountDueNow);
    return {
      subtotal,
      cleaningFee,
      serviceFee,
      grandTotal,
      paymentMode,
      amountDueNow,
      amountDueAtProperty,
    };
  }

  return {
    subtotal,
    cleaningFee,
    serviceFee,
    grandTotal,
    paymentMode: 'full_online',
    amountDueNow: grandTotal,
    amountDueAtProperty: 0,
  };
}

/**
 * Returns a stable live session ID per browser tab so HousePublicView and BookingFlowModal
 * update the same real-time lead record without creating duplicates.
 */
export function getOrCreateLiveSessionId(): string {
  const key = 'hostsmart_live_session_id';
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    const created = `live-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    sessionStorage.setItem(key, created);
    return created;
  } catch {
    return `live-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }
}
