/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Injetor Centralizado de Metadados e JSON-LD Dinâmico (SEO & GEO)
 */

import React, { useEffect } from 'react';
import { RouteMeta } from '../../types';
import { BRAND_ASSETS, SITE_CONFIG } from '../../config/site';

interface SEOMetaProps {
  meta: RouteMeta;
  schema?: Record<string, unknown>;
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let tag = document.querySelector(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function removeMetaTag(attr: 'name' | 'property', key: string) {
  const tag = document.querySelector(`meta[${attr}="${key}"]`);
  if (tag) tag.remove();
}

export const SEOMeta: React.FC<SEOMetaProps> = ({ meta, schema }) => {
  useEffect(() => {
    const ogImage = meta.ogImage || BRAND_ASSETS.logoHorizontalBranco;
    const ogImageAlt = meta.ogImageAlt || meta.title;
    const ogType = meta.ogType || 'website';
    const robotsDirective = meta.noIndex
      ? 'noindex, nofollow, noarchive'
      : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';

    // 1. Título e Metadados Essenciais
    document.title = meta.title;
    upsertMetaTag('name', 'description', meta.description);
    upsertMetaTag('name', 'robots', robotsDirective);
    upsertMetaTag('name', 'googlebot', robotsDirective);

    if (meta.keywords && meta.keywords.length > 0) {
      upsertMetaTag('name', 'keywords', meta.keywords.join(', '));
    }

    // 2. Canonical URL
    let linkCanonical = document.querySelector('link[rel="canonical"]');
    if (!linkCanonical) {
      linkCanonical = document.createElement('link');
      linkCanonical.setAttribute('rel', 'canonical');
      document.head.appendChild(linkCanonical);
    }
    linkCanonical.setAttribute('href', meta.canonicalUrl);

    // 3. Open Graph (Facebook, WhatsApp, LinkedIn, Crawlers IA)
    upsertMetaTag('property', 'og:type', ogType);
    upsertMetaTag('property', 'og:site_name', SITE_CONFIG.commercialName);
    upsertMetaTag('property', 'og:locale', 'pt_BR');
    upsertMetaTag('property', 'og:url', meta.canonicalUrl);
    upsertMetaTag('property', 'og:title', meta.title);
    upsertMetaTag('property', 'og:description', meta.description);
    upsertMetaTag('property', 'og:image', ogImage);
    upsertMetaTag('property', 'og:image:alt', ogImageAlt);

    if (ogType === 'article') {
      upsertMetaTag('property', 'article:author', SITE_CONFIG.founderName);
      if (meta.publishedTime) {
        upsertMetaTag('property', 'article:published_time', meta.publishedTime);
      }
      if (meta.articleSection) {
        upsertMetaTag('property', 'article:section', meta.articleSection);
      }
    } else {
      removeMetaTag('property', 'article:author');
      removeMetaTag('property', 'article:published_time');
      removeMetaTag('property', 'article:section');
    }

    // 4. Twitter / X Cards
    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', meta.title);
    upsertMetaTag('name', 'twitter:description', meta.description);
    upsertMetaTag('name', 'twitter:image', ogImage);
    upsertMetaTag('name', 'twitter:image:alt', ogImageAlt);

    // 5. Injeção Dinâmica de JSON-LD (Schema.org SEO & GEO)
    const scriptId = 'dynamic-page-schema';
    let scriptTag = document.getElementById(scriptId) as HTMLScriptElement | null;

    if (schema && !meta.noIndex) {
      if (!scriptTag) {
        scriptTag = document.createElement('script');
        scriptTag.id = scriptId;
        scriptTag.type = 'application/ld+json';
        document.head.appendChild(scriptTag);
      }
      scriptTag.text = JSON.stringify(schema);
    } else if (scriptTag) {
      scriptTag.remove();
    }
  }, [meta, schema]);

  return null;
};
