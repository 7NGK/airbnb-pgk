import { HouseListing, LeadBooking, PaymentSettings, SiteSettings, TelegramSettings } from '../types';
import { ASSETS } from '../utils/assets';

export const INITIAL_HOUSES: HouseListing[] = [
  {
    id: 'casa-yucca-oasis',
    slug: 'oasis-no-deserto-spa',
    title: 'Um oásis no deserto com spa',
    subtitle: 'Casa inteira em Yucca Valley, Estados Unidos',
    description:
      'Projetada para conectar você à natureza bruta do Parque Nacional de Joshua Tree, esta residência arquitetônica contemporânea combina conforto de luxo com tranquilidade absoluta. Desfrute de um spa jacuzzi privativo aquecido ao ar livre, piscina de pedra natural com vista para o pôr do sol, interiores minimalistas banhados por luz natural e noites com céu estrelado inesquecível.',
    specs: {
      guests: 4,
      bedrooms: 2,
      beds: 2,
      baths: 1,
    },
    rating: 5.0,
    reviewsCount: 4,
    isGuestFavorite: true,
    host: {
      name: 'Jessica',
      photoUrl: ASSETS.HOST_JESSICA,
      isSuperhost: true,
      experience: '2 anos hospedando',
      bio: 'Arquiteta e anfitriã apaixonada pelo deserto californiano. Meu objetivo é proporcionar uma estadia impecável e serena para cada viajante.',
    },
    highlights: [
      {
        id: 'hl-1',
        icon: 'door',
        title: 'Self check-in',
        description: 'Faça check-in sozinho com a fechadura inteligente.',
      },
      {
        id: 'hl-2',
        icon: 'sparkles',
        title: 'Spa e Jacuzzi privativo aquecido',
        description: 'Relaxe na banheira de hidromassagem sob o céu estrelado.',
      },
      {
        id: 'hl-3',
        icon: 'calendar',
        title: 'Cancelamento gratuito',
        description: 'Cancelamento flexível com reembolso total até 48 horas antes da viagem.',
      },
    ],
    images: [
      ASSETS.POOL_JACUZZI,
      ASSETS.LIVING_ROOM,
    ],
    pricing: {
      pricePerNight: 1200,
      cleaningFee: 280,
      serviceFeeRate: 0.05,
      currency: 'R$',
      minNights: 2,
    },
    amenities: [
      'Wi-Fi ultrarrápido (500 Mbps)',
      'Spa / Jacuzzi aquecido privativo',
      'Piscina com vista panorâmica',
      'Ar-condicionado e aquecimento central',
      'Cozinha completa de chef com máquina Nespresso',
      'Estacionamento gratuito para 3 carros',
      'Fechadura eletrônica inteligente',
      'TV 65" 4K com Netflix e Apple TV',
      'Churrasqueira e fogueira externa (Fire Pit)',
      'Máquina de lavar e secar roupas',
      'Roupões de banho e produtos orgânicos',
      'Detector de fumaça e kit primeiros socorros',
    ],
    houseRules: {
      checkInTime: '15:00',
      checkOutTime: '11:00',
      maxGuests: 4,
      petsAllowed: false,
      smokingAllowed: false,
      partiesAllowed: false,
      additionalRules: 'Horário de silêncio a partir das 22h. Não fumar em áreas internas.',
    },
    location: {
      address: '7420 Pioneertown Rd, Yucca Valley, CA 92284',
      city: 'Yucca Valley',
      state: 'Califórnia',
      country: 'Estados Unidos',
      neighborhoodDescription:
        'Localizado a apenas 15 minutos do Joshua Tree National Park e 10 minutos de Pioneertown. Bairro sereno e silencioso.',
    },
    checkInSecret: {
      lockPassword: '8924#',
      wifiNetwork: 'YuccaOasis_Guest_5G',
      wifiPassword: 'desert_paradise_2026',
      specialInstructions:
        'Digite o código 8924 seguido da tecla # no teclado numérico da porta de entrada. A luz verde acenderá.',
    },
    categoryRatings: {
      overallRating: 4.97,
      cleanliness: 5.0,
      accuracy: 5.0,
      checkIn: 5.0,
      communication: 5.0,
      location: 4.9,
      value: 4.9,
      ratingDistribution: {
        5: 96,
        4: 4,
        3: 0,
        2: 0,
        1: 0,
      },
    },
    reviews: [
      {
        id: 'rev-1',
        authorName: 'Eric',
        authorLocation: 'McKinney, EUA',
        authorAvatarUrl: ASSETS.REVIEWER_ERIC,
        rating: 5,
        dateText: '2 meses atrás',
        tripType: 'Viajou com crianças',
        comment:
          'Uma das melhores acomodações em que ficamos no Airbnb. Só gostaríamos de ter ficado mais dias, pois há muito para ver e fazer na região. Não vemos a hora de voltar.',
        createdAt: '2026-09-08T14:20:00Z',
      },
      {
        id: 'rev-2',
        authorName: 'Theo',
        authorLocation: 'Annecy, França',
        authorAvatarUrl: ASSETS.REVIEWER_THEO,
        rating: 5,
        dateText: '2 meses atrás',
        comment:
          'Simplesmente excepcional. O chalé é novo e limpo. Um local incrível que transmite paz e sossego. Se tiver a nossa sorte e o céu estiver sem nuvens, você pode ver a Via Láctea e acordar com um nascer do sol lindo.',
        createdAt: '2026-09-15T18:30:00Z',
      },
      {
        id: 'rev-3',
        authorName: 'Mariana Silva',
        authorLocation: 'São Paulo, Brasil',
        authorAvatarUrl: ASSETS.HOST_JESSICA,
        rating: 5,
        dateText: '3 semanas atrás',
        tripType: 'Viajou em casal',
        comment:
          'O spa aquecido sob o luar de Yucca Valley é uma das experiências mais marcantes que já tivemos. A Jessica foi uma anfitriã impecável e o sistema de self check-in funcionou perfeitamente.',
        createdAt: '2026-10-18T10:15:00Z',
      },
      {
        id: 'rev-4',
        authorName: 'Lucas Andrade',
        authorLocation: 'Curitiba, Brasil',
        authorAvatarUrl: ASSETS.REVIEWER_ERIC,
        rating: 5,
        dateText: '1 mês atrás',
        comment:
          'Lugar deslumbrante, limpeza 10/10 e cama extremamente confortável. As fotos não fazem jus à paz deste deserto.',
        createdAt: '2026-10-05T09:40:00Z',
      },
    ],
    securityFingerprint: {
      hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      token: 'hs_sec_oasis-no-deserto-spa_8f91a27e94a8c',
      algorithm: 'SHA-256 + AES-256-GCM',
      createdAt: '2026-11-08T18:00:00Z',
      isEncrypted: true,
    },
    featured: true,
    status: 'published',
    metrics: {
      views: 0,
      bookingClicks: 0,
      leadsCount: 0,
      revenue: 0,
    },
    createdAt: '2026-10-01T10:00:00Z',
    updatedAt: '2026-11-08T18:00:00Z',
  },
  {
    id: 'casa-buzios-infinity',
    slug: 'villa-paradisica-buzios',
    title: 'Villa Paradisíaca Beira-Mar com Borda Infinita',
    subtitle: 'Casa inteira em Armação dos Búzios, Rio de Janeiro',
    description:
      'Espetacular mansão de frente para o mar na praia da Ferradura. Acesso privativo à praia, 4 suítes climatizadas, deck panorâmico com piscina de borda infinita, espaço gourmet e serviço de concierge.',
    specs: {
      guests: 8,
      bedrooms: 4,
      beds: 5,
      baths: 5,
    },
    rating: 5.0,
    reviewsCount: 2,
    isGuestFavorite: true,
    host: {
      name: 'Carlos Eduardo',
      photoUrl: ASSETS.HOST_JESSICA,
      isSuperhost: true,
      experience: '5 anos hospedando',
      bio: 'Anfitrião profissional em Búzios focado em estadias de alto padrão.',
    },
    highlights: [
      {
        id: 'hl-b1',
        icon: 'door',
        title: 'Check-in com concierge',
        description: 'Recepção personalizada no local com espumante de boas-vindas.',
      },
      {
        id: 'hl-b2',
        icon: 'sparkles',
        title: 'Piscina com borda infinita sobre o mar',
        description: 'Vista deslumbrante de 180 graus para o oceano.',
      },
    ],
    images: [
      ASSETS.LIVING_ROOM,
      ASSETS.POOL_JACUZZI,
    ],
    pricing: {
      pricePerNight: 2400,
      cleaningFee: 350,
      serviceFeeRate: 0.05,
      currency: 'R$',
      minNights: 2,
    },
    amenities: [
      'Piscina com borda infinita',
      'Acesso direto à praia',
      'Ar-condicionado em todas as suítes',
      'Wi-Fi Fibra 600 Mbps',
      'Churrasqueira e forno de pizza',
      'Estacionamento para 4 carros',
      'Cozinha industrial equipada',
    ],
    houseRules: {
      checkInTime: '14:00',
      checkOutTime: '12:00',
      maxGuests: 8,
      petsAllowed: true,
      smokingAllowed: false,
      partiesAllowed: false,
    },
    location: {
      address: 'Av. do Atlântico, 1200 - Ferradura',
      city: 'Armação dos Búzios',
      state: 'Rio de Janeiro',
      country: 'Brasil',
    },
    checkInSecret: {
      lockPassword: '5540#',
      wifiNetwork: 'VillaBuzios_VIP',
      wifiPassword: 'buzios_in_love',
    },
    categoryRatings: {
      overallRating: 4.99,
      cleanliness: 5.0,
      accuracy: 5.0,
      checkIn: 5.0,
      communication: 5.0,
      location: 5.0,
      value: 4.9,
      ratingDistribution: {
        5: 98,
        4: 2,
        3: 0,
        2: 0,
        1: 0,
      },
    },
    reviews: [
      {
        id: 'rev-bz-1',
        authorName: 'Renato Faria',
        authorLocation: 'Belo Horizonte, Brasil',
        authorAvatarUrl: ASSETS.REVIEWER_ERIC,
        rating: 5,
        dateText: '1 mês atrás',
        tripType: 'Viajou em grupo',
        comment:
          'Mansão impecável! A vista da piscina de borda infinita para o mar de Búzios é surreal. Fomos recebidos com extremo carinho.',
        createdAt: '2026-10-10T12:00:00Z',
      },
      {
        id: 'rev-bz-2',
        authorName: 'Juliana Costa',
        authorLocation: 'Rio de Janeiro, Brasil',
        authorAvatarUrl: ASSETS.REVIEWER_THEO,
        rating: 5,
        dateText: '2 meses atrás',
        comment:
          'Casa fantástica, suítes super amplas e acesso privativo à areia. Certamente voltaremos nas próximas férias.',
        createdAt: '2026-09-20T16:00:00Z',
      },
    ],
    securityFingerprint: {
      hash: 'b14a6b248a8d1e2f890c2394589201f9450912a4c892b12390458912839048a1',
      token: 'hs_sec_villa-buzios_948a2bc81e',
      algorithm: 'SHA-256 + AES-256-GCM',
      createdAt: '2026-11-05T14:30:00Z',
      isEncrypted: true,
    },
    featured: false,
    status: 'published',
    metrics: {
      views: 0,
      bookingClicks: 0,
      leadsCount: 0,
      revenue: 0,
    },
    createdAt: '2026-10-15T12:00:00Z',
    updatedAt: '2026-11-05T14:30:00Z',
  },
];

export const INITIAL_LEADS: LeadBooking[] = [];

export const INITIAL_PAYMENT_SETTINGS: PaymentSettings = {
  preferredPixGateway: 'both',
  uniaoPay: {
    enabled: true,
    apiKey: 'up_live_4dfac754f54c28d4f692fa1f58752e66354a36346c589cac',
    webhookUrl: '',
    autoApproveOnWebhook: true,
    lastStatus: 'connected',
  },
  elitePay: {
    enabled: false,
    apiKey: '',
    apiSecret: '',
    endpointUrl: 'https://api.elitepaybr.com/api/v1/deposit',
    webhookUrl: '',
    autoApproveOnWebhook: true,
    lastStatus: 'pending',
  },
  pix: {
    enabled: true,
    keyType: 'cnpj',
    pixKey: '48.912.842/0001-90',
    beneficiaryName: 'HostSmart Locações e Temporadas Ltda',
    city: 'São Paulo - SP',
    copyPasteCode:
      '00020126580014br.gov.bcb.pix01364891284200019052040000530398654074060.005802BR5925HostSmart Locacoes Ltda6009Sao Paulo62070503***6304A1B2',
    instructions:
      'Abra o app do seu banco, escolha a opção PIX Copia e Cola ou escaneie o QR Code abaixo. O pagamento é processado e verificado de forma segura.',
  },
  creditCard: {
    enabled: true,
    maxInstallments: 12,
    interestFreeInstallments: 3,
    instructions:
      'Parcele sua estadia em até 12x no cartão de crédito com aprovação segura e garantia de reserva imediata.',
  },
  bankTransfer: {
    enabled: true,
    bankName: 'Banco Itaú Unibanco (341)',
    agency: '1420',
    account: '09823-4',
    accountType: 'Conta Corrente Jurídica',
    beneficiaryName: 'HostSmart Locações e Temporadas Ltda',
    cpfCnpj: '48.912.842/0001-90',
    instructions:
      'Efetue a transferência via TED ou DOC e anexe o comprovante com data e horário legíveis.',
  },
  requireReceipt: true,
};

export const INITIAL_SITE_SETTINGS: SiteSettings = {
  faviconUrl: '',
  brandName: 'HostSmart',
};

export const INITIAL_TELEGRAM_SETTINGS: TelegramSettings = {
  botToken: '',
  chatId: '',
  enabled: true,
  events: {
    onNewLead: true,
    onBookingRequested: true,
    onReceiptUploaded: true,
    onBookingConfirmed: true,
    onCheckInReminder: true,
  },
  lastStatus: 'ok',
};
