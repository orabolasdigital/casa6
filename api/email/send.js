/**
 * Vercel Serverless Function: Envio SMTP Gmail / Google Workspace com Senha de Aplicativo (SEM OAuth2)
 * Suporta:
 * - Gmail nativo (ex: bianca.tofoli@gmail.com) via smtp.gmail.com:465 (SSL) + App Password de 16 dígitos
 * - Google Workspace com domínio próprio (ex: contato@casa6.com.br) via mesmo SMTP nativo Google
 * - Anexo de convite de agenda iCalendar (.ics METHOD:REQUEST) para vincular eventos automaticamente na Agenda Google
 * - Teste de autenticação (verifyOnly: true)
 */
import nodemailer from 'nodemailer';

function escapeIcsText(str = '') {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsUtcDate(dateObj) {
  return dateObj.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function buildIcsInvite(evt, organizerEmail, organizerName) {
  const [year, month, day] = String(evt.date || '').split('-').map(Number);
  const [hour, minute] = String(evt.time || '14:00').split(':').map(Number);

  // Horário de Brasília (UTC-3): converte para UTC somando 3 horas para compatibilidade universal no Google Calendar
  const startUtc = new Date(Date.UTC(year || 2026, (month || 1) - 1, day || 1, (hour || 14) + 3, minute || 0, 0));
  const durationMin = Number(evt.durationMinutes) || 90;
  const endUtc = new Date(startUtc.getTime() + durationMin * 60 * 1000);
  const nowUtc = new Date();
  const uid = evt.uid || `casa6-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@casa6.com.br`;

  const attendees = [];
  if (evt.clientEmail) {
    attendees.push(
      `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE;CN=${escapeIcsText(
        evt.clientName || 'Cliente Casa 6'
      )}:mailto:${evt.clientEmail}`
    );
  }
  if (evt.calendarOwnerEmail && evt.calendarOwnerEmail !== evt.clientEmail) {
    attendees.push(
      `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED;RSVP=TRUE;CN=${escapeIcsText(
        organizerName || 'Bianca Tofoli'
      )}:mailto:${evt.calendarOwnerEmail}`
    );
  }

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Casa 6 Bianca Tofoli//Agenda Astrologica//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatIcsUtcDate(nowUtc)}`,
    `DTSTART:${formatIcsUtcDate(startUtc)}`,
    `DTEND:${formatIcsUtcDate(endUtc)}`,
    `SUMMARY:${escapeIcsText(evt.summary || 'Atendimento Casa 6 - Bianca Tofoli')}`,
    `DESCRIPTION:${escapeIcsText(evt.description || '')}`,
    `LOCATION:${escapeIcsText(evt.location || 'Online - Google Meet')}`,
    `ORGANIZER;CN=${escapeIcsText(organizerName || 'Casa 6 - Bianca Tofoli')}:mailto:${organizerEmail}`,
    ...attendees,
    'STATUS:CONFIRMED',
    'SEQUENCE:0',
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Lembrete de Atendimento Casa 6',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Use POST.' });
  }

  try {
    const {
      smtpUser,
      smtpAppPassword,
      smtpHost,
      smtpPort,
      senderName,
      to,
      cc,
      bcc,
      replyTo,
      subject,
      html,
      text,
      icsEvent,
      attachments,
      verifyOnly
    } = req.body || {};

    const resolvedUser = (smtpUser || process.env.GMAIL_SMTP_USER || 'bianca.tofoli@gmail.com').trim();
    const resolvedPass = (smtpAppPassword || process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();
    const resolvedHost = (smtpHost || process.env.GMAIL_SMTP_HOST || 'smtp.gmail.com').trim();
    const resolvedPort = Number(smtpPort || process.env.GMAIL_SMTP_PORT || 465);

    if (!resolvedUser || !resolvedPass) {
      return res.status(400).json({
        ok: false,
        code: 'MISSING_APP_PASSWORD',
        error:
          'Senha de Aplicativo do Gmail não configurada. Gere uma Senha de App (16 caracteres) na conta Google e informe em Fluxos > Automações & E-mail.'
      });
    }

    const transporter = nodemailer.createTransport({
      host: resolvedHost,
      port: resolvedPort,
      secure: resolvedPort === 465,
      auth: {
        user: resolvedUser,
        pass: resolvedPass
      }
    });

    if (verifyOnly) {
      await transporter.verify();
      return res.status(200).json({
        ok: true,
        verified: true,
        account: resolvedUser,
        host: resolvedHost,
        port: resolvedPort,
        message: `Conexão SMTP autenticada com sucesso via Senha de Aplicativo (${resolvedUser}).`
      });
    }

    if (!to || !subject) {
      return res.status(400).json({
        ok: false,
        error: 'Destinatário (to) e assunto (subject) são obrigatórios.'
      });
    }

    const fromDisplayName = (senderName || 'Bianca Tofoli • Casa 6').trim();
    const mailOptions = {
      from: `"${fromDisplayName}" <${resolvedUser}>`,
      to,
      ...(cc ? { cc } : {}),
      ...(bcc ? { bcc } : {}),
      replyTo: replyTo || resolvedUser,
      subject,
      text: text || subject,
      html: html || undefined
    };

    if (icsEvent && icsEvent.date) {
      const icsContent = buildIcsInvite(icsEvent, resolvedUser, fromDisplayName);
      mailOptions.icalEvent = {
        filename: 'atendimento-casa6.ics',
        method: 'REQUEST',
        content: icsContent
      };
    }

    if (Array.isArray(attachments) && attachments.length > 0) {
      const validAttachments = attachments
        .filter((att) => att && att.filename && att.contentBase64)
        .map((att) => ({
          filename: String(att.filename),
          content: Buffer.from(String(att.contentBase64), 'base64'),
          contentType: att.contentType || 'application/pdf'
        }));
      if (validAttachments.length > 0) {
        mailOptions.attachments = validAttachments;
      }
    }

    const info = await transporter.sendMail(mailOptions);

    return res.status(200).json({
      ok: true,
      messageId: info.messageId,
      accepted: info.accepted,
      rejected: info.rejected,
      from: resolvedUser
    });
  } catch (err) {
    console.error('[Casa6 SMTP Error]:', err);
    const rawMsg = err?.message || 'Erro desconhecido ao conectar ao SMTP do Google.';
    const friendly =
      rawMsg.includes('535') || rawMsg.includes('Invalid login') || rawMsg.includes('Username and Password')
        ? 'Falha na autenticação SMTP (535). Verifique se a Verificação em 2 Etapas está ativa na conta Google e se a Senha de Aplicativo de 16 caracteres foi digitada corretamente.'
        : rawMsg;

    return res.status(500).json({
      ok: false,
      error: friendly
    });
  }
}
