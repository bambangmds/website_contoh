const STORAGE_KEY = 'jpu_visitor_session_key';
const PAGES_KEY = 'jpu_visitor_pages';

function generateSessionKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getVisitorSessionKey(): string {
  try {
    let existing = window.sessionStorage.getItem(STORAGE_KEY);
    if (!existing || !/^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      existing = generateSessionKey();
      window.sessionStorage.setItem(STORAGE_KEY, existing);
    }
    return existing;
  } catch {
    return generateSessionKey();
  }
}

export function getVisitedPages(): string[] {
  try {
    const raw = window.sessionStorage.getItem(PAGES_KEY);
    if (!raw) return ['Beranda'];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((p) => String(p).slice(0, 80));
    }
  } catch {
    // ignore storage parse failure
  }
  return ['Beranda'];
}

function saveVisitedPages(pages: string[]): void {
  try {
    window.sessionStorage.setItem(PAGES_KEY, JSON.stringify(pages.slice(0, 30)));
  } catch {
    // ignore quota errors
  }
}

export function recordVisitedPage(label: string): string[] {
  const clean = label.trim().slice(0, 80);
  const pages = getVisitedPages();
  if (clean && !pages.includes(clean)) {
    const next = [...pages, clean].slice(0, 30);
    saveVisitedPages(next);
    return next;
  }
  return pages;
}

export function getSafeReferrer(): string {
  try {
    return document.referrer || '';
  } catch {
    return '';
  }
}

export async function sendVisitorTrack(useBeacon = false): Promise<void> {
  const payload = JSON.stringify({
    session_key: getVisitorSessionKey(),
    pages_viewed: getVisitedPages(),
    referrer: getSafeReferrer(),
  });

  if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    const blob = new Blob([payload], { type: 'application/json' });
    navigator.sendBeacon('/api/visitors/track', blob);
    return;
  }

  try {
    await fetch('/api/visitors/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: useBeacon,
    });
  } catch {
    // fail silently for analytics telemetry
  }
}
