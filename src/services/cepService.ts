/**
 * Intelligent Multi-Provider Address & Postal Code Recognition Service
 * - Brazilian CEP: BrasilAPI v2 -> ViaCEP -> OpenCEP (high-availability cascade)
 * - International Postal Codes: Zippopotam / OpenStreetMap Nominatim
 * - Free-text Address Autocomplete: OpenStreetMap Nominatim (regardless of CEP/postal code)
 */

export interface CepAddressResult {
  cep: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
  country?: string;
  isValid: boolean;
  provider?: string;
  error?: string;
}

export interface AddressSuggestion {
  id: string;
  displayName: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
}

const lookupCache = new Map<string, CepAddressResult>();
const searchCache = new Map<string, AddressSuggestion[]>();

export const cleanCepNumber = (value: string): string => {
  return value.replace(/\D/g, '').slice(0, 8);
};

export const formatCep = (value: string): string => {
  const trimmed = value.trim();
  // Keep international alphanumeric postal codes untouched (e.g. SW1A 1AA, K1A 0B1)
  if (/[a-zA-Z]/.test(trimmed)) {
    return trimmed.toUpperCase().slice(0, 12);
  }
  const clean = trimmed.replace(/\D/g, '').slice(0, 8);
  if (clean.length <= 5) return clean;
  return `${clean.slice(0, 5)}-${clean.slice(5, 8)}`;
};

async function fetchWithTimeout(url: string, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

async function tryBrasilApi(cep: string): Promise<CepAddressResult | null> {
  try {
    const res = await fetchWithTimeout(`https://brasilapi.com.br/api/cep/v2/${cep}`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || data.errors || !data.city) return null;
    return {
      cep: formatCep(cep),
      street: data.street || '',
      neighborhood: data.neighborhood || '',
      city: data.city || '',
      state: data.state || '',
      country: 'Brasil',
      isValid: true,
      provider: 'BrasilAPI',
    };
  } catch {
    return null;
  }
}

async function tryViaCep(cep: string): Promise<CepAddressResult | null> {
  try {
    const res = await fetchWithTimeout(`https://viacep.com.br/ws/${cep}/json/`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || data.erro) return null;
    return {
      cep: data.cep || formatCep(cep),
      street: data.logradouro || '',
      neighborhood: data.bairro || '',
      city: data.localidade || '',
      state: data.uf || '',
      country: 'Brasil',
      isValid: true,
      provider: 'ViaCEP',
    };
  } catch {
    return null;
  }
}

async function tryOpenCep(cep: string): Promise<CepAddressResult | null> {
  try {
    const res = await fetchWithTimeout(`https://opencep.com/v1/${cep}`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || data.error || !data.localidade) return null;
    return {
      cep: data.cep || formatCep(cep),
      street: data.logradouro || '',
      neighborhood: data.bairro || '',
      city: data.localidade || '',
      state: data.uf || '',
      country: 'Brasil',
      isValid: true,
      provider: 'OpenCEP',
    };
  } catch {
    return null;
  }
}

async function tryInternationalPostal(rawCode: string): Promise<CepAddressResult | null> {
  const clean = rawCode.trim();
  if (clean.length < 4) return null;

  // 1. US 5-digit ZIP fast lookup via Zippopotam
  if (/^\d{5}$/.test(clean)) {
    try {
      const res = await fetchWithTimeout(`https://api.zippopotam.us/us/${clean}`);
      if (res.ok) {
        const data = await res.json();
        const place = data?.places?.[0];
        if (place) {
          return {
            cep: clean,
            street: '',
            neighborhood: '',
            city: place['place name'] || '',
            state: place['state abbreviation'] || place.state || '',
            country: data.country || 'Estados Unidos',
            isValid: true,
            provider: 'Zippopotam US',
          };
        }
      }
    } catch {
      // fall through to Nominatim
    }
  }

  // 2. Global postal code via OpenStreetMap Nominatim
  try {
    const url = `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(clean)}&format=json&addressdetails=1&limit=1`;
    const res = await fetchWithTimeout(url, 5500);
    if (!res.ok) return null;
    const list = await res.json();
    const item = list?.[0];
    if (!item?.address) return null;
    const addr = item.address;
    return {
      cep: addr.postcode || clean,
      street: addr.road || addr.pedestrian || '',
      neighborhood: addr.suburb || addr.neighbourhood || '',
      city: addr.city || addr.town || addr.village || addr.municipality || '',
      state: addr.state_code || addr.state || '',
      country: addr.country || '',
      isValid: true,
      provider: 'Nominatim Global',
    };
  } catch {
    return null;
  }
}

/**
 * Recognizes any Brazilian CEP (8 digits) or International Postal Code
 * using multi-provider fallback for maximum reliability.
 */
export const fetchAddressByCep = async (rawCep: string): Promise<CepAddressResult> => {
  const trimmed = rawCep.trim();
  const digitsOnly = trimmed.replace(/\D/g, '');
  const cacheKey = trimmed.toLowerCase();

  if (lookupCache.has(cacheKey)) {
    return lookupCache.get(cacheKey)!;
  }

  // Brazilian 8-digit CEP cascade
  if (!/[a-zA-Z]/.test(trimmed) && digitsOnly.length === 8) {
    const result =
      (await tryBrasilApi(digitsOnly)) ||
      (await tryViaCep(digitsOnly)) ||
      (await tryOpenCep(digitsOnly));

    if (result) {
      lookupCache.set(cacheKey, result);
      return result;
    }

    return {
      cep: formatCep(digitsOnly),
      street: '',
      neighborhood: '',
      city: '',
      state: '',
      isValid: false,
      error: 'CEP não encontrado nas bases oficiais. Digite a rua/cidade abaixo para autocompletar.',
    };
  }

  // International postal code (e.g. 92284, 1000-001, SW1A 1AA)
  if (trimmed.length >= 4 && trimmed.length <= 12) {
    const intl = await tryInternationalPostal(trimmed);
    if (intl) {
      lookupCache.set(cacheKey, intl);
      return intl;
    }
  }

  return {
    cep: trimmed,
    street: '',
    neighborhood: '',
    city: '',
    state: '',
    isValid: false,
    error: 'Código postal não localizado. Use a busca inteligente pelo nome da rua ou cidade.',
  };
};

/**
 * Intelligent free-text address recognition (works regardless of CEP or postal code).
 */
export const searchAddressSuggestions = async (query: string): Promise<AddressSuggestion[]> => {
  const clean = query.trim();
  if (clean.length < 3) return [];

  const cacheKey = clean.toLowerCase();
  if (searchCache.has(cacheKey)) {
    return searchCache.get(cacheKey)!;
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(clean)}&format=json&addressdetails=1&limit=5`;
    const res = await fetchWithTimeout(url, 5500);
    if (!res.ok) return [];
    const items = await res.json();
    if (!Array.isArray(items)) return [];

    const suggestions: AddressSuggestion[] = items.map((item: any, idx: number) => {
      const addr = item.address || {};
      const street = addr.road || addr.pedestrian || addr.residential || '';
      const neighborhood = addr.suburb || addr.neighbourhood || addr.quarter || '';
      const city = addr.city || addr.town || addr.village || addr.municipality || addr.county || '';
      const state = addr.state_code || addr.state || '';
      const country = addr.country || '';
      const postalCode = addr.postcode || '';

      return {
        id: `${item.place_id || idx}`,
        displayName: item.display_name || `${street} ${city}`,
        street,
        neighborhood,
        city,
        state,
        country,
        postalCode,
      };
    });

    searchCache.set(cacheKey, suggestions);
    return suggestions;
  } catch {
    return [];
  }
};
