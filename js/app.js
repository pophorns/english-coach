// Point d'entrée : navigation entre les écrans, état du réseau,
// installation du service worker et mise à jour de l'application.
import { afficherBanc } from './banc.js';

const vue = document.getElementById('vue');
document.getElementById('version').textContent = self.APP_VERSION;

// ---------- Navigation (adresse du type #/banc) ----------
const ecrans = {
  '/': afficherAccueil,
  '/banc': afficherBanc,
};

function naviguer() {
  const chemin = location.hash.replace(/^#/, '') || '/';
  vue.innerHTML = '';
  (ecrans[chemin] || afficherAccueil)(vue);
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', naviguer);

function afficherAccueil(el) {
  el.innerHTML = `
    <h1>Bienvenue</h1>
    <p class="aide">Étape 1.0 : vérification de ce que l'iPhone permet. Les leçons arrivent à l'étape 1.1.</p>
    <a class="carte lien-carte" href="#/banc">
      <h2>Banc d'essai iPhone ›</h2>
      <p class="aide">Micro, voix, son, stockage, hors-ligne, sauvegarde.</p>
    </a>`;
}

// ---------- État du réseau ----------
const pastille = document.getElementById('etat-reseau');
function majReseau() {
  pastille.textContent = navigator.onLine ? 'En ligne' : 'Hors ligne';
  pastille.classList.toggle('hors', !navigator.onLine);
}
window.addEventListener('online', majReseau);
window.addEventListener('offline', majReseau);
majReseau();

// ---------- Service worker et mise à jour ----------
const bandeau = document.getElementById('bandeau-maj');
let enAttente = null;

function proposerMaj(sw) {
  enAttente = sw;
  bandeau.hidden = false;
}

document.getElementById('btn-maj').addEventListener('click', () => {
  if (enAttente) enAttente.postMessage('ACTIVER');
});

if ('serviceWorker' in navigator) {
  // Quand la nouvelle version prend la main, on recharge une seule fois.
  let recharge = false;
  const avaitControleur = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!avaitControleur || recharge) return; // première installation : rien à recharger
    recharge = true;
    location.reload();
  });

  navigator.serviceWorker
    // updateViaCache:'none' : sw.js et version.js sont toujours redemandés au
    // serveur, sinon une mise à jour pourrait rester invisible plusieurs heures.
    .register('sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) proposerMaj(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nouveau = reg.installing;
        if (!nouveau) return;
        nouveau.addEventListener('statechange', () => {
          if (nouveau.state === 'installed' && navigator.serviceWorker.controller) proposerMaj(nouveau);
        });
      });
      // Cherche une mise à jour à chaque retour dans l'application.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) reg.update().catch(() => {});
      });
    })
    .catch((e) => console.error('Service worker non installé :', e));
}

naviguer();
