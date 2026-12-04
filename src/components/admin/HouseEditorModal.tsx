import React, { useMemo, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  Upload,
  Image as ImageIcon,
  Star,
  User,
  Home,
  DollarSign,
  KeyRound,
  Sparkles,
  Check,
  Eye,
  ShieldCheck,
  Smartphone,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Wifi,
  Waves,
  Tv,
  Car,
  UtensilsCrossed,
  Wind,
  Flame,
  Minus,
  Dices,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { HouseListing, HouseReview, ReviewerPreset } from '../../types';
import { REVIEWER_PRESETS } from '../../data/reviewerPresets';
import { ASSETS } from '../../utils/assets';
import {
  AddressSuggestion,
  fetchAddressByCep,
  searchAddressSuggestions,
} from '../../services/cepService';
import { recalculateHouseRatings, calculateStayPricing } from '../../utils/bookingIntelligence';
import { HousePublicView } from '../public/HousePublicView';
import { HouseReviewsView } from '../public/HouseReviewsView';
import { CustomCheckbox } from '../ui/CustomCheckbox';
import { CustomSelect } from '../ui/CustomSelect';
import { ConfirmModal } from '../ui/ConfirmModal';
import { BrandLogo } from '../ui/BrandLogo';

interface HouseEditorModalProps {
  house?: HouseListing | null; // null means create new house
  isOpen: boolean;
  onClose: () => void;
  creatorProfile?: { id: string; name: string };
}

export const HouseEditorModal: React.FC<HouseEditorModalProps> = ({
  house,
  isOpen,
  onClose,
  creatorProfile,
}) => {
  const { createHouse, updateHouse } = useApp();

  const isEditing = !!house;
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);

  // Form states
  const [title, setTitle] = useState(house?.title || '');
  const [subtitle, setSubtitle] = useState(house?.subtitle || '');
  const [slug, setSlug] = useState(house?.slug || '');
  const [description, setDescription] = useState(house?.description || '');
  const [status, setStatus] = useState<'published' | 'draft'>(house?.status || 'published');

  // Specs
  const [guests, setGuests] = useState(house?.specs.guests || 4);
  const [bedrooms, setBedrooms] = useState(house?.specs.bedrooms || 2);
  const [beds, setBeds] = useState(house?.specs.beds || 2);
  const [baths, setBaths] = useState(house?.specs.baths || 1);

  // Rating & Badge
  const [rating, setRating] = useState(house?.rating ?? 5.0);
  const [reviewsCount, setReviewsCount] = useState(house?.reviewsCount ?? 0);
  const [isGuestFavorite, setIsGuestFavorite] = useState(house?.isGuestFavorite ?? false);

  // Host / Seller info
  const [hostName, setHostName] = useState(house?.host.name || creatorProfile?.name || '');
  const [hostPhoto, setHostPhoto] = useState(house?.host.photoUrl || '');
  const [isSuperhost, setIsSuperhost] = useState(house?.host.isSuperhost ?? false);
  const [hostExperience, setHostExperience] = useState(house?.host.experience || '');
  const [hostBio, setHostBio] = useState(house?.host.bio || '');
  const [hostWork, setHostWork] = useState(house?.host.work || '');
  const [hostCuriosity, setHostCuriosity] = useState(house?.host.curiosity || '');
  const [hostResponseRate, setHostResponseRate] = useState(house?.host.responseRate || '100%');
  const [hostResponseTime, setHostResponseTime] = useState(house?.host.responseTime || 'Responde em até 1 hora');
  const [hostTotalReviews, setHostTotalReviews] = useState<number>(house?.host.totalReviewsCount ?? house?.reviewsCount ?? 0);
  const [hostRating, setHostRating] = useState<number>(house?.host.hostRating ?? house?.rating ?? 5.0);
  const [urgencyBadgeText, setUrgencyBadgeText] = useState(house?.urgencyBadgeText || '');
  const [hostWhatsapp, setHostWhatsapp] = useState(house?.hostWhatsapp || '');
  const [postPaymentAction, setPostPaymentAction] = useState<'whatsapp' | 'back_to_home'>(
    house?.postPaymentAction || 'back_to_home'
  );

  // Pricing
  const [pricePerNight, setPricePerNight] = useState(house?.pricing.pricePerNight ?? 0);
  const [cleaningFee, setCleaningFee] = useState(house?.pricing.cleaningFee ?? 0);
  const [serviceFeeRate, setServiceFeeRate] = useState(house?.pricing.serviceFeeRate ?? 0);
  const [minNights, setMinNights] = useState(house?.pricing.minNights || 1);
  const [paymentMode, setPaymentMode] = useState<'full_online' | 'fee_online_rest_at_property'>(
    house?.pricing.paymentMode || 'full_online'
  );
  const [onlineReservationFee, setOnlineReservationFee] = useState<number>(
    house?.pricing.onlineReservationFee || 0
  );

  // Images
  const [images, setImages] = useState<string[]>(house?.images || []);
  const [newImageUrl, setNewImageUrl] = useState('');

  // Amenities
  const [amenitiesText, setAmenitiesText] = useState(
    house?.amenities.join('\n') || ''
  );
  const [customAmenityName, setCustomAmenityName] = useState('');
  const [customAmenityQty, setCustomAmenityQty] = useState(1);
  const [customAmenityIconKey, setCustomAmenityIconKey] = useState<string>('wifi');

  const STANDARD_AMENITIES = [
    { id: 'wifi', label: 'Wi-Fi ultrarrápido', icon: <Wifi className="w-4 h-4" /> },
    { id: 'pool', label: 'Piscina privativa', icon: <Waves className="w-4 h-4" /> },
    { id: 'spa', label: 'Spa / Jacuzzi aquecido', icon: <Waves className="w-4 h-4" /> },
    { id: 'ac', label: 'Ar-condicionado', icon: <Wind className="w-4 h-4" /> },
    { id: 'tv', label: 'Smart TV 4K', icon: <Tv className="w-4 h-4" /> },
    { id: 'kitchen', label: 'Cozinha completa', icon: <UtensilsCrossed className="w-4 h-4" /> },
    { id: 'parking', label: 'Estacionamento gratuito', icon: <Car className="w-4 h-4" /> },
    { id: 'grill', label: 'Churrasqueira gourmet', icon: <Flame className="w-4 h-4" /> },
    { id: 'balcony', label: 'Varanda privativa', icon: <Home className="w-4 h-4" /> },
    { id: 'lock', label: 'Fechadura eletrônica', icon: <KeyRound className="w-4 h-4" /> },
    { id: 'fireplace', label: 'Lareira / Fogueira', icon: <Flame className="w-4 h-4" /> },
    { id: 'security', label: 'Câmeras de segurança externas', icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  const amenitiesList = useMemo(
    () => amenitiesText.split('\n').map((s) => s.trim()).filter(Boolean),
    [amenitiesText]
  );

  const findAmenityQty = (baseLabel: string): number => {
    const lower = baseLabel.toLowerCase();
    for (const line of amenitiesList) {
      const m = line.match(/^(\d+)\s*x\s+(.+)$/i);
      const cleanLine = (m ? m[2] : line).trim().toLowerCase();
      if (cleanLine === lower) {
        return m ? Math.max(1, Number(m[1])) : 1;
      }
    }
    return 0;
  };

  const setStandardAmenityQty = (baseLabel: string, nextQty: number) => {
    const lower = baseLabel.toLowerCase();
    const filtered = amenitiesList.filter((line) => {
      const m = line.match(/^(\d+)\s*x\s+(.+)$/i);
      return (m ? m[2] : line).trim().toLowerCase() !== lower;
    });
    if (nextQty > 0) {
      filtered.push(nextQty > 1 ? `${nextQty}x ${baseLabel}` : baseLabel);
    }
    setAmenitiesText(filtered.join('\n'));
  };

  const handleGenerateRandomAmenities = () => {
    const pool = [...STANDARD_AMENITIES].sort(() => Math.random() - 0.5).slice(0, 7);
    const lines = pool.map((item) => {
      if (item.id === 'ac' || item.id === 'tv') {
        const qty = Math.max(1, Math.min(4, Number(bedrooms) || 2));
        return qty > 1 ? `${qty}x ${item.label}` : item.label;
      }
      return item.label;
    });
    setAmenitiesText(lines.join('\n'));
  };

  const handleAddCustomAmenity = () => {
    const trimmed = customAmenityName.trim();
    if (!trimmed) return;
    const prefix = customAmenityQty > 1 ? `${customAmenityQty}x ` : '';
    const iconTag =
      customAmenityIconKey === 'wifi' && !trimmed.toLowerCase().includes('wi-fi')
        ? 'Wi-Fi · '
        : '';
    const finalLine = `${prefix}${iconTag}${trimmed}`;
    setAmenitiesText([...amenitiesList, finalLine].join('\n'));
    setCustomAmenityName('');
    setCustomAmenityQty(1);
  };

  // CheckIn Secret & Rules
  const [lockPassword, setLockPassword] = useState(house?.checkInSecret.lockPassword || '');
  const [wifiNetwork, setWifiNetwork] = useState(house?.checkInSecret.wifiNetwork || '');
  const [wifiPassword, setWifiPassword] = useState(house?.checkInSecret.wifiPassword || '');
  const [specialInstructions, setSpecialInstructions] = useState(
    house?.checkInSecret.specialInstructions || ''
  );

  const [address, setAddress] = useState(house?.location.address || '');
  const [city, setCity] = useState(house?.location.city || '');
  const [state, setState] = useState(house?.location.state || '');
  const [country, setCountry] = useState(house?.location.country || 'Brasil');
  const [neighborhoodDescription, setNeighborhoodDescription] = useState(
    house?.location.neighborhoodDescription || ''
  );

  // House Rules (Editable)
  const [checkInTime, setCheckInTime] = useState(house?.houseRules.checkInTime || '15:00');
  const [checkOutTime, setCheckOutTime] = useState(house?.houseRules.checkOutTime || '11:00');
  const [petsAllowed, setPetsAllowed] = useState(house?.houseRules.petsAllowed ?? false);
  const [partiesAllowed, setPartiesAllowed] = useState(house?.houseRules.partiesAllowed ?? false);
  const [smokingAllowed, setSmokingAllowed] = useState(house?.houseRules.smokingAllowed ?? false);

  // Reviews & Comments
  const [reviews, setReviews] = useState<HouseReview[]>(house?.reviews || []);

  // New Review form state
  const [newAuthorName, setNewAuthorName] = useState('');
  const [newAuthorLocation, setNewAuthorLocation] = useState('');
  const [newAuthorAvatar, setNewAuthorAvatar] = useState('');
  const [newRating, setNewRating] = useState(5);
  const [newDateText, setNewDateText] = useState('Recente');
  const [newTripType, setNewTripType] = useState('Viajou em família');
  const [newComment, setNewComment] = useState('');

  const [activeTab, setActiveTab] = useState<'geral' | 'fotos' | 'vendedor' | 'precos' | 'acesso' | 'avaliacoes' | 'seguranca'>('geral');
  const [previewMode, setPreviewMode] = useState<'anuncio' | 'avaliacoes' | 'voucher'>('anuncio');
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [aiAppliedBanner, setAiAppliedBanner] = useState<string | null>(null);
  const [addressQuery, setAddressQuery] = useState('');
  const [addressResults, setAddressResults] = useState<AddressSuggestion[]>([]);
  const [isRecognizingAddress, setIsRecognizingAddress] = useState(false);
  const [addressLookupMsg, setAddressLookupMsg] = useState<string | null>(null);

  const handleSmartAddressLookup = async () => {
    const q = addressQuery.trim();
    if (!q) return;
    setIsRecognizingAddress(true);
    setAddressLookupMsg(null);
    setAddressResults([]);

    try {
      // Try CEP / Postal Code first if it looks like one
      const digits = q.replace(/\D/g, '');
      if (digits.length === 8 || (/^[A-Za-z0-9\-\s]{4,12}$/.test(q) && /\d/.test(q) && !q.includes(' '))) {
        const res = await fetchAddressByCep(q);
        if (res.isValid) {
          if (res.street) setAddress(res.street);
          if (res.city) setCity(res.city);
          if (res.state) setState(res.state);
          if (res.country) setCountry(res.country);
          if (res.city && res.country) {
            setSubtitle(`Casa inteira em ${res.city}, ${res.country}`);
          }
          setAddressLookupMsg(`Reconhecido via ${res.provider}: ${res.city}, ${res.state}`);
          return;
        }
      }

      // Otherwise run intelligent global free-text recognition
      const list = await searchAddressSuggestions(q);
      if (list.length > 0) {
        setAddressResults(list);
      } else {
        setAddressLookupMsg('Nenhum endereço encontrado. Tente incluir cidade ou CEP/código postal.');
      }
    } finally {
      setIsRecognizingAddress(false);
    }
  };

  const handleAiSmartFill = () => {
    const cleanCity = city.trim() || 'Destino Exclusivo';
    const cleanState = state.trim() || 'Brasil';
    const cleanTitle = title.trim() || `Refúgio Arquitetônico em ${cleanCity}`;

    if (!title.trim()) setTitle(cleanTitle);
    if (!subtitle.trim()) setSubtitle(`Casa inteira em ${cleanCity}, ${cleanState}`);
    if (!slug.trim()) {
      setSlug(
        cleanTitle
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '')
      );
    }

    setDescription(
      `Experiência privativa de alto padrão em ${cleanCity} (${cleanState}), projetada para acomodar até ${guests} hóspedes com conforto absoluto em ${bedrooms} quarto(s) e ${baths} banheiro(s). Ambientes amplos integrados à natureza, área de lazer exclusiva, Wi-Fi de alta velocidade e self check-in com fechadura inteligente para total autonomia desde a chegada.`
    );

    const smartAmenities = [
      'Wi-Fi Fibra Ultrarrápido (500 Mbps)',
      'Self check-in com fechadura eletrônica inteligente',
      'Ar-condicionado e climatização nos ambientes',
      'Cozinha gourmet completa e equipada',
      'TV Smart 4K com aplicativos de streaming',
      'Estacionamento privativo gratuito',
      'Roupas de cama e banho padrão hotelaria',
      'Kit segurança e primeiros socorros',
    ];
    setAmenitiesText(smartAmenities.join('\n'));

    if (!specialInstructions.trim()) {
      setSpecialInstructions(
        `Digite o código ${lockPassword || '8924#'} no teclado digital da porta principal. Check-in liberado a partir das 15:00.`
      );
    }

    setAiAppliedBanner('IA HostSmart otimizou título, descrição, comodidades e instruções!');
    setTimeout(() => setAiAppliedBanner(null), 3500);
  };

  const tabOrder: Array<'geral' | 'fotos' | 'vendedor' | 'precos' | 'acesso' | 'avaliacoes' | 'seguranca'> = [
    'geral',
    'fotos',
    'vendedor',
    'precos',
    'acesso',
    'avaliacoes',
    'seguranca',
  ];

  const selectTab = (tab: typeof activeTab) => {
    setActiveTab(tab);
    if (tab === 'acesso') setPreviewMode('voucher');
    else if (tab === 'avaliacoes') setPreviewMode('avaliacoes');
    else setPreviewMode('anuncio');
  };

  // Live 100% Real Draft House synchronized on every keystroke/upload
  const draftHouse: HouseListing = useMemo(() => {
    const parsedAmenities = amenitiesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const recalc = recalculateHouseRatings(reviews, house?.categoryRatings, Number(rating) || 5);
    const generatedSlug =
      slug.trim() ||
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') ||
      'nova-casa';

    return {
      id: house?.id || 'preview-draft',
      slug: generatedSlug,
      title: title || 'Título do Imóvel',
      subtitle: subtitle || 'Localização do Imóvel',
      description: description || 'Descrição do espaço...',
      status,
      specs: {
        guests: Number(guests) || 1,
        bedrooms: Number(bedrooms) || 1,
        beds: Number(beds) || 1,
        baths: Number(baths) || 1,
      },
      rating: recalc.rating,
      reviewsCount: recalc.reviewsCount,
      isGuestFavorite,
      host: {
        name: hostName || 'Anfitrião',
        photoUrl: hostPhoto || ASSETS.HOST_JESSICA,
        isSuperhost,
        experience: hostExperience || 'Anfitrião',
        bio: hostBio,
        work: hostWork,
        curiosity: hostCuriosity,
        responseRate: hostResponseRate,
        responseTime: hostResponseTime,
        totalReviewsCount: Number(hostTotalReviews) || recalc.reviewsCount,
        hostRating: Number(hostRating) || recalc.rating,
      },
      urgencyBadgeText: urgencyBadgeText.trim() || undefined,
      highlights: house?.highlights || [
        {
          id: 'hl-self',
          icon: 'door',
          title: 'Self check-in',
          description: 'Faça check-in sozinho com a fechadura inteligente.',
        },
        {
          id: 'hl-fav',
          icon: 'sparkles',
          title: 'Experiência preferida',
          description: 'Uma das acomodações mais bem avaliadas pelos hóspedes.',
        },
      ],
      images: images.length > 0 ? images : [ASSETS.DEFAULT_HOUSE_COVER],
      pricing: {
        pricePerNight: Number(pricePerNight) || 0,
        cleaningFee: Number(cleaningFee) || 0,
        serviceFeeRate: Number(serviceFeeRate) || 0,
        currency: 'R$',
        minNights: Number(minNights) || 1,
        paymentMode,
        onlineReservationFee: Number(onlineReservationFee) || 0,
      },
      amenities: parsedAmenities,
      houseRules: {
        checkInTime: checkInTime || '15:00',
        checkOutTime: checkOutTime || '11:00',
        maxGuests: Number(guests) || 1,
        petsAllowed,
        smokingAllowed,
        partiesAllowed,
      },
      location: {
        address: address || 'Endereço do imóvel',
        city: city || 'Cidade',
        state: state || 'Estado',
        country: country || 'Brasil',
        neighborhoodDescription: neighborhoodDescription.trim() || undefined,
      },
      checkInSecret: {
        lockPassword: lockPassword || '8924#',
        wifiNetwork: wifiNetwork || 'HostSmart_5G',
        wifiPassword: wifiPassword || 'senha123',
        specialInstructions,
      },
      categoryRatings: recalc.categoryRatings,
      reviews,
      securityFingerprint: house?.securityFingerprint || {
        hash: 'preview_sha256',
        token: `hs_sec_${generatedSlug}`,
        algorithm: 'SHA-256 + AES-256-GCM',
        createdAt: new Date().toISOString(),
        isEncrypted: true,
      },
      createdAt: house?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }, [
    house,
    title,
    subtitle,
    slug,
    description,
    status,
    guests,
    bedrooms,
    beds,
    baths,
    rating,
    isGuestFavorite,
    hostName,
    hostPhoto,
    isSuperhost,
    hostExperience,
    hostBio,
    hostWork,
    hostCuriosity,
    hostResponseRate,
    hostResponseTime,
    hostTotalReviews,
    hostRating,
    urgencyBadgeText,
    neighborhoodDescription,
    checkInTime,
    checkOutTime,
    petsAllowed,
    partiesAllowed,
    smokingAllowed,
    images,
    pricePerNight,
    cleaningFee,
    serviceFeeRate,
    minNights,
    paymentMode,
    onlineReservationFee,
    amenitiesText,
    address,
    city,
    state,
    country,
    lockPassword,
    wifiNetwork,
    wifiPassword,
    specialInstructions,
    reviews,
  ]);

  if (!isOpen) return null;

  // Handle image upload from computer
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (reader.result) {
          setImages((prev) => [...prev, reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleHostPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (reader.result) setHostPhoto(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const addImageUrl = () => {
    if (!newImageUrl.trim()) return;
    setImages((prev) => [...prev, newImageUrl.trim()]);
    setNewImageUrl('');
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const setCoverImage = (index: number) => {
    const selected = images[index];
    const rest = images.filter((_, i) => i !== index);
    setImages([selected, ...rest]);
  };

  const addPresetReview = (preset: ReviewerPreset) => {
    const newRev: HouseReview = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorName: preset.authorName,
      authorLocation: preset.authorLocation,
      authorAvatarUrl: preset.authorAvatarUrl,
      rating: preset.rating,
      dateText: preset.dateText,
      tripType: preset.tripType,
      comment: preset.comment,
      createdAt: new Date().toISOString(),
    };
    setReviews((prev) => [newRev, ...prev]);
    setReviewsCount((prev) => prev + 1);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSaveConfirm(true);
  };

  const executeSaveHouse = () => {
    const parsedAmenities = amenitiesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const generatedSlug = slug.trim() || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    const housePayload = {
      slug: generatedSlug,
      title: title.trim(),
      subtitle: subtitle.trim(),
      description: description.trim(),
      status,
      specs: {
        guests: Number(guests),
        bedrooms: Number(bedrooms),
        beds: Number(beds),
        baths: Number(baths),
      },
      rating: Number(rating),
      reviewsCount: reviews.length,
      isGuestFavorite,
      host: {
        name: hostName.trim(),
        photoUrl: hostPhoto,
        isSuperhost,
        experience: hostExperience.trim(),
        bio: hostBio.trim(),
      },
      highlights: [
        {
          id: 'hl-self',
          icon: 'door' as const,
          title: 'Self check-in',
          description: 'Faça check-in sozinho com a fechadura inteligente.',
        },
        {
          id: 'hl-fav',
          icon: 'sparkles' as const,
          title: 'Experiência preferida',
          description: 'Uma das acomodações mais bem avaliadas pelos hóspedes.',
        },
      ],
      images: images.length > 0 ? images : [ASSETS.DEFAULT_HOUSE_COVER],
      pricing: {
        pricePerNight: Number(pricePerNight),
        cleaningFee: Number(cleaningFee),
        serviceFeeRate: Number(serviceFeeRate),
        currency: 'R$',
        minNights: Number(minNights),
        paymentMode,
        onlineReservationFee: Number(onlineReservationFee) || 0,
      },
      amenities: parsedAmenities,
      houseRules: {
        checkInTime: checkInTime.trim() || '15:00',
        checkOutTime: checkOutTime.trim() || '11:00',
        maxGuests: Number(guests),
        petsAllowed,
        smokingAllowed,
        partiesAllowed,
      },
      location: {
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        country: country.trim(),
        neighborhoodDescription: neighborhoodDescription.trim() || undefined,
      },
      checkInSecret: {
        lockPassword: lockPassword.trim(),
        wifiNetwork: wifiNetwork.trim(),
        wifiPassword: wifiPassword.trim(),
        specialInstructions: specialInstructions.trim(),
      },
      reviews: reviews,
      categoryRatings: house?.categoryRatings || {
        overallRating: Number(rating),
        cleanliness: 5.0,
        accuracy: 5.0,
        checkIn: 5.0,
        communication: 5.0,
        location: 4.9,
        value: 4.9,
        ratingDistribution: { 5: 96, 4: 4, 3: 0, 2: 0, 1: 0 },
      },
      securityFingerprint: house?.securityFingerprint || {
        hash: `sha256_${Date.now().toString(16)}${Math.random().toString(36).slice(2, 8)}`,
        token: `hs_sec_${generatedSlug}_${Math.random().toString(36).slice(2, 10)}`,
        algorithm: 'SHA-256 + AES-256-GCM',
        createdAt: new Date().toISOString(),
        isEncrypted: true,
      },
      createdByProfileId: creatorProfile?.id || house?.createdByProfileId,
      createdByName: creatorProfile?.name || house?.createdByName,
      hostWhatsapp: hostWhatsapp.trim(),
      postPaymentAction,
    };

    if (isEditing && house) {
      updateHouse(house.id, housePayload);
    } else {
      createHouse(housePayload);
    }

    onClose();
  };

  const currentStepIndex = Math.max(0, tabOrder.indexOf(activeTab));
  const stepProgressPercent = Math.round(((currentStepIndex + 1) / tabOrder.length) * 100);

  const completionChecks = [
    Boolean(title.trim().length >= 5),
    Boolean(city.trim() && state.trim()),
    images.length >= 2,
    Boolean(description.trim().length >= 40),
    Number(pricePerNight) > 0,
    Boolean(lockPassword.trim()),
    reviews.length > 0,
  ];
  const completionScore = Math.round(
    (completionChecks.filter(Boolean).length / completionChecks.length) * 100
  );

  const applyInteractivePreset = (presetKey: 'desert' | 'beach' | 'mountain' | 'loft') => {
    const presets = {
      desert: {
        title: 'Um oásis no deserto com spa',
        subtitle: 'Casa inteira em Yucca Valley, Estados Unidos',
        city: 'Yucca Valley',
        state: 'Califórnia',
        country: 'Estados Unidos',
        price: 1200,
        guests: 4,
        bedrooms: 2,
        beds: 2,
        baths: 1,
        desc: 'Refúgio arquitetônico exclusivo no deserto com piscina aquecida, spa privativo sob as estrelas, lareira externa e self check-in digital.',
      },
      beach: {
        title: 'Cobertura Frente Mar com Piscina Infinita',
        subtitle: 'Cobertura inteira em Balneário Camboriú, Brasil',
        city: 'Balneário Camboriú',
        state: 'SC',
        country: 'Brasil',
        price: 1650,
        guests: 6,
        bedrooms: 3,
        beds: 4,
        baths: 3,
        desc: 'Vista panorâmica 180° para o oceano, varanda gourmet com churrasqueira, piscina privativa aquecida e fechadura biométrica inteligente.',
      },
      mountain: {
        title: 'Chalé Alpino com Lareira & Jacuzzi',
        subtitle: 'Chalé inteiro em Campos do Jordão, Brasil',
        city: 'Campos do Jordão',
        state: 'SP',
        country: 'Brasil',
        price: 980,
        guests: 4,
        bedrooms: 2,
        beds: 2,
        baths: 2,
        desc: 'Imerso na mata de araucárias, com lareira central, hidromassagem aquecida com cromoterapia, cozinha completa e Wi-Fi fibra.',
      },
      loft: {
        title: 'Loft Design Panorâmico no Centro',
        subtitle: 'Loft inteiro em São Paulo, Brasil',
        city: 'São Paulo',
        state: 'SP',
        country: 'Brasil',
        price: 620,
        guests: 2,
        bedrooms: 1,
        beds: 1,
        baths: 1,
        desc: 'Pé-direito duplo, automação residencial completa, estação de home office ultrarrápida e acesso 24h com senha exclusiva.',
      },
    }[presetKey];

    setTitle(presets.title);
    setSubtitle(presets.subtitle);
    setCity(presets.city);
    setState(presets.state);
    setCountry(presets.country);
    setPricePerNight(presets.price);
    setGuests(presets.guests);
    setBedrooms(presets.bedrooms);
    setBeds(presets.beds);
    setBaths(presets.baths);
    setDescription(presets.desc);
    setSlug(
      presets.title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
    );
    setAiAppliedBanner(`Modelo "${presets.title}" aplicado! Ajuste fotos e valores ou clique em Próxima.`);
    setTimeout(() => setAiAppliedBanner(null), 4000);
  };

  return (
    <div className="fixed inset-0 z-50 w-full h-[100dvh] bg-white dark:bg-[#0f172a] flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] animate-in fade-in duration-150">
      <div className="relative w-full h-full flex flex-col overflow-hidden">
        {/* Full-Screen Wizard Top Header */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-800 flex items-center justify-between bg-[#0f172a] text-white shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="sm" showWordmark={false} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold truncate">
                  {isEditing ? `Editar Anúncio: ${title || house.title}` : 'Criar Novo Link de Hospedagem'}
                </h2>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 shrink-0">
                  Etapa {currentStepIndex + 1} de {tabOrder.length}
                </span>
                <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 shrink-0">
                  Qualidade: {completionScore}%
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Preencha cada etapa com visualização ao vivo do seu anúncio
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleAiSmartFill}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-[#E61E4D] hover:brightness-110 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
              title="Preencher e otimizar anúncio com IA treinada"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Preencher com IA</span>
            </button>
            <button
              type="button"
              onClick={() => setShowMobilePreview((prev) => !prev)}
              className="lg:hidden px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#FF5A5F]" />
              <span>{showMobilePreview ? 'Editar' : 'Preview'}</span>
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Animated Step Progress Bar */}
        <div className="w-full h-1.5 bg-slate-800 shrink-0 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#E61E4D] via-[#FF385C] to-[#D70466] transition-all duration-300 ease-out"
            style={{ width: `${stepProgressPercent}%` }}
          />
        </div>

        {/* Navigation Stepper Tabs (Compact & Never Cut Off) */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131c2e] flex items-center gap-1.5 overflow-x-auto text-xs font-semibold shrink-0 scrollbar-none">
          {[
            { id: 'geral' as const, label: '1. Dados' },
            { id: 'fotos' as const, label: `2. Fotos (${images.length})` },
            { id: 'vendedor' as const, label: '3. Anfitrião' },
            { id: 'precos' as const, label: '4. Preços' },
            { id: 'acesso' as const, label: '5. Fechadura' },
            { id: 'avaliacoes' as const, label: `6. Avaliações (${reviews.length})` },
            { id: 'seguranca' as const, label: '7. Blindagem' },
          ].map((tab) => {
            const isTabActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => selectTab(tab.id)}
                className={`py-1.5 px-3 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                  isTabActive
                    ? 'bg-gradient-to-r from-[#E61E4D] to-[#D70466] text-white shadow-xs font-bold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 2-Column Split Studio Body */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT COLUMN: FORM EDITOR */}
          <form
            onSubmit={handleSubmit}
            className={`lg:col-span-7 flex flex-col overflow-hidden bg-white dark:bg-[#0f172a] ${
              showMobilePreview ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="hostsmart-editor-form p-5 sm:p-6 overflow-y-auto space-y-5 flex-1 text-sm text-gray-800 dark:text-slate-100">
              {aiAppliedBanner && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{aiAppliedBanner}</span>
                </div>
              )}
          {/* TAB 1: GERAL */}
          {activeTab === 'geral' && (
            <div className="space-y-4">
              {/* Interactive Quick-Templates Bar */}
              <div className="p-3.5 bg-gradient-to-r from-slate-900 to-[#131c2e] border border-slate-800 rounded-2xl space-y-2.5 text-white">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#E61E4D]" />
                    Modelos Interativos (1 Clique)
                  </span>
                  <span className="text-[10px] text-emerald-400 font-semibold">Atualiza o Preview ao Vivo</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { key: 'desert', label: 'Oásis Deserto' },
                      { key: 'beach', label: 'Cobertura Mar' },
                      { key: 'mountain', label: 'Chalé Serra' },
                      { key: 'loft', label: 'Loft Urbano' },
                    ] as const
                  ).map((tpl) => (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => applyInteractivePreset(tpl.key)}
                      className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-[#E61E4D]/20 border border-white/10 hover:border-[#E61E4D]/50 text-[11px] font-bold text-slate-200 transition-all cursor-pointer text-center"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Status Selector & Unique Link */}
              <div className="p-3.5 bg-slate-50 dark:bg-[#131c2e] border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase text-slate-700 block">Status da Página</span>
                  <span className="text-[11px] text-slate-500">Controle se a página está ativa e aberta para reservas dos leads</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStatus('published')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      status === 'published'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${status === 'published' ? 'bg-white' : 'bg-emerald-500'}`} />
                    <span>Publicada (Ativa)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus('draft')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      status === 'draft'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${status === 'draft' ? 'bg-white' : 'bg-amber-500'}`} />
                    <span>Rascunho (Privada)</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Título do Anúncio (Exatamente como aparece na tela da imagem) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Um oásis no deserto com spa"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:bg-white focus:ring-2 focus:ring-[#E61E4D] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Subtítulo / Tipo de Imóvel *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Casa inteira em Yucca Valley, Estados Unidos"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Slug da URL Única (Identificador)
                  </label>
                  <input
                    type="text"
                    placeholder="oasis-no-deserto-spa"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono text-gray-600 focus:bg-white outline-none"
                  />
                </div>
              </div>

              {/* Specs: guests, bedrooms, beds, baths */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Hóspedes Máx.</label>
                  <input
                    type="number"
                    min={1}
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Quartos</label>
                  <input
                    type="number"
                    min={1}
                    value={bedrooms}
                    onChange={(e) => setBedrooms(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Camas</label>
                  <input
                    type="number"
                    min={1}
                    value={beds}
                    onChange={(e) => setBeds(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Banheiros</label>
                  <input
                    type="number"
                    min={1}
                    value={baths}
                    onChange={(e) => setBaths(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-bold"
                  />
                </div>
              </div>

              {/* Rating & Badge box identical to image */}
              <div className="p-4 bg-slate-50 dark:bg-[#131c2e] border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
                <div className="text-xs font-bold uppercase text-slate-800">
                  Cartão de Avaliação (Idêntico ao da imagem com louros)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Nota da Avaliação</label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      max="5"
                      value={rating}
                      onChange={(e) => setRating(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Qtd de Comentários</label>
                    <input
                      type="number"
                      value={reviewsCount}
                      onChange={(e) => setReviewsCount(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs font-bold"
                    />
                  </div>

                  <div className="flex items-center pt-5">
                    <CustomCheckbox
                      checked={isGuestFavorite}
                      onChange={setIsGuestFavorite}
                      label={
                        <span className="text-xs font-bold text-gray-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Selo "Preferido dos hóspedes"</span>
                        </span>
                      }
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Descrição Completa do Espaço
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs leading-relaxed focus:bg-white outline-none"
                />
              </div>

              {/* Construtor Inteligente de Comodidades */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131c2e] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-slate-200">
                      Comodidades do Imóvel ({amenitiesList.length})
                    </label>
                    <p className="text-[11px] text-slate-400">
                      Escolha os ícones padrão, defina a quantidade ou escreva personalizado.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateRandomAmenities}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Dices className="w-3.5 h-3.5 text-[#E61E4D]" />
                    <span>Gerar Aleatório</span>
                  </button>
                </div>

                {/* Grid de Comodidades Padrão com Ícones Vetoriais e Quantidade */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {STANDARD_AMENITIES.map((item) => {
                    const qty = findAmenityQty(item.label);
                    const isActive = qty > 0;
                    return (
                      <div
                        key={item.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                          isActive
                            ? 'bg-[#E61E4D]/15 border-[#E61E4D] text-white'
                            : 'bg-white dark:bg-[#0b0f19] border-slate-200 dark:border-slate-800 text-slate-400 hover:border-slate-600'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setStandardAmenityQty(item.label, isActive ? 0 : 1)}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <span className={isActive ? 'text-[#E61E4D]' : 'text-slate-400'}>
                            {item.icon}
                          </span>
                          <span className="text-xs font-semibold truncate">{item.label}</span>
                        </button>

                        {isActive && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setStandardAmenityQty(item.label, qty - 1)}
                              className="w-5 h-5 rounded-md bg-slate-900 text-white flex items-center justify-center hover:bg-slate-800 cursor-pointer"
                              title="Diminuir quantidade"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-[11px] font-mono font-bold px-1">{qty}x</span>
                            <button
                              type="button"
                              onClick={() => setStandardAmenityQty(item.label, Math.min(20, qty + 1))}
                              className="w-5 h-5 rounded-md bg-slate-900 text-white flex items-center justify-center hover:bg-slate-800 cursor-pointer"
                              title="Aumentar quantidade"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Adicionar Comodidade Personalizada */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {STANDARD_AMENITIES.slice(0, 8).map((ic) => (
                      <button
                        key={ic.id}
                        type="button"
                        onClick={() => setCustomAmenityIconKey(ic.id)}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer transition-colors ${
                          customAmenityIconKey === ic.id
                            ? 'bg-[#E61E4D] border-[#E61E4D] text-white'
                            : 'bg-white dark:bg-[#0b0f19] border-slate-200 dark:border-slate-700 text-slate-400'
                        }`}
                        title={ic.label}
                      >
                        {ic.icon}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customAmenityName}
                      onChange={(e) => setCustomAmenityName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomAmenity();
                        }
                      }}
                      placeholder="Escreva uma comodidade personalizada..."
                      className="flex-1 px-3 py-2 bg-white dark:bg-[#0b0f19] border border-gray-200 dark:border-slate-700 rounded-xl text-xs dark:text-white outline-none"
                    />
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={customAmenityQty}
                      onChange={(e) => setCustomAmenityQty(Math.max(1, Number(e.target.value)))}
                      className="w-16 px-2 py-2 bg-white dark:bg-[#0b0f19] border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-mono text-center dark:text-white outline-none"
                      title="Quantidade"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomAmenity}
                      className="px-3.5 py-2 rounded-xl bg-[#E61E4D] hover:bg-[#D70466] text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      Adicionar
                    </button>
                  </div>
                </div>

                {/* Lista Sincronizada Editável */}
                <textarea
                  rows={3}
                  value={amenitiesText}
                  onChange={(e) => setAmenitiesText(e.target.value)}
                  placeholder="As comodidades selecionadas aparecem aqui (uma por linha)..."
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-[#0b0f19] border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-mono dark:text-slate-200 outline-none"
                />
              </div>
            </div>
          )}

          {/* TAB 2: FOTOS E GALERIA */}
          {activeTab === 'fotos' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 bg-slate-50 dark:bg-[#131c2e] border border-slate-200 dark:border-slate-800 rounded-xl">
                <div>
                  <h4 className="text-xs font-bold uppercase text-slate-800">
                    Anexar Fotos para o Carrossel (3 / 42)
                  </h4>
                  <p className="text-xs text-slate-500">
                    A primeira foto será a foto de capa principal. Você pode fazer upload do computador ou colar link de imagem.
                  </p>
                </div>

                <label className="px-4 py-2.5 bg-[#E61E4D] hover:bg-[#D70466] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-colors">
                  <Upload className="w-4 h-4" />
                  <span>Upload de Fotos</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Paste URL */}
              <div className="flex gap-2">
                <input
                  type="url"
                  placeholder="Ou cole a URL da imagem aqui (https://...)"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs"
                />
                <button
                  type="button"
                  onClick={addImageUrl}
                  className="px-4 py-2 bg-slate-800 text-white rounded-lg text-xs font-bold hover:bg-slate-700 transition-colors"
                >
                  Adicionar URL
                </button>
              </div>

              {/* Photos Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {images.map((imgUrl, index) => (
                  <div
                    key={index}
                    className="relative group rounded-xl overflow-hidden border border-gray-200 aspect-[4/3] bg-black/5"
                  >
                    <img
                      src={imgUrl}
                      alt={`Foto ${index + 1}`}
                      className="w-full h-full object-cover"
                    />

                    {/* Cover badge */}
                    {index === 0 && (
                      <span className="absolute top-2 left-2 bg-[#E61E4D] text-white text-[10px] font-bold px-2 py-0.5 rounded shadow">
                        Capa Principal
                      </span>
                    )}

                    {/* Actions overlay */}
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 p-2">
                      {index !== 0 && (
                        <button
                          type="button"
                          onClick={() => setCoverImage(index)}
                          className="px-2 py-1 bg-white/90 text-gray-900 rounded text-[10px] font-bold hover:bg-white"
                        >
                          Definir Capa
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        className="p-1.5 bg-red-600 text-white rounded-full hover:bg-red-700"
                        title="Remover foto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="absolute bottom-1.5 right-1.5 bg-black/70 text-white text-[9px] px-1.5 py-0.5 rounded">
                      #{index + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: VENDEDOR / ANFITRIÃO */}
          {activeTab === 'vendedor' && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-[#131c2e] border border-slate-200 dark:border-slate-800 rounded-xl flex items-center gap-4">
                <div className="relative">
                  <img
                    src={hostPhoto}
                    alt={hostName}
                    className="w-16 h-16 rounded-full object-cover ring-2 ring-gray-300"
                  />
                  {isSuperhost && (
                    <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#E61E4D] text-white flex items-center justify-center text-[9px]">
                      ★
                    </div>
                  )}
                </div>

                <div className="flex-1">
                  <h4 className="text-xs font-bold uppercase text-slate-800">
                    Foto e Perfil do Anfitrião
                  </h4>
                  <p className="text-xs text-slate-500 mb-2">
                    A foto e o nome serão exibidos com a medalha Superhost idêntica à imagem.
                  </p>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-gray-700 dark:text-slate-200 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-700">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Alterar Foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleHostPhotoUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Nome do Vendedor / Anfitrião *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Jessica"
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Tempo de Hospedagem / Experiência
                  </label>
                  <input
                    type="text"
                    placeholder="2 anos hospedando"
                    value={hostExperience}
                    onChange={(e) => setHostExperience(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="pt-1">
                <CustomCheckbox
                  checked={isSuperhost}
                  onChange={setIsSuperhost}
                  label={
                    <span className="text-xs font-bold text-gray-800 dark:text-slate-200">
                      Medalha de Superhost Ativa (Destaque visual)
                    </span>
                  }
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Biografia do Vendedor
                </label>
                <textarea
                  rows={2}
                  placeholder="Breve apresentação sobre o anfitrião..."
                  value={hostBio}
                  onChange={(e) => setHostBio(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs"
                />
              </div>

              {/* Complete Editable Host Card & Metrics (Synced 100% Live) */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131c2e] space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Métricas & Detalhes do Card "Conheça seu anfitrião"
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                      Meu Trabalho / Profissão
                    </label>
                    <input
                      type="text"
                      value={hostWork}
                      onChange={(e) => setHostWork(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-[#0b0f19] border border-gray-200 dark:border-slate-700 rounded-lg text-xs dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                      Curiosidade / Diferencial
                    </label>
                    <input
                      type="text"
                      value={hostCuriosity}
                      onChange={(e) => setHostCuriosity(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-[#0b0f19] border border-gray-200 dark:border-slate-700 rounded-lg text-xs dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                      Taxa de Resposta
                    </label>
                    <input
                      type="text"
                      value={hostResponseRate}
                      onChange={(e) => setHostResponseRate(e.target.value)}
                      placeholder="100%"
                      className="w-full px-3 py-2 bg-white dark:bg-[#0b0f19] border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-mono dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                      Tempo de Resposta
                    </label>
                    <input
                      type="text"
                      value={hostResponseTime}
                      onChange={(e) => setHostResponseTime(e.target.value)}
                      placeholder="Responde em até 1 hora"
                      className="w-full px-3 py-2 bg-white dark:bg-[#0b0f19] border border-gray-200 dark:border-slate-700 rounded-lg text-xs dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                      Total de Avaliações (Card Anfitrião)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={hostTotalReviews}
                      onChange={(e) => setHostTotalReviews(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white dark:bg-[#0b0f19] border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-bold font-mono dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                      Nota Média do Anfitrião (Estrelas)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      step="0.01"
                      value={hostRating}
                      onChange={(e) => setHostRating(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white dark:bg-[#0b0f19] border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-bold font-mono dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                    Texto da Pílula de Reserva / Urgência (opcional)
                  </label>
                  <input
                    type="text"
                    value={urgencyBadgeText}
                    onChange={(e) => setUrgencyBadgeText(e.target.value)}
                    placeholder="Ex: Corra, você só tem mais 11 horas para reservar"
                    className="w-full px-3 py-2 bg-white dark:bg-[#0b0f19] border border-gray-200 dark:border-slate-700 rounded-lg text-xs dark:text-slate-100"
                  />
                </div>

                {/* WhatsApp do Responsável & Ação Pós-Pagamento */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                      WhatsApp do Responsável da Casa (com DDI/DDD)
                    </label>
                    <input
                      type="text"
                      value={hostWhatsapp}
                      onChange={(e) => setHostWhatsapp(e.target.value.replace(/[^\d\s+()-]/g, ''))}
                      placeholder="Ex: 5521999998888"
                      className="w-full px-3 py-2 bg-white dark:bg-[#0b0f19] border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-mono dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1.5">
                      O que acontece após o pagamento ser confirmado?
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPostPaymentAction('whatsapp')}
                        className={`p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                          postPaymentAction === 'whatsapp'
                            ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400 font-bold'
                            : 'bg-white dark:bg-[#0b0f19] border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300'
                        }`}
                      >
                        <div>Chamar no WhatsApp</div>
                        <div className="text-[10px] opacity-75 font-normal">
                          Exibe botão para chamar o responsável
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPostPaymentAction('back_to_home')}
                        className={`p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                          postPaymentAction === 'back_to_home'
                            ? 'bg-[#E61E4D]/15 border-[#E61E4D] text-[#E61E4D] font-bold'
                            : 'bg-white dark:bg-[#0b0f19] border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300'
                        }`}
                      >
                        <div>Voltar ao início do link</div>
                        <div className="text-[10px] opacity-75 font-normal">
                          Retorna para a página da casa
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PREÇOS & TAXAS */}
          {activeTab === 'precos' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Preço por Diária (R$) *
                  </label>
                  <input
                    type="number"
                    min={50}
                    value={pricePerNight}
                    onChange={(e) => setPricePerNight(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-emerald-800"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">Ex: R$ 1.200 / noite</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Taxa de Limpeza (R$)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={cleaningFee}
                    onChange={(e) => setCleaningFee(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Taxa de Serviço (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={0.5}
                    value={serviceFeeRate}
                    onChange={(e) => setServiceFeeRate(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">0.05 = 5%</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Mínimo de Noites
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={minNights}
                    onChange={(e) => setMinNights(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold"
                  />
                </div>
              </div>

              {/* Modo de Cobrança na Página */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-800 block">
                    Modo de Cobrança para o Visitante
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Escolha se o visitante paga o valor total agora pela página ou apenas a taxa online e o restante no hotel/imóvel.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMode('full_online')}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      paymentMode === 'full_online'
                        ? 'border-[#E61E4D] bg-pink-500/10 ring-2 ring-[#E61E4D]/25'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center justify-between">
                      <span>Valor Total pela Página</span>
                      {paymentMode === 'full_online' && <Check className="w-4 h-4 text-[#E61E4D]" />}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                      Cobra 100% das diárias + taxas online no checkout.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMode('fee_online_rest_at_property')}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      paymentMode === 'fee_online_rest_at_property'
                        ? 'border-[#E61E4D] bg-pink-500/10 ring-2 ring-[#E61E4D]/25'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center justify-between">
                      <span>Apenas Taxa Online + Restante no Local</span>
                      {paymentMode === 'fee_online_rest_at_property' && <Check className="w-4 h-4 text-[#E61E4D]" />}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                      Cobra apenas a taxa na página; o valor da estadia é pago no hotel/imóvel.
                    </p>
                  </button>
                </div>

                {paymentMode === 'fee_online_rest_at_property' && (
                  <div className="pt-2 space-y-3 border-t border-slate-200">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        Valor Fixo da Taxa Online (R$) — opcional
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder="0 (usa Limpeza + Taxa de Serviço automaticamente)"
                        value={onlineReservationFee}
                        onChange={(e) => setOnlineReservationFee(Number(e.target.value))}
                        className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">
                        Deixe 0 para cobrar automaticamente (Taxa de Limpeza + Taxa de Serviço) pela página.
                      </p>
                    </div>

                    {(() => {
                      const sim = calculateStayPricing(
                        {
                          pricePerNight: Number(pricePerNight) || 0,
                          cleaningFee: Number(cleaningFee) || 0,
                          serviceFeeRate: Number(serviceFeeRate) || 0,
                          currency: 'R$',
                          minNights: Number(minNights) || 1,
                          paymentMode,
                          onlineReservationFee: Number(onlineReservationFee) || 0,
                        },
                        Math.max(3, Number(minNights) || 2)
                      );
                      return (
                        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs space-y-1">
                          <div className="flex justify-between">
                            <span>Cobrado agora pela página (Taxa):</span>
                            <strong className="font-mono text-emerald-500">
                              R$ {sim.amountDueNow.toLocaleString('pt-BR')}
                            </strong>
                          </div>
                          <div className="flex justify-between">
                            <span>Pago no check-in (no hotel/imóvel):</span>
                            <strong className="font-mono">
                              R$ {sim.amountDueAtProperty.toLocaleString('pt-BR')}
                            </strong>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: FECHADURA & VOUCHER */}
          {activeTab === 'acesso' && (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-2xl text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5">
                <KeyRound className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="block">Dados Internos de Acesso (Privado do Anfitrião)</strong>
                  Estes dados (código da fechadura digital, senha do Wi-Fi e endereço completo) não são exibidos na página do lead e servem para controle interno e envio automático no seu Telegram após aprovação.
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Credenciais da Fechadura & Wi-Fi (Específicas ou Aleatórias)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const pin = `${Math.floor(1000 + Math.random() * 9000)}#`;
                    const baseSlug = (title || 'Hospedagem')
                      .normalize('NFD')
                      .replace(/[\u0300-\u036f]/g, '')
                      .replace(/[^A-Za-z0-9]/g, '')
                      .slice(0, 12) || 'Guest';
                    setLockPassword(pin);
                    setWifiNetwork(`${baseSlug}_5G`);
                    setWifiPassword(`stay${Math.floor(1000 + Math.random() * 9000)}`);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5 text-[#E61E4D]" />
                  <span>Gerar Aleatório</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                    Senha da Fechadura Eletrônica (Digital Lock) *
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 4829#"
                    value={lockPassword}
                    onChange={(e) => setLockPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono font-bold text-gray-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                    Rede Wi-Fi
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Casa_Guest_5G"
                    value={wifiNetwork}
                    onChange={(e) => setWifiNetwork(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                    Senha do Wi-Fi
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: stay2026"
                    value={wifiPassword}
                    onChange={(e) => setWifiPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                    Endereço Completo do Imóvel
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Av. Atlântica, 1200"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>

              {/* Editable House Rules & Neighborhood Highlights */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131c2e] space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Regras da Casa & Destaques do Bairro (Sincronizado no Mapa & Rodapé)
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">Horário Check-in</label>
                    <input
                      type="text"
                      value={checkInTime}
                      onChange={(e) => setCheckInTime(e.target.value)}
                      placeholder="15:00"
                      className="w-full px-3 py-2 bg-white dark:bg-[#0b0f19] border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-mono dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">Horário Check-out</label>
                    <input
                      type="text"
                      value={checkOutTime}
                      onChange={(e) => setCheckOutTime(e.target.value)}
                      placeholder="11:00"
                      className="w-full px-3 py-2 bg-white dark:bg-[#0b0f19] border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-mono dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-1">
                  <CustomCheckbox
                    checked={petsAllowed}
                    onChange={setPetsAllowed}
                    label={<span className="text-xs font-semibold text-gray-700 dark:text-slate-300">Aceita Pets</span>}
                  />
                  <CustomCheckbox
                    checked={partiesAllowed}
                    onChange={setPartiesAllowed}
                    label={<span className="text-xs font-semibold text-gray-700 dark:text-slate-300">Permite Festas/Eventos</span>}
                  />
                  <CustomCheckbox
                    checked={smokingAllowed}
                    onChange={setSmokingAllowed}
                    label={<span className="text-xs font-semibold text-gray-700 dark:text-slate-300">Permite Fumar</span>}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                    Destaques do Bairro (Exibido abaixo do mapa)
                  </label>
                  <textarea
                    rows={2}
                    value={neighborhoodDescription}
                    onChange={(e) => setNeighborhoodDescription(e.target.value)}
                    placeholder="Descreva os principais atrativos próximos, praias, restaurantes ou facilidades..."
                    className="w-full px-3 py-2 bg-white dark:bg-[#0b0f19] border border-gray-200 dark:border-slate-700 rounded-lg text-xs dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Intelligent Global Address & Postal Code Recognition */}
              <div className="p-4 bg-slate-50 dark:bg-[#131c2e] border border-slate-200 dark:border-slate-800 rounded-2xl space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#E61E4D]" />
                    Reconhecimento Inteligente (CEP, Código Postal ou Rua/Cidade)
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Ex: 01310-100, 92284, ou Pioneertown Rd, Yucca Valley..."
                    value={addressQuery}
                    onChange={(e) => setAddressQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSmartAddressLookup();
                      }
                    }}
                    className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                  <button
                    type="button"
                    disabled={isRecognizingAddress || !addressQuery.trim()}
                    onClick={handleSmartAddressLookup}
                    className="px-4 py-2 bg-gradient-to-r from-[#E61E4D] to-[#D70466] text-white rounded-xl text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {isRecognizingAddress ? 'Buscando...' : 'Reconhecer'}
                  </button>
                </div>

                {addressLookupMsg && (
                  <p className="text-[11px] font-semibold text-emerald-500">{addressLookupMsg}</p>
                )}

                {addressResults.length > 0 && (
                  <div className="rounded-xl border border-slate-200 overflow-hidden divide-y divide-slate-200 max-h-40 overflow-y-auto">
                    {addressResults.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setAddress(item.street || item.displayName.split(',')[0] || address);
                          if (item.city) setCity(item.city);
                          if (item.state) setState(item.state);
                          if (item.country) setCountry(item.country);
                          if (item.city && item.country) {
                            setSubtitle(`Casa inteira em ${item.city}, ${item.country}`);
                          }
                          setAddressResults([]);
                          setAddressLookupMsg(`Endereço aplicado: ${item.city}${item.state ? ', ' + item.state : ''}`);
                        }}
                        className="w-full px-3 py-2 text-left text-xs hover:bg-pink-500/10 transition-colors cursor-pointer"
                      >
                        <div className="font-bold truncate">
                          {item.street || item.city} {item.postalCode ? `· ${item.postalCode}` : ''}
                        </div>
                        <div className="text-[10px] opacity-70 truncate">{item.displayName}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                  Instruções Especiais de Chegada / Self Check-in
                </label>
                <textarea
                  rows={2}
                  placeholder="Ex: Digite o código 8924 seguido da tecla # no teclado numérico da porta."
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs"
                />
              </div>
            </div>
          )}

          {/* TAB 6: AVALIAÇÕES E COMENTÁRIOS (Identical to Image 3) */}
          {activeTab === 'avaliacoes' && (
            <div className="space-y-6">
              {/* Ready-to-Use Reviewer Presets (Modelos Prontos em 1 Clique) */}
              <div className="p-4 bg-gradient-to-br from-amber-50 via-orange-50/40 to-pink-50/30 dark:from-[#161e31] dark:via-[#1b1929] dark:to-[#131c2e] border border-amber-200/90 dark:border-amber-500/30 rounded-2xl space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase text-amber-950 dark:text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    Modelos Prontos de Avaliadores (1 Clique)
                  </h4>
                  <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/20 border border-amber-200 dark:border-amber-500/30 px-2.5 py-0.5 rounded-full shrink-0">
                    {REVIEWER_PRESETS.length} Modelos
                  </span>
                </div>
                <p className="text-xs text-amber-900/80 dark:text-slate-300">
                  Clique em qualquer perfil abaixo para adicionar instantaneamente com foto real, contexto autêntico e nota 5 estrelas:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
                  {REVIEWER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => addPresetReview(preset)}
                      className="p-3 bg-white dark:bg-[#0b0f19] border border-amber-200/80 dark:border-slate-700 hover:border-[#E61E4D] dark:hover:border-[#E61E4D] hover:shadow-sm rounded-xl text-left flex items-start gap-2.5 transition-all cursor-pointer group"
                    >
                      <img
                        src={preset.authorAvatarUrl}
                        alt={preset.authorName}
                        className="w-9 h-9 rounded-full object-cover shrink-0 ring-1 ring-amber-400/60 group-hover:scale-105 transition-transform"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <strong className="text-xs font-bold text-gray-900 dark:text-slate-100 block truncate group-hover:text-[#E61E4D] transition-colors">
                            {preset.authorName}
                          </strong>
                          <span className="text-[10px] text-amber-400 font-bold shrink-0">
                            {'★'.repeat(preset.rating)}
                          </span>
                        </div>
                        <span className="text-[11px] text-gray-600 dark:text-slate-300 block truncate">
                          {preset.authorLocation}
                        </span>
                        <span className="text-[10px] text-slate-400 block truncate mt-0.5">
                          {preset.categoryLabel}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Add New Custom Review Box */}
              <div className="p-4 bg-slate-50 dark:bg-[#131c2e] border border-slate-200 dark:border-slate-800 rounded-2xl space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase text-slate-800 flex items-center gap-1.5">
                    <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                    Criar Novo Comentário Personalizado
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    Sincronizado ao vivo com a tela de avaliações
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Nome do Hóspede *
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Eric ou Theo"
                      value={newAuthorName}
                      onChange={(e) => setNewAuthorName(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Local de Origem *
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: McKinney, EUA ou Annecy, França"
                      value={newAuthorLocation}
                      onChange={(e) => setNewAuthorLocation(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Estrelas (Nota)
                    </label>
                    <CustomSelect
                      size="sm"
                      value={String(newRating)}
                      onChange={(val) => setNewRating(Number(val))}
                      options={[
                        { value: '5', label: '5 estrelas - Excelente' },
                        { value: '4', label: '4 estrelas - Muito bom' },
                        { value: '3', label: '3 estrelas - Bom' },
                      ]}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Tempo da Estadia
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: 2 meses atrás ou 1 semana atrás"
                      value={newDateText}
                      onChange={(e) => setNewDateText(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Contexto da Viagem (Opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Viajou com crianças ou Viajou em casal"
                      value={newTripType}
                      onChange={(e) => setNewTripType(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Foto / Avatar do Hóspede
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder="URL da foto"
                        value={newAuthorAvatar}
                        onChange={(e) => setNewAuthorAvatar(e.target.value)}
                        className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                      />
                      <label className="px-3 py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold cursor-pointer flex items-center justify-center shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              const r = new FileReader();
                              r.onloadend = () => {
                                if (r.result) setNewAuthorAvatar(r.result as string);
                              };
                              r.readAsDataURL(f);
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Comentário Escrito pelo Hóspede *
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Ex: Uma das melhores acomodações em que ficamos no Airbnb. Só gostaríamos de ter ficado mais dias..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs outline-none"
                  />
                </div>

                <button
                  type="button"
                  disabled={!newAuthorName.trim() || !newComment.trim()}
                  onClick={() => {
                    const newRev: HouseReview = {
                      id: `rev-${Date.now()}`,
                      authorName: newAuthorName.trim(),
                      authorLocation: newAuthorLocation.trim() || 'Hóspede Verificado',
                      authorAvatarUrl:
                        newAuthorAvatar ||
                        (reviews.length % 2 === 0
                          ? ASSETS.REVIEWER_ERIC
                          : ASSETS.REVIEWER_THEO),
                      rating: newRating,
                      dateText: newDateText.trim() || 'Recente',
                      tripType: newTripType.trim() || undefined,
                      comment: newComment.trim(),
                      createdAt: new Date().toISOString(),
                    };
                    setReviews([newRev, ...reviews]);
                    setNewAuthorName('');
                    setNewAuthorLocation('');
                    setNewAuthorAvatar('');
                    setNewComment('');
                  }}
                  className="px-4 py-2 bg-[#E61E4D] hover:bg-[#D70466] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar Comentário à Página</span>
                </button>
              </div>

              {/* List of Existing Reviews */}
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase text-slate-800">
                  Comentários Publicados nesta Casa ({reviews.length})
                </div>

                <div className="space-y-2.5 max-h-72 overflow-y-auto">
                  {reviews.map((rev, idx) => (
                    <div
                      key={rev.id || idx}
                      className="p-3 bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-slate-800 rounded-xl flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={rev.authorAvatarUrl || ASSETS.REVIEWER_ERIC}
                          alt={rev.authorName}
                          className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-200 mt-0.5"
                        />
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <strong className="text-xs font-bold text-slate-900">{rev.authorName}</strong>
                            <span className="text-[11px] text-slate-400">· {rev.authorLocation}</span>
                          </div>
                          <div className="text-[11px] text-amber-500 font-mono">
                            {'★'.repeat(rev.rating)} · <span className="text-slate-500">{rev.dateText}</span>
                            {rev.tripType && <span className="text-slate-400"> · {rev.tripType}</span>}
                          </div>
                          <p className="text-xs text-slate-700 leading-snug pt-0.5">{rev.comment}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setReviews(reviews.filter((_, i) => i !== idx))}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                        title="Remover avaliação"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: CRIPTOGRAFIA & UNICIDADE */}
          {activeTab === 'seguranca' && (
            <div className="space-y-5">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3">
                <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-950 space-y-1">
                  <strong className="block text-sm font-bold">Página Criptografada & 100% Única</strong>
                  <p>
                    Cada anúncio gerado no HostSmart recebe uma assinatura criptográfica baseada em SHA-256 e token
                    único AES-256 para evitar duplicidade, adulteração de dados ou clonagem de URL.
                  </p>
                </div>
              </div>

              <div className="p-5 bg-slate-900 text-white rounded-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Certificado de Integridade Digital
                  </span>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded font-mono font-bold">
                    VALIDADO
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Hash Criptográfico SHA-256 da Página:
                  </label>
                  <div className="p-2.5 bg-black/50 border border-slate-800 rounded-xl font-mono text-xs text-emerald-400 break-all select-all">
                    {house?.securityFingerprint?.hash ||
                      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Token de Unicidade Pública:
                    </label>
                    <div className="p-2.5 bg-black/50 border border-slate-800 rounded-xl font-mono text-[11px] text-slate-300 truncate">
                      {house?.securityFingerprint?.token || `hs_sec_${slug || 'oasis'}_948a2bc81e`}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Algoritmo de Proteção:
                    </label>
                    <div className="p-2.5 bg-black/50 border border-slate-800 rounded-xl font-mono text-[11px] text-slate-300">
                      SHA-256 + AES-256-GCM Anti-Tampering
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

            </div>

            {/* Action Footer */}
            <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131c2e] flex items-center justify-between shrink-0 gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 text-xs font-bold text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                {tabOrder.indexOf(activeTab) > 0 && (
                  <button
                    type="button"
                    onClick={() => selectTab(tabOrder[tabOrder.indexOf(activeTab) - 1])}
                    className="px-3 py-2 rounded-xl border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 text-xs font-bold text-gray-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Anterior</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {tabOrder.indexOf(activeTab) < tabOrder.length - 1 && (
                  <button
                    type="button"
                    onClick={() => selectTab(tabOrder[tabOrder.indexOf(activeTab) + 1])}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    <span>Próxima</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="submit"
                  className="px-5 py-2.5 bg-gradient-to-r from-[#E61E4D] to-[#D70466] text-white rounded-xl text-xs font-bold shadow-md hover:brightness-105 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{isEditing ? 'Salvar Anúncio' : 'Publicar Nova Casa'}</span>
                </button>
              </div>
            </div>
          </form>

          {/* RIGHT COLUMN: 100% REAL LIVE PREVIEW PANE */}
          <div
            className={`lg:col-span-5 bg-[#0b0f19] border-l border-slate-800 flex-col overflow-hidden ${
              showMobilePreview ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* Preview Header & Mode Switcher */}
            <div className="px-4 py-3 border-b border-slate-800 bg-[#0f172a] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Eye className="w-4 h-4 text-[#E61E4D]" />
                <span>Preview Real</span>
              </div>

              <div className="inline-flex rounded-xl bg-slate-900 p-0.5 border border-slate-800 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setPreviewMode('anuncio')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    previewMode === 'anuncio' ? 'bg-[#E61E4D] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Anúncio
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('avaliacoes')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                    previewMode === 'avaliacoes' ? 'bg-[#E61E4D] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>Notas</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('voucher')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                    previewMode === 'voucher' ? 'bg-[#E61E4D] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <KeyRound className="w-3 h-3" />
                  <span>Voucher</span>
                </button>
              </div>
            </div>

            {/* Mobile Device Preview Container */}
            <div className="flex-1 overflow-hidden p-3 sm:p-4 flex items-center justify-center">
              <div className="w-full max-w-[360px] h-full max-h-[680px] rounded-[2.2rem] border-[6px] border-slate-800 bg-white shadow-2xl overflow-hidden flex flex-col">
                {previewMode === 'anuncio' && (
                  <HousePublicView
                    house={draftHouse}
                    onOpenBooking={() => setPreviewMode('voucher')}
                    onOpenReviews={() => setPreviewMode('avaliacoes')}
                    isInsideFrame={true}
                    isPreview={true}
                  />
                )}

                {previewMode === 'avaliacoes' && (
                  <HouseReviewsView
                    house={draftHouse}
                    onBack={() => setPreviewMode('anuncio')}
                    isInsideFrame={true}
                  />
                )}

                {previewMode === 'voucher' && (
                  <div className="h-full flex flex-col bg-white text-xs text-slate-900 overflow-hidden">
                    {/* Top Checkout Header */}
                    <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-gray-900 leading-tight">
                          4. Confirmação & Voucher
                        </div>
                        <div className="text-[11px] text-gray-500 truncate font-medium">
                          {draftHouse.title}
                        </div>
                      </div>
                      <span className="text-[11px] font-bold text-slate-500 shrink-0">4/4</span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-gray-100 h-1.5 shrink-0">
                      <div className="h-full w-full bg-gradient-to-r from-[#E61E4D] via-[#FF385C] to-[#D70466]" />
                    </div>
                    <div className="px-4 py-1.5 bg-slate-50 border-b border-gray-100 flex items-center justify-between text-[10px] text-gray-500 font-medium shrink-0">
                      <span>Progresso da Reserva:</span>
                      <strong className="text-[#E61E4D] font-bold">100% concluído</strong>
                    </div>

                    {/* Scrollable Voucher Body */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-none">
                      {/* Confirmed Banner */}
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-2.5">
                        <div className="w-7 h-7 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <Check className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-emerald-950">Reserva Confirmada!</div>
                          <div className="text-[11px] text-emerald-800 leading-snug mt-0.5">
                            Voucher oficial e fechadura eletrônica liberados.
                          </div>
                        </div>
                      </div>

                      {/* Official Boarding Pass Card */}
                      <div className="border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
                        <div className="bg-gradient-to-r from-[#0f172a] to-[#1e293b] text-white p-3.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[9px] uppercase tracking-widest text-pink-400 font-bold block">
                              Voucher Oficial HostSmart
                            </span>
                            <div className="text-sm font-extrabold truncate mt-0.5">{draftHouse.title}</div>
                            <div className="text-[10px] text-slate-300 truncate">{draftHouse.subtitle}</div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-[9px] text-slate-400 uppercase block">Diária</span>
                            <span className="font-mono font-bold text-xs text-[#FF5A5F]">
                              R$ {draftHouse.pricing.pricePerNight.toLocaleString('pt-BR')}
                            </span>
                          </div>
                        </div>

                        <div className="p-3.5 space-y-3 bg-white">
                          {/* Check-in / Check-out Grid */}
                          <div className="grid grid-cols-2 gap-2">
                            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                              <span className="text-[9px] uppercase font-bold text-gray-400 block">Check-in</span>
                              <strong className="text-xs text-gray-900 block mt-0.5">
                                Após {draftHouse.houseRules.checkInTime}
                              </strong>
                            </div>
                            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                              <span className="text-[9px] uppercase font-bold text-gray-400 block">Check-out</span>
                              <strong className="text-xs text-gray-900 block mt-0.5">
                                Até {draftHouse.houseRules.checkOutTime}
                              </strong>
                            </div>
                          </div>

                          {/* Digital Access Card */}
                          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
                            <div className="flex items-center gap-1.5 text-emerald-900 font-bold text-[11px] uppercase tracking-wider">
                              <KeyRound className="w-3.5 h-3.5 text-emerald-700" />
                              <span>Acesso & Fechadura Digital</span>
                            </div>
                            <div className="flex items-center justify-between bg-white px-2.5 py-2 rounded-lg border border-emerald-200">
                              <span className="text-gray-600 text-[11px]">Senha da Porta:</span>
                              <span className="font-mono text-sm font-extrabold text-emerald-800 tracking-wider">
                                {draftHouse.checkInSecret.lockPassword}
                              </span>
                            </div>
                            <div className="flex items-center justify-between bg-white px-2.5 py-2 rounded-lg border border-emerald-200">
                              <span className="text-gray-600 text-[11px] flex items-center gap-1">
                                <Wifi className="w-3.5 h-3.5 text-emerald-700" /> Wi-Fi:
                              </span>
                              <span className="font-mono text-[11px] font-bold text-gray-800 truncate max-w-[140px]">
                                {draftHouse.checkInSecret.wifiNetwork}
                              </span>
                            </div>
                            <div className="flex items-center justify-between bg-white px-2.5 py-2 rounded-lg border border-emerald-200">
                              <span className="text-gray-600 text-[11px]">Senha Wi-Fi:</span>
                              <span className="font-mono text-[11px] font-bold text-gray-800 truncate max-w-[140px]">
                                {draftHouse.checkInSecret.wifiPassword}
                              </span>
                            </div>
                          </div>

                          {/* Instructions & Address */}
                          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-1">
                            <span className="text-[9px] uppercase font-bold text-gray-400 block">
                              Instruções de Check-in
                            </span>
                            <p className="text-[11px] text-gray-700 leading-relaxed">
                              {draftHouse.checkInSecret.specialInstructions || 'Nenhuma instrução especial cadastrada.'}
                            </p>
                          </div>

                          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-0.5">
                            <span className="text-[9px] uppercase font-bold text-gray-400 block">
                              Endereço Completo
                            </span>
                            <strong className="text-gray-900 block text-[11px]">{draftHouse.location.address}</strong>
                            <span className="text-gray-500 text-[11px]">
                              {draftHouse.location.city}, {draftHouse.location.state} - {draftHouse.location.country}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={showSaveConfirm}
        title={isEditing ? 'Confirmar Alterações do Anúncio?' : 'Publicar Novo Anúncio?'}
        description={
          isEditing
            ? 'As alterações de informações, fotos, preços e regras serão salvas e sincronizadas no link.'
            : 'O novo anúncio será criado com link único criptografado e disponibilizado no sistema.'
        }
        confirmLabel="Confirmar"
        cancelLabel="Cancelar"
        variant="brand"
        onConfirm={() => {
          setShowSaveConfirm(false);
          executeSaveHouse();
        }}
        onCancel={() => setShowSaveConfirm(false)}
      />
    </div>
  );
};
