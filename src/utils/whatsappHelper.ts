/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Utilitário unificado para envio direto via WhatsApp Web (desktop) / WhatsApp (mobile)
 * usado tanto nas Bússolas quanto no Mapa Natal, sempre direcionando ao número cadastrado.
 */

/**
 * Normaliza e resolve o telefone cadastrado do(a) cliente em formato internacional (somente dígitos).
 * Retorna string vazia quando não existe um número válido no cadastro (impedindo abertura avulsa).
 */
export function resolveNormalizedWhatsAppPhone(
  candidates: Array<string | undefined | null>,
  ddd?: string
): string {
  const dddDigits = (ddd || '').replace(/\D/g, '').replace(/^0+/, '');

  for (const raw of candidates) {
    if (!raw || !raw.trim()) continue;
    const trimmed = raw.trim();
    const isExplicitIntl = trimmed.startsWith('+');
    let digits = trimmed.replace(/\D/g, '');
    if (!digits) continue;

    if (isExplicitIntl) {
      if (digits.length >= 10) return digits;
      continue;
    }

    digits = digits.replace(/^0+/, '');
    if ((digits.length === 8 || digits.length === 9) && dddDigits.length === 2) {
      digits = `${dddDigits}${digits}`;
    }

    if (digits.length === 10 || digits.length === 11) {
      return `55${digits}`;
    }
    if (digits.length >= 12) {
      return digits;
    }
  }

  return '';
}

/**
 * Monta a URL direta da conversa do(a) cliente:
 * - No desktop, abre diretamente o WhatsApp Web (web.whatsapp.com/send?phone=...) sem página intermediária.
 * - No celular/tablet, abre o app oficial via wa.me/<numero>.
 */
export function buildDirectWhatsAppUrl(cleanPhone: string, message: string): string {
  const encodedText = encodeURIComponent(message);
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (isMobile) {
    return `https://wa.me/${cleanPhone}?text=${encodedText}`;
  }
  return `https://web.whatsapp.com/send?phone=${cleanPhone}&text=${encodedText}`;
}

/**
 * Dispara o download automático do arquivo PDF oficial e abre imediatamente a conversa direta
 * do contato cadastrado no WhatsApp Web (desktop) ou app WhatsApp (mobile).
 */
export function triggerPdfDownloadAndOpenWhatsApp(
  blob: Blob,
  fileName: string,
  cleanPhone: string,
  message: string
): void {
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

  const url = buildDirectWhatsAppUrl(cleanPhone, message);
  window.open(url, '_blank', 'noopener,noreferrer');
}
