export type BookingStatus =
  | 'lead_iniciado'
  | 'aguardando_pagamento'
  | 'em_analise'
  | 'confirmada'
  | 'cancelada'
  | 'concluida';

export type PaymentStatus =
  | 'pendente'
  | 'em_analise'
  | 'pago'
  | 'recusado'
  | 'estornado';

export type PaymentMethod = 'pix' | 'uniaopay' | 'elitepay' | 'syncpay' | 'cartao' | 'transferencia';
export type PixGatewayId = 'uniaopay' | 'elitepay' | 'syncpay';

export type CreatorPermissionStatus = 'none' | 'pending' | 'approved' | 'blocked';
export type CreatorRole = 'creator' | 'manager';

export interface HouseReview {
  id: string;
  authorName: string;
  authorLocation: string;
  authorAvatarUrl: string;
  rating: number; // 1 to 5
  dateText: string; // e.g. "2 meses atrás"
  tripType?: string; // e.g. "Viajou com crianças", "Viajou em casal"
  comment: string;
  createdAt: string;
}

export interface CategoryRatings {
  overallRating: number;
  cleanliness: number;
  accuracy: number;
  checkIn: number;
  communication: number;
  location: number;
  value: number;
  ratingDistribution: {
    5: number; // percentage e.g. 94
    4: number; // percentage e.g. 6
    3: number;
    2: number;
    1: number;
  };
}

export interface HouseListing {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  specs: {
    guests: number;
    bedrooms: number;
    beds: number;
    baths: number;
  };
  rating: number;
  reviewsCount: number;
  isGuestFavorite: boolean;
  host: {
    name: string;
    photoUrl: string;
    isSuperhost: boolean;
    experience: string;
    bio?: string;
    work?: string;
    curiosity?: string;
    responseRate?: string;
    responseTime?: string;
    totalReviewsCount?: number;
    hostRating?: number;
  };
  urgencyBadgeText?: string;
  highlights: Array<{
    id: string;
    icon: 'door' | 'key' | 'sparkles' | 'calendar' | 'shield' | 'clock' | 'map';
    title: string;
    description: string;
  }>;
  images: string[];
  pricing: {
    pricePerNight: number;
    cleaningFee: number;
    serviceFeeRate: number;
    currency: string;
    minNights: number;
    paymentMode?: 'full_online' | 'fee_online_rest_at_property';
    onlineReservationFee?: number;
  };
  amenities: string[];
  houseRules: {
    checkInTime: string;
    checkOutTime: string;
    maxGuests: number;
    petsAllowed: boolean;
    smokingAllowed: boolean;
    partiesAllowed: boolean;
    additionalRules?: string;
  };
  location: {
    address: string;
    city: string;
    state: string;
    country: string;
    neighborhoodDescription?: string;
  };
  checkInSecret: {
    lockPassword?: string;
    wifiNetwork?: string;
    wifiPassword?: string;
    specialInstructions?: string;
  };
  categoryRatings: CategoryRatings;
  reviews: HouseReview[];
  securityFingerprint: {
    hash: string;
    token: string;
    algorithm: string;
    createdAt: string;
    isEncrypted: boolean;
  };
  featured?: boolean;
  status?: 'published' | 'draft';
  createdByProfileId?: string;
  createdByName?: string;
  hostWhatsapp?: string;
  postPaymentAction?: 'whatsapp' | 'back_to_home';
  metrics?: {
    views: number;
    bookingClicks: number;
    leadsCount: number;
    revenue: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ReviewerPreset {
  id: string;
  categoryLabel: string;
  authorName: string;
  authorLocation: string;
  authorAvatarUrl: string;
  tripType: string;
  rating: number;
  comment: string;
  dateText: string;
}

export interface LeadBooking {
  id: string;
  houseId: string;
  houseTitle: string;
  houseSlug: string;
  houseCoverImage?: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  lead: {
    fullName: string;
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
    specialRequests?: string;
  };
  dates: {
    checkIn: string;
    checkOut: string;
    nights: number;
    guests: number;
  };
  pricing: {
    pricePerNight: number;
    subtotal: number;
    cleaningFee: number;
    serviceFee: number;
    discount: number;
    total: number;
    paymentMode?: 'full_online' | 'fee_online_rest_at_property';
    amountDueNow?: number;
    amountDueAtProperty?: number;
  };
  payment: {
    method: PaymentMethod;
    receiptUrl?: string;
    receiptUploadedAt?: string;
    transactionId?: string;
    installments?: number;
    cardBrand?: string;
    cardLastDigits?: string;
    uniaoPayTransactionId?: string;
    uniaoPayPixCode?: string;
    uniaoPayQrBase64?: string;
  };
  affiliateProfileId?: string;
  affiliateCode?: string;
  affiliateName?: string;
  affiliateCommissionRate?: number;
  affiliateCommissionAmount?: number;
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UniaoPayConfig {
  enabled: boolean;
  apiKey: string;
  webhookUrl: string;
  autoApproveOnWebhook: boolean;
  lastTestedAt?: string;
  lastStatus?: 'connected' | 'error' | 'pending';
  hasCredentials?: boolean;
}

export interface ElitePayConfig {
  enabled: boolean;
  apiKey: string;
  apiSecret?: string;
  endpointUrl?: string;
  webhookUrl: string;
  autoApproveOnWebhook: boolean;
  lastTestedAt?: string;
  lastStatus?: 'connected' | 'error' | 'pending';
  hasCredentials?: boolean;
}

export interface SyncPayConfig {
  enabled: boolean;
  clientId: string;
  clientSecret: string;
  webhookUrl: string;
  autoApproveOnWebhook: boolean;
  lastTestedAt?: string;
  lastStatus?: 'connected' | 'error' | 'pending';
  hasCredentials?: boolean;
}

export interface PaymentSettings {
  preferredPixGateway?: 'uniaopay' | 'elitepay' | 'syncpay' | 'both' | 'manual';
  gatewayPriority?: PixGatewayId[];
  autoFallback?: boolean;
  uniaoPay: UniaoPayConfig;
  elitePay: ElitePayConfig;
  syncPay: SyncPayConfig;
  pix: {
    enabled: boolean;
    keyType: 'cpf' | 'cnpj' | 'email' | 'phone' | 'random';
    pixKey: string;
    beneficiaryName: string;
    city: string;
    qrCodeImageUrl?: string;
    copyPasteCode?: string;
    instructions: string;
  };
  creditCard: {
    enabled: boolean;
    maxInstallments: number;
    interestFreeInstallments: number;
    instructions: string;
  };
  bankTransfer: {
    enabled: boolean;
    bankName: string;
    agency: string;
    account: string;
    accountType: string;
    beneficiaryName: string;
    cpfCnpj: string;
    instructions: string;
  };
  requireReceipt: boolean;
}

export interface TelegramSettings {
  botToken: string;
  chatId: string;
  dmRecipients?: Array<{ id: string; chatId: string; label: string }>;
  enabled: boolean;
  events: {
    onNewLead: boolean;
    onBookingRequested: boolean;
    onReceiptUploaded: boolean;
    onBookingConfirmed: boolean;
    onCheckInReminder: boolean;
  };
  lastTestedAt?: string;
  lastStatus?: 'ok' | 'error';
  lastErrorMessage?: string;
}

export interface SiteSettings {
  faviconUrl: string;
  faviconShape?: 'rounded' | 'square';
  brandName: string;
  defaultAffiliateCommissionPercent?: number;
  defaultNetworkOverridePercent?: number;
  updatedAt?: string;
}

export interface NotificationLog {
  id: string;
  timestamp: string;
  type: string;
  message: string;
  status: 'sent' | 'failed' | 'simulated';
  details?: string;
}

export interface LiveLeadSession {
  sessionId: string;
  houseId: string;
  houseTitle: string;
  step: number; // 0 (browsing) or 1 to 4
  status?: 'navegando' | 'preenchendo' | 'pix_gerado' | 'aguardando_pix_manual' | 'pix_manual_enviado' | 'concluido';
  currentAction?: string;
  manualPixCode?: string;
  manualPixSentBy?: string;
  fullName: string;
  whatsapp: string;
  email: string;
  cpf: string;
  city: string;
  state: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  total: number;
  paymentMethod: PaymentMethod;
  updatedAt: string;
}

export interface LeadAccount {
  id: string;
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
  bookingIds: string[];
  autoLoginToken: string;
  creatorStatus?: CreatorPermissionStatus;
  creatorRole?: CreatorRole;
  canApproveUsers?: boolean;
  approvedByProfileId?: string;
  approvedByName?: string;
  creatorRequestedAt?: string;
  creatorApprovedAt?: string;
  creatorNotes?: string;
  affiliateCode?: string;
  referredByProfileId?: string;
  referredByCode?: string;
  referredByName?: string;
  affiliateCommissionRate?: number;
  networkCommissionRate?: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}
