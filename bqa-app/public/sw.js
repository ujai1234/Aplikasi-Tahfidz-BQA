self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

// Only handle document navigation. Never cache requests, queue writes or
// substitute a page for an API response (including authentication failures).
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || /^\/api(?:\/|$)/i.test(url.pathname)) return;
  event.respondWith(fetch(request, { cache: 'no-store' }).catch(() => new Response(
    `<!doctype html>
    <html lang="id"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Tahfidz BQA · Offline</title>
    <style>
      body{margin:0;display:grid;place-items:center;min-height:100vh;background:#eff7f4;color:#103c33;font:1rem/1.55 system-ui}
      main{max-width:25rem;padding:2rem}h1{font-size:1.6rem;line-height:1.25}
      a{display:inline-block;background:#006859;color:white;border-radius:1rem;padding:.8rem 1.4rem;text-decoration:none}
    </style>
    <main><strong>Tahfidz BQA</strong><h1>Belum dapat terhubung</h1>
    <p>Periksa koneksi internet Anda. Data dan layanan hanya tersedia saat terhubung ke server.</p>
    <a href="/">Coba lagi</a></main></html>`,
    { status: 503, headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; style-src 'sha256-Emd28kbzifWRQ697aJWX1q8kdlXCqACRAgHjiKv+EIE='; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    } }
  )));
});
