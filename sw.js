// Service worker : met tous les fichiers en cache à l'installation,
// puis sert l'application depuis ce cache, sans réseau.
importScripts('version.js');

const PREFIXE = 'coach-';
const CACHE = PREFIXE + self.APP_VERSION;

// Liste complète des fichiers de l'application.
// Tout fichier ajouté au projet doit être ajouté ici.
const FICHIERS = [
  './',
  'index.html',
  'version.js',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/db.js',
  'js/banc.js',
  'js/accueil.js',
  'js/seance.js',
  'js/contenu.js',
  'js/voix.js',
  'js/planif.js',
  'js/fsrs.js',
  'js/parcours.js',
  'js/positionnement.js',
  'js/niveau.js',
  'js/reglage-voix.js',
  'content/index.json',
  'content/a1/conversation.json',
  'content/a1/aeroport.json',
  'content/a2/quotidien.json',
  'content/a2/hotel.json',
  'content/a2/restaurant.json',
  'content/a2/transports.json',
  'content/b1/opinions.json',
  'content/b1/reunions.json',
  'content/b1/telephone.json',
  'content/b1/sante.json',
  'content/b2/expressions.json',
  'content/b2/negociation.json',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'audio/test.wav',
];

self.addEventListener('install', (evt) => {
  evt.waitUntil(
    caches.open(CACHE).then((cache) =>
      // cache:'reload' force un vrai téléchargement (pas le cache HTTP du navigateur).
      cache.addAll(FICHIERS.map((u) => new Request(u, { cache: 'reload' })))
    )
  );
});

self.addEventListener('activate', (evt) => {
  evt.waitUntil(
    (async () => {
      // Supprime les caches des anciennes versions.
      const noms = await caches.keys();
      await Promise.all(
        noms.filter((n) => n.startsWith(PREFIXE) && n !== CACHE).map((n) => caches.delete(n))
      );
      await self.clients.claim();
    })()
  );
});

// La page demande l'activation de la nouvelle version (bouton « Mettre à jour »).
self.addEventListener('message', (evt) => {
  if (evt.data === 'ACTIVER') self.skipWaiting();
});

self.addEventListener('fetch', (evt) => {
  const req = evt.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;
  evt.respondWith(repondre(req));
});

async function repondre(req) {
  const cache = await caches.open(CACHE);
  let rep = await cache.match(req, { ignoreSearch: true });
  if (!rep && req.mode === 'navigate') rep = await cache.match('index.html');
  if (!rep) {
    try {
      return await fetch(req);
    } catch (e) {
      return new Response('Hors ligne', { status: 503, statusText: 'Hors ligne' });
    }
  }
  // Safari demande les fichiers audio par morceaux (en-tête Range) et exige
  // une réponse 206 : on la fabrique à partir du fichier en cache.
  const range = req.headers.get('range');
  if (!range) return rep;
  return reponsePartielle(rep, range);
}

async function reponsePartielle(rep, range) {
  const blob = await rep.blob();
  const taille = blob.size;
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  if (!m) return new Response(blob, { status: 200, headers: rep.headers });
  let debut;
  let fin;
  if (m[1] === '') {
    // Forme « bytes=-N » : les N derniers octets.
    debut = Math.max(0, taille - Number(m[2]));
    fin = taille - 1;
  } else {
    debut = Number(m[1]);
    fin = m[2] === '' ? taille - 1 : Math.min(Number(m[2]), taille - 1);
  }
  if (debut > fin || debut >= taille) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${taille}` } });
  }
  return new Response(blob.slice(debut, fin + 1), {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': rep.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${debut}-${fin}/${taille}`,
      'Content-Length': String(fin - debut + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}
