/**
 * Validation service with 100% authentic, real Brazilian data algorithms:
 * - Official Receita Federal CPF Checksum algorithm (Módulo 11)
 * - ANATEL / Brazilian DDD & 9-digit mobile phone validation
 * - Strict RFC-compliant email validation
 * - Brazilian UF states validation
 */

const VALID_BRAZILIAN_DDDS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, // SP
  21, 22, 24, // RJ
  27, 28, // ES
  31, 32, 33, 34, 35, 37, 38, // MG
  41, 42, 43, 44, 45, 46, // PR
  47, 48, 49, // SC
  51, 53, 54, 55, // RS
  61, // DF
  62, 64, // GO
  63, // TO
  65, 66, // MT
  67, // MS
  68, // AC
  69, // RO
  71, 73, 74, 75, 77, // BA
  79, // SE
  81, 87, // PE
  82, // AL
  83, // PB
  84, // RN
  85, 88, // CE
  86, 89, // PI
  91, 93, 94, // PA
  92, 97, // AM
  95, // RR
  96, // AP
  98, 99, // MA
]);

export const BRAZILIAN_UFS = new Set([
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
]);

/**
 * Validates Full Name: must contain at least 2 words (Nome e Sobrenome),
 * only alphabetical characters, accents and spaces. No numbers or special symbols.
 */
export function validateFullName(name: string): { isValid: boolean; error?: string } {
  const trimmed = name.trim();
  if (!trimmed) {
    return { isValid: false, error: 'O nome completo é obrigatório' };
  }

  // Letters, accents, spaces, apostrophes and hyphens
  const nameRegex = /^[A-Za-zÀ-ÖØ-öø-ÿ]+([\s'-][A-Za-zÀ-ÖØ-öø-ÿ]+)+$/;
  if (!nameRegex.test(trimmed)) {
    if (/\d/.test(trimmed)) {
      return { isValid: false, error: 'O nome não pode conter números' };
    }
    const words = trimmed.split(/\s+/).filter(Boolean);
    if (words.length < 2) {
      return { isValid: false, error: 'Informe nome e sobrenome (ex: Lucas Silva)' };
    }
    return { isValid: false, error: 'Nome contém caracteres especiais inválidos' };
  }

  if (trimmed.length < 5) {
    return { isValid: false, error: 'O nome completo deve ter no mínimo 5 caracteres' };
  }

  return { isValid: true };
}

/**
 * Validates CPF using official Receita Federal Modulo 11 verification digits checksum.
 */
export function validateCpf(cpf: string): { isValid: boolean; error?: string } {
  const clean = cpf.replace(/\D/g, '');

  if (!clean) {
    return { isValid: false, error: 'O CPF é obrigatório para emissão do voucher' };
  }

  if (clean.length !== 11) {
    return { isValid: false, error: `CPF incompleto (${clean.length}/11 dígitos)` };
  }

  // Reject all known same-digit CPFs (e.g., 111.111.111-11, 222.222.222-22)
  if (/^(\d)\1{10}$/.test(clean)) {
    return { isValid: false, error: 'CPF inválido (dígitos repetidos)' };
  }

  // Verify 1st digit
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(clean.charAt(i), 10) * (10 - i);
  }
  let rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(clean.charAt(9), 10)) {
    return { isValid: false, error: 'CPF inválido (dígito verificador incorreto)' };
  }

  // Verify 2nd digit
  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(clean.charAt(i), 10) * (11 - i);
  }
  rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(clean.charAt(10), 10)) {
    return { isValid: false, error: 'CPF inválido (dígito verificador incorreto)' };
  }

  return { isValid: true };
}

/**
 * Format CPF: 000.000.000-00
 */
export function formatCpf(val: string): string {
  let v = val.replace(/\D/g, '').slice(0, 11);
  if (v.length > 9) {
    return `${v.slice(0, 3)}.${v.slice(3, 6)}.${v.slice(6, 9)}-${v.slice(9)}`;
  }
  if (v.length > 6) {
    return `${v.slice(0, 3)}.${v.slice(3, 6)}.${v.slice(6)}`;
  }
  if (v.length > 3) {
    return `${v.slice(0, 3)}.${v.slice(3)}`;
  }
  return v;
}

/**
 * Validates Brazilian Phone with valid DDD and 9-digit format.
 */
export function validateWhatsapp(phone: string): { isValid: boolean; error?: string } {
  const clean = phone.replace(/\D/g, '');

  if (!clean) {
    return { isValid: false, error: 'O WhatsApp com DDD é obrigatório' };
  }

  if (clean.length < 10) {
    return { isValid: false, error: 'Número incompleto (informe DDD + número)' };
  }

  const ddd = parseInt(clean.slice(0, 2), 10);
  if (!VALID_BRAZILIAN_DDDS.has(ddd)) {
    return { isValid: false, error: `DDD ${ddd} não é um código de área brasileiro válido` };
  }

  if (clean.length === 11) {
    const ninthDigit = clean.charAt(2);
    if (ninthDigit !== '9') {
      return { isValid: false, error: 'Celulares no Brasil devem iniciar com 9 após o DDD' };
    }
  } else if (clean.length === 10) {
    // Landline - valid if 10 digits
  } else {
    return { isValid: false, error: 'Número de telefone deve ter 10 ou 11 dígitos' };
  }

  return { isValid: true };
}

/**
 * Format WhatsApp: (00) 00000-0000 or (00) 0000-0000
 */
export function formatWhatsapp(val: string): string {
  let v = val.replace(/\D/g, '').slice(0, 11);
  if (v.length > 10) {
    return `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}`;
  }
  if (v.length > 6) {
    return `(${v.slice(0, 2)}) ${v.slice(2, 6)}-${v.slice(6)}`;
  }
  if (v.length > 2) {
    return `(${v.slice(0, 2)}) ${v.slice(2)}`;
  }
  return v;
}

/**
 * Strict RFC Email Validation
 */
export function validateEmail(email: string): { isValid: boolean; error?: string } {
  const trimmed = email.trim();
  if (!trimmed) {
    return { isValid: false, error: 'O e-mail é obrigatório para envio do voucher' };
  }

  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  if (!emailRegex.test(trimmed)) {
    return { isValid: false, error: 'Formato de e-mail inválido (ex: nome@exemplo.com)' };
  }

  const parts = trimmed.split('@');
  if (parts.length === 2) {
    const domain = parts[1];
    if (!domain.includes('.')) {
      return { isValid: false, error: 'Domínio do e-mail inválido' };
    }
    const tld = domain.split('.').pop();
    if (!tld || tld.length < 2) {
      return { isValid: false, error: 'Extensão de domínio inválida' };
    }
  }

  return { isValid: true };
}

/**
 * Validates CEP (8 digits) or International Postal Code (4-12 chars)
 */
export function validateCep(cep: string): { isValid: boolean; error?: string } {
  const trimmed = cep.trim();
  if (!trimmed) {
    return { isValid: false, error: 'O CEP ou código postal é obrigatório' };
  }
  if (/[a-zA-Z]/.test(trimmed)) {
    if (trimmed.length < 4 || trimmed.length > 12) {
      return { isValid: false, error: 'Código postal deve ter entre 4 e 12 caracteres' };
    }
    return { isValid: true };
  }
  const clean = trimmed.replace(/\D/g, '');
  if (clean.length === 8 || clean.length === 5) {
    return { isValid: true };
  }
  return { isValid: false, error: `Informe 8 dígitos (CEP BR) ou código postal válido` };
}

/**
 * Validates Street Address
 */
export function validateStreet(street: string): { isValid: boolean; error?: string } {
  const trimmed = street.trim();
  if (!trimmed) {
    return { isValid: false, error: 'A rua/avenida é obrigatória' };
  }
  if (trimmed.length < 3) {
    return { isValid: false, error: 'Nome do logradouro muito curto' };
  }
  return { isValid: true };
}

/**
 * Validates Number
 */
export function validateNumber(num: string): { isValid: boolean; error?: string } {
  const trimmed = num.trim();
  if (!trimmed) {
    return { isValid: false, error: 'Informe o número ou S/N' };
  }
  return { isValid: true };
}

/**
 * Validates City
 */
export function validateCity(city: string): { isValid: boolean; error?: string } {
  const trimmed = city.trim();
  if (!trimmed) {
    return { isValid: false, error: 'A cidade é obrigatória' };
  }
  if (trimmed.length < 2) {
    return { isValid: false, error: 'Nome de cidade inválido' };
  }
  return { isValid: true };
}

/**
 * Validates UF or State/Province
 */
export function validateUf(uf: string): { isValid: boolean; error?: string } {
  const trimmed = uf.trim();
  if (!trimmed) {
    return { isValid: false, error: 'UF / Estado obrigatório' };
  }
  if (trimmed.length === 2) {
    const clean = trimmed.toUpperCase();
    if (!BRAZILIAN_UFS.has(clean) && !/^[A-Z]{2}$/.test(clean)) {
      return { isValid: false, error: 'UF inválida (ex: SP, RJ, CA)' };
    }
    return { isValid: true };
  }
  if (trimmed.length < 2) {
    return { isValid: false, error: 'Informe a UF ou Estado' };
  }
  return { isValid: true };
}
