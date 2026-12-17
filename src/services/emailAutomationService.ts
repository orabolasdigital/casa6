/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Motor Oficial de Automação de E-mails (Gmail Nativo & Google Workspace via Senha de App)
 *
 * Recursos:
 * - Autenticação SMTP direta via Senha de Aplicativo Google (SEM OAuth2)
 * - Suporte a conta principal Gmail nativo (bianca.tofoli@gmail.com) e conta secundária Google Workspace (domínio próprio)
 * - 7 modelos de e-mail HTML personalizados com identidade visual Casa 6 (cores, logo, tipografia), 100% editáveis
 * - Controle rígido de cota diária (padrão: 400 e-mails únicos/dia para proteger o limite de 500 do Gmail)
 * - Fila inteligente no Firestore ('email_queue' + 'email_daily_stats') com reagendamento automático para os dias seguintes
 * - Convite de calendário (.ics METHOD:REQUEST) para vincular compras/atendimentos direto na agenda da Bianca
 */

import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc, writeBatch } from 'firebase/firestore';
import { db, isFirebaseReady } from './firebase';
import { BRAND_ASSETS, SITE_CONFIG } from '../config/site';
import {
  EmailAutomationSettings,
  EmailTemplateConfig,
  EmailTemplateId,
  getEmailAutomationSettings
} from './adminConfigService';

export interface EmailAttachmentPayload {
  filename: string;
  contentBase64: string;
  contentType?: string;
}

export interface EmailQueueItem {
  id: string;
  templateId: EmailTemplateId;
  to: string;
  recipientName: string;
  cc?: string;
  subject: string;
  html: string;
  text: string;
  scheduledDate: string; // YYYY-MM-DD (dia programado respeitando teto de 400/dia)
  status: 'queued' | 'sending' | 'sent' | 'rejected' | 'failed';
  sentAt?: string;
  errorMessage?: string;
  rejectionReason?: string;
  messageId?: string;
  acceptedRecipients?: string[];
  rejectedRecipients?: string[];
  providerUsed?: 'gmail_native' | 'google_workspace';
  senderEmailUsed?: string;
  attachmentFileNames?: string[];
  icsEvent?: {
    uid?: string;
    date: string;
    time: string;
    durationMinutes: number;
    summary: string;
    description: string;
    location: string;
    clientName?: string;
    clientEmail?: string;
    calendarOwnerEmail?: string;
  };
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface EmailDailyQuota {
  dateKey: string; // YYYY-MM-DD
  sentCount: number;
  dailyLimit: number;
  remainingToday: number;
  queuedToday: number;
  scheduledFutureDays: number;
}

const FIRESTORE_EMAIL_QUEUE = 'email_queue';
const FIRESTORE_EMAIL_STATS = 'email_daily_stats';
const LS_EMAIL_QUEUE_KEY = 'casa6_email_queue_v1';
const LS_EMAIL_STATS_KEY = 'casa6_email_daily_stats_v1';

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const clean: Record<string, any> = {};
  Object.keys(obj).forEach((k) => {
    if (obj[k] !== undefined) clean[k] = obj[k];
  });
  return clean as T;
}

export function getTodayDateKey(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateKeyBR(dateKey: string): string {
  const [y, m, d] = (dateKey || '').split('-');
  return y && m && d ? `${d}/${m}/${y}` : dateKey;
}

/**
 * Substitui variáveis dinâmicas como {nome}, {servico}, {data}, etc.
 */
export function interpolateTemplateText(text: string, vars: Record<string, string | number | undefined>): string {
  let out = text || '';
  Object.entries(vars).forEach(([key, val]) => {
    const safeVal = val !== undefined && val !== null ? String(val) : '';
    const regex = new RegExp(`\\{${key}\\}`, 'gi');
    out = out.replace(regex, safeVal);
  });
  return out;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatParagraphsToHtml(bodyText: string): string {
  return bodyText
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const withBreaks = escapeHtml(block).replace(/\n/g, '<br />');
      return `<p style="margin:0 0 16px 0;font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:15px;line-height:1.7;color:#3E385D;">${withBreaks}</p>`;
    })
    .join('');
}

/**
 * Renderiza o e-mail HTML completo com a identidade visual oficial da Casa 6:
 * - Cabeçalho roxo cósmico (#2B2566) com logo oficial branco e friso dourado (#F0B55E)
 * - Tipografia editorial (Georgia/Playfair Display para títulos + Plus Jakarta Sans/Segoe UI para leitura)
 * - Fundo pergaminho suave (#FAF8F5) e card branco com bordas refinadas
 * - Bloco de destaque opcional (ex: conteúdo completo da Bússola, detalhes da consulta ou pedido)
 * - Botão CTA dourado/roxo e assinatura de Bianca Tofoli
 */
export function renderCasa6EmailHTML(params: {
  template: EmailTemplateConfig;
  variables: Record<string, string | number | undefined>;
  extraHighlightHtml?: string;
}): { subject: string; html: string; text: string } {
  const { template, variables, extraHighlightHtml } = params;

  const subject = interpolateTemplateText(template.subject, variables);
  const preheader = interpolateTemplateText(template.preheader || template.headline, variables);
  const headline = interpolateTemplateText(template.headline, variables);
  const greeting = interpolateTemplateText(template.greeting, variables);
  const body = interpolateTemplateText(template.body, variables);
  const ctaLabel = template.ctaLabel ? interpolateTemplateText(template.ctaLabel, variables) : '';
  const ctaUrl = template.ctaUrl ? interpolateTemplateText(template.ctaUrl, variables) : '';
  const footerNote = interpolateTemplateText(
    template.footerNote || 'Com carinho e direção, Bianca Tofoli • Casa 6',
    variables
  );

  const logoUrl = BRAND_ASSETS.logoHorizontalBranco;
  const biancaPhoto = BRAND_ASSETS.biancaPhoto;

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FAF8F5;color:#2B2566;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF8F5;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border-radius:22px;overflow:hidden;border:1px solid #E8DFD1;box-shadow:0 12px 32px rgba(43,37,102,0.08);">
          <!-- Cabeçalho Oficial Casa 6 -->
          <tr>
            <td align="center" style="background:linear-gradient(135deg,#221C54 0%,#2B2566 60%,#3B3280 100%);padding:30px 28px 26px 28px;border-bottom:4px solid #F0B55E;">
              <img src="${logoUrl}" alt="Casa 6 - Bianca Tofoli" width="142" style="display:block;max-width:142px;height:auto;margin:0 auto 14px auto;" />
              <div style="font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:10px;letter-spacing:2.4px;text-transform:uppercase;color:#F0B55E;font-weight:700;">
                ${escapeHtml(template.badge || 'CASA 6 • ASTROLOGIA NA ROTINA')}
              </div>
              <h1 style="margin:10px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;color:#FFFFFF;font-weight:700;">
                ${escapeHtml(headline)}
              </h1>
            </td>
          </tr>

          <!-- Corpo Editorial -->
          <tr>
            <td style="padding:32px 32px 20px 32px;">
              <p style="margin:0 0 18px 0;font-family:Georgia,'Times New Roman',serif;font-size:18px;line-height:1.45;color:#2B2566;font-weight:700;">
                ${escapeHtml(greeting)}
              </p>

              ${formatParagraphsToHtml(body)}

              ${
                extraHighlightHtml
                  ? `<div style="margin:22px 0 24px 0;">${extraHighlightHtml}</div>`
                  : ''
              }

              ${
                ctaLabel && ctaUrl
                  ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:26px auto 12px auto;">
                      <tr>
                        <td align="center" style="border-radius:999px;background-color:#2B2566;">
                          <a href="${escapeHtml(ctaUrl)}" target="_blank" style="display:inline-block;padding:14px 30px;font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#F0B55E;text-decoration:none;border-radius:999px;">
                            ${escapeHtml(ctaLabel)}
                          </a>
                        </td>
                      </tr>
                    </table>`
                  : ''
              }
            </td>
          </tr>

          <!-- Assinatura Bianca Tofoli -->
          <tr>
            <td style="padding:18px 32px 28px 32px;background-color:#FCF9F4;border-top:1px solid #EFE7DA;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="54" valign="middle" style="padding-right:14px;">
                    <img src="${biancaPhoto}" alt="Bianca Tofoli" width="48" height="48" style="display:block;width:48px;height:48px;border-radius:50%;object-fit:cover;border:2px solid #F0B55E;" />
                  </td>
                  <td valign="middle">
                    <div style="font-family:Georgia,'Times New Roman',serif;font-size:14px;font-weight:700;color:#2B2566;">
                      ${escapeHtml(footerNote)}
                    </div>
                    <div style="font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:11px;color:#6E678A;margin-top:3px;">
                      Casa 6 • Astrologia, Autoconhecimento e Vida Real • ${SITE_CONFIG.instagramHandle}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Rodapé Institucional -->
          <tr>
            <td align="center" style="padding:14px 24px;background-color:#221C54;font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:11px;color:#CFC9DF;">
              Enviado oficialmente por <strong style="color:#F0B55E;">Casa 6 • Bianca Tofoli</strong> &bull;
              <a href="https://casa6-seven.vercel.app" style="color:#F0B55E;text-decoration:none;">casa6-seven.vercel.app</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${headline}\n\n${greeting}\n\n${body}${ctaUrl ? `\n\n${ctaLabel}: ${ctaUrl}` : ''}\n\n${footerNote}`;

  return { subject, html, text };
}

/**
 * Gera o bloco HTML exclusivo e elegante da Bússola Astrológica para o disparo automático por e-mail
 */
export function buildBussolaEmailHighlightHtml(item: {
  tipo: string;
  competencia: string;
  sol: string;
  lua: string;
  ascendente: string;
  casaAtivada?: number;
  focoMensal: string;
  cuidados: string;
  diasAstrais: string;
  diasAtencao: string;
  direcionamentoPratico: string;
  perguntaDiario: string;
  palavraOrdem: string;
}): string {
  const tipoLabel =
    item.tipo === 'amorosa'
      ? 'Bússola Amorosa'
      : item.tipo === 'profissional'
      ? 'Bússola Profissional'
      : 'Bússola Pessoal';

  const renderLines = (raw: string) =>
    (raw || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map(
        (l) =>
          `<div style="padding:6px 0;border-bottom:1px dashed #E8DFD1;font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:13.5px;color:#3E385D;">• ${escapeHtml(l)}</div>`
      )
      .join('');

  return `
    <div style="background-color:#FAF8F5;border:1px solid #E5D9C5;border-radius:16px;padding:22px;">
      <div style="text-align:center;padding-bottom:14px;border-bottom:1px solid #E5D9C5;">
        <span style="display:inline-block;background-color:#2B2566;color:#F0B55E;font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;padding:5px 12px;border-radius:999px;">
          ${escapeHtml(tipoLabel)} • ${escapeHtml(item.competencia)}
        </span>
        <div style="margin-top:10px;font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:12px;color:#5D567A;font-weight:600;">
          ☉ Sol em ${escapeHtml(item.sol)} &nbsp;|&nbsp; ☽ Lua em ${escapeHtml(item.lua)} &nbsp;|&nbsp; ↑ Ascendente em ${escapeHtml(item.ascendente)}${
            item.casaAtivada ? ` &nbsp;|&nbsp; Casa ${item.casaAtivada}` : ''
          }
        </div>
      </div>

      <div style="margin-top:18px;">
        <div style="font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#B87314;margin-bottom:6px;">
          Foco Astrológico do Mês
        </div>
        <p style="margin:0 0 16px 0;font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:14px;line-height:1.68;color:#2B2566;">
          ${escapeHtml(item.focoMensal)}
        </p>

        <div style="font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#B87314;margin-bottom:6px;">
          Cuidados e Pontos de Atenção
        </div>
        <div style="margin-bottom:16px;">${renderLines(item.cuidados)}</div>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:16px;">
          <tr>
            <td width="50%" valign="top" style="padding:12px;background-color:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;">
              <div style="font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:10px;font-weight:800;text-transform:uppercase;color:#065F46;margin-bottom:4px;">
                Dias Astrais Favoráveis
              </div>
              <div style="font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:12.5px;line-height:1.5;color:#064E3B;">
                ${escapeHtml(item.diasAstrais)}
              </div>
            </td>
            <td width="10"></td>
            <td width="50%" valign="top" style="padding:12px;background-color:#FFF7ED;border:1px solid #FED7AA;border-radius:12px;">
              <div style="font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:10px;font-weight:800;text-transform:uppercase;color:#9A3412;margin-bottom:4px;">
                Dias de Atenção
              </div>
              <div style="font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:12.5px;line-height:1.5;color:#7C2D12;">
                ${escapeHtml(item.diasAtencao)}
              </div>
            </td>
          </tr>
        </table>

        <div style="font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#B87314;margin-bottom:6px;">
          Direcionamento Prático
        </div>
        <div style="margin-bottom:16px;">${renderLines(item.direcionamentoPratico)}</div>

        <div style="background-color:#FFFFFF;border-left:4px solid #F0B55E;border-radius:10px;padding:14px 16px;margin-bottom:16px;">
          <div style="font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:10px;font-weight:800;text-transform:uppercase;color:#6E678A;margin-bottom:4px;">
            Pergunta para o seu Diário
          </div>
          <div style="font-family:Georgia,'Times New Roman',serif;font-size:14.5px;font-style:italic;color:#2B2566;line-height:1.5;">
            "${escapeHtml(item.perguntaDiario)}"
          </div>
        </div>

        <div style="text-align:center;background-color:#2B2566;border-radius:12px;padding:14px;">
          <div style="font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;font-size:10px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;color:#D8D3E8;">
            Sua Palavra de Ordem do Mês
          </div>
          <div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:700;color:#F0B55E;letter-spacing:1px;margin-top:4px;text-transform:uppercase;">
            ${escapeHtml(item.palavraOrdem)}
          </div>
        </div>
      </div>
    </div>`;
}

/**
 * Resolve qual conta SMTP usar (Gmail nativo principal ou Google Workspace secundário)
 */
export function resolveActiveSmtpCredentials(
  settings: EmailAutomationSettings,
  isBulk = false
): {
  provider: 'gmail_native' | 'google_workspace';
  user: string;
  appPassword: string;
  dailyLimit: number;
  isConfigured: boolean;
} {
  const hasWorkspace = Boolean(settings.workspaceEmail?.trim() && settings.workspaceAppPassword?.trim());
  const shouldUseWorkspace =
    hasWorkspace && (settings.activeProvider === 'google_workspace' || (isBulk && settings.useWorkspaceForBulk));

  if (shouldUseWorkspace) {
    return {
      provider: 'google_workspace',
      user: settings.workspaceEmail.trim(),
      appPassword: settings.workspaceAppPassword.replace(/\s+/g, '').trim(),
      dailyLimit: Math.min(1800, Math.max(50, Number(settings.workspaceDailyLimit) || 1500)),
      isConfigured: true
    };
  }

  const user = (settings.senderGmail || 'bianca.tofoli@gmail.com').trim();
  const appPassword = (settings.gmailAppPassword || '').replace(/\s+/g, '').trim();
  return {
    provider: 'gmail_native',
    user,
    appPassword,
    // Trava obrigatória de segurança do Gmail nativo: máximo absoluto de 400/dia (protegendo o limite de 500 do Gmail)
    dailyLimit: Math.min(400, Math.max(10, Number(settings.dailyLimit) || 400)),
    isConfigured: Boolean(user && appPassword.length >= 12)
  };
}

// ============================================================================
// LEITURA & PERSISTÊNCIA DA FILA + COTA DIÁRIA (FIRESTORE + LOCALSTORAGE)
// ============================================================================

export function getLocalEmailQueue(): EmailQueueItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LS_EMAIL_QUEUE_KEY);
    return raw ? (JSON.parse(raw) as EmailQueueItem[]) : [];
  } catch {
    return [];
  }
}

function saveLocalEmailQueue(items: EmailQueueItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LS_EMAIL_QUEUE_KEY, JSON.stringify(items.slice(0, 1500)));
  } catch {
    // ignora quota
  }
}

export async function getSentCountForDate(dateKey: string): Promise<number> {
  if (isFirebaseReady && db) {
    try {
      const snap = await getDoc(doc(db, FIRESTORE_EMAIL_STATS, dateKey));
      if (snap.exists()) {
        return Number(snap.data()?.sentCount) || 0;
      }
    } catch {
      // fallback local
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LS_EMAIL_STATS_KEY);
      const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
      return Number(map[dateKey]) || 0;
    } catch {
      return 0;
    }
  }
  return 0;
}

async function incrementSentCountForDate(dateKey: string, delta = 1): Promise<number> {
  const current = await getSentCountForDate(dateKey);
  const next = current + delta;

  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LS_EMAIL_STATS_KEY);
      const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
      map[dateKey] = next;
      localStorage.setItem(LS_EMAIL_STATS_KEY, JSON.stringify(map));
    } catch {
      // ignora
    }
  }

  if (isFirebaseReady && db) {
    try {
      await setDoc(
        doc(db, FIRESTORE_EMAIL_STATS, dateKey),
        { dateKey, sentCount: next, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch (err) {
      console.warn('[EmailAutomation] Erro ao gravar cota diária no Firestore:', err);
    }
  }

  return next;
}

export function subscribeEmailQueue(onUpdate: (items: EmailQueueItem[]) => void): () => void {
  onUpdate(getLocalEmailQueue());

  if (!isFirebaseReady || !db) {
    return () => {};
  }

  return onSnapshot(
    collection(db, FIRESTORE_EMAIL_QUEUE),
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => d.data() as EmailQueueItem)
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      saveLocalEmailQueue(list);
      onUpdate(list);
    },
    (err) => {
      console.warn('[EmailAutomation] Erro no listener realtime da fila de e-mails:', err);
    }
  );
}

export async function getEmailQueueList(): Promise<EmailQueueItem[]> {
  if (isFirebaseReady && db) {
    try {
      const snap = await getDocs(collection(db, FIRESTORE_EMAIL_QUEUE));
      const list = snap.docs
        .map((d) => d.data() as EmailQueueItem)
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      saveLocalEmailQueue(list);
      return list;
    } catch {
      // fallback local
    }
  }
  return getLocalEmailQueue();
}

async function persistQueueItems(items: EmailQueueItem[]): Promise<void> {
  const existing = getLocalEmailQueue();
  const byId = new Map<string, EmailQueueItem>();
  existing.forEach((it) => byId.set(it.id, it));
  items.forEach((it) => byId.set(it.id, it));

  const merged = Array.from(byId.values()).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  saveLocalEmailQueue(merged);

  if (isFirebaseReady && db) {
    try {
      const chunkSize = 400;
      for (let i = 0; i < items.length; i += chunkSize) {
        const chunk = items.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const item of chunk) {
          batch.set(doc(db, FIRESTORE_EMAIL_QUEUE, item.id), stripUndefined(item), { merge: true });
        }
        await batch.commit();
      }
    } catch (err) {
      console.warn('[EmailAutomation] Erro ao persistir fila no Firestore:', err);
    }
  }
}

/**
 * Testa a conexão SMTP com a Senha de Aplicativo diretamente no endpoint serverless
 */
export async function testSmtpConnection(settings: EmailAutomationSettings): Promise<{
  ok: boolean;
  message: string;
}> {
  const creds = resolveActiveSmtpCredentials(settings, false);
  if (!creds.appPassword) {
    return {
      ok: false,
      message: 'Informe primeiro a Senha de Aplicativo (16 dígitos) gerada na conta Google.'
    };
  }

  try {
    const res = await fetch('/api/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        smtpUser: creds.user,
        smtpAppPassword: creds.appPassword,
        smtpHost: settings.smtpHost || 'smtp.gmail.com',
        smtpPort: settings.smtpPort || 465,
        verifyOnly: true
      })
    });
    const rawText = await res.text();
    let data: any = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = null;
    }
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        message:
          data?.error ||
          `Endpoint /api/email/send indisponível (HTTP ${res.status}). Verifique se o servidor backend está ativo.`
      };
    }
    return { ok: true, message: data.message || `Conexão validada para ${creds.user}!` };
  } catch (err: any) {
    return {
      ok: false,
      message: err?.message || 'Não foi possível contactar a API /api/email/send (verifique o servidor).'
    };
  }
}

/**
 * Identifica se um erro retornado pelo servidor SMTP corresponde a rejeição de destinatário/endereço
 */
function isSmtpRejectionError(message?: string): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes('550') ||
    lower.includes('551') ||
    lower.includes('552') ||
    lower.includes('553') ||
    lower.includes('554') ||
    lower.includes('5.1.1') ||
    lower.includes('5.1.0') ||
    lower.includes('rejected') ||
    lower.includes('rejeitad') ||
    lower.includes('recipient') ||
    lower.includes('user unknown') ||
    lower.includes('does not exist') ||
    lower.includes('mailbox unavailable') ||
    lower.includes('invalid address') ||
    lower.includes('no recipients') ||
    lower.includes('bounce')
  );
}

function isValidEmailAddress(email?: string): boolean {
  if (!email) return false;
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

/**
 * Envia um único item da fila via API serverless SMTP /api/email/send
 */
async function transmitEmailItem(
  item: EmailQueueItem,
  settings: EmailAutomationSettings,
  isBulk = false,
  attachments?: EmailAttachmentPayload[]
): Promise<{
  ok: boolean;
  rejected?: boolean;
  rejectionReason?: string;
  error?: string;
  messageId?: string;
  accepted?: string[];
  rejectedList?: string[];
  providerUsed: 'gmail_native' | 'google_workspace';
  sender: string;
}> {
  const creds = resolveActiveSmtpCredentials(settings, isBulk);

  if (!isValidEmailAddress(item.to)) {
    return {
      ok: false,
      rejected: true,
      rejectionReason: `Endereço de e-mail inválido ou mal formatado: "${item.to || 'vazio'}".`,
      error: `Endereço de e-mail inválido ou mal formatado: "${item.to || 'vazio'}".`,
      rejectedList: item.to ? [item.to] : [],
      providerUsed: creds.provider,
      sender: creds.user
    };
  }

  if (!creds.isConfigured) {
    return {
      ok: false,
      error: 'Senha de Aplicativo do Gmail ainda não configurada em Operações > Fluxo de E-mails.',
      providerUsed: creds.provider,
      sender: creds.user
    };
  }

  try {
    const res = await fetch('/api/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        smtpUser: creds.user,
        smtpAppPassword: creds.appPassword,
        smtpHost: settings.smtpHost || 'smtp.gmail.com',
        smtpPort: settings.smtpPort || 465,
        senderName: settings.senderName || 'Bianca Tofoli • Casa 6',
        to: item.to,
        cc: item.cc,
        replyTo: settings.biancaNotificationEmail || creds.user,
        subject: item.subject,
        html: item.html,
        text: item.text,
        icsEvent: item.icsEvent,
        ...(attachments && attachments.length > 0 ? { attachments } : {})
      })
    });

    const rawText = await res.text();
    let data: any = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = null;
    }

    if (!res.ok || !data?.ok) {
      const errMsg =
        data?.error ||
        `Servidor de e-mail (/api/email/send) não respondeu JSON válido (HTTP ${res.status}).`;
      const rejected = isSmtpRejectionError(errMsg);
      return {
        ok: false,
        rejected,
        rejectionReason: rejected ? errMsg : undefined,
        error: errMsg,
        rejectedList: rejected ? [item.to] : undefined,
        providerUsed: creds.provider,
        sender: creds.user
      };
    }

    const acceptedList: string[] = Array.isArray(data.accepted) ? data.accepted.map(String) : [];
    const rejectedList: string[] = Array.isArray(data.rejected) ? data.rejected.map(String) : [];

    // Se o servidor SMTP rejeitou o destinatário principal (ou todos os destinatários)
    const primaryRejected =
      rejectedList.length > 0 &&
      (acceptedList.length === 0 ||
        rejectedList.some((r) => r.toLowerCase().includes(item.to.toLowerCase())));

    if (primaryRejected) {
      const reason = `Destinatário rejeitado pelo servidor SMTP: ${rejectedList.join(', ')}.`;
      return {
        ok: false,
        rejected: true,
        rejectionReason: reason,
        error: reason,
        messageId: data.messageId,
        accepted: acceptedList,
        rejectedList,
        providerUsed: creds.provider,
        sender: creds.user
      };
    }

    return {
      ok: true,
      messageId: data.messageId,
      accepted: acceptedList,
      rejectedList,
      providerUsed: creds.provider,
      sender: creds.user
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Erro de rede ao acionar /api/email/send.',
      providerUsed: creds.provider,
      sender: creds.user
    };
  }
}

/**
 * Enfileira 1 ou vários e-mails aplicando a trava rígida de 400 e-mails/dia:
 * - Os e-mails que cabem na cota de hoje são disparados imediatamente (se SMTP configurado).
 * - Os e-mails excedentes (> 400 no dia) são agendados automaticamente para amanhã e dias seguintes (400/dia).
 * - Destinatários com e-mail inválido ou rejeitados pelo servidor SMTP ficam registrados como 'rejected' para auditoria.
 */
export async function enqueueAndDispatchEmails(
  requests: Array<{
    templateId: EmailTemplateId;
    to: string;
    recipientName: string;
    cc?: string;
    variables: Record<string, string | number | undefined>;
    extraHighlightHtml?: string;
    attachments?: EmailAttachmentPayload[];
    icsEvent?: EmailQueueItem['icsEvent'];
    metadata?: Record<string, any>;
  }>,
  options?: { isBulk?: boolean; settingsOverride?: EmailAutomationSettings }
): Promise<{
  totalEnqueued: number;
  sentNow: number;
  scheduledForNextDays: number;
  pendingToday: number;
  rejected: number;
  failed: number;
  dailyLimit: number;
  usedToday: number;
  itemResults: Array<{
    to: string;
    recipientName: string;
    status: EmailQueueItem['status'];
    error?: string;
    metadata?: Record<string, any>;
  }>;
}> {
  const settings = options?.settingsOverride || (await getEmailAutomationSettings());
  const isBulk = Boolean(options?.isBulk);
  const creds = resolveActiveSmtpCredentials(settings, isBulk);
  const dailyLimit = creds.dailyLimit;

  if (requests.length === 0) {
    const usedToday = await getSentCountForDate(getTodayDateKey(0));
    return {
      totalEnqueued: 0,
      sentNow: 0,
      scheduledForNextDays: 0,
      pendingToday: 0,
      rejected: 0,
      failed: 0,
      dailyLimit,
      usedToday,
      itemResults: []
    };
  }

  // Calcula quantos já foram enviados ou agendados por dia para respeitar rigorosamente 400/dia
  const todayKey = getTodayDateKey(0);
  const sentTodayAlready = await getSentCountForDate(todayKey);
  const currentQueue = await getEmailQueueList();

  const dayLoadMap = new Map<string, number>();
  dayLoadMap.set(todayKey, sentTodayAlready);
  currentQueue.forEach((q) => {
    if (q.status === 'queued' || q.status === 'sending') {
      dayLoadMap.set(q.scheduledDate, (dayLoadMap.get(q.scheduledDate) || 0) + 1);
    }
  });

  const allocateDateKey = (): string => {
    for (let offset = 0; offset < 30; offset++) {
      const candidateKey = getTodayDateKey(offset);
      const currentLoad = dayLoadMap.get(candidateKey) || 0;
      if (currentLoad < dailyLimit) {
        dayLoadMap.set(candidateKey, currentLoad + 1);
        return candidateKey;
      }
    }
    return getTodayDateKey(30);
  };

  const nowIso = new Date().toISOString();
  const createdItems: EmailQueueItem[] = [];
  const invalidRejectedItems: EmailQueueItem[] = [];
  // Mantém os anexos Base64 apenas em memória durante o disparo (nunca grava PDFs Base64 no Firestore/localStorage)
  const attachmentsByItemId = new Map<string, EmailAttachmentPayload[]>();

  for (const req of requests) {
    const template =
      settings.templates.find((t) => t.id === req.templateId) ||
      settings.templates[0];

    if (!template || !template.enabled) continue;

    const rendered = renderCasa6EmailHTML({
      template,
      variables: req.variables,
      extraHighlightHtml: req.extraHighlightHtml
    });

    const itemId = `mail_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    // Se o e-mail estiver vazio ou mal formatado, registra imediatamente como rejeitado no fluxo
    if (!isValidEmailAddress(req.to)) {
      const reason = `Endereço de e-mail ausente ou inválido (${req.to || 'não informado'}).`;
      invalidRejectedItems.push({
        id: itemId,
        templateId: req.templateId,
        to: (req.to || '').trim().toLowerCase(),
        recipientName: req.recipientName || 'Cliente',
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        scheduledDate: todayKey,
        status: 'rejected',
        errorMessage: reason,
        rejectionReason: reason,
        rejectedRecipients: req.to ? [req.to.trim()] : [],
        providerUsed: creds.provider,
        senderEmailUsed: creds.user,
        ...(req.attachments && req.attachments.length > 0
          ? { attachmentFileNames: req.attachments.map((a) => a.filename) }
          : {}),
        ...(req.metadata ? { metadata: req.metadata } : {}),
        createdAt: nowIso,
        updatedAt: nowIso
      });
      continue;
    }

    const scheduledDate = allocateDateKey();
    if (req.attachments && req.attachments.length > 0) {
      attachmentsByItemId.set(itemId, req.attachments);
    }

    const item: EmailQueueItem = {
      id: itemId,
      templateId: req.templateId,
      to: req.to.trim().toLowerCase(),
      recipientName: req.recipientName || 'Cliente',
      ...(req.cc ? { cc: req.cc.trim().toLowerCase() } : {}),
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      scheduledDate,
      status: 'queued',
      providerUsed: creds.provider,
      senderEmailUsed: creds.user,
      ...(req.attachments && req.attachments.length > 0
        ? { attachmentFileNames: req.attachments.map((a) => a.filename) }
        : {}),
      ...(req.icsEvent ? { icsEvent: req.icsEvent } : {}),
      ...(req.metadata ? { metadata: req.metadata } : {}),
      createdAt: nowIso,
      updatedAt: nowIso
    };

    createdItems.push(item);
  }

  const allInitialItems = [...createdItems, ...invalidRejectedItems];
  if (allInitialItems.length === 0) {
    return {
      totalEnqueued: 0,
      sentNow: 0,
      scheduledForNextDays: 0,
      pendingToday: 0,
      rejected: 0,
      failed: 0,
      dailyLimit,
      usedToday: sentTodayAlready,
      itemResults: []
    };
  }

  // Persiste inicialmente toda a fila (incluindo os reagendados e os rejeitados por endereço inválido)
  await persistQueueItems(allInitialItems);

  let sentNow = 0;
  let rejected = invalidRejectedItems.length;
  let failed = 0;
  let scheduledForNextDays = 0;
  let pendingToday = 0;

  const updatedResults: EmailQueueItem[] = [];
  const itemResults: Array<{
    to: string;
    recipientName: string;
    status: EmailQueueItem['status'];
    error?: string;
    metadata?: Record<string, any>;
  }> = invalidRejectedItems.map((it) => ({
    to: it.to,
    recipientName: it.recipientName,
    status: 'rejected',
    error: it.rejectionReason || it.errorMessage,
    metadata: it.metadata
  }));

  for (const item of createdItems) {
    if (item.scheduledDate > todayKey) {
      scheduledForNextDays++;
      itemResults.push({
        to: item.to,
        recipientName: item.recipientName,
        status: 'queued',
        metadata: item.metadata
      });
      continue;
    }

    if (!creds.isConfigured) {
      pendingToday++;
      itemResults.push({
        to: item.to,
        recipientName: item.recipientName,
        status: 'queued',
        error: 'SMTP não configurado — aguardando Senha de Aplicativo Google.',
        metadata: item.metadata
      });
      continue;
    }

    const sendRes = await transmitEmailItem(item, settings, isBulk, attachmentsByItemId.get(item.id));
    if (sendRes.ok) {
      sentNow++;
      await incrementSentCountForDate(todayKey, 1);
      updatedResults.push({
        ...item,
        status: 'sent',
        sentAt: new Date().toISOString(),
        messageId: sendRes.messageId,
        acceptedRecipients: sendRes.accepted,
        rejectedRecipients: sendRes.rejectedList,
        providerUsed: sendRes.providerUsed,
        senderEmailUsed: sendRes.sender,
        updatedAt: new Date().toISOString()
      });
      itemResults.push({
        to: item.to,
        recipientName: item.recipientName,
        status: 'sent',
        metadata: item.metadata
      });
    } else if (sendRes.rejected) {
      rejected++;
      updatedResults.push({
        ...item,
        status: 'rejected',
        errorMessage: sendRes.error,
        rejectionReason: sendRes.rejectionReason || sendRes.error,
        messageId: sendRes.messageId,
        acceptedRecipients: sendRes.accepted,
        rejectedRecipients: sendRes.rejectedList,
        providerUsed: sendRes.providerUsed,
        senderEmailUsed: sendRes.sender,
        updatedAt: new Date().toISOString()
      });
      itemResults.push({
        to: item.to,
        recipientName: item.recipientName,
        status: 'rejected',
        error: sendRes.rejectionReason || sendRes.error,
        metadata: item.metadata
      });
    } else {
      failed++;
      updatedResults.push({
        ...item,
        status: 'failed',
        errorMessage: sendRes.error,
        providerUsed: sendRes.providerUsed,
        senderEmailUsed: sendRes.sender,
        updatedAt: new Date().toISOString()
      });
      itemResults.push({
        to: item.to,
        recipientName: item.recipientName,
        status: 'failed',
        error: sendRes.error,
        metadata: item.metadata
      });
    }
    // Pequena pausa em lotes para evitar bloqueio temporário por rajada no SMTP do Gmail
    if (isBulk && createdItems.length > 1) {
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  if (updatedResults.length > 0) {
    await persistQueueItems(updatedResults);
  }

  const finalUsedToday = await getSentCountForDate(todayKey);

  return {
    totalEnqueued: allInitialItems.length,
    sentNow,
    scheduledForNextDays,
    pendingToday,
    rejected,
    failed,
    dailyLimit,
    usedToday: finalUsedToday,
    itemResults
  };
}

/**
 * Processa todos os e-mails da fila cuja data programada já chegou (<= hoje),
 * respeitando estritamente o limite de 400 e-mails/dia e empurrando excedentes para amanhã!
 */
export async function processDueEmailQueue(): Promise<{
  processed: number;
  sent: number;
  rescheduledTomorrow: number;
  rejected: number;
  failed: number;
  usedToday: number;
  dailyLimit: number;
  error?: string;
}> {
  const settings = await getEmailAutomationSettings();
  const creds = resolveActiveSmtpCredentials(settings, true);
  const dailyLimit = creds.dailyLimit;
  const todayKey = getTodayDateKey(0);
  const tomorrowKey = getTodayDateKey(1);

  let usedToday = await getSentCountForDate(todayKey);

  if (!creds.isConfigured) {
    return {
      processed: 0,
      sent: 0,
      rescheduledTomorrow: 0,
      rejected: 0,
      failed: 0,
      usedToday,
      dailyLimit,
      error: 'Configure a Senha de Aplicativo (16 caracteres) da conta Google antes de disparar a fila.'
    };
  }

  const queue = await getEmailQueueList();
  const dueItems = queue.filter(
    (q) => (q.status === 'queued' || q.status === 'failed') && q.scheduledDate <= todayKey
  );

  let sent = 0;
  let rejected = 0;
  let failed = 0;
  let rescheduledTomorrow = 0;
  const updates: EmailQueueItem[] = [];

  for (const item of dueItems) {
    if (usedToday >= dailyLimit) {
      rescheduledTomorrow++;
      updates.push({
        ...item,
        status: 'queued',
        scheduledDate: tomorrowKey,
        updatedAt: new Date().toISOString()
      });
      continue;
    }

    const res = await transmitEmailItem(item, settings, item.templateId === 'entrega_bussola');
    if (res.ok) {
      sent++;
      usedToday = await incrementSentCountForDate(todayKey, 1);
      updates.push({
        ...item,
        status: 'sent',
        sentAt: new Date().toISOString(),
        errorMessage: undefined,
        rejectionReason: undefined,
        messageId: res.messageId,
        acceptedRecipients: res.accepted,
        rejectedRecipients: res.rejectedList,
        providerUsed: res.providerUsed,
        senderEmailUsed: res.sender,
        updatedAt: new Date().toISOString()
      });
    } else if (res.rejected) {
      rejected++;
      updates.push({
        ...item,
        status: 'rejected',
        errorMessage: res.error,
        rejectionReason: res.rejectionReason || res.error,
        rejectedRecipients: res.rejectedList,
        updatedAt: new Date().toISOString()
      });
    } else {
      failed++;
      updates.push({
        ...item,
        status: 'failed',
        errorMessage: res.error,
        updatedAt: new Date().toISOString()
      });
    }
    if (dueItems.length > 1) {
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  if (updates.length > 0) {
    await persistQueueItems(updates);
  }

  return {
    processed: dueItems.length,
    sent,
    rescheduledTomorrow,
    rejected,
    failed,
    usedToday,
    dailyLimit
  };
}

/**
 * Reenvia itens específicos da fila (ex: e-mails com falha ou rejeitados após correção)
 */
export async function retryEmailQueueItems(itemIds: string[]): Promise<{
  ok: boolean;
  sent: number;
  rejected: number;
  failed: number;
  message: string;
}> {
  if (!itemIds.length) {
    return { ok: false, sent: 0, rejected: 0, failed: 0, message: 'Nenhum e-mail selecionado para reenvio.' };
  }

  const settings = await getEmailAutomationSettings();
  const creds = resolveActiveSmtpCredentials(settings, false);
  if (!creds.isConfigured) {
    return {
      ok: false,
      sent: 0,
      rejected: 0,
      failed: 0,
      message: 'Configure e salve a Senha de Aplicativo Google nas Configurações de E-mail antes de reenviar.'
    };
  }

  const todayKey = getTodayDateKey(0);
  let usedToday = await getSentCountForDate(todayKey);
  const queue = await getEmailQueueList();
  const targetSet = new Set(itemIds);
  const targets = queue.filter((q) => targetSet.has(q.id));

  let sent = 0;
  let rejected = 0;
  let failed = 0;
  const updates: EmailQueueItem[] = [];

  for (const item of targets) {
    if (usedToday >= creds.dailyLimit) {
      failed++;
      continue;
    }
    const res = await transmitEmailItem(item, settings, item.templateId === 'entrega_bussola');
    if (res.ok) {
      sent++;
      usedToday = await incrementSentCountForDate(todayKey, 1);
      updates.push({
        ...item,
        status: 'sent',
        sentAt: new Date().toISOString(),
        errorMessage: undefined,
        rejectionReason: undefined,
        messageId: res.messageId,
        acceptedRecipients: res.accepted,
        rejectedRecipients: res.rejectedList,
        providerUsed: res.providerUsed,
        senderEmailUsed: res.sender,
        updatedAt: new Date().toISOString()
      });
    } else if (res.rejected) {
      rejected++;
      updates.push({
        ...item,
        status: 'rejected',
        errorMessage: res.error,
        rejectionReason: res.rejectionReason || res.error,
        rejectedRecipients: res.rejectedList,
        updatedAt: new Date().toISOString()
      });
    } else {
      failed++;
      updates.push({
        ...item,
        status: 'failed',
        errorMessage: res.error,
        updatedAt: new Date().toISOString()
      });
    }
  }

  if (updates.length > 0) {
    await persistQueueItems(updates);
  }

  const parts: string[] = [];
  if (sent > 0) parts.push(`${sent} reenviado(s) com sucesso`);
  if (rejected > 0) parts.push(`${rejected} rejeitado(s)`);
  if (failed > 0) parts.push(`${failed} com falha`);

  return {
    ok: sent > 0 && rejected === 0 && failed === 0,
    sent,
    rejected,
    failed,
    message: parts.length > 0 ? `Resultado do reenvio: ${parts.join(' • ')}.` : 'Nenhum item processado.'
  };
}

/**
 * Remove/cancela um item pendente da fila de e-mails
 */
export async function cancelEmailQueueItem(itemId: string): Promise<void> {
  const existing = getLocalEmailQueue().filter((it) => it.id !== itemId);
  saveLocalEmailQueue(existing);

  if (isFirebaseReady && db) {
    try {
      await deleteDoc(doc(db, FIRESTORE_EMAIL_QUEUE, itemId));
    } catch (err) {
      console.warn('[EmailAutomation] Erro ao remover item da fila no Firestore:', err);
    }
  }
}

/**
 * Remove em lote todos os itens da fila que atendam ao filtro informado (Firestore + localStorage).
 * Útil para cancelar Bússolas pendentes ou limpar falhas anteriores de uma só vez.
 */
export async function purgeEmailQueueByFilter(
  predicate: (item: EmailQueueItem) => boolean
): Promise<number> {
  const fullQueue = await getEmailQueueList();
  const toRemove = fullQueue.filter(predicate);
  if (toRemove.length === 0) return 0;

  const removeIds = new Set(toRemove.map((it) => it.id));
  const remaining = fullQueue.filter((it) => !removeIds.has(it.id));
  saveLocalEmailQueue(remaining);

  if (isFirebaseReady && db) {
    try {
      const chunkSize = 400;
      for (let i = 0; i < toRemove.length; i += chunkSize) {
        const chunk = toRemove.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        chunk.forEach((it) => {
          batch.delete(doc(db!, FIRESTORE_EMAIL_QUEUE, it.id));
        });
        await batch.commit();
      }
    } catch (err) {
      console.warn('[EmailAutomation] Erro ao remover lote da fila no Firestore:', err);
    }
  }

  return toRemove.length;
}

/**
 * Helper de conveniência para disparar e-mail de teste com o visual oficial Casa 6
 */
export async function sendTestAutomationEmail(
  targetEmail: string,
  templateId: EmailTemplateId,
  settingsOverride?: EmailAutomationSettings
): Promise<{ ok: boolean; message: string }> {
  const settings = settingsOverride || (await getEmailAutomationSettings());
  const creds = resolveActiveSmtpCredentials(settings, false);

  if (!creds.isConfigured) {
    return {
      ok: false,
      message: 'Informe e salve a Senha de Aplicativo (16 dígitos) do Gmail antes de enviar um e-mail de teste.'
    };
  }

  const tpl = settings.templates.find((t) => t.id === templateId) || settings.templates[0];
  const sampleVars: Record<string, string> = {
    nome: 'Maria Clara',
    email: targetEmail.trim() || 'mariaclara@exemplo.com',
    servico: templateId === 'entrega_mapa_natal' ? 'Mapa Natal Completo' : 'Bússola Pessoal',
    sol: 'Sagitário',
    lua: 'Câncer',
    ascendente: 'Libra',
    plano: 'Plano Anual (com Bússola Pessoal de presente)',
    valor: 'R$ 350,00',
    data: new Date().toLocaleDateString('pt-BR'),
    horario: '14:30',
    link: 'https://casa6-seven.vercel.app/membros',
    link_grupo: 'https://chat.whatsapp.com/invite/patota-astral-casa6-oficial',
    link_meet: 'https://meet.google.com/casa6-atendimento',
    competencia: '12/2026',
    empresa: 'Empresa Exemplo Ltda',
    mensagem: 'Solicitação de proposta para palestra NR-1 e desenvolvimento humano.'
  };

  const extraHighlightHtml =
    templateId === 'entrega_bussola'
      ? buildBussolaEmailHighlightHtml({
          tipo: 'pessoal',
          competencia: '12/2026',
          sol: 'Sagitário',
          lua: 'Câncer',
          ascendente: 'Libra',
          casaAtivada: 3,
          focoMensal:
            'Dezembro ilumina sua comunicação, seus acordos e a forma como você organiza sua rotina. É um convite lúcido para escolher o que merece sua energia e encerrar o ano com leveza e presença.',
          cuidados:
            'Evitar assumir compromissos além do que sua rotina comporta.\nObservar conversas apressadas em dias de maior cansaço.\nRespeitar suas pausas antes de tomar decisões importantes.',
          diasAstrais: '08/12 e 21/12 favorecem decisões lúcidas e conversas abertas.',
          diasAtencao: '13/12 e 24/12 pedem calma, escuta e ritmo mais sereno.',
          direcionamentoPratico:
            'Liste três prioridades reais para concluir antes da virada.\nReserve um momento de silêncio na semana da Lua Nova.\nAlinhe expectativas com clareza nas relações próximas.',
          perguntaDiario: 'O que hoje pede simplicidade e presença verdadeira na minha rotina?',
          palavraOrdem: 'Clareza'
        })
      : undefined;

  const rendered = renderCasa6EmailHTML({
    template: tpl,
    variables: sampleVars,
    extraHighlightHtml
  });

  const nowIso = new Date().toISOString();
  const testItem: EmailQueueItem = {
    id: `test_${Date.now()}`,
    templateId,
    to: targetEmail.trim().toLowerCase(),
    recipientName: 'Teste Casa 6',
    subject: `[TESTE CASA 6] ${rendered.subject}`,
    html: rendered.html,
    text: rendered.text,
    scheduledDate: getTodayDateKey(0),
    status: 'sending',
    providerUsed: creds.provider,
    senderEmailUsed: creds.user,
    metadata: { isTest: true },
    createdAt: nowIso,
    updatedAt: nowIso
  };

  const res = await transmitEmailItem(testItem, settings, false);
  if (!res.ok) {
    await persistQueueItems([
      {
        ...testItem,
        status: res.rejected ? 'rejected' : 'failed',
        errorMessage: res.error,
        rejectionReason: res.rejectionReason,
        rejectedRecipients: res.rejectedList,
        updatedAt: new Date().toISOString()
      }
    ]);
    return { ok: false, message: res.error || 'Falha no envio do e-mail de teste.' };
  }

  await persistQueueItems([
    {
      ...testItem,
      status: 'sent',
      sentAt: new Date().toISOString(),
      messageId: res.messageId,
      acceptedRecipients: res.accepted,
      rejectedRecipients: res.rejectedList,
      updatedAt: new Date().toISOString()
    }
  ]);

  return {
    ok: true,
    message: `E-mail de teste enviado com sucesso de ${res.sender} para ${targetEmail}!`
  };
}
