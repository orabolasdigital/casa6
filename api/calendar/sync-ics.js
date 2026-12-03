/**
 * Vercel Serverless Function: Espelhamento de Eventos do Google Calendar via Feed iCal (.ics) Secreto
 * Permite sincronizar eventos criados diretamente na agenda do Gmail (bianca.tofoli@gmail.com)
 * para o Painel de Agenda da Casa 6 SEM utilizar OAuth2.
 */

function unfoldIcsLines(rawText = '') {
  return rawText.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
}

function unescapeIcsText(val = '') {
  return String(val)
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function parseIcsDateTime(rawValue = '') {
  const val = rawValue.trim();
  // Formato YYYYMMDD (evento dia inteiro)
  const dateOnlyMatch = val.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return {
      date: `${y}-${m}-${d}`,
      time: '09:00',
      timestamp: Date.UTC(Number(y), Number(m) - 1, Number(d), 12, 0, 0),
      allDay: true
    };
  }

  // Formato YYYYMMDDTHHMMSSZ (UTC) ou YYYYMMDDTHHMMSS (local)
  const dtMatch = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/);
  if (!dtMatch) return null;

  const [, y, m, d, hh, mm, ss, isUtc] = dtMatch;
  if (isUtc === 'Z') {
    // Converte UTC para Horário de Brasília (UTC-3)
    const utcMs = Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss));
    const brt = new Date(utcMs - 3 * 60 * 60 * 1000);
    const brY = brt.getUTCFullYear();
    const brM = String(brt.getUTCMonth() + 1).padStart(2, '0');
    const brD = String(brt.getUTCDate()).padStart(2, '0');
    const brH = String(brt.getUTCHours()).padStart(2, '0');
    const brMin = String(brt.getUTCMinutes()).padStart(2, '0');
    return {
      date: `${brY}-${brM}-${brD}`,
      time: `${brH}:${brMin}`,
      timestamp: utcMs,
      allDay: false
    };
  }

  const localMs = Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh) + 3, Number(mm), Number(ss));
  return {
    date: `${y}-${m}-${d}`,
    time: `${hh}:${mm}`,
    timestamp: localMs,
    allDay: false
  };
}

function parseIcsEvents(icsText = '', gmailAccount = 'bianca.tofoli@gmail.com') {
  const unfolded = unfoldIcsLines(icsText);
  const blocks = unfolded.split('BEGIN:VEVENT').slice(1);
  const events = [];

  for (const rawBlock of blocks) {
    const block = rawBlock.split('END:VEVENT')[0] || '';
    const lines = block.split(/\r?\n/);

    let uid = '';
    let summary = '';
    let description = '';
    let location = '';
    let status = 'confirmado';
    let dtStartRaw = '';
    let dtEndRaw = '';

    for (const line of lines) {
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;
      const keyPart = line.slice(0, colonIdx).toUpperCase();
      const value = line.slice(colonIdx + 1);
      const baseKey = keyPart.split(';')[0];

      if (baseKey === 'UID') uid = value.trim();
      else if (baseKey === 'SUMMARY') summary = unescapeIcsText(value);
      else if (baseKey === 'DESCRIPTION') description = unescapeIcsText(value);
      else if (baseKey === 'LOCATION') location = unescapeIcsText(value);
      else if (baseKey === 'DTSTART') dtStartRaw = value.trim();
      else if (baseKey === 'DTEND') dtEndRaw = value.trim();
      else if (baseKey === 'STATUS') {
        const st = value.trim().toUpperCase();
        if (st === 'CANCELLED') status = 'cancelado';
        else if (st === 'TENTATIVE') status = 'agendado';
        else status = 'confirmado';
      }
    }

    const startParsed = parseIcsDateTime(dtStartRaw);
    if (!startParsed) continue;
    const endParsed = parseIcsDateTime(dtEndRaw);
    const durationMinutes =
      endParsed && endParsed.timestamp > startParsed.timestamp
        ? Math.min(480, Math.max(15, Math.round((endParsed.timestamp - startParsed.timestamp) / 60000)))
        : 60;

    // Extrai link do Google Meet se houver na descrição ou localização
    const meetMatch = `${location} ${description}`.match(/https:\/\/meet\.google\.com\/[a-z0-9-]+/i);
    const meetLink = meetMatch ? meetMatch[0] : location.startsWith('http') ? location : '';

    const cleanUid = (uid || `${startParsed.date}_${startParsed.time}_${summary}`)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 80);

    events.push({
      id: `gcal_${cleanUid}`,
      externalUid: uid,
      source: 'google_calendar',
      clientName: summary || 'Compromisso Google Agenda',
      clientEmail: '',
      clientWhatsapp: '',
      serviceId: 'google-calendar-sync',
      serviceName: summary || 'Evento Google Calendar',
      date: startParsed.date,
      time: startParsed.time,
      durationMinutes,
      meetLink: meetLink || 'https://calendar.google.com',
      status,
      gmailAccount,
      amount: 0,
      notes: description || (location ? `Local: ${location}` : 'Espelhado automaticamente do Google Calendar.')
    });
  }

  return events;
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
    const { icsUrl, gmailAccount } = req.body || {};
    const targetUrl = String(icsUrl || process.env.GOOGLE_CALENDAR_ICS_URL || '').trim();
    const account = String(gmailAccount || process.env.GMAIL_SMTP_USER || 'bianca.tofoli@gmail.com').trim();

    if (!targetUrl) {
      return res.status(400).json({
        ok: false,
        code: 'MISSING_ICS_URL',
        error:
          'Cole o "Endereço secreto no formato iCal (.ics)" da agenda Google (bianca.tofoli@gmail.com) para espelhar agendamentos externos.'
      });
    }

    if (!/^https:\/\/calendar\.google\.com\/calendar\/ical\//i.test(targetUrl)) {
      return res.status(400).json({
        ok: false,
        error: 'URL inválida. Utilize o link oficial do Google Calendar iniciando por https://calendar.google.com/calendar/ical/...'
      });
    }

    const response = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Casa6-CalendarSync/1.0'
      }
    });

    if (!response.ok) {
      return res.status(response.status).json({
        ok: false,
        error: `Não foi possível ler o calendário Google (HTTP ${response.status}). Verifique se o endereço secreto iCal está correto.`
      });
    }

    const icsText = await response.text();
    const allEvents = parseIcsEvents(icsText, account);

    // Filtra para uma janela relevante (últimos 60 dias até +365 dias)
    const now = Date.now();
    const minMs = now - 60 * 24 * 60 * 60 * 1000;
    const maxMs = now + 365 * 24 * 60 * 60 * 1000;

    const relevantEvents = allEvents.filter((evt) => {
      const d = Date.parse(`${evt.date}T12:00:00Z`);
      return !isNaN(d) && d >= minMs && d <= maxMs;
    });

    return res.status(200).json({
      ok: true,
      totalFound: relevantEvents.length,
      events: relevantEvents,
      syncedAt: new Date().toISOString()
    });
  } catch (err) {
    console.error('[Casa6 Calendar Sync Error]:', err);
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Erro ao sincronizar agenda Google via iCal.'
    });
  }
}
