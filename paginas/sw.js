// Service worker do app instalável (escopo /paginas/).
// Guarda só a casca do app (HTML, CSS, JS, fontes, imagens). A API nunca passa pelo cache:
// são dados de pacientes e da sessão, e precisam vir sempre do servidor.
const VERSAO = 'medki-v4'; // trocar a cada mudança no que é pré-carregado
const CASCA = [
  'app.html',
  'entrar.html',
  '../assets/css/base.css',
  '../assets/css/app.css',
  '../assets/css/site.css',
  '../assets/js/site.js',
  '../assets/js/dados.js',
  '../assets/js/interpreta.js',
  '../assets/js/app.js',
  '../assets/js/pwa.js',
  '../assets/img/app/icone-192.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(CASCA)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;

  // Páginas: rede primeiro (conteúdo sempre atual); sem rede, a cópia guardada.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) caches.open(VERSAO).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('app.html'))),
    );
    return;
  }

  // Arquivos estáticos: responde do cache na hora e atualiza em segundo plano.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/paginas/')) {
    e.respondWith(
      caches.open(VERSAO).then((c) =>
        c.match(req).then((guardado) => {
          const rede = fetch(req)
            .then((res) => {
              if (res.ok) c.put(req, res.clone());
              return res;
            })
            .catch(() => guardado);
          return guardado || rede;
        }),
      ),
    );
  }
});
