import type { Language } from '../types';

/**
 * Cleans a phone number into international digits suitable for https://wa.me/NUMERO.
 */
export function cleanWhatsAppNumber(raw: string): string {
  let digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length === 10) {
    digits = `212${digits.slice(1)}`;
  }
  return digits;
}

export function isValidWhatsAppNumber(raw: string): boolean {
  const cleaned = cleanWhatsAppNumber(raw);
  return /^\d{10,15}$/.test(cleaned);
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleaned = cleanWhatsAppNumber(phone);
  return `https://wa.me/${cleaned}?text=${encodeURIComponent(message)}`;
}

export function buildLiveInquiryMessage(liveTitle: string, lang: Language): string {
  if (lang === 'ar') {
    return `السلام عليكم، أتواصل معكم عبر SoukLive بخصوص البث المباشر "${liveTitle}".`;
  }
  return `Salam, je vous contacte depuis SoukLive au sujet de votre live “${liveTitle}”.`;
}

export function buildShopInquiryMessage(shopName: string, lang: Language): string {
  if (lang === 'ar') {
    return `السلام عليكم، أتواصل معكم عبر SoukLive بخصوص متجر "${shopName}".`;
  }
  return `Salam, je vous contacte depuis SoukLive au sujet de votre boutique “${shopName}”.`;
}

export function buildProductInquiryMessage(
  productName: string,
  liveTitle: string,
  lang: Language
): string {
  if (lang === 'ar') {
    return `السلام عليكم، أتواصل معكم عبر SoukLive. أنا مهتم بـ "${productName}" المعروض في البث "${liveTitle}". هل لا يزال متوفراً؟`;
  }
  return `Salam, je vous contacte depuis SoukLive. Je suis intéressé par “${productName}” présenté dans votre live “${liveTitle}”. Est-il disponible ?`;
}

export function buildWhatsAppShareUrl(params: {
  title: string;
  shopName: string;
  formattedDate: string;
  publicUrl: string;
  lang: Language;
}): string {
  const { title, shopName, formattedDate, publicUrl, lang } = params;
  const text =
    lang === 'ar'
      ? `${title}\nالمتجر: ${shopName}\nالموعد: ${formattedDate}\n${publicUrl}`
      : `${title}\nBoutique : ${shopName}\nDate : ${formattedDate}\n${publicUrl}`;

  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
