// Audio de l'anglais : joue un fichier préenregistré s'il existe,
// sinon fait lire le texte par la voix du téléphone (hors-ligne).
import { lire, ecrire, supprimer } from './db.js';

// Vraies voix américaines connues, par ordre de préférence. Les voix « gadgets »
// de l'iPhone (Cloches, Zarvox, Murmure…) ne sont jamais choisies.
const VOIX_PREFEREES = ['Samantha', 'Ava', 'Allison', 'Susan', 'Evan', 'Nathan', 'Tom', 'Aaron', 'Nicky', 'Zoe', 'Google US English', 'Microsoft Aria', 'Microsoft Jenny', 'Microsoft Zira', 'Microsoft David'];

// Voix humaines connues d'Apple (premier mot du nom), tous accents anglais.
// On liste celles qu'on garde plutôt que celles qu'on écarte : les voix de robot et les voix
// gadgets de l'iPhone ont des noms traduits (« Cloches », « Murmure »…) impossibles à prévoir.
// Écartées exprès : Fred, Junior, Kathy, Ralph, Albert et les voix « Eloquence »
// (Eddy, Flo, Grandma, Grandpa, Reed, Rocko, Sandy, Shelley), qui sonnent synthétique.
const VOIX_HUMAINES = new Set([
  'Samantha', 'Ava', 'Allison', 'Susan', 'Evan', 'Nathan', 'Tom', 'Aaron', 'Nicky', 'Zoe', 'Joelle', 'Noelle', 'Alex', 'Victoria',
  'Daniel', 'Kate', 'Oliver', 'Serena', 'Arthur', 'Martha', 'Jamie', 'Stephanie', 'Fiona',
  'Karen', 'Lee', 'Catherine', 'Gordon', 'Matilda', 'Moira', 'Tessa', 'Rishi', 'Veena', 'Isha', 'Sangeeta',
]);

// Vrai pour une voix humaine connue. Sur PC (essais), les voix Microsoft et Google sont gardées.
export function estHumaine(nom) {
  if (/^(Microsoft|Google) /.test(nom)) return true;
  return VOIX_HUMAINES.has(nom.split(/[ (]/)[0]);
}

let voixChoisie = null;
let lecteur = null;
// Voix choisie par l'utilisateur dans l'écran « Voix » : { uri, nom }, ou null (choix automatique).
let preference = null;

const langue = (v) => (v.lang || '').replace('_', '-').toLowerCase();

function choisirVoix() {
  if (!('speechSynthesis' in window)) return;
  const dispo = speechSynthesis.getVoices();
  voixChoisie = null;
  if (preference) {
    // La voix choisie peut avoir disparu (supprimée dans les réglages) : on retombe alors sur le choix automatique.
    voixChoisie = dispo.find((v) => v.voiceURI === preference.uri) || dispo.find((v) => v.name === preference.nom) || null;
    if (voixChoisie) return;
  }
  // Choix automatique parmi les voix proposées à l'écran « Voix » (humaines, meilleure qualité).
  const toutes = listerVoix().filter((v) => langue(v) === 'en-us');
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

// Relit la préférence enregistrée au démarrage.
const pret = lire('kv', 'voix')
  .then((v) => {
    preference = v || null;
    choisirVoix();
  })
  .catch(() => {});

// Qualité d'une voix d'après son nom : 2 = Premium, 1 = Améliorée, 0 = ordinaire.
function qualite(nom) {
  if (/premium/i.test(nom)) return 2;
  if (/enhanced|am[ée]lior/i.test(nom)) return 1;
  return 0;
}

// Retire les doublons : une seule voix par prénom et par accent, la meilleure qualité d'abord.
// (L'iPhone présente souvent la même voix deux fois.) Calcul pur, testé.
export function sansDoublons(voix) {
  const gardees = new Map();
  for (const v of voix) {
    const cle = v.name.split(/[ (]/)[0].toLowerCase() + '|' + langue(v);
    // Les voix Microsoft et Google commencent toutes par le même mot : on compare le nom entier.
    const cleFinale = /^(Microsoft|Google) /.test(v.name) ? v.name.toLowerCase() + '|' + langue(v) : cle;
    const deja = gardees.get(cleFinale);
    if (!deja || qualite(v.name) > qualite(deja.name)) gardees.set(cleFinale, v);
  }
  return [...gardees.values()];
}

// Voix anglaises humaines du téléphone, sans doublons, américaines d'abord.
export function listerVoix() {
  if (!('speechSynthesis' in window)) return [];
  return sansDoublons(speechSynthesis.getVoices().filter((v) => langue(v).startsWith('en') && estHumaine(v.name)))
    .sort((a, b) => (langue(b) === 'en-us') - (langue(a) === 'en-us') || langue(a).localeCompare(langue(b)) || a.name.localeCompare(b.name));
}

// Voix utilisée en ce moment (objet du navigateur) et indication « choisie par l'utilisateur ».
export async function voixActuelle() {
  await pret;
  if (!voixChoisie) choisirVoix();
  return { voix: voixChoisie, choisie: !!preference && !!voixChoisie && (voixChoisie.voiceURI === preference.uri || voixChoisie.name === preference.nom) };
}

// Enregistre la voix choisie. Sans argument : retour au choix automatique.
export async function choisir(voix = null) {
  preference = voix ? { uri: voix.voiceURI, nom: voix.name } : null;
  if (preference) await ecrire('kv', 'voix', preference);
  else await supprimer('kv', 'voix');
  choisirVoix();
}

export function arreter() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (lecteur) lecteur.pause();
}

function lireParLaVoix(texte, lent, voixForcee = null) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve(false);
    if (!voixChoisie) choisirVoix();
    const voix = voixForcee || voixChoisie;
    const u = new SpeechSynthesisUtterance(texte);
    if (voix) u.voice = voix;
    u.lang = voix ? voix.lang.replace('_', '-') : 'en-US';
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

// Fait entendre une voix précise, pour la comparer aux autres dans l'écran « Voix ».
export function essayer(voix, texte) {
  arreter();
  return lireParLaVoix(texte, false, voix);
}

// Dit un texte anglais. « fichier » (facultatif) est le chemin d'un audio préenregistré.
// Renvoie une promesse terminée à la fin de la lecture. Ne lève jamais d'erreur.
export async function dire(texte, { lent = false, fichier = null } = {}) {
  arreter();
  await pret;
  if (fichier && (await lireFichier(fichier, lent))) return true;
  return lireParLaVoix(texte, lent);
}
