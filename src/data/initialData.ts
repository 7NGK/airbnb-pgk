import { HouseListing, LeadBooking, PaymentSettings, SiteSettings, TelegramSettings } from '../types';

export const INITIAL_HOUSES: HouseListing[] = [];

export const INITIAL_LEADS: LeadBooking[] = [];

export const INITIAL_PAYMENT_SETTINGS: PaymentSettings = {
  preferredPixGateway: 'both',
  gatewayPriority: ['uniaopay', 'elitepay', 'syncpay'],
  autoFallback: true,
  uniaoPay: {
    enabled: false,
    apiKey: '',
    webhookUrl: '',
    autoApproveOnWebhook: true,
    lastStatus: 'pending',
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
  syncPay: {
    enabled: false,
    clientId: '',
    clientSecret: '',
    webhookUrl: '',
    autoApproveOnWebhook: true,
    lastStatus: 'pending',
  },
  pix: {
    enabled: false,
    keyType: 'cnpj',
    pixKey: '',
    beneficiaryName: '',
    city: '',
    copyPasteCode: '',
    instructions:
      'Abra o app do seu banco, escolha a opção PIX Copia e Cola ou escaneie o QR Code abaixo. O pagamento é processado e verificado de forma segura.',
  },
  creditCard: {
    enabled: false,
    maxInstallments: 12,
    interestFreeInstallments: 3,
    instructions:
      'Parcele sua estadia em até 12x no cartão de crédito com aprovação segura e garantia de reserva imediata.',
  },
  bankTransfer: {
    enabled: false,
    bankName: '',
    agency: '',
    account: '',
    accountType: 'Conta Corrente',
    beneficiaryName: '',
    cpfCnpj: '',
    instructions:
      'Efetue a transferência via TED ou DOC e anexe o comprovante com data e horário legíveis.',
  },
  requireReceipt: true,
};

export const INITIAL_SITE_SETTINGS: SiteSettings = {
  faviconUrl: '',
  faviconShape: 'rounded',
  brandName: 'HostSmart',
};

export const INITIAL_TELEGRAM_SETTINGS: TelegramSettings = {
  botToken: '',
  chatId: '',
  enabled: false,
  events: {
    onNewLead: true,
    onBookingRequested: true,
    onReceiptUploaded: true,
    onBookingConfirmed: true,
    onCheckInReminder: true,
  },
};
