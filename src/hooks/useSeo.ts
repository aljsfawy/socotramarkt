import { useEffect } from 'react';

interface SeoOptions {
  title: string;
  description: string;
  keywords?: string;
}

const DEFAULT_TITLE =
  'سوق سقطرى | Socotra Market – جزيرة سقطرى اليمن، سوق المستعمل، الأراضي والعقارات والمتاجر';

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function useSeo({ title, description, keywords }: SeoOptions) {
  useEffect(() => {
    const fullTitle = title.includes('سوق سقطرى')
      ? title
      : `${title} | سوق سقطرى – Socotra Market`;

    document.title = fullTitle;
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:description', description);
    upsertMeta('name', 'twitter:title', fullTitle);
    upsertMeta('name', 'twitter:description', description);

    const canonicalUrl = `https://socotra-markting.com${window.location.pathname}`;
    upsertMeta('property', 'og:url', canonicalUrl);
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    if (keywords) {
      upsertMeta('name', 'keywords', keywords);
    }

    return () => {
      document.title = DEFAULT_TITLE;
    };
  }, [title, description, keywords]);
}
