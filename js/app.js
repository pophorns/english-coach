// Point d'entrée : navigation entre les écrans, état du réseau,
// installation du service worker et mise à jour de l'application.
import { afficherBanc } from './banc.js';
import { afficherAccueil } from './accueil.js';
import { afficherSeance } from './seance.js';
import { afficherTestNiveau } from './niveau.js';
import { afficherVoix } from './reglage-voix.js';
import { arreter } from './voix.js';

const vue = document.getElementById('vue');
document.getElementById('version').textContent = self.APP_VERSION;

// ---------- Navigation (adresse du type #/banc) ----------
const ecrans = {
  '/': afficherAccueil,
  '/seance': afficherSeance,
  '/seance-plus': (el) => afficherSeance(el, { supplement: 5 }),
  '/test': afficherTestNiveau,
  '/voix': afficherVoix,
  '/banc': afficherBanc,
};

async function naviguer() {
  const chemin = location.hash.replace(/^#/, '') || '/';
  // Adresse du type #/theme/hotel : séance sur un seul thème.
  const theme = chemin.startsWith('/theme/') ? decodeURIComponent(chemin.slice(7)) : null;
  arreter(); // coupe tout son en cours en changeant d'écran
  vue.innerHTML = '';
  window.scrollTo(0, 0);
  try {
    if (theme) await afficherSeance(vue, { theme });
    else await (ecrans[chemin] || afficherAccueil)(vue);
  } catch (e) {
    console.error(e);
    vue.innerHTML = '';
    const p = document.createElement('p');
    p.className = 'carte';
    p.textContent = 'Une erreur est survenue : ' + (e && e.message ? e.message : e);
    vue.append(p);
  }
}
window.addEventListener('hashchange', naviguer);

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
