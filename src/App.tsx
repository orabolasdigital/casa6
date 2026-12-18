/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Aplicação Principal e Roteador Central (Etapa 1 - Fundação Congelada)
 */

import React, { useState, useEffect, useMemo } from 'react';
import { buildRouteSEO } from './services/seoSchemaService';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { SEOMeta } from './components/common/SEOMeta';
import { CookieConsentBanner } from './components/common/CookieConsentBanner';
import { AntiCopyBanner } from './components/common/AntiCopyBanner';
import { initAntiCopyProtection } from './services/anticopy';
import { initAuthListener } from './services/auth';
import { trackAnalyticsEvent } from './services/analytics';
import { syncCatalogWithFirestore } from './services/catalogService';

// Visões Públicas
import { HomeView } from './views/public/HomeView';
import { SobreView } from './views/public/SobreView';
import { AtendimentosView } from './views/public/AtendimentosView';
import { PatotaAstralView } from './views/public/PatotaAstralView';
import { VivenciasView } from './views/public/VivenciasView';
import { PalestrasView } from './views/public/PalestrasView';
import { ParceriasView } from './views/public/ParceriasView';
import { ClippingView } from './views/public/ClippingView';
import { BlogView } from './views/public/BlogView';
import { LojaView } from './views/public/LojaView';
import { LegalView } from './views/public/LegalViews';
import { BussulaView } from './views/public/BussulaView';
import { MembrosView } from './views/public/MembrosView';
import { WhatsAppFloatingChat } from './components/common/WhatsAppFloatingChat';

// Visão Administrativa
import { AdminPanel } from './views/admin/AdminPanel';
import { captureCouponFromUrl } from './services/couponService';

export default function App() {
  // Inicialização do caminho (compatível com pathname e hash fallback para iframe)
  const getInitialPath = (): string => {
    if (typeof window === 'undefined') return '/';
    const hash = window.location.hash.replace('#', '');
    if (hash && hash.startsWith('/')) return hash;
    return window.location.pathname || '/';
  };

  const [currentPath, setCurrentPath] = useState<string>(getInitialPath);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState<string | undefined>();

  // Inicializa proteção anticópia, captura de cupom da URL (?cupom=...) e listener de autenticação
  useEffect(() => {
    captureCouponFromUrl();
    const unsubAntiCopy = initAntiCopyProtection();
    const unsubAuth = initAuthListener();
    syncCatalogWithFirestore().catch((err) => console.info('[Casa6] Firestore catalog sync standby:', err));

    const handlePopState = () => {
      setCurrentPath(getInitialPath());
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);

    return () => {
      unsubAntiCopy();
      unsubAuth();
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, []);

  // Navegação Programática com Histórico
  const navigateTo = (path: string) => {
    setCurrentPath(path);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    trackAnalyticsEvent('page_view', { path });
  };

  // Abertura do Modal Global com Pré-preenchimento
  const handleOpenBooking = (serviceId?: string) => {
    setSelectedServiceId(serviceId);
    setBookingModalOpen(true);
    trackAnalyticsEvent('open_booking', { serviceId: serviceId || 'default' });
  };

  // Resolução Dinâmica de Metadados e Schema.org JSON-LD (SEO & GEO)
  const { meta: currentMeta, schema: currentSchema } = useMemo(
    () => buildRouteSEO(currentPath),
    [currentPath]
  );
  const isAdminRoute = currentPath.startsWith('/painel');

  return (
    <div className={`min-h-screen flex flex-col overflow-x-hidden w-full max-w-full ${isAdminRoute ? 'admin-scope' : 'protected-content'}`}>
      {/* Injeção Dinâmica de SEO, OpenGraph, Twitter & JSON-LD */}
      <SEOMeta meta={currentMeta} schema={currentSchema} />

      {/* Camada Anticópia Feedback */}
      {!isAdminRoute && <AntiCopyBanner />}

      {/* Header Público (Oculto no Painel Administrativo) */}
      {!isAdminRoute && (
        <Header
          currentPath={currentPath}
          onNavigate={navigateTo}
          onOpenBooking={handleOpenBooking}
        />
      )}

      {/* Conteúdo da Rota */}
      <main className="flex-1">
        {isAdminRoute ? (
          <AdminPanel onNavigateHome={() => navigateTo('/inicio')} />
        ) : currentPath === '/sobre' ? (
          <SobreView onOpenBooking={() => handleOpenBooking()} />
        ) : currentPath === '/atendimentos' || currentPath.startsWith('/atendimentos/') ? (
          <AtendimentosView onOpenBooking={handleOpenBooking} />
        ) : currentPath === '/bussola' || currentPath === '/bussola-guia' || currentPath === '/bussula' || currentPath === '/bussula-guia' ? (
          <BussulaView onOpenBooking={handleOpenBooking} />
        ) : currentPath === '/membros' || currentPath === '/painel-membro' ? (
          <MembrosView />
        ) : currentPath === '/patota' || currentPath === '/patota-astral' ? (
          <PatotaAstralView onOpenBooking={handleOpenBooking} />
        ) : currentPath === '/vivencias' || currentPath.startsWith('/vivencias/') ? (
          <VivenciasView onOpenBooking={() => handleOpenBooking()} />
        ) : currentPath === '/palestras' || currentPath === '/encontros' ? (
          <PalestrasView onOpenBooking={() => handleOpenBooking()} />
        ) : currentPath === '/parcerias' || currentPath === '/Parcerias' ? (
          <ParceriasView onOpenBooking={() => handleOpenBooking()} />
        ) : currentPath === '/clipping' || currentPath === '/Clipping' || currentPath === '/imprensa' ? (
          <ClippingView onOpenBooking={handleOpenBooking} onNavigate={navigateTo} />
        ) : currentPath === '/leituras' || currentPath === '/blog' || currentPath.startsWith('/leituras/') || currentPath.startsWith('/blog/') ? (
          <BlogView
            onNavigate={navigateTo}
            currentPath={currentPath}
            onOpenBooking={handleOpenBooking}
          />
        ) : currentPath === '/lojinha' || currentPath === '/loja' || currentPath.startsWith('/lojinha/') || currentPath.startsWith('/loja/') ? (
          <LojaView onOpenBooking={() => handleOpenBooking()} />
        ) : currentPath === '/politica-de-privacidade' ? (
          <LegalView type="privacidade" />
        ) : currentPath === '/termos' ? (
          <LegalView type="termos" />
        ) : currentPath === '/politica-de-cookies' ? (
          <LegalView type="cookies" />
        ) : (
          <HomeView onOpenBooking={handleOpenBooking} onNavigate={navigateTo} />
        )}
      </main>

      {/* Footer Público (Oculto no Painel Administrativo) */}
      {!isAdminRoute && <Footer onNavigate={navigateTo} />}

      {/* Formulário Master Flutuante de WhatsApp (No canto inferior direito) */}
      {!isAdminRoute && (
        <WhatsAppFloatingChat
          initialServiceId={selectedServiceId}
          isOpenExternal={bookingModalOpen}
          onCloseExternal={() => setBookingModalOpen(false)}
        />
      )}

      {/* Banner de Consentimento LGPD */}
      {!isAdminRoute && <CookieConsentBanner />}
    </div>
  );
}
