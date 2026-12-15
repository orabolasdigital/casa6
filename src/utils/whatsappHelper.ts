/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Utilitário unificado para envio direto via WhatsApp Web (desktop) / WhatsApp (mobile)
 * usado em todo o painel (Bússolas, Mapa Natal, CRM, Agenda e Aniversariantes).
 * - Reutiliza sempre a mesma aba do WhatsApp Web em vez de abrir várias abas novas.
 * - Sanitiza emojis problemáticos para emojis simples e universais (Unicode 6.0).
 */

const WHATSAPP_WINDOW_NAME = 'casa6_whatsapp_web';
let whatsappWindowRef: Window | null = null;

/**
 * Converte emojis complexos/recentes (que costumam virar quadradinho/erro no WhatsApp Web)
 * em emojis simples e universais, além de remover seletores de variação problemáticos.
 */
export function sanitizeWhatsAppMessage(raw: string): string {
  return (raw || '')
    .replace(/\uFFFD/g, '')
    .replace(/🪐/g, '⭐')
    .replace(/🧭/g, '✨')
    .replace(/☀️|☀/g, '🌟')
    .replace(/⚠️|⚠/g, '📌')
    .replace(/⬆️|⬆/g, '✨')
    .replace(/🟢/g, '✅')
    .replace(/🛑/g, '📌')
    .replace(/━{4,}/g, '--------------------')
    .replace(/[\uFE0E\uFE0F]/g, '')
    .trim();
}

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
  const safeMessage = sanitizeWhatsAppMessage(message);
  const encodedText = encodeURIComponent(safeMessage);
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (isMobile) {
    return cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodedText}`
      : `https://wa.me/?text=${encodedText}`;
  }
  return cleanPhone
    ? `https://web.whatsapp.com/send?phone=${cleanPhone}&text=${encodedText}`
    : `https://web.whatsapp.com/send?text=${encodedText}`;
}

/**
 * Abre ou reutiliza a MESMA aba nomeada do WhatsApp Web no navegador,
 * evitando que múltiplas abas do WhatsApp Web sejam abertas a cada envio.
 */
export function openDirectWhatsAppWindow(cleanPhone: string, message: string): void {
  const url = buildDirectWhatsAppUrl(cleanPhone, message);

  if (whatsappWindowRef && !whatsappWindowRef.closed) {
    try {
      whatsappWindowRef.location.href = url;
      whatsappWindowRef.focus();
      return;
    } catch {
      // Caso o navegador restrinja alteração direta de location, o window.open abaixo reutiliza a mesma aba nomeada.
    }
  }

  const win = window.open(url, WHATSAPP_WINDOW_NAME);
  if (win) {
    whatsappWindowRef = win;
    try {
      win.focus();
    } catch {
      // Ignora caso o navegador bloqueie focus automático
    }
  }
}

/**
 * Dispara o download automático do arquivo PDF oficial e reutiliza a aba do WhatsApp Web
 * diretamente na conversa do contato cadastrado.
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

  openDirectWhatsAppWindow(cleanPhone, message);
}
