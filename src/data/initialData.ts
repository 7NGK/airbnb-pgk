import { HouseListing, LeadBooking, PaymentSettings, SiteSettings, TelegramSettings } from '../types';

export const INITIAL_HOUSES: HouseListing[] = [];

export const INITIAL_LEADS: LeadBooking[] = [];

export const INITIAL_PAYMENT_SETTINGS: PaymentSettings = {
  preferredPixGateway: 'both',
  gatewayPriority: ['uniaopay', 'elitepay', 'syncpay'],
  autoFallback: true,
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
  syncPay: {
    enabled: false,
    clientId: '',
    clientSecret: '',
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
