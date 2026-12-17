/**
 * Vercel Serverless + Cron Job: Disparo Automático de E-mail de Feliz Aniversário (Revolução Solar)
 * - Roda automaticamente via Vercel Cron (a cada 15 min) e também pode ser acionado pelo Painel
 * - Regra de horário: dispara no dia do aniversário da pessoa, 1 hora antes do horário de nascimento (Brasília UTC-3)
 * - Conteúdo: Feliz Aniversário + lembrete de novo ciclo em 1h + Prévia do Mapa Natal (Sol, Lua, Ascendente)
 * - Oferta condicional: convida para contratar a Bússola Pessoal com desconto (NIVER15) se NÃO estiver na Patota ativa
 * - Respeita trava rígida de 400 e-mails/dia e deduplicação por ano (birthdayEmailSentYear) no Firestore
 */

import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';

const SIGN_TRAITS = {
  Áries: {
    sol: 'coragem, iniciativa direta e entusiasmo para abrir caminhos onde antes havia hesitação',
    lua: 'emoções intensas e espontâneas que se regulam quando você coloca energia em movimento',
    asc: 'presença franca, ágil e pioneira que transmite energia logo nos primeiros instantes'
  },
  Touro: {
    sol: 'constância, senso estético, prazer pelas coisas concretas e capacidade rara de sustentar o que constrói',
    lua: 'busca profunda por segurança, calma, conforto sensorial e vínculos confiáveis',
    asc: 'postura serena, firme e acolhedora que passa estabilidade e confiança natural'
  },
  Gêmeos: {
    sol: 'curiosidade viva, inteligência ágil e talento para conectar ideias, pessoas e aprendizados',
    lua: 'necessidade emocional de conversar, trocar ideias e manter a mente estimulada com leveza',
    asc: 'comunicação envolvente, versatilidade e olhar atento às novidades ao redor'
  },
  Câncer: {
    sol: 'sensibilidade intuitiva, cuidado genuíno e força emocional para proteger o que tem valor afetivo',
    lua: 'coração acolhedor, memória afetiva forte e necessidade de ambientes emocionalmente seguros',
    asc: 'jeito receptivo, gentil e protetor que faz as pessoas se sentirem em casa'
  },
  Leão: {
    sol: 'brilho autoral, generosidade, criatividade e presença marcante que inspira quem está por perto',
    lua: 'coração caloroso que floresce quando se sente reconhecido, valorizado e livre para criar',
    asc: 'postura solar, expressiva e confiante que ilumina os espaços que ocupa'
  },
  Virgem: {
    sol: 'discernimento apurado, cuidado com os detalhes e talento prático para melhorar rotinas e processos',
    lua: 'calma emocional que nasce da organização, da utilidade concreta e da clareza no dia a dia',
    asc: 'presença observadora, criteriosa e confiável que transmite preparo e precisão'
  },
  Libra: {
    sol: 'senso de harmonia, diplomacia, olhar estético refinado e habilidade para construir pontes',
    lua: 'necessidade de equilíbrio nas relações, beleza no entorno e conversas respeitosas',
    asc: 'charme natural, cordialidade e elegância que facilitam conexões genuínas'
  },
  Escorpião: {
    sol: 'profundidade, intuição afiada e poder real de transformação e renascimento a cada ciclo',
    lua: 'emoções intensas e leais que valorizam verdade, entrega e intimidade autêntica',
    asc: 'presença magnética, reservada e perceptiva que enxerga além das aparências'
  },
  Sagitário: {
    sol: 'expansão, otimismo lúcido, sede de sentido e coragem para explorar novos horizontes',
    lua: 'coração que precisa de liberdade, propósito e entusiasmo para se sentir nutrido',
    asc: 'jeito franco, inspirador e bem-humorado que contagia com visão de futuro'
  },
  Capricórnio: {
    sol: 'maturidade, responsabilidade, foco estratégico e capacidade admirável de realizar metas sólidas',
    lua: 'emoções reservadas que encontram paz na estrutura, na autonomia e na coerência',
    asc: 'postura séria, íntegra e respeitada que demonstra competência e constância'
  },
  Aquário: {
    sol: 'originalidade, visão de futuro, independência de pensamento e olhar atento ao coletivo',
    lua: 'necessidade emocional de espaço, autenticidade e trocas livres de julgamento',
    asc: 'presença criativa, autêntica e surpreendente que foge de rótulos prontos'
  },
  Peixes: {
    sol: 'empatia profunda, imaginação criativa, espiritualidade sensível e olhar compassivo para a vida',
    lua: 'sensibilidade elevada que se renova no silêncio, na arte, na natureza e em vínculos afetuosos',
    asc: 'jeito suave, acolhedor e intuitivo que cria pontes sutis com quem está por perto'
  }
};

function getDb() {
  const cfgPath = path.join(process.cwd(), 'firebase-applet-config.json');
  const firebaseConfig = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  return firebaseConfig.firestoreDatabaseId
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);
}

function getBrasiliaNow() {
  // Horário oficial de Brasília (UTC-3)
  const brt = new Date(Date.now() - 3 * 60 * 60 * 1000);
  const year = brt.getUTCFullYear();
  const month = brt.getUTCMonth() + 1;
  const day = brt.getUTCDate();
  const hour = brt.getUTCHours();
  const minute = brt.getUTCMinutes();
  const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, hour, minute, totalMinutes: hour * 60 + minute, dateKey };
}

function parseBirthDayMonth(dataNascimento = '') {
  const clean = String(dataNascimento || '').trim();
  const br = clean.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (br) return { day: Number(br[1]), month: Number(br[2]) };
  const iso = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return { day: Number(iso[3]), month: Number(iso[2]) };
  return null;
}

function parseBirthTimeMinutes(horarioNascimento = '') {
  const m = String(horarioNascimento || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return { hasExactTime: false, birthMinutes: 10 * 60, label: '' };
  const hh = Math.min(23, Math.max(0, Number(m[1])));
  const mm = Math.min(59, Math.max(0, Number(m[2])));
  return {
    hasExactTime: true,
    birthMinutes: hh * 60 + mm,
    label: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
  };
}

function escapeHtml(raw = '') {
  return String(raw).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function applyTemplateVars(text, vars) {
  let out = String(text || '');
  for (const [key, val] of Object.entries(vars)) {
    out = out.split(`{${key}}`).join(String(val ?? ''));
  }
  return out;
}

export function buildBirthdayEmailHtml(contact, birthTimeInfo, customTemplate) {
  const nomeRaw = contact.apelido || contact.nome || 'Querida(o)';
  const nome = escapeHtml(nomeRaw);
  const sol = contact.sol || '';
  const lua = contact.lua || '';
  const asc = contact.ascendente || '';
  const isPatotaAtivo = contact.patotaStatus === 'Ativo';

  const solDesc = SIGN_TRAITS[sol]?.sol || 'força pessoal, autenticidade e brilho próprio para guiar suas escolhas';
  const luaDesc = SIGN_TRAITS[lua]?.lua || 'sensibilidade e sabedoria emocional para acolher o que você sente';
  const ascDesc = SIGN_TRAITS[asc]?.asc || 'jeito único de se apresentar ao mundo e iniciar novos caminhos';

  const vars = {
    nome: nomeRaw,
    sol: sol || 'seu Signo Solar',
    lua: lua || 'sua Lua',
    ascendente: asc || 'seu Ascendente',
    horario_nascimento: birthTimeInfo.hasExactTime ? birthTimeInfo.label : 'hoje',
    cupom: 'NIVER15',
    link: customTemplate?.ctaUrl || 'https://casa6-seven.vercel.app/bussola?cupom=NIVER15'
  };

  const headlineText = customTemplate?.headline
    ? escapeHtml(applyTemplateVars(customTemplate.headline, vars))
    : `Feliz Aniversário, ${nome}! ✨`;
  const greetingText = customTemplate?.greeting
    ? escapeHtml(applyTemplateVars(customTemplate.greeting, vars))
    : `Olá, ${nome}!`;
  const footerText = customTemplate?.footerNote
    ? escapeHtml(applyTemplateVars(customTemplate.footerNote, vars))
    : 'Feliz novo ciclo! Com carinho, Bianca Tofoli';
  const ctaLabelText = customTemplate?.ctaLabel
    ? escapeHtml(applyTemplateVars(customTemplate.ctaLabel, vars))
    : 'QUERO MINHA BÚSSOLA PESSOAL COM DESCONTO';
  const ctaUrlHref = customTemplate?.ctaUrl || 'https://casa6-seven.vercel.app/bussola?cupom=NIVER15';

  const cicloAviso = birthTimeInfo.hasExactTime
    ? `Daqui a <strong>1 hora</strong> (às <strong>${escapeHtml(birthTimeInfo.label)}</strong>), o Sol retorna ao ponto exato do seu nascimento e você inicia oficialmente o seu <strong>novo ciclo solar</strong>!`
    : `Hoje o Sol retorna ao ponto exato do seu nascimento e você inicia oficialmente o seu <strong>novo ciclo de vida</strong>!`;

  const bodyHtml = customTemplate?.body
    ? applyTemplateVars(customTemplate.body, vars)
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map(
          (p) =>
            `<p style="margin:0 0 16px;font-family:'Segoe UI',Arial,sans-serif;font-size:15px;line-height:1.7;color:#3E385D;">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`
        )
        .join('')
    : `<p style="margin:0 0 16px;font-family:'Segoe UI',Arial,sans-serif;font-size:15px;line-height:1.7;color:#3E385D;">
        ${cicloAviso} Passando um pouquinho antes para te desejar um ano inteiro de saúde, leveza, clareza nas escolhas e bons encontros na vida real.
      </p>
      <p style="margin:0 0 18px;font-family:'Segoe UI',Arial,sans-serif;font-size:15px;line-height:1.7;color:#3E385D;">
        Para celebrar essa virada especial, separei uma <strong>prévia do seu Mapa Natal</strong> lembrando as forças que você carrega:
      </p>`;

  const logoUrl = 'https://static.wixstatic.com/media/02c8e0_916db28bdef7413a82fde89b9ce7f738~mv2.png';
  const biancaPhoto = 'https://static.wixstatic.com/media/02c8e0_eebda8070c014b7e9e29291edb53c2c7~mv2.jpg';

  const offerBlock = !isPatotaAtivo
    ? `
      <div style="margin:24px 0;padding:22px;border-radius:16px;background:linear-gradient(135deg,#221C54 0%,#2B2566 100%);border:2px solid #F0B55E;text-align:center;">
        <div style="font-family:'Segoe UI',Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#F0B55E;">
          PRESENTE DE ANIVERSÁRIO CASA 6 · 15% OFF
        </div>
        <h3 style="margin:8px 0 10px;font-family:Georgia,serif;font-size:19px;color:#FFFFFF;">
          Comece seu novo ciclo com a sua Bússola Pessoal
        </h3>
        <p style="margin:0 0 14px;font-family:'Segoe UI',Arial,sans-serif;font-size:13.5px;line-height:1.6;color:#E6E2F5;">
          Como presente pelo seu aniversário, preparei uma condição especial para você contratar a sua <strong>Bússola Pessoal</strong> com desconto usando o cupom <strong style="color:#F0B55E;">NIVER15</strong> e receber a orientação astrológica personalizada para o seu momento.
        </p>
        <a href="${escapeHtml(ctaUrlHref)}" target="_blank" style="display:inline-block;padding:13px 28px;border-radius:999px;background-color:#F0B55E;color:#221C54;font-family:'Segoe UI',Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;text-decoration:none;">
          ${ctaLabelText}
        </a>
      </div>`
    : `
      <div style="margin:24px 0;padding:20px;border-radius:16px;background-color:#FCF9F4;border:1px solid #F0B55E;text-align:center;">
        <div style="font-family:'Segoe UI',Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#B87314;">
          CARINHO ESPECIAL PARA QUEM É DA PATOTA ASTRAL
        </div>
        <p style="margin:8px 0 14px;font-family:'Segoe UI',Arial,sans-serif;font-size:13.5px;line-height:1.6;color:#3E385D;">
          Que alegria celebrar mais um ciclo solar caminhando junto com você na <strong>Patota Astral</strong>! Se quiser olhar com profundidade para os próximos 12 meses do seu ano, a consulta de <strong>Revolução Solar</strong> está aberta para você.
        </p>
        <a href="https://casa6-seven.vercel.app/atendimentos" target="_blank" style="display:inline-block;padding:12px 26px;border-radius:999px;background-color:#2B2566;color:#F0B55E;font-family:'Segoe UI',Arial,sans-serif;font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;text-decoration:none;">
          CONHECER A REVOLUÇÃO SOLAR
        </a>
      </div>`;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<body style="margin:0;padding:0;background-color:#FAF8F5;color:#2B2566;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF8F5;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border-radius:22px;overflow:hidden;border:1px solid #E8DFD1;">
          <tr>
            <td align="center" style="background:linear-gradient(135deg,#221C54 0%,#2B2566 60%,#3B3280 100%);padding:30px 28px 26px;border-bottom:4px solid #F0B55E;">
              <img src="${logoUrl}" alt="Casa 6 - Bianca Tofoli" width="142" style="display:block;max-width:142px;height:auto;margin:0 auto 14px;" />
              <div style="font-family:'Segoe UI',Arial,sans-serif;font-size:10px;letter-spacing:2.4px;text-transform:uppercase;color:#F0B55E;font-weight:700;">
                FELIZ REVOLUÇÃO SOLAR · CASA 6
              </div>
              <h1 style="margin:10px 0 0;font-family:Georgia,serif;font-size:25px;line-height:1.3;color:#FFFFFF;">
                ${headlineText}
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 32px 18px;">
              <p style="margin:0 0 16px;font-family:Georgia,serif;font-size:17px;line-height:1.5;color:#2B2566;font-weight:700;">
                ${greetingText}
              </p>
              ${bodyHtml}

              <!-- Prévia do Mapa Natal -->
              <div style="background-color:#FAF8F5;border:1px solid #E5D9C5;border-radius:16px;padding:20px;margin-bottom:18px;">
                <div style="font-family:'Segoe UI',Arial,sans-serif;font-size:10px;font-weight:800;letter-spacing:1.8px;text-transform:uppercase;color:#B87314;margin-bottom:12px;">
                  PRÉVIA DO SEU MAPA NATAL · SUA TRÍADE SOLAR
                </div>
                ${
                  sol
                    ? `<div style="margin-bottom:12px;padding-bottom:10px;border-bottom:1px dashed #E5D9C5;">
                        <div style="font-family:Georgia,serif;font-size:14.5px;font-weight:700;color:#2B2566;">☉ Sol em ${escapeHtml(sol)}</div>
                        <div style="font-family:'Segoe UI',Arial,sans-serif;font-size:13.5px;line-height:1.6;color:#4A4568;margin-top:3px;">Sua essência solar expressa ${solDesc}.</div>
                      </div>`
                    : ''
                }
                ${
                  lua
                    ? `<div style="margin-bottom:12px;padding-bottom:10px;border-bottom:1px dashed #E5D9C5;">
                        <div style="font-family:Georgia,serif;font-size:14.5px;font-weight:700;color:#2B2566;">☽ Lua em ${escapeHtml(lua)}</div>
                        <div style="font-family:'Segoe UI',Arial,sans-serif;font-size:13.5px;line-height:1.6;color:#4A4568;margin-top:3px;">Seu mundo emocional revela ${luaDesc}.</div>
                      </div>`
                    : ''
                }
                ${
                  asc
                    ? `<div>
                        <div style="font-family:Georgia,serif;font-size:14.5px;font-weight:700;color:#2B2566;">↑ Ascendente em ${escapeHtml(asc)}</div>
                        <div style="font-family:'Segoe UI',Arial,sans-serif;font-size:13.5px;line-height:1.6;color:#4A4568;margin-top:3px;">Sua forma de se apresentar ao mundo traz ${ascDesc}.</div>
                      </div>`
                    : `<div style="font-family:'Segoe UI',Arial,sans-serif;font-size:13.5px;color:#4A4568;">Seu mapa natal guarda chaves preciosas sobre sua rotina, relações e propósito neste novo ciclo.</div>`
                }
              </div>

              ${offerBlock}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px 26px;background-color:#FCF9F4;border-top:1px solid #EFE7DA;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="54" valign="middle" style="padding-right:14px;">
                    <img src="${biancaPhoto}" alt="Bianca Tofoli" width="48" height="48" style="display:block;width:48px;height:48px;border-radius:50%;object-fit:cover;border:2px solid #F0B55E;" />
                  </td>
                  <td valign="middle">
                    <div style="font-family:Georgia,serif;font-size:14px;font-weight:700;color:#2B2566;">
                      ${footerText}
                    </div>
                    <div style="font-family:'Segoe UI',Arial,sans-serif;font-size:11px;color:#6E678A;margin-top:3px;">
                      Casa 6 • Astrologia, Autoconhecimento e Vida Real • @tofoli.bianca
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:14px 24px;background-color:#221C54;font-family:'Segoe UI',Arial,sans-serif;font-size:11px;color:#CFC9DF;">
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
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const db = getDb();
    const nowBrt = getBrasiliaNow();
    const forceSendAllToday = Boolean(req.body?.forceSendAllToday);

    // 1. Ler credenciais SMTP do Firestore
    const cfgSnap = await getDoc(doc(db, 'admin_config', 'emailAutomation'));
    const cfg = cfgSnap.exists() ? cfgSnap.data()?.data || {} : {};
    const smtpUser = String(cfg.senderGmail || process.env.GMAIL_SMTP_USER || 'bianca.tofoli@gmail.com').trim();
    const smtpPass = String(cfg.gmailAppPassword || process.env.GMAIL_APP_PASSWORD || '')
      .replace(/\s+/g, '')
      .trim();
    const dailyLimit = Math.min(400, Math.max(10, Number(cfg.dailyLimit) || 400));

    if (!smtpUser || !smtpPass) {
      return res.status(400).json({
        ok: false,
        error: 'Senha de Aplicativo do Gmail não configurada em admin_config/emailAutomation.'
      });
    }

    // 2. Verificar cota diária (máximo 400/dia)
    const statsRef = doc(db, 'email_daily_stats', nowBrt.dateKey);
    const statsSnap = await getDoc(statsRef);
    let sentCountToday = statsSnap.exists() ? Number(statsSnap.data()?.sentCount) || 0 : 0;

    // 3. Buscar aniversariantes do dia em crm_contatos
    const contactsSnap = await getDocs(collection(db, 'crm_contatos'));
    const dueContacts = [];
    const waitingLaterToday = [];
    let alreadySentTodayCount = 0;

    contactsSnap.forEach((docSnap) => {
      const c = docSnap.data();
      const email = String(c.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) return;
      if (Array.isArray(c.tags) && c.tags.includes('Oculto Aniversariantes')) return;

      const parsed = parseBirthDayMonth(c.dataNascimento);
      const bDay = parsed?.day || (c.diaNascimento ? Number(c.diaNascimento) : 0);
      const bMonth = parsed?.month || Number(c.mesNumero) || 0;
      if (bDay !== nowBrt.day || bMonth !== nowBrt.month) return;

      if (Number(c.birthdayEmailSentYear) === nowBrt.year) {
        alreadySentTodayCount += 1;
        return;
      }

      const birthTimeInfo = parseBirthTimeMinutes(c.horarioNascimento);
      const targetSendMinutes = Math.max(0, birthTimeInfo.birthMinutes - 60);

      if (forceSendAllToday || nowBrt.totalMinutes >= targetSendMinutes) {
        dueContacts.push({ ref: docSnap.ref, contact: c, birthTimeInfo });
      } else {
        const hh = String(Math.floor(targetSendMinutes / 60)).padStart(2, '0');
        const mm = String(targetSendMinutes % 60).padStart(2, '0');
        waitingLaterToday.push({ name: c.fullName || c.nome, scheduledAt: `${hh}:${mm}` });
      }
    });

    if (dueContacts.length === 0) {
      return res.status(200).json({
        ok: true,
        date: nowBrt.dateKey,
        sentNow: 0,
        alreadySentThisYear: alreadySentTodayCount,
        waitingLaterToday,
        sentCountToday,
        dailyLimit
      });
    }

    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: smtpUser, pass: smtpPass }
    });

    const sentList = [];
    const skippedQuota = [];

    const birthdayTemplate = Array.isArray(emailCfg.templates)
      ? emailCfg.templates.find((t) => t.id === 'aniversario_revolucao_solar')
      : null;

    for (const item of dueContacts) {
      if (sentCountToday >= dailyLimit) {
        skippedQuota.push(item.contact.email);
        continue;
      }

      const nome = item.contact.apelido || item.contact.nome || 'Querida(o)';
      const html = buildBirthdayEmailHtml(item.contact, item.birthTimeInfo, birthdayTemplate);
      const subject = birthdayTemplate?.subject
        ? applyTemplateVars(birthdayTemplate.subject, {
            nome,
            sol: item.contact.sol || '',
            lua: item.contact.lua || '',
            ascendente: item.contact.ascendente || '',
            horario_nascimento: item.birthTimeInfo.hasExactTime ? item.birthTimeInfo.label : 'hoje',
            cupom: 'NIVER15'
          })
        : `🎂 Feliz Aniversário, ${nome}! Seu novo ciclo começa em 1 hora · Casa 6`;

      try {
        await transporter.sendMail({
          from: `"Bianca Tofoli • Casa 6" <${smtpUser}>`,
          to: item.contact.email.trim().toLowerCase(),
          replyTo: smtpUser,
          subject,
          html,
          text: `Feliz Aniversário, ${nome}! Seu novo ciclo solar começa hoje. Com carinho, Bianca Tofoli • Casa 6.`
        });

        sentCountToday += 1;
        await setDoc(
          item.ref,
          {
            birthdayEmailSentYear: nowBrt.year,
            birthdayEmailSentAt: new Date().toISOString()
          },
          { merge: true }
        );
        sentList.push({ name: item.contact.fullName || nome, email: item.contact.email });
      } catch (sendErr) {
        console.warn(`[BirthdayCron] Falha ao enviar para ${item.contact.email}:`, sendErr?.message);
      }
    }

    if (sentList.length > 0) {
      await setDoc(
        statsRef,
        { dateKey: nowBrt.dateKey, sentCount: sentCountToday, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    }

    return res.status(200).json({
      ok: true,
      date: nowBrt.dateKey,
      sentNow: sentList.length,
      sentList,
      alreadySentThisYear: alreadySentTodayCount,
      waitingLaterToday,
      skippedQuotaCount: skippedQuota.length,
      sentCountToday,
      dailyLimit
    });
  } catch (err) {
    console.error('[BirthdayCron Error]:', err);
    return res.status(500).json({ ok: false, error: err?.message || 'Erro interno no disparo de aniversariantes.' });
  }
}
