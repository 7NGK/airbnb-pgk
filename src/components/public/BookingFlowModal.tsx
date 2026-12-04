import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Users,
  CheckCircle2,
  Copy,
  Check,
  Upload,
  AlertCircle,
  Clock,
  Shield,
  CreditCard,
  QrCode,
  Building,
  KeyRound,
  Wifi,
  Phone,
  FileText,
  Printer,
  ChevronRight,
  ArrowLeft,
  Sparkles,
  Zap,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { HouseListing, LeadBooking, PaymentMethod } from '../../types';
import {
  AddressSuggestion,
  fetchAddressByCep,
  formatCep,
  searchAddressSuggestions,
} from '../../services/cepService';
import { createElitePayPix, ElitePayPixResponse } from '../../services/elitePayService';
import { createSyncPayPix, SyncPayPixResponse } from '../../services/syncPayService';
import {
  validateFullName,
  validateCpf,
  formatCpf,
  validateWhatsapp,
  formatWhatsapp,
  validateEmail,
  validateCep,
  validateStreet,
  validateNumber,
  validateCity,
  validateUf,
} from '../../services/validationService';
import { createUniaoPayPix, UniaoPayPixResponse } from '../../services/uniaoPayService';
import { ASSETS } from '../../utils/assets';
import { CustomSelect } from '../ui/CustomSelect';
import {
  addDays,
  calculateStayPricing,
  diffNights,
  findBookingConflict,
  findNextAvailableDates,
  getOrCreateLiveSessionId,
  toIsoDate,
} from '../../utils/bookingIntelligence';

interface BookingFlowModalProps {
  house: HouseListing;
  isOpen: boolean;
  onClose: () => void;
  initialBooking?: LeadBooking | null;
  isInsideFrame?: boolean;
  initialCheckIn?: string;
  initialCheckOut?: string;
  onDatesChange?: (dates: { checkIn: string; checkOut: string }) => void;
}

export const BookingFlowModal: React.FC<BookingFlowModalProps> = ({
  house,
  isOpen,
  onClose,
  initialBooking,
  isInsideFrame = false,
  initialCheckIn,
  initialCheckOut,
  onDatesChange,
}) => {
  const {
    paymentSettings,
    createLeadBooking,
    updateLeadBooking,
    leads,
    upsertLiveLeadSession,
    removeLiveLeadSession,
    currentLeadAccount,
    recognizeLeadAccount,
    logoutLeadAccount,
  } = useApp();

  const liveSessionIdRef = React.useRef<string>(getOrCreateLiveSessionId());

  // Multi-step flow state: 1 (Datas), 2 (Dados Lead & Endereço), 3 (Pagamento), 4 (Confirmação/Voucher)
  const [currentStep, setCurrentStep] = useState<number>(initialBooking ? 4 : 1);
  const [bookingId, setBookingId] = useState<string | null>(initialBooking ? initialBooking.id : null);

  // Step 1: Smart Default Dates & Guests (automatically avoids existing conflicts & syncs with inline calendar)
  const initialDates = React.useMemo(() => {
    if (initialBooking) {
      return { checkIn: initialBooking.dates.checkIn, checkOut: initialBooking.dates.checkOut };
    }
    if (initialCheckIn && initialCheckOut) {
      return { checkIn: initialCheckIn, checkOut: initialCheckOut };
    }
    return findNextAvailableDates(house.id, leads, Math.max(3, house.pricing.minNights || 2));
  }, [house.id, initialBooking, initialCheckIn, initialCheckOut]);

  const [checkIn, setCheckIn] = useState<string>(initialDates.checkIn);
  const [checkOut, setCheckOut] = useState<string>(initialDates.checkOut);

  useEffect(() => {
    if (!initialBooking && initialCheckIn && initialCheckOut) {
      setCheckIn(initialCheckIn);
      setCheckOut(initialCheckOut);
    }
  }, [initialBooking, initialCheckIn, initialCheckOut]);
  const [guestsCount, setGuestsCount] = useState<number>(Math.min(house.specs.guests || 2, 2));

  // Step 2: Lead Data & Address with Deep Real Character Validations + Auto-Login Pre-fill
  const [fullName, setFullName] = useState<string>(initialBooking?.lead.fullName || currentLeadAccount?.fullName || '');
  const [cpf, setCpf] = useState<string>(initialBooking?.lead.cpf || currentLeadAccount?.cpf || '');
  const [whatsapp, setWhatsapp] = useState<string>(initialBooking?.lead.whatsapp || currentLeadAccount?.whatsapp || '');
  const [email, setEmail] = useState<string>(initialBooking?.lead.email || currentLeadAccount?.email || '');
  const [cep, setCep] = useState<string>(initialBooking?.lead.cep || currentLeadAccount?.cep || '');
  const [street, setStreet] = useState<string>(initialBooking?.lead.street || currentLeadAccount?.street || '');
  const [number, setNumber] = useState<string>(initialBooking?.lead.number || currentLeadAccount?.number || '');
  const [complement, setComplement] = useState<string>(initialBooking?.lead.complement || currentLeadAccount?.complement || '');
  const [neighborhood, setNeighborhood] = useState<string>(initialBooking?.lead.neighborhood || currentLeadAccount?.neighborhood || '');
  const [city, setCity] = useState<string>(initialBooking?.lead.city || currentLeadAccount?.city || '');
  const [state, setState] = useState<string>(initialBooking?.lead.state || currentLeadAccount?.state || '');
  const [specialRequests, setSpecialRequests] = useState<string>(initialBooking?.lead.specialRequests || '');
  const [autoRecognizedNotice, setAutoRecognizedNotice] = useState<string | null>(
    !initialBooking && currentLeadAccount ? `Auto-login ativo: ${currentLeadAccount.fullName}` : null
  );

  // Touched state for deep real-time feedback
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSearchingCep, setIsSearchingCep] = useState<boolean>(false);
  const [cepNotice, setCepNotice] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [addressSuggestions, setAddressSuggestions] = useState<AddressSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const streetSearchTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // Step 3: Intelligent Priority & Auto-Health Gateways Orchestrator
  const priorityOrder = paymentSettings.gatewayPriority && paymentSettings.gatewayPriority.length > 0
    ? paymentSettings.gatewayPriority
    : (['uniaopay', 'elitepay', 'syncpay'] as const);

  const isGatewayEnabledAndReady = (gw: 'uniaopay' | 'elitepay' | 'syncpay') => {
    if (gw === 'uniaopay') return Boolean(paymentSettings.uniaoPay?.enabled) && paymentSettings.uniaoPay?.lastStatus !== 'error';
    if (gw === 'elitepay') return Boolean(paymentSettings.elitePay?.enabled) && paymentSettings.elitePay?.lastStatus !== 'error';
    return Boolean(paymentSettings.syncPay?.enabled) && paymentSettings.syncPay?.lastStatus !== 'error';
  };

  const orderedPixGateways = priorityOrder.filter(isGatewayEnabledAndReady);
  const isUniaoEnabled = orderedPixGateways.includes('uniaopay');
  const isEliteEnabled = orderedPixGateways.includes('elitepay');
  const isSyncEnabled = orderedPixGateways.includes('syncpay');
  const isManualPixEnabled = Boolean(paymentSettings.pix.enabled);
  const isCardEnabled = Boolean(paymentSettings.creditCard.enabled);

  const availableMethods: PaymentMethod[] = [
    ...orderedPixGateways,
    ...(isManualPixEnabled ? (['pix'] as PaymentMethod[]) : []),
    ...(isCardEnabled ? (['cartao'] as PaymentMethod[]) : []),
  ];

  const defaultPaymentMethod: PaymentMethod = availableMethods[0] || 'pix';

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(defaultPaymentMethod);
  const [installments, setInstallments] = useState<number>(1);
  const [receiptImage, setReceiptImage] = useState<string | null>(initialBooking?.payment.receiptUrl || null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // União 7 Pay, Elite Pay & SyncPay live state
  const [uniaoPayData, setUniaoPayData] = useState<UniaoPayPixResponse | null>(null);
  const [uniaoPayLoading, setUniaoPayLoading] = useState(false);
  const [elitePayData, setElitePayData] = useState<ElitePayPixResponse | null>(null);
  const [elitePayLoading, setElitePayLoading] = useState(false);
  const [syncPayData, setSyncPayData] = useState<SyncPayPixResponse | null>(null);
  const [syncPayLoading, setSyncPayLoading] = useState(false);

  useEffect(() => {
    if (availableMethods.length > 0 && !availableMethods.includes(paymentMethod)) {
      setPaymentMethod(defaultPaymentMethod);
    }
  }, [isUniaoEnabled, isEliteEnabled, isSyncEnabled, isManualPixEnabled, isCardEnabled]);

  // Find active booking from state
  const currentBooking = leads.find((l) => l.id === bookingId) || initialBooking;

  // Nights, validation, conflict detection, and grand total calculations
  const rawNights = diffNights(checkIn, checkOut);
  const nights = Math.max(1, rawNights);
  const minNightsRequired = house.pricing.minNights || 1;
  const todayIso = toIsoDate(new Date());
  const dateConflict = findBookingConflict(house.id, checkIn, checkOut, leads, bookingId);

  const dateValidationError =
    checkIn < todayIso
      ? 'A data de check-in não pode estar no passado.'
      : rawNights <= 0
      ? 'O check-out deve ser posterior ao check-in.'
      : rawNights < minNightsRequired
      ? `Estadia mínima para este imóvel é de ${minNightsRequired} noite(s).`
      : dateConflict
      ? `Estas datas conflitam com uma reserva existente (${dateConflict.dates.checkIn} a ${dateConflict.dates.checkOut}).`
      : null;

  const pricingBreakdown = calculateStayPricing(house.pricing, nights);
  const subtotal = pricingBreakdown.subtotal;
  const cleaningFee = pricingBreakdown.cleaningFee;
  const serviceFee = pricingBreakdown.serviceFee;
  const grandTotal = pricingBreakdown.grandTotal;
  const onlineChargeAmount = pricingBreakdown.amountDueNow;
  const dueAtPropertyAmount = pricingBreakdown.amountDueAtProperty;
  const isSplitPayment = pricingBreakdown.paymentMode === 'fee_online_rest_at_property';

  // Reset PIX charges if online charge changes so the amount is always 100% synced
  useEffect(() => {
    setUniaoPayData(null);
    setElitePayData(null);
    setSyncPayData(null);
  }, [onlineChargeAmount, bookingId]);

  // Stream live lead form progress to Admin Dashboard & Creator Portal in real time
  useEffect(() => {
    if (!isOpen || isInsideFrame) return;
    const hasPixGenerated = Boolean(uniaoPayData || elitePayData || syncPayData);
    const liveStatus: 'preenchendo' | 'pix_gerado' | 'concluido' =
      currentStep >= 4
        ? 'concluido'
        : currentStep === 3 && hasPixGenerated
        ? 'pix_gerado'
        : 'preenchendo';

    const currentAction =
      currentStep === 1
        ? 'Etapa 1: Escolhendo datas e hóspedes'
        : currentStep === 2
        ? fullName.trim()
          ? 'Etapa 2: Preenchendo cadastro e endereço'
          : 'Etapa 2: Iniciando identificação'
        : currentStep === 3
        ? hasPixGenerated
          ? 'Etapa 3: Pix gerado · Aguardando pagamento'
          : 'Etapa 3: Escolhendo forma de pagamento'
        : currentBooking?.status === 'confirmada'
        ? 'Etapa 4: Pagamento confirmado'
        : 'Etapa 4: Comprovante enviado · Em análise';

    upsertLiveLeadSession({
      sessionId: liveSessionIdRef.current,
      houseId: house.id,
      houseTitle: house.title,
      step: currentStep,
      status: liveStatus,
      currentAction,
      fullName,
      whatsapp,
      email,
      cpf,
      city,
      state,
      checkIn,
      checkOut,
      guests: guestsCount,
      total: onlineChargeAmount,
      paymentMethod,
      updatedAt: new Date().toISOString(),
    });
  }, [
    isOpen,
    isInsideFrame,
    house.id,
    house.title,
    currentStep,
    fullName,
    whatsapp,
    email,
    cpf,
    city,
    state,
    checkIn,
    checkOut,
    guestsCount,
    onlineChargeAmount,
    paymentMethod,
    uniaoPayData,
    elitePayData,
    syncPayData,
    currentBooking?.status,
    upsertLiveLeadSession,
  ]);

  // Clean up live session when modal closes after completion or if abandoned empty on Step 1
  useEffect(() => {
    if (!isOpen && (currentStep === 4 || (!fullName.trim() && !whatsapp.trim() && !email.trim()))) {
      removeLiveLeadSession(liveSessionIdRef.current);
    }
  }, [isOpen, currentStep, fullName, whatsapp, email, removeLiveLeadSession]);

  // When step 3 opens, generate PIX charge automatically for the selected gateway
  useEffect(() => {
    if (currentStep === 3 && paymentMethod === 'uniaopay' && !uniaoPayData && !uniaoPayLoading) {
      generateUniaoPayCharge();
    }
    if (currentStep === 3 && paymentMethod === 'elitepay' && !elitePayData && !elitePayLoading) {
      generateElitePayCharge();
    }
    if (currentStep === 3 && paymentMethod === 'syncpay' && !syncPayData && !syncPayLoading) {
      generateSyncPayCharge();
    }
  }, [currentStep, paymentMethod, uniaoPayData, uniaoPayLoading, elitePayData, elitePayLoading, syncPayData, syncPayLoading]);

  const tryFailoverNextGateway = (failedGw: 'uniaopay' | 'elitepay' | 'syncpay') => {
    if (paymentSettings.autoFallback === false) return;
    const nextOnline = orderedPixGateways.find((g) => g !== failedGw);
    if (nextOnline) {
      setPaymentMethod(nextOnline);
    } else if (isManualPixEnabled) {
      setPaymentMethod('pix');
    }
  };

  const generateUniaoPayCharge = async () => {
    setUniaoPayLoading(true);
    try {
      const generatedId = bookingId || `RES-${Math.floor(1000 + Math.random() * 9000)}`;
      const res = await createUniaoPayPix({
        apiKey: paymentSettings.uniaoPay?.apiKey || '',
        amount: onlineChargeAmount,
        description: `Reserva #${generatedId} - ${house.title}${isSplitPayment ? ' (Taxa Online)' : ''}`,
        external_id: generatedId,
        webhook_url: paymentSettings.uniaoPay?.webhookUrl,
      });
      setUniaoPayData(res);
    } catch (err) {
      console.error('Failed to generate União 7 Pay charge:', err);
      tryFailoverNextGateway('uniaopay');
    } finally {
      setUniaoPayLoading(false);
    }
  };

  const generateElitePayCharge = async () => {
    setElitePayLoading(true);
    try {
      const generatedId = bookingId || `RES-${Math.floor(1000 + Math.random() * 9000)}`;
      const res = await createElitePayPix({
        apiKey: paymentSettings.elitePay?.apiKey || '',
        apiSecret: paymentSettings.elitePay?.apiSecret,
        endpointUrl: paymentSettings.elitePay?.endpointUrl,
        amount: onlineChargeAmount,
        description: `Reserva #${generatedId} - ${house.title}${isSplitPayment ? ' (Taxa Online)' : ''}`,
        external_id: generatedId,
        webhook_url: paymentSettings.elitePay?.webhookUrl,
        customerName: fullName.trim() || undefined,
        customerDocument: cpf.trim() || undefined,
      });
      setElitePayData(res);
    } catch (err) {
      console.error('Failed to generate Elite Pay charge:', err);
      tryFailoverNextGateway('elitepay');
    } finally {
      setElitePayLoading(false);
    }
  };

  const generateSyncPayCharge = async () => {
    setSyncPayLoading(true);
    try {
      const generatedId = bookingId || `RES-${Math.floor(1000 + Math.random() * 9000)}`;
      const res = await createSyncPayPix({
        clientId: paymentSettings.syncPay?.clientId || '',
        clientSecret: paymentSettings.syncPay?.clientSecret || '',
        amount: onlineChargeAmount,
        description: `Reserva #${generatedId} - ${house.title}${isSplitPayment ? ' (Taxa Online)' : ''}`,
        external_id: generatedId,
        webhook_url: paymentSettings.syncPay?.webhookUrl,
        customerName: fullName.trim() || undefined,
        customerDocument: cpf.trim() || undefined,
        customerEmail: email.trim() || undefined,
        customerPhone: whatsapp.trim() || undefined,
      });
      setSyncPayData(res);
    } catch (err) {
      console.error('Failed to generate SyncPay charge:', err);
      tryFailoverNextGateway('syncpay');
    } finally {
      setSyncPayLoading(false);
    }
  };

  if (!isOpen) return null;

  // =========================================================================
  // DEEP INPUT HANDLERS & CHARACTER VALIDATIONS
  // =========================================================================

  const handleFullNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Only letters, spaces, accents, hyphens
    const filtered = e.target.value.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ\s'-]/g, '');
    setFullName(filtered);
    setTouched((prev) => ({ ...prev, fullName: true }));
    const val = validateFullName(filtered);
    setFieldErrors((prev) => ({
      ...prev,
      fullName: val.isValid ? '' : val.error || '',
    }));
  };

  const trySmartAccountRecognition = (query: { cpf?: string; email?: string; whatsapp?: string }) => {
    if (currentLeadAccount) return;
    const matched = recognizeLeadAccount(query);
    if (!matched) return;

    if (!fullName && matched.fullName) setFullName(matched.fullName);
    if (!cpf && matched.cpf) setCpf(matched.cpf);
    if (!whatsapp && matched.whatsapp) setWhatsapp(matched.whatsapp);
    if (!email && matched.email) setEmail(matched.email);
    if (!cep && matched.cep) setCep(matched.cep);
    if (!street && matched.street) setStreet(matched.street);
    if (!number && matched.number) setNumber(matched.number);
    if (!complement && matched.complement) setComplement(matched.complement);
    if (!neighborhood && matched.neighborhood) setNeighborhood(matched.neighborhood);
    if (!city && matched.city) setCity(matched.city);
    if (!state && matched.state) setState(matched.state);
    setAutoRecognizedNotice(`Conta reconhecida e sincronizada: ${matched.fullName}`);
  };

  const handleCpfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCpf(e.target.value);
    setCpf(formatted);
    setTouched((prev) => ({ ...prev, cpf: true }));
    if (formatted.replace(/\D/g, '').length === 11) {
      const val = validateCpf(formatted);
      setFieldErrors((prev) => ({
        ...prev,
        cpf: val.isValid ? '' : val.error || '',
      }));
      if (val.isValid) trySmartAccountRecognition({ cpf: formatted });
    } else {
      setFieldErrors((prev) => ({
        ...prev,
        cpf: 'CPF incompleto (11 dígitos)',
      }));
    }
  };

  const handleWhatsappChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatWhatsapp(e.target.value);
    setWhatsapp(formatted);
    setTouched((prev) => ({ ...prev, whatsapp: true }));
    const clean = formatted.replace(/\D/g, '');
    if (clean.length >= 10) {
      const val = validateWhatsapp(formatted);
      setFieldErrors((prev) => ({
        ...prev,
        whatsapp: val.isValid ? '' : val.error || '',
      }));
      if (val.isValid) trySmartAccountRecognition({ whatsapp: formatted });
    } else {
      setFieldErrors((prev) => ({
        ...prev,
        whatsapp: 'Informe DDD + número (10 ou 11 dígitos)',
      }));
    }
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.trim();
    setEmail(val);
    setTouched((prev) => ({ ...prev, email: true }));
    const res = validateEmail(val);
    setFieldErrors((prev) => ({
      ...prev,
      email: res.isValid ? '' : res.error || '',
    }));
    if (res.isValid) trySmartAccountRecognition({ email: val });
  };

  const runPostalRecognition = async (rawValue: string) => {
    const trimmed = rawValue.trim();
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length !== 8 && trimmed.length < 5) return;

    setIsSearchingCep(true);
    setCepNotice({ type: 'info', message: 'Reconhecendo endereço em múltiplas bases...' });
    const res = await fetchAddressByCep(trimmed);
    setIsSearchingCep(false);

    if (res.isValid) {
      if (res.street) setStreet(res.street);
      if (res.neighborhood) setNeighborhood(res.neighborhood);
      if (res.city) setCity(res.city);
      if (res.state) setState(res.state);
      setCepNotice({
        type: 'success',
        message: `${res.street ? res.street + ', ' : ''}${res.city}${res.state ? ' - ' + res.state : ''} (${res.provider || 'Validado'})`,
      });
      setFieldErrors((prev) => ({
        ...prev,
        cep: '',
        street: '',
        city: '',
        state: '',
      }));
    } else {
      setCepNotice({
        type: 'error',
        message: res.error || 'Código não encontrado. Digite sua rua ou cidade abaixo para autocompletar.',
      });
    }
  };

  const handleCepChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCep(e.target.value);
    setCep(formatted);
    setTouched((prev) => ({ ...prev, cep: true }));
    const cleanDigits = formatted.replace(/\D/g, '');

    if (!/[a-zA-Z]/.test(formatted) && cleanDigits.length === 8) {
      await runPostalRecognition(cleanDigits);
    } else if (formatted.trim().length >= 5 && (/[a-zA-Z]/.test(formatted) || cleanDigits.length === 5)) {
      setCepNotice({ type: 'info', message: 'Pressione Tab ou aguarde para reconhecer código postal...' });
    } else {
      setCepNotice(null);
      setFieldErrors((prev) => ({
        ...prev,
        cep: formatted.trim().length > 0 ? '' : 'CEP ou código postal é obrigatório',
      }));
    }
  };

  const handleStreetChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setStreet(val);
    setFieldErrors((prev) => ({ ...prev, street: '' }));

    if (streetSearchTimer.current) clearTimeout(streetSearchTimer.current);
    if (val.trim().length < 3) {
      setAddressSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    streetSearchTimer.current = setTimeout(async () => {
      const results = await searchAddressSuggestions(val);
      setAddressSuggestions(results);
      setShowSuggestions(results.length > 0);
    }, 400);
  };

  const applyAddressSuggestion = (s: AddressSuggestion) => {
    if (s.street) setStreet(s.street);
    if (s.neighborhood) setNeighborhood(s.neighborhood);
    if (s.city) setCity(s.city);
    if (s.state) setState(s.state);
    if (s.postalCode) setCep(formatCep(s.postalCode));
    setShowSuggestions(false);
    setCepNotice({
      type: 'success',
      message: `Endereço reconhecido: ${s.city}${s.state ? ' - ' + s.state : ''}`,
    });
    setFieldErrors((prev) => ({
      ...prev,
      cep: '',
      street: '',
      city: '',
      state: '',
    }));
  };

  // Step 2 Comprehensive Form Validation
  const handleProceedToPayment = async () => {
    const errs: Record<string, string> = {};

    const fnVal = validateFullName(fullName);
    if (!fnVal.isValid) errs.fullName = fnVal.error || 'Nome completo inválido';

    const cpfVal = validateCpf(cpf);
    if (!cpfVal.isValid) errs.cpf = cpfVal.error || 'CPF inválido';

    const waVal = validateWhatsapp(whatsapp);
    if (!waVal.isValid) errs.whatsapp = waVal.error || 'WhatsApp inválido';

    const emVal = validateEmail(email);
    if (!emVal.isValid) errs.email = emVal.error || 'E-mail inválido';

    const cepVal = validateCep(cep);
    if (!cepVal.isValid) errs.cep = cepVal.error || 'CEP inválido';

    const stVal = validateStreet(street);
    if (!stVal.isValid) errs.street = stVal.error || 'Rua/Avenida obrigatória';

    const numVal = validateNumber(number);
    if (!numVal.isValid) errs.number = numVal.error || 'Número obrigatório';

    const cityVal = validateCity(city);
    if (!cityVal.isValid) errs.city = cityVal.error || 'Cidade obrigatória';

    const ufVal = validateUf(state);
    if (!ufVal.isValid) errs.state = ufVal.error || 'UF inválida';

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setTouched({
        fullName: true,
        cpf: true,
        whatsapp: true,
        email: true,
        cep: true,
        street: true,
        number: true,
        city: true,
        state: true,
      });
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      if (!bookingId) {
        const newBooking = await createLeadBooking(
          {
            houseId: house.id,
            houseTitle: house.title,
            houseSlug: house.slug,
            houseCoverImage: house.images[0] || ASSETS.DEFAULT_HOUSE_COVER,
            status: 'aguardando_pagamento',
            paymentStatus: 'pendente',
            lead: {
              fullName: fullName.trim(),
              cpf: cpf.trim(),
              whatsapp: whatsapp.trim(),
              email: email.trim(),
              cep: cep.trim(),
              street: street.trim(),
              number: number.trim(),
              complement: complement.trim(),
              neighborhood: neighborhood.trim(),
              city: city.trim(),
              state: state.trim(),
              specialRequests: specialRequests.trim(),
            },
            dates: {
              checkIn,
              checkOut,
              nights,
              guests: guestsCount,
            },
            pricing: {
              pricePerNight: house.pricing.pricePerNight,
              subtotal,
              cleaningFee,
              serviceFee,
              discount: 0,
              total: grandTotal,
              paymentMode: pricingBreakdown.paymentMode,
              amountDueNow: onlineChargeAmount,
              amountDueAtProperty: dueAtPropertyAmount,
            },
            payment: {
              method: paymentMethod,
            },
          },
          { triggerTelegram: true }
        );
        setBookingId(newBooking.id);
      } else {
        await updateLeadBooking(
          bookingId,
          {
            lead: {
              fullName: fullName.trim(),
              cpf: cpf.trim(),
              whatsapp: whatsapp.trim(),
              email: email.trim(),
              cep: cep.trim(),
              street: street.trim(),
              number: number.trim(),
              complement: complement.trim(),
              neighborhood: neighborhood.trim(),
              city: city.trim(),
              state: state.trim(),
              specialRequests: specialRequests.trim(),
            },
            dates: {
              checkIn,
              checkOut,
              nights,
              guests: guestsCount,
            },
            pricing: {
              pricePerNight: house.pricing.pricePerNight,
              subtotal,
              cleaningFee,
              serviceFee,
              discount: 0,
              total: grandTotal,
              paymentMode: pricingBreakdown.paymentMode,
              amountDueNow: onlineChargeAmount,
              amountDueAtProperty: dueAtPropertyAmount,
            },
            payment: {
              ...(currentBooking?.payment || {}),
              method: paymentMethod,
            },
            status: 'aguardando_pagamento',
          },
          { triggerTelegram: false }
        );
      }
      setCurrentStep(3);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setReceiptImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmPayment = async () => {
    if (!bookingId) return;
    setIsSubmitting(true);

    try {
      await updateLeadBooking(
        bookingId,
        {
          status: 'em_analise',
          paymentStatus: 'em_analise',
          payment: {
            method: paymentMethod,
            receiptUrl: receiptImage || undefined,
            receiptUploadedAt: new Date().toISOString(),
            uniaoPayTransactionId:
              paymentMethod === 'elitepay'
                ? elitePayData?.transaction_id
                : paymentMethod === 'syncpay'
                ? syncPayData?.transaction_id
                : uniaoPayData?.transaction_id,
            uniaoPayPixCode:
              paymentMethod === 'elitepay'
                ? elitePayData?.pix_code
                : paymentMethod === 'syncpay'
                ? syncPayData?.pix_code
                : uniaoPayData?.pix_code,
            uniaoPayQrBase64:
              paymentMethod === 'elitepay'
                ? elitePayData?.qr_base64
                : paymentMethod === 'syncpay'
                ? syncPayData?.qr_base64
                : uniaoPayData?.qr_base64,
          },
        },
        { triggerTelegram: true }
      );
      setCurrentStep(4);
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyPixCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  // Progress Bar percentage calculation: 1=25%, 2=50%, 3=75%, 4=100%
  const progressPercent = currentStep === 1 ? 25 : currentStep === 2 ? 50 : currentStep === 3 ? 75 : 100;

  // Render Step Content
  const renderStepContent = () => (
    <>
      {/* =========================================================================
          STEP 1: DATES & GUESTS
      ========================================================================= */}
      {currentStep === 1 && (
        <div className="space-y-4">
          {/* Mini banner */}
          <div className="flex items-center gap-3.5 p-3 bg-gray-50 rounded-2xl border border-gray-100">
            <img
              src={house.images[0] || ASSETS.DEFAULT_HOUSE_COVER}
              alt={house.title}
              className="w-16 h-16 rounded-xl object-cover ring-1 ring-gray-200"
            />
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-gray-900 leading-snug truncate">{house.title}</h4>
              <p className="text-xs text-gray-500 truncate">{house.subtitle}</p>
              <p className="text-xs font-semibold text-[#E61E4D] mt-1">
                R$ {house.pricing.pricePerNight.toLocaleString('pt-BR')} / noite
              </p>
            </div>
          </div>

          {/* Date pickers */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                Check-in
              </label>
              <input
                type="date"
                min={todayIso}
                value={checkIn}
                onChange={(e) => {
                  const newIn = e.target.value;
                  setCheckIn(newIn);
                  let nextOut = checkOut;
                  if (newIn && diffNights(newIn, checkOut) < minNightsRequired) {
                    nextOut = addDays(newIn, minNightsRequired);
                    setCheckOut(nextOut);
                  }
                  if (newIn && nextOut) {
                    onDatesChange?.({ checkIn: newIn, checkOut: nextOut });
                  }
                }}
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#E61E4D] focus:bg-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                Check-out
              </label>
              <input
                type="date"
                min={addDays(checkIn, 1)}
                value={checkOut}
                onChange={(e) => {
                  const nextOut = e.target.value;
                  setCheckOut(nextOut);
                  if (checkIn && nextOut) {
                    onDatesChange?.({ checkIn, checkOut: nextOut });
                  }
                }}
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#E61E4D] focus:bg-white outline-none"
              />
            </div>
          </div>

          {/* Intelligent Availability / Validation Warning */}
          {dateValidationError && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span className="font-medium">{dateValidationError}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const suggested = findNextAvailableDates(
                    house.id,
                    leads,
                    Math.max(minNightsRequired, 3),
                    checkIn >= todayIso ? checkIn : todayIso,
                    bookingId
                  );
                  setCheckIn(suggested.checkIn);
                  setCheckOut(suggested.checkOut);
                  onDatesChange?.(suggested);
                }}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold text-[11px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Sugerir próximas datas disponíveis</span>
              </button>
            </div>
          )}

          {/* Guests Selector */}
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Número de Hóspedes
            </label>
            <div className="flex items-center justify-between p-3 bg-gray-50 border border-gray-200 rounded-xl">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-900">
                  {guestsCount} {guestsCount === 1 ? 'hóspede' : 'hóspedes'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={guestsCount <= 1}
                  onClick={() => setGuestsCount((prev) => Math.max(1, prev - 1))}
                  className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center font-bold text-gray-700 hover:bg-gray-200 disabled:opacity-40"
                >
                  -
                </button>
                <button
                  type="button"
                  disabled={guestsCount >= house.specs.guests}
                  onClick={() => setGuestsCount((prev) => Math.min(house.specs.guests, prev + 1))}
                  className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center font-bold text-gray-700 hover:bg-gray-200 disabled:opacity-40"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Price Breakdown */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
            <div className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Detalhamento de Valores
            </div>
            <div className="flex justify-between text-xs sm:text-sm text-gray-600">
              <span>
                R$ {house.pricing.pricePerNight.toLocaleString('pt-BR')} x {nights} noites
              </span>
              <span>R$ {subtotal.toLocaleString('pt-BR')}</span>
            </div>
            <div className="flex justify-between text-xs sm:text-sm text-gray-600">
              <span>Taxa de limpeza profissional</span>
              <span>R$ {cleaningFee.toLocaleString('pt-BR')}</span>
            </div>
            <div className="flex justify-between text-xs sm:text-sm text-gray-600">
              <span>Taxa de serviço e concierge</span>
              <span>R$ {serviceFee.toLocaleString('pt-BR')}</span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between text-sm sm:text-base font-bold text-gray-900">
              <span>Total da estadia</span>
              <span className={isSplitPayment ? 'text-gray-900' : 'text-[#E61E4D]'}>
                R$ {grandTotal.toLocaleString('pt-BR')}
              </span>
            </div>
            {isSplitPayment && (
              <div className="pt-2 mt-1 border-t border-dashed border-slate-300 space-y-1.5">
                <div className="flex justify-between text-xs sm:text-sm font-bold text-[#E61E4D]">
                  <span>Pago agora pela página (Taxa):</span>
                  <span>R$ {onlineChargeAmount.toLocaleString('pt-BR')}</span>
                </div>
                <div className="flex justify-between text-xs text-emerald-700 font-semibold">
                  <span>Pago somente no check-in (no local):</span>
                  <span>R$ {dueAtPropertyAmount.toLocaleString('pt-BR')}</span>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={Boolean(dateValidationError)}
            onClick={() => setCurrentStep(2)}
            className="w-full py-3.5 bg-gradient-to-r from-[#E61E4D] to-[#D70466] text-white font-bold rounded-full shadow-md hover:brightness-105 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>Continuar</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* =========================================================================
          STEP 2: LEAD DATA & ADDRESS WITH DEEP REAL CHARACTER VALIDATIONS
      ========================================================================= */}
      {currentStep === 2 && (
        <div className="space-y-4">
          {autoRecognizedNotice ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold truncate">{autoRecognizedNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  logoutLeadAccount();
                  setAutoRecognizedNotice(null);
                  setFullName('');
                  setCpf('');
                  setWhatsapp('');
                  setEmail('');
                  setCep('');
                  setStreet('');
                  setNumber('');
                  setComplement('');
                  setNeighborhood('');
                  setCity('');
                  setState('');
                }}
                className="text-[11px] font-bold text-emerald-700 hover:underline shrink-0 cursor-pointer"
              >
                Trocar conta
              </button>
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 flex items-start gap-2">
              <Shield className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <span>
                Preencha os dados reais do titular da reserva para emissão do comprovante e sincronização automática da sua conta.
              </span>
            </div>
          )}

          {/* Nome Completo com validação de 2 palavras e caracteres alfabéticos */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                Nome Completo do Titular *
              </label>
              {touched.fullName && !fieldErrors.fullName && fullName.trim().length >= 5 && (
                <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Nome Válido
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type="text"
                placeholder="Ex: Matheus Guimarães Oliveira"
                value={fullName}
                onChange={handleFullNameChange}
                onBlur={() => setTouched((p) => ({ ...p, fullName: true }))}
                className={`w-full px-3.5 py-2.5 bg-gray-50 border ${
                  touched.fullName && fieldErrors.fullName
                    ? 'border-red-400 bg-red-50/20'
                    : touched.fullName && fullName.trim().length >= 5
                    ? 'border-emerald-500 bg-emerald-50/20'
                    : 'border-gray-200'
                } rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#E61E4D] focus:bg-white outline-none transition-all`}
              />
            </div>
            {touched.fullName && fieldErrors.fullName && (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {fieldErrors.fullName}
              </p>
            )}
          </div>

          {/* WhatsApp com DDD + CPF Real (Algoritmo da Receita Federal) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* WhatsApp */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                  WhatsApp com DDD *
                </label>
                {touched.whatsapp && !fieldErrors.whatsapp && whatsapp.replace(/\D/g, '').length >= 10 && (
                  <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </span>
                )}
              </div>
              <input
                type="tel"
                placeholder="(11) 98888-7777"
                maxLength={15}
                value={whatsapp}
                onChange={handleWhatsappChange}
                onBlur={() => setTouched((p) => ({ ...p, whatsapp: true }))}
                className={`w-full px-3.5 py-2.5 bg-gray-50 border ${
                  touched.whatsapp && fieldErrors.whatsapp
                    ? 'border-red-400 bg-red-50/20'
                    : touched.whatsapp && !fieldErrors.whatsapp && whatsapp.replace(/\D/g, '').length >= 10
                    ? 'border-emerald-500 bg-emerald-50/20'
                    : 'border-gray-200'
                } rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#E61E4D] focus:bg-white outline-none transition-all`}
              />
              {touched.whatsapp && fieldErrors.whatsapp && (
                <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {fieldErrors.whatsapp}
                </p>
              )}
            </div>

            {/* CPF */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                  CPF do Titular *
                </label>
                {touched.cpf && !fieldErrors.cpf && cpf.replace(/\D/g, '').length === 11 && (
                  <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> CPF Válido
                  </span>
                )}
              </div>
              <input
                type="text"
                placeholder="000.000.000-00"
                maxLength={14}
                value={cpf}
                onChange={handleCpfChange}
                onBlur={() => setTouched((p) => ({ ...p, cpf: true }))}
                className={`w-full px-3.5 py-2.5 bg-gray-50 border ${
                  touched.cpf && fieldErrors.cpf
                    ? 'border-red-400 bg-red-50/20'
                    : touched.cpf && !fieldErrors.cpf && cpf.replace(/\D/g, '').length === 11
                    ? 'border-emerald-500 bg-emerald-50/20'
                    : 'border-gray-200'
                } rounded-xl text-sm font-mono font-medium focus:ring-2 focus:ring-[#E61E4D] focus:bg-white outline-none transition-all`}
              />
              {touched.cpf && fieldErrors.cpf && (
                <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {fieldErrors.cpf}
                </p>
              )}
            </div>
          </div>

          {/* E-mail */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                E-mail para Recebimento do Voucher *
              </label>
              {touched.email && !fieldErrors.email && email.includes('@') && (
                <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </span>
              )}
            </div>
            <input
              type="email"
              placeholder="seu.email@exemplo.com"
              value={email}
              onChange={handleEmailChange}
              onBlur={() => setTouched((p) => ({ ...p, email: true }))}
              className={`w-full px-3.5 py-2.5 bg-gray-50 border ${
                touched.email && fieldErrors.email
                  ? 'border-red-400 bg-red-50/20'
                  : touched.email && !fieldErrors.email && email.includes('@')
                  ? 'border-emerald-500 bg-emerald-50/20'
                  : 'border-gray-200'
              } rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#E61E4D] focus:bg-white outline-none transition-all`}
            />
            {touched.email && fieldErrors.email && (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {fieldErrors.email}
              </p>
            )}
          </div>

          {/* ENDEREÇO RESIDENCIAL COM VIACEP */}
          <div className="pt-2 border-t border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                <Building className="w-4 h-4 text-[#E61E4D]" />
                Endereço Residencial do Hóspede
              </h4>
              <span className="text-[10px] text-emerald-600 font-semibold">Reconhecimento Global Inteligente</span>
            </div>

            {/* CEP / Postal Code Input */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
              <div className="sm:col-span-1">
                <label className="block text-[11px] font-bold text-gray-600 mb-1 whitespace-nowrap">
                  CEP *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="00000-000 ou ZIP"
                    maxLength={12}
                    value={cep}
                    onChange={handleCepChange}
                    onBlur={() => {
                      setTouched((p) => ({ ...p, cep: true }));
                      if (cep.trim().length >= 5 && cep.replace(/\D/g, '').length !== 8) {
                        runPostalRecognition(cep);
                      }
                    }}
                    className={`w-full px-3 py-2 bg-gray-50 border ${
                      touched.cep && fieldErrors.cep
                        ? 'border-red-400 bg-red-50/20'
                        : !fieldErrors.cep && (cep.replace(/\D/g, '').length === 8 || cep.trim().length >= 5)
                        ? 'border-emerald-500 bg-emerald-50/20'
                        : 'border-gray-200'
                    } rounded-xl text-sm font-mono font-medium focus:ring-2 focus:ring-[#E61E4D] focus:bg-white outline-none transition-all`}
                  />
                  {isSearchingCep && (
                    <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                      <div className="w-4 h-4 border-2 border-[#E61E4D] border-t-transparent rounded-full animate-spin" />
                    </div>
                  )}
                </div>
                {touched.cep && fieldErrors.cep && (
                  <p className="text-xs text-red-500 mt-1">{fieldErrors.cep}</p>
                )}
              </div>

              {/* Feedback Message */}
              <div className="sm:col-span-2 flex items-end">
                {cepNotice && (
                  <div
                    className={`w-full p-2 rounded-xl text-xs flex items-center gap-1.5 ${
                      cepNotice.type === 'success'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : cepNotice.type === 'error'
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}
                  >
                    {cepNotice.type === 'success' ? (
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">{cepNotice.message}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Street & Number with Intelligent Autocomplete */}
            <div className="grid grid-cols-3 gap-3 mb-3">
              <div className="col-span-2 relative">
                <label className="block text-[11px] font-bold text-gray-600 mb-1 whitespace-nowrap">
                  Rua / Avenida *
                </label>
                <input
                  type="text"
                  placeholder="Digite sua rua ou cidade..."
                  value={street}
                  onChange={handleStreetChange}
                  onFocus={() => {
                    if (addressSuggestions.length > 0) setShowSuggestions(true);
                  }}
                  className={`w-full px-3 py-2 bg-gray-50 border ${
                    fieldErrors.street ? 'border-red-400' : 'border-gray-200'
                  } rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#E61E4D] focus:bg-white outline-none transition-all`}
                />
                {showSuggestions && addressSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden max-h-48 overflow-y-auto">
                    {addressSuggestions.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => applyAddressSuggestion(s)}
                        className="w-full px-3 py-2 text-left text-xs hover:bg-pink-50 border-b border-gray-100 last:border-b-0 transition-colors cursor-pointer"
                      >
                        <div className="font-bold text-gray-900 truncate">
                          {s.street || s.city}
                          {s.postalCode ? ` · ${s.postalCode}` : ''}
                        </div>
                        <div className="text-[10px] text-gray-500 truncate">{s.displayName}</div>
                      </button>
                    ))}
                  </div>
                )}
                {fieldErrors.street && <p className="text-xs text-red-500 mt-0.5">{fieldErrors.street}</p>}
              </div>

              <div className="col-span-1">
                <label className="block text-[11px] font-bold text-gray-600 mb-1">
                  Número *
                </label>
                <input
                  type="text"
                  placeholder="123 ou S/N"
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  className={`w-full px-3 py-2 bg-gray-50 border ${
                    fieldErrors.number ? 'border-red-400' : 'border-gray-200'
                  } rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#E61E4D] focus:bg-white outline-none transition-all`}
                />
                {fieldErrors.number && <p className="text-xs text-red-500 mt-0.5">{fieldErrors.number}</p>}
              </div>
            </div>

            {/* Complement, Neighborhood, City, State */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">Complemento</label>
                <input
                  type="text"
                  placeholder="Apto, Bloco..."
                  value={complement}
                  onChange={(e) => setComplement(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-[#E61E4D] focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">Bairro</label>
                <input
                  type="text"
                  placeholder="Bairro"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-[#E61E4D] focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">Cidade *</label>
                <input
                  type="text"
                  placeholder="Cidade"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-[#E61E4D] focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">UF *</label>
                <input
                  type="text"
                  placeholder="SP"
                  maxLength={2}
                  value={state}
                  onChange={(e) => setState(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-mono font-bold focus:ring-2 focus:ring-[#E61E4D] focus:bg-white outline-none text-center"
                />
              </div>
            </div>
          </div>

          {/* Pedidos especiais */}
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Pedidos Especiais ou Horário Estimado de Chegada
            </label>
            <textarea
              rows={2}
              placeholder="Ex: Chegaremos por volta das 16h, favor providenciar berço para bebê."
              value={specialRequests}
              onChange={(e) => setSpecialRequests(e.target.value)}
              className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#E61E4D] focus:bg-white outline-none resize-none transition-all"
            />
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleProceedToPayment}
            className="w-full py-3.5 bg-gradient-to-r from-[#E61E4D] to-[#D70466] text-white font-bold rounded-full shadow-md hover:brightness-105 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <span>Validando...</span>
            ) : (
              <>
                <span>Continuar</span>
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      )}

      {/* =========================================================================
          STEP 3: PAYMENT WITH UNIÃO 7 PAY INTEGRATION
      ========================================================================= */}
      {currentStep === 3 && (
        <div className="space-y-4">
          {/* Payment Method Selector */}
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
              Escolha a Forma de Pagamento
            </label>
            <div className={`grid gap-2 ${availableMethods.length <= 2 ? 'grid-cols-2' : availableMethods.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
              {isUniaoEnabled && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('uniaopay')}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all text-center cursor-pointer ${
                    paymentMethod === 'uniaopay'
                      ? 'border-[#E61E4D] bg-pink-50/50 text-[#E61E4D] font-bold shadow-xs'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <Zap className="w-5 h-5 text-[#E61E4D]" />
                  <span className="text-xs">União 7 Pay (PIX)</span>
                </button>
              )}

              {isEliteEnabled && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('elitepay')}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all text-center cursor-pointer ${
                    paymentMethod === 'elitepay'
                      ? 'border-indigo-500 bg-indigo-50/60 text-indigo-700 font-bold shadow-xs'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <Zap className="w-5 h-5 text-indigo-500" />
                  <span className="text-xs">Elite Pay (PIX)</span>
                </button>
              )}

              {isSyncEnabled && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('syncpay')}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all text-center cursor-pointer ${
                    paymentMethod === 'syncpay'
                      ? 'border-cyan-500 bg-cyan-50/60 text-cyan-700 font-bold shadow-xs'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <Zap className="w-5 h-5 text-cyan-500" />
                  <span className="text-xs">SyncPay (PIX)</span>
                </button>
              )}

              {isManualPixEnabled && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('pix')}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all text-center cursor-pointer ${
                    paymentMethod === 'pix'
                      ? 'border-[#E61E4D] bg-pink-50/50 text-[#E61E4D] font-bold shadow-xs'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <QrCode className="w-5 h-5" />
                  <span className="text-xs">PIX Manual</span>
                </button>
              )}

              {isCardEnabled && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cartao')}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all text-center cursor-pointer ${
                    paymentMethod === 'cartao'
                      ? 'border-[#E61E4D] bg-pink-50/50 text-[#E61E4D] font-bold shadow-xs'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <CreditCard className="w-5 h-5" />
                  <span className="text-xs">Cartão</span>
                </button>
              )}
            </div>
          </div>

          {/* UNIÃO 7 PAY SECTION */}
          {paymentMethod === 'uniaopay' && (
            <div className="p-4 bg-gradient-to-b from-pink-50/40 to-slate-50 border border-pink-200 rounded-2xl space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-[#E61E4D]" />
                  União 7 Pay Gateway Oficial
                </span>
                <span className="text-xs font-bold text-[#E61E4D] font-mono">
                  R$ {onlineChargeAmount.toLocaleString('pt-BR')}
                </span>
              </div>

              {uniaoPayLoading ? (
                <div className="py-8 flex flex-col items-center justify-center space-y-2">
                  <div className="w-7 h-7 border-3 border-[#E61E4D] border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs font-medium text-gray-600">
                    Gerando QR Code PIX na União 7 Pay...
                  </span>
                </div>
              ) : (
                <>
                  {/* Transaction ID Pill */}
                  <div className="flex items-center justify-between text-[11px] text-gray-500 bg-white p-2 rounded-lg border border-gray-200">
                    <span>ID da Transação:</span>
                    <strong className="font-mono text-gray-800">
                      {uniaoPayData?.transaction_id || `up_tx_${bookingId || '1020'}`}
                    </strong>
                  </div>

                  {/* QR Code display */}
                  <div className="flex flex-col items-center justify-center p-3 bg-white rounded-xl border border-gray-200">
                    {uniaoPayData?.qr_base64 ? (
                      <img
                        src={uniaoPayData.qr_base64}
                        alt="QR Code União 7 Pay"
                        className="w-44 h-44 object-contain rounded"
                      />
                    ) : (
                      <div className="w-44 h-44 border-2 border-dashed border-[#E61E4D]/40 rounded-xl flex flex-col items-center justify-center p-3 text-center bg-pink-50/30">
                        <QrCode className="w-16 h-16 text-[#E61E4D] mb-1" />
                        <span className="text-[11px] font-bold text-gray-900">QR Code PIX Ativo</span>
                        <span className="text-[10px] text-gray-500">Escaneie pelo app do banco</span>
                      </div>
                    )}

                    <span className="text-[11px] text-gray-400 mt-2">
                      Tempo de expiração: 30 minutos
                    </span>
                  </div>

                  {/* PIX Copia e Cola Box */}
                  <div className="p-3 bg-white border border-gray-200 rounded-xl space-y-1.5">
                    <div className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">
                      PIX Copia e Cola União 7 Pay:
                    </div>
                    <div className="font-mono text-[11px] text-gray-800 break-all p-2 bg-gray-50 rounded-lg max-h-16 overflow-y-auto">
                      {uniaoPayData?.pix_code ||
                        uniaoPayData?.payment?.pix_copia_cola ||
                        '00020126580014br.gov.bcb.pix0136up_tx_r1_98765432152040000530398654050.005802BR5915UNIAO 7 PAY'}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        copyPixCode(
                          uniaoPayData?.pix_code ||
                            uniaoPayData?.payment?.pix_copia_cola ||
                            '00020126...'
                        )
                      }
                      className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode ? 'Código PIX Copiado!' : 'Copiar Código PIX'}</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-gray-600 leading-relaxed text-center">
                    Após realizar a transferência no seu banco, o sistema reconhece o pagamento via webhook e desbloqueia o voucher com a senha da fechadura eletrônica.
                  </p>
                </>
              )}
            </div>
          )}

          {/* ELITE PAY SECTION */}
          {paymentMethod === 'elitepay' && (
            <div className="p-4 bg-gradient-to-b from-indigo-50/50 to-slate-50 border border-indigo-200 rounded-2xl space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-indigo-600" />
                  Elite Pay Gateway PIX
                </span>
                <span className="text-xs font-bold text-indigo-600 font-mono">
                  R$ {onlineChargeAmount.toLocaleString('pt-BR')}
                </span>
              </div>

              {elitePayLoading ? (
                <div className="py-8 flex flex-col items-center justify-center space-y-2">
                  <div className="w-7 h-7 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs font-medium text-gray-600">
                    Gerando QR Code PIX na Elite Pay...
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-[11px] text-gray-500 bg-white p-2 rounded-lg border border-gray-200">
                    <span>ID da Transação:</span>
                    <strong className="font-mono text-gray-800">
                      {elitePayData?.transaction_id || `ep_tx_${bookingId || '1020'}`}
                    </strong>
                  </div>

                  <div className="flex flex-col items-center justify-center p-3 bg-white rounded-xl border border-gray-200">
                    {elitePayData?.qr_base64 ? (
                      <img
                        src={elitePayData.qr_base64}
                        alt="QR Code Elite Pay"
                        className="w-44 h-44 object-contain rounded"
                      />
                    ) : (
                      <div className="w-44 h-44 border-2 border-dashed border-indigo-400/50 rounded-xl flex flex-col items-center justify-center p-3 text-center bg-indigo-50/30">
                        <QrCode className="w-16 h-16 text-indigo-600 mb-1" />
                        <span className="text-[11px] font-bold text-gray-900">QR Code Elite Pay</span>
                        <span className="text-[10px] text-gray-500">Escaneie pelo app do banco</span>
                      </div>
                    )}

                    <span className="text-[11px] text-gray-400 mt-2">
                      Tempo de expiração: 30 minutos
                    </span>
                  </div>

                  <div className="p-3 bg-white border border-gray-200 rounded-xl space-y-1.5">
                    <div className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">
                      PIX Copia e Cola Elite Pay:
                    </div>
                    <div className="font-mono text-[11px] text-gray-800 break-all p-2 bg-gray-50 rounded-lg max-h-16 overflow-y-auto">
                      {elitePayData?.pix_code || 'Gerando código EMV PIX Elite Pay...'}
                    </div>

                    <button
                      type="button"
                      onClick={() => copyPixCode(elitePayData?.pix_code || '')}
                      className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode ? 'Código PIX Copiado!' : 'Copiar Código PIX'}</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-gray-600 leading-relaxed text-center">
                    Após realizar a transferência via Elite Pay, o sistema confirma o pagamento via webhook e libera o seu voucher automaticamente.
                  </p>
                </>
              )}
            </div>
          )}

          {/* SYNCPAY SECTION */}
          {paymentMethod === 'syncpay' && (
            <div className="p-4 bg-gradient-to-b from-cyan-50/50 to-slate-50 border border-cyan-200 rounded-2xl space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-cyan-600" />
                  SyncPay Gateway PIX
                </span>
                <span className="text-xs font-bold text-cyan-600 font-mono">
                  R$ {onlineChargeAmount.toLocaleString('pt-BR')}
                </span>
              </div>

              {syncPayLoading ? (
                <div className="py-8 flex flex-col items-center justify-center space-y-2">
                  <div className="w-7 h-7 border-3 border-cyan-600 border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs font-medium text-gray-600">
                    Gerando cobrança PIX na SyncPay...
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-[11px] text-gray-500 bg-white p-2 rounded-lg border border-gray-200">
                    <span>Identificador:</span>
                    <strong className="font-mono text-gray-800">
                      {syncPayData?.transaction_id || `sp_tx_${bookingId || '1020'}`}
                    </strong>
                  </div>

                  <div className="p-3 bg-white border border-gray-200 rounded-xl space-y-1.5">
                    <div className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">
                      PIX Copia e Cola SyncPay:
                    </div>
                    <div className="font-mono text-[11px] text-gray-800 break-all p-2 bg-gray-50 rounded-lg max-h-20 overflow-y-auto">
                      {syncPayData?.pix_code || 'Gerando código PIX SyncPay...'}
                    </div>

                    <button
                      type="button"
                      data-allow-copy="true"
                      onClick={() => copyPixCode(syncPayData?.pix_code || '')}
                      className="w-full py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode ? 'Código PIX Copiado!' : 'Copiar Código PIX'}</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-gray-600 leading-relaxed text-center">
                    Após realizar o pagamento via SyncPay, o sistema confirma automaticamente via webhook e libera o voucher com a senha de acesso.
                  </p>
                </>
              )}
            </div>
          )}

          {/* Standard PIX Section */}
          {paymentMethod === 'pix' && (
            <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-emerald-700" />
                  Chave PIX Manual
                </span>
                <span className="text-xs font-bold text-[#E61E4D]">
                  Total agora: R$ {onlineChargeAmount.toLocaleString('pt-BR')}
                </span>
              </div>

              <div className="p-2.5 bg-white border border-emerald-300 rounded-xl flex items-center justify-between gap-2">
                <div className="truncate">
                  <div className="text-[10px] text-gray-400 uppercase font-semibold">
                    Chave ({paymentSettings.pix.keyType.toUpperCase()}):
                  </div>
                  <div className="font-mono text-xs font-bold text-gray-900 truncate">
                    {paymentSettings.pix.pixKey}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(paymentSettings.pix.pixKey);
                    setCopiedKey(true);
                    setTimeout(() => setCopiedKey(false), 2000);
                  }}
                  className="px-2.5 py-1.5 bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 shrink-0"
                >
                  {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey ? 'Copiado!' : 'Copiar'}</span>
                </button>
              </div>

              <div className="text-xs text-gray-600">
                <strong>Beneficiário:</strong> {paymentSettings.pix.beneficiaryName} · {paymentSettings.pix.city}
              </div>
            </div>
          )}

          {/* Card Section */}
          {paymentMethod === 'cartao' && (
            <div className="p-4 bg-gray-50 border border-gray-200 rounded-2xl space-y-3">
              <label className="block text-xs font-bold text-gray-700 uppercase">
                Selecione o Parcelamento:
              </label>
              <CustomSelect
                value={String(installments)}
                onChange={(val) => setInstallments(Number(val))}
                options={Array.from({ length: paymentSettings.creditCard.maxInstallments }).map((_, idx) => {
                  const num = idx + 1;
                  const parcelValue = onlineChargeAmount / num;
                  const isFree = num <= paymentSettings.creditCard.interestFreeInstallments;
                  return {
                    value: String(num),
                    label: `${num}x de R$ ${parcelValue.toFixed(2).replace('.', ',')} ${isFree ? '(Sem juros)' : ''}`,
                  };
                })}
              />
            </div>
          )}

          {/* Receipt Upload (Opcional ou Obrigatório) */}
          <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                <Upload className="w-4 h-4 text-[#E61E4D]" />
                Comprovante de Pagamento
              </label>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  paymentSettings.requireReceipt && paymentMethod !== 'uniaopay'
                    ? 'bg-pink-100 text-[#E61E4D]'
                    : 'bg-slate-200/70 text-gray-500'
                }`}
              >
                {paymentMethod === 'uniaopay'
                  ? 'Automático via Webhook (Opcional)'
                  : paymentSettings.requireReceipt
                  ? 'Obrigatório'
                  : 'Opcional'}
              </span>
            </div>

            {receiptImage ? (
              <div className="relative rounded-xl overflow-hidden border border-gray-200 max-h-40 bg-white flex items-center justify-center p-2">
                <img src={receiptImage} alt="Comprovante" className="max-h-36 object-contain rounded" />
                <button
                  type="button"
                  onClick={() => setReceiptImage(null)}
                  className="absolute top-2 right-2 p-1 bg-red-600 text-white rounded-full text-xs shadow-md"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center py-4 px-3 border border-dashed border-gray-300 rounded-xl cursor-pointer hover:bg-white transition-colors bg-white/50">
                <Upload className="w-6 h-6 text-gray-400 mb-1" />
                <span className="text-xs font-bold text-gray-700">Anexar comprovante de pagamento</span>
                <span className="text-[10px] text-gray-400">PNG, JPG ou PDF</span>
                <input type="file" accept="image/*,.pdf" onChange={handleReceiptUpload} className="hidden" />
              </label>
            )}
          </div>

          <button
            type="button"
            disabled={
              isSubmitting ||
              (paymentSettings.requireReceipt && paymentMethod !== 'uniaopay' && !receiptImage)
            }
            onClick={handleConfirmPayment}
            className="w-full py-3.5 bg-gradient-to-r from-[#E61E4D] to-[#D70466] text-white font-bold rounded-full shadow-md hover:brightness-105 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <span>Confirmando...</span>
            ) : (
              <>
                <span>Confirmar e Pagar</span>
                <CheckCircle2 className="w-5 h-5" />
              </>
            )}
          </button>
        </div>
      )}

      {/* =========================================================================
          STEP 4: CONFIRMATION & VOUCHER
      ========================================================================= */}
      {currentStep === 4 && (
        <div className="space-y-4">
          {currentBooking?.status === 'confirmada' ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-emerald-950 flex items-center gap-1.5">
                  <span>Reserva Confirmada com Sucesso!</span>
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                </h3>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Seu pagamento foi aprovado pelo anfitrião. As orientações de chegada serão enviadas diretamente pelo anfitrião no seu WhatsApp.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3">
              <Clock className="w-6 h-6 text-amber-600 shrink-0 mt-0.5 animate-pulse" />
              <div>
                <h3 className="text-sm font-bold text-amber-950">
                  Solicitação Enviada · Pagamento em Análise
                </h3>
                <p className="text-xs text-amber-800 mt-0.5">
                  Recebemos o registro da reserva #{bookingId} e o anfitrião já foi notificado. Você receberá a confirmação e as orientações diretamente no seu WhatsApp e e-mail.
                </p>
              </div>
            </div>
          )}

          {/* BOOKING SUMMARY CARD (Sem expor fechadura, Wi-Fi ou endereço privado) */}
          <div className="bg-white border-2 border-gray-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="bg-[#222222] text-white p-4 flex items-center justify-between">
              <div>
                <div className="text-[10px] tracking-widest uppercase font-semibold text-gray-400">
                  Comprovante de Solicitação
                </div>
                <div className="text-base font-extrabold">{house.title}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-gray-400">Reserva Nº</div>
                <div className="font-mono font-bold text-sm text-[#FF5A5F]">
                  #{currentBooking?.id || bookingId || 'RES-1020'}
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4 text-xs">
              {/* Guest Info */}
              <div className="grid grid-cols-2 gap-3 pb-3 border-b border-gray-100">
                <div>
                  <span className="text-gray-400 text-[10px] uppercase block font-semibold">Hóspede Titular</span>
                  <strong className="text-gray-900 text-sm block truncate">
                    {currentBooking?.lead.fullName || fullName}
                  </strong>
                  <span className="text-gray-500">{currentBooking?.lead.whatsapp || whatsapp}</span>
                </div>
                <div>
                  <span className="text-gray-400 text-[10px] uppercase block font-semibold">Hóspedes / Quartos</span>
                  <strong className="text-gray-900 text-sm block">
                    {currentBooking?.dates.guests || guestsCount} pessoas
                  </strong>
                  <span className="text-gray-500">
                    {house.specs.bedrooms} quartos · {house.specs.beds} camas
                  </span>
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-3 pb-3 border-b border-gray-100">
                <div className="p-2.5 bg-gray-50 rounded-xl">
                  <span className="text-gray-400 text-[10px] uppercase font-bold block">Check-in</span>
                  <strong className="text-gray-900 text-sm block">
                    {currentBooking?.dates.checkIn || checkIn}
                  </strong>
                  <span className="text-gray-500 text-[11px]">A partir das {house.houseRules.checkInTime}</span>
                </div>
                <div className="p-2.5 bg-gray-50 rounded-xl">
                  <span className="text-gray-400 text-[10px] uppercase font-bold block">Check-out</span>
                  <strong className="text-gray-900 text-sm block">
                    {currentBooking?.dates.checkOut || checkOut}
                  </strong>
                  <span className="text-gray-500 text-[11px]">Até às {house.houseRules.checkOutTime}</span>
                </div>
              </div>

              {/* Location Summary (City/State only) + Total */}
              <div className="flex items-center justify-between pt-1">
                <div>
                  <span className="text-gray-400 text-[10px] uppercase block font-semibold">Localização</span>
                  <span className="text-gray-700 font-medium text-xs">
                    {house.location.city}, {house.location.state}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-gray-400 text-[10px] uppercase block font-semibold">
                    {isSplitPayment ? 'Taxa Paga pela Página' : 'Total da Reserva'}
                  </span>
                  <strong className="text-sm font-extrabold text-[#E61E4D] font-mono">
                    R$ {(currentBooking?.pricing.amountDueNow ?? onlineChargeAmount).toLocaleString('pt-BR')}
                  </strong>
                  {isSplitPayment && (
                    <span className="block text-[10px] text-emerald-700 font-semibold mt-0.5">
                      Restante no check-in: R$ {(currentBooking?.pricing.amountDueAtProperty ?? dueAtPropertyAmount).toLocaleString('pt-BR')}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="py-3 px-3 rounded-xl border border-gray-300 font-bold text-xs text-gray-700 hover:bg-gray-50 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir Voucher</span>
            </button>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `Olá! Minha reserva #${currentBooking?.id || bookingId} na casa "${house.title}" foi registrada no HostSmart.`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="py-3 px-3 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Phone className="w-4 h-4" />
              <span>Enviar no WhatsApp</span>
            </a>
          </div>
        </div>
      )}
    </>
  );

  const containerContent = (
    <>
      {/* Top Header */}
      <div className="border-b border-gray-100 bg-white shrink-0">
        <div className={`px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between ${isInsideFrame ? '' : 'max-w-2xl mx-auto w-full'}`}>
        <div className="flex items-center gap-2 sm:gap-3">
          {currentStep > 1 && currentStep < 4 ? (
            <button
              onClick={() => setCurrentStep((prev) => prev - 1)}
              className="p-1 sm:p-1.5 rounded-full text-gray-700 hover:bg-gray-100 active:scale-95 transition-all cursor-pointer"
              title="Voltar etapa anterior"
            >
              <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          ) : (
            <div className="w-1" />
          )}
          <div>
            <h2 className="text-sm sm:text-base font-bold text-gray-900 leading-tight">
              {currentStep === 1 && '1. Período e Hóspedes'}
              {currentStep === 2 && '2. Dados e Endereço'}
              {currentStep === 3 && '3. Pagamento Seguro'}
              {currentStep === 4 && '4. Confirmação & Voucher'}
            </h2>
            <p className="text-[11px] sm:text-xs text-gray-500 mt-0.5 truncate max-w-[190px] sm:max-w-xs font-medium">
              {house.title}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Step Counter Pill */}
          <span className="text-xs font-bold text-slate-500">
            {currentStep}/4
          </span>

          <button
            onClick={onClose}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
        </div>
      </div>

      {/* =========================================================================
          BARRA DE PROGRESSO ANIMADA (PROGRESS BAR SOLICITADA)
      ========================================================================= */}
      <div className="w-full bg-gray-100 h-1.5 shrink-0 overflow-hidden relative">
        <div
          className="h-full bg-gradient-to-r from-[#E61E4D] via-[#FF385C] to-[#D70466] transition-all duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Sub-header step indicator banner */}
      <div className="bg-slate-50 border-b border-gray-100 shrink-0">
        <div className={`px-4 sm:px-6 py-1.5 flex items-center justify-between text-[11px] text-gray-500 font-medium ${isInsideFrame ? '' : 'max-w-2xl mx-auto w-full'}`}>
          <span>Progresso da Reserva:</span>
          <strong className="text-[#E61E4D] font-bold">
            {progressPercent}% concluído
          </strong>
        </div>
      </div>

      {/* Scrollable Content Body */}
      <div className="flex-1 overflow-y-auto">
        <div className={`p-4 sm:p-6 space-y-4 sm:space-y-5 ${isInsideFrame ? '' : 'max-w-2xl mx-auto w-full pb-10'}`}>
          {renderStepContent()}
        </div>
      </div>
    </>
  );

  if (isInsideFrame) {
    return (
      <div className="absolute inset-0 z-40 bg-white flex flex-col overflow-hidden animate-in fade-in duration-150">
        {containerContent}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col w-full h-[100dvh] overflow-hidden pb-[env(safe-area-inset-bottom)] animate-in fade-in duration-150">
      {containerContent}
    </div>
  );
};
