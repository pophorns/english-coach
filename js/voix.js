// Audio de l'anglais : joue un fichier préenregistré s'il existe,
// sinon fait lire le texte par la voix du téléphone (hors-ligne).

// Vraies voix américaines connues, par ordre de préférence. Les voix « gadgets »
// de l'iPhone (Cloches, Zarvox, Murmure…) ne sont jamais choisies.
const VOIX_PREFEREES = ['Samantha', 'Ava', 'Allison', 'Susan', 'Evan', 'Nathan', 'Tom', 'Aaron', 'Nicky', 'Zoe', 'Google US English', 'Microsoft Aria', 'Microsoft Jenny', 'Microsoft Zira', 'Microsoft David'];

let voixChoisie = null;
let lecteur = null;

function choisirVoix() {
  if (!('speechSynthesis' in window)) return;
  const toutes = speechSynthesis.getVoices().filter((v) => v.lang && v.lang.replace('_', '-').toLowerCase() === 'en-us');
  voixChoisie = null;
  for (const nom of VOIX_PREFEREES) {
    const v = toutes.find((x) => x.name.startsWith(nom));
    if (v) {
      voixChoisie = v;
      return;
    }
  }
}

if ('speechSynthesis' in window) {
  choisirVoix();
  speechSynthesis.addEventListener('voiceschanged', choisirVoix);
}

export function arreter() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (lecteur) lecteur.pause();
}

function lireParLaVoix(texte, lent) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve(false);
    if (!voixChoisie) choisirVoix();
    const u = new SpeechSynthesisUtterance(texte);
    if (voixChoisie) u.voice = voixChoisie;
    u.lang = 'en-US';
    u.rate = lent ? 0.7 : 0.95;
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    speechSynthesis.speak(u);
  });
}

function lireFichier(chemin, lent) {
  return new Promise((resolve) => {
    if (!lecteur) lecteur = new Audio();
    lecteur.onended = () => resolve(true);
    lecteur.onerror = () => resolve(false);
    lecteur.src = chemin;
    lecteur.playbackRate = lent ? 0.75 : 1;
    lecteur.play().catch(() => resolve(false));
  });
}

// Dit un texte anglais. « fichier » (facultatif) est le chemin d'un audio préenregistré.
// Renvoie une promesse terminée à la fin de la lecture. Ne lève jamais d'erreur.
export async function dire(texte, { lent = false, fichier = null } = {}) {
  arreter();
  if (fichier && (await lireFichier(fichier, lent))) return true;
  return lireParLaVoix(texte, lent);
}
