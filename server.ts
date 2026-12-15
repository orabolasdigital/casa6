/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Servidor Express Full-Stack (Dev + Produção)
 * - Monta os endpoints /api/* (incluindo /api/email/send SMTP Gmail/Workspace) no mesmo servidor
 * - Mantém compatibilidade 100% com Vercel Serverless Functions em /api/*.js
 * - Em dev, monta Vite middlewares; em produção, serve dist/ com fallback SPA
 */

import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type ApiHandler = (req: Request, res: Response) => unknown | Promise<unknown>;

function mountApiHandler(routeModulePath: string) {
  return async (req: Request, res: Response) => {
    try {
      const mod = (await import(routeModulePath)) as { default?: ApiHandler };
      if (typeof mod.default !== 'function') {
        res.status(500).json({ ok: false, error: `Handler inválido em ${routeModulePath}` });
        return;
      }
      await mod.default(req, res);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro interno no endpoint da API.';
      console.error(`[Casa6 API Error] ${req.method} ${req.originalUrl}:`, err);
      if (!res.headersSent) {
        res.status(500).json({ ok: false, error: message });
      }
    }
  };
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  // Endpoints de E-mail SMTP, Agenda ICS e Pagamentos (mesmos módulos usados na Vercel)
  app.all('/api/email/send', mountApiHandler('./api/email/send.js'));
  app.all('/api/calendar/sync-ics', mountApiHandler('./api/calendar/sync-ics.js'));
  app.all('/api/pagbank/create-order', mountApiHandler('./api/pagbank/create-order.js'));
  app.all('/api/pagbank/public-key', mountApiHandler('./api/pagbank/public-key.js'));
  app.all('/api/pagbank/status', mountApiHandler('./api/pagbank/status.js'));
  app.all('/api/pagbank/webhook', mountApiHandler('./api/pagbank/webhook.js'));
  app.all('/api/mercadopago/create-payment', mountApiHandler('./api/mercadopago/create-payment.js'));
  app.all('/api/mercadopago/status', mountApiHandler('./api/mercadopago/status.js'));
  app.all('/api/mercadopago/webhook', mountApiHandler('./api/mercadopago/webhook.js'));
  app.all('/api/mercadopago/config/public', mountApiHandler('./api/mercadopago/config/public.js'));
  app.all('/api/create-preference', mountApiHandler('./api/create-preference.js'));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'casa6-api', timestamp: new Date().toISOString() });
  });

  // Garante resposta JSON limpa para qualquer rota /api/* desconhecida
  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'Endpoint de API não encontrado.' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`[Casa 6] Servidor rodando em http://0.0.0.0:${port} (${isProd ? 'produção' : 'dev'})`);
  });
}

startServer().catch((err) => {
  console.error('[Casa 6] Falha fatal ao iniciar servidor:', err);
  process.exit(1);
});
