// Banc d'essai : vérifie sur le téléphone réel ce que l'iPhone permet
// (hors-ligne, stockage, son, voix, micro, reconnaissance vocale, sauvegarde).
// Chaque test écrit ses résultats dans un rapport que l'on peut copier.
import { lire, ecrire } from './db.js';

const PHRASE = 'Excuse me, where is the gate for the flight to New York?';
const SON_TEST = 'audio/test.wav';

let rapport = new Map(); // identifiant du test → { titre, lignes, verdict }

// Un seul lecteur audio pour tout le banc : une fois « débloqué » par un appui,
// iOS accepte en principe de le relancer plus tard sans nouvel appui.
let lecteur = null;

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

function horodatage() {
  return new Date().toLocaleString('fr-FR');
}

// ---------- Fabrique d'une carte de test ----------
function carte(parent, id, titre, aide) {
  const sec = document.createElement('section');
  sec.className = 'carte';
  const h = document.createElement('h2');
  h.textContent = titre;
  const p = document.createElement('p');
  p.className = 'aide';
  p.textContent = aide;
  const actions = document.createElement('div');
  actions.className = 'actions';
  const pre = document.createElement('pre');
  pre.className = 'journal';
  const zoneVerdict = document.createElement('div');
  zoneVerdict.className = 'verdict';
  sec.append(h, p, actions, pre, zoneVerdict);
  parent.append(sec);

  const etat = { titre, lignes: [], verdict: 'non testé' };
  rapport.set(id, etat);

  const api = {
    actions,
    note(msg) {
      etat.lignes.push(msg);
      pre.textContent = etat.lignes.join('\n');
    },
    effacer() {
      etat.lignes = [];
      pre.textContent = '';
    },
    // Bouton dont les erreurs sont attrapées et écrites dans le journal.
    bouton(texte, action, principal = false) {
      const b = document.createElement('button');
      b.textContent = texte;
      if (principal) b.className = 'principal';
      b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          await action();
        } catch (e) {
          api.note(`ERREUR : ${e && e.name ? e.name + ' — ' : ''}${e && e.message ? e.message : e}`);
        } finally {
          b.disabled = false;
        }
      });
      actions.append(b);
      return b;
    },
    // Verdict calculé par le test lui-même.
    verdictAuto(ok, texte) {
      etat.verdict = (ok ? 'OK' : 'ÉCHEC') + (texte ? ' — ' + texte : '');
      zoneVerdict.innerHTML = '';
      const s = document.createElement('span');
      s.className = 'etat-auto ' + (ok ? 'ok' : 'ko');
      s.textContent = etat.verdict;
      zoneVerdict.append(s);
    },
    // Verdict donné par l'utilisateur (ce qu'il a entendu ou vu).
    verdictManuel(question) {
      zoneVerdict.innerHTML = '';
      const q = document.createElement('span');
      q.textContent = question;
      const oui = document.createElement('button');
      oui.textContent = 'Oui';
      const non = document.createElement('button');
      non.textContent = 'Non';
      oui.addEventListener('click', () => {
        etat.verdict = 'OK';
        oui.className = 'choisi-ok';
        non.className = '';
      });
      non.addEventListener('click', () => {
        etat.verdict = 'ÉCHEC';
        non.className = 'choisi-ko';
        oui.className = '';
      });
      zoneVerdict.append(q, oui, non);
    },
  };
  return api;
}

// Joue un son dans le lecteur partagé et attend la fin de la lecture.
function jouer(src) {
  return new Promise((resolve, reject) => {
    lecteur.onended = () => resolve();
    lecteur.onerror = () => reject(new Error('lecture impossible (' + (lecteur.error ? lecteur.error.code : '?') + ')'));
    lecteur.src = src;
    lecteur.play().catch(reject);
  });
}

// Enregistre le micro pendant « ms » millisecondes, puis ferme le micro.
async function enregistrer(ms) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('micro non disponible dans ce navigateur');
  if (typeof MediaRecorder === 'undefined') throw new Error('MediaRecorder absent');
  const flux = await navigator.mediaDevices.getUserMedia({ audio: true });
  try {
    const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(flux, type ? { mimeType: type } : undefined);
    const morceaux = [];
    rec.ondataavailable = (e) => {
      if (e.data && e.data.size) morceaux.push(e.data);
    };
    const fini = new Promise((resolve, reject) => {
      rec.onstop = resolve;
      rec.onerror = (e) => reject(e.error || new Error('erreur d\'enregistrement'));
    });
    rec.start();
    await attendre(ms);
    rec.stop();
    await fini;
    return new Blob(morceaux, { type: rec.mimeType || type });
  } finally {
    // Toujours fermer le micro : évite le voyant orange permanent et le grésillement.
    flux.getTracks().forEach((t) => t.stop());
  }
}

// ---------- Les tests ----------

async function testEnvironnement(parent) {
  const c = carte(parent, 'env', '1. Environnement', 'Informations lues automatiquement.');
  const installee = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  c.note('Date : ' + horodatage());
  c.note('Version appli : ' + self.APP_VERSION);
  c.note('Ouverte depuis l\'écran d\'accueil : ' + (installee ? 'oui' : 'non (Safari ou navigateur)'));
  c.note('Réseau : ' + (navigator.onLine ? 'en ligne' : 'hors ligne'));
  c.note('Service worker actif : ' + (navigator.serviceWorker && navigator.serviceWorker.controller ? 'oui' : 'non'));
  c.note('Navigateur : ' + navigator.userAgent);
  c.verdictAuto(installee, installee ? 'application installée' : 'à refaire depuis l\'icône de l\'écran d\'accueil');
}

async function testHorsLigne(parent) {
  const c = carte(
    parent,
    'cache',
    '2. Hors-ligne',
    'Appuyez sur « Vérifier ». Puis passez en mode avion, fermez complètement l\'application, rouvrez-la et vérifiez de nouveau.'
  );
  c.bouton('Vérifier le cache', async () => {
    c.effacer();
    if (!('caches' in window)) {
      c.note('Cache non disponible.');
      c.verdictAuto(false, 'cache absent');
      return;
    }
    const noms = await caches.keys();
    let total = 0;
    for (const n of noms) {
      const cles = await (await caches.open(n)).keys();
      total += cles.length;
      c.note(`Cache « ${n} » : ${cles.length} fichiers`);
    }
    const rep = await fetch(SON_TEST);
    c.note(`Fichier audio lu (${navigator.onLine ? 'en ligne' : 'hors ligne'}) : ${rep.ok ? 'oui' : 'non, code ' + rep.status}`);
    c.note('Vérifié le ' + horodatage());
    c.verdictAuto(total > 0 && rep.ok, navigator.onLine ? 'cache rempli (refaire en mode avion)' : 'fonctionne sans réseau');
  }, true);
}

async function testStockage(parent) {
  const c = carte(
    parent,
    'stockage',
    '3. Stockage',
    'Vérifie que les données restent sur le téléphone. Revenez dans quelques jours : la date de première écriture ne doit pas changer.'
  );
  const lireEtat = async () => {
    c.effacer();
    let premiere = await lire('kv', 'premiereEcriture');
    if (!premiere) {
      premiere = new Date().toISOString();
      await ecrire('kv', 'premiereEcriture', premiere);
    }
    const ouvertures = ((await lire('kv', 'ouvertures')) || 0) + 1;
    await ecrire('kv', 'ouvertures', ouvertures);
    c.note('Première écriture : ' + new Date(premiere).toLocaleString('fr-FR'));
    c.note('Nombre de passages sur ce test : ' + ouvertures);
    if (navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate();
      c.note(`Place utilisée : ${((e.usage || 0) / 1e6).toFixed(2)} Mo sur ${((e.quota || 0) / 1e6).toFixed(0)} Mo autorisés`);
    } else {
      c.note('Estimation de la place : non disponible.');
    }
    let persistant = null;
    if (navigator.storage && navigator.storage.persisted) persistant = await navigator.storage.persisted();
    c.note('Stockage protégé contre la purge : ' + (persistant === null ? 'inconnu' : persistant ? 'oui' : 'non'));
    c.verdictAuto(true, 'lecture et écriture réussies' + (persistant ? ', stockage protégé' : ''));
  };
  c.bouton('Lire l\'état', lireEtat, true);
  c.bouton('Demander la protection', async () => {
    if (!navigator.storage || !navigator.storage.persist) {
      c.note('Demande de protection : non disponible.');
      return;
    }
    const accorde = await navigator.storage.persist();
    c.note('Protection ' + (accorde ? 'accordée' : 'refusée par le système'));
  });
  await lireEtat().catch((e) => {
    c.note('ERREUR : ' + e.message);
    c.verdictAuto(false, 'base locale inutilisable');
  });
}

async function testSon(parent) {
  const c = carte(parent, 'son', '4. Son préenregistré', 'Joue un fichier audio stocké dans l\'application (deux notes). Vérifiez le volume.');
  c.bouton('Jouer le son', async () => {
    await jouer(SON_TEST);
    c.note('Lecture terminée sans erreur.');
  }, true);
  c.verdictManuel('Avez-vous entendu les deux notes ?');
}

async function testVoix(parent) {
  const c = carte(parent, 'voix', '5. Voix du téléphone', 'Fait lire une phrase anglaise par la voix du système, sans réseau.');
  const liste = document.createElement('select');
  let voix = [];
  const charger = () => {
    if (!('speechSynthesis' in window)) return;
    voix = speechSynthesis.getVoices().filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
    liste.innerHTML = '';
    voix.forEach((v, i) => {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = `${v.name} (${v.lang})${v.localService ? '' : ' — réseau'}`;
      if (v.lang === 'en-US' && !liste.querySelector('[selected]')) o.selected = true;
      liste.append(o);
    });
  };
  if (!('speechSynthesis' in window)) {
    c.note('Voix du système : non disponible.');
    c.verdictAuto(false, 'synthèse vocale absente');
    return;
  }
  charger();
  speechSynthesis.addEventListener('voiceschanged', charger);
  c.actions.append(liste);

  const parler = (vitesse) => async () => {
    if (!voix.length) charger();
    c.effacer();
    c.note(`Voix anglaises trouvées : ${voix.length}`);
    c.note('Liste : ' + voix.map((v) => `${v.name} [${v.lang}]`).join(', '));
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(PHRASE);
    const choisie = voix[Number(liste.value)];
    if (choisie) {
      u.voice = choisie;
      u.lang = choisie.lang;
    } else {
      u.lang = 'en-US';
    }
    u.rate = vitesse;
    await new Promise((resolve, reject) => {
      u.onend = resolve;
      u.onerror = (e) => reject(new Error('synthèse : ' + (e.error || 'erreur')));
      speechSynthesis.speak(u);
    });
    c.note(`Phrase lue avec « ${choisie ? choisie.name : 'voix par défaut'} », vitesse ${vitesse}.`);
  };
  c.bouton('Lire (normal)', parler(1), true);
  c.bouton('Lire (lent)', parler(0.7));
  c.verdictManuel('Voix claire et compréhensible ?');
}

async function testMicro(parent) {
  const c = carte(
    parent,
    'micro',
    '6. Micro',
    'Enregistre 5 secondes puis vous fait réécouter. Autorisez le micro si le téléphone le demande, puis parlez.'
  );
  const ecoute = document.createElement('audio');
  ecoute.controls = true;
  ecoute.hidden = true;
  c.bouton('Enregistrer 5 s', async () => {
    c.effacer();
    c.note('Enregistrement en cours… parlez.');
    const blob = await enregistrer(5000);
    c.note(`Enregistré : ${(blob.size / 1000).toFixed(1)} ko, format ${blob.type || 'inconnu'}`);
    if (!blob.size) throw new Error('enregistrement vide');
    ecoute.src = URL.createObjectURL(blob);
    ecoute.hidden = false;
    await ecrire('kv', 'dernierEnregistrement', blob);
    c.note('Copie sauvegardée dans la base locale.');
    await ecoute.play().catch(() => c.note('Lecture automatique refusée : utilisez le bouton lecture ci-dessous.'));
  }, true);
  c.bouton('Relire la copie sauvegardée', async () => {
    const blob = await lire('kv', 'dernierEnregistrement');
    if (!blob) {
      c.note('Aucune copie sauvegardée.');
      return;
    }
    c.note(`Copie relue depuis la base : ${(blob.size / 1000).toFixed(1)} ko`);
    ecoute.src = URL.createObjectURL(blob);
    ecoute.hidden = false;
    await ecoute.play();
  });
  c.actions.append(ecoute);
  c.verdictManuel('Votre voix est-elle nette à la réécoute ?');
}

async function testEcho(parent) {
  const c = carte(
    parent,
    'echo',
    '7. Écoute puis répétition',
    'L\'enchaînement d\'une leçon : le modèle joue, vous répétez pendant 4 secondes, puis vous vous réécoutez. Un seul appui.'
  );
  c.bouton('Lancer l\'enchaînement', async () => {
    c.effacer();
    c.note('1/3 Modèle…');
    await jouer(SON_TEST);
    c.note('2/3 À vous : parlez (4 s)…');
    const blob = await enregistrer(4000);
    c.note(`Enregistré : ${(blob.size / 1000).toFixed(1)} ko`);
    c.note('3/3 Réécoute…');
    try {
      await jouer(URL.createObjectURL(blob));
      c.note('Réécoute automatique : réussie.');
    } catch (e) {
      c.note('Réécoute automatique : REFUSÉE (' + e.message + ').');
    }
    c.note('4/4 Modèle une seconde fois (son après micro)…');
    await jouer(SON_TEST);
    c.note('Enchaînement terminé.');
  }, true);
  c.verdictManuel('Tout s\'est enchaîné sans appui et sans grésillement ?');
}

async function testReconnaissance(parent) {
  const c = carte(
    parent,
    'reco',
    '8. Reconnaissance vocale du navigateur',
    'Test d\'information : cette fonction ne sera pas utilisée si elle échoue. Appuyez puis dites une phrase en anglais.'
  );
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    c.note('Reconnaissance vocale : absente de ce navigateur.');
    c.verdictAuto(false, 'absente');
    return;
  }
  c.bouton('Écouter 10 s', async () => {
    c.effacer();
    c.note(`Réseau : ${navigator.onLine ? 'en ligne' : 'hors ligne'}`);
    const r = new SR();
    r.lang = 'en-US';
    r.interimResults = true;
    let texte = '';
    let erreur = '';
    const fini = new Promise((resolve) => {
      r.onend = resolve;
    });
    r.onstart = () => c.note('Écoute démarrée… parlez.');
    r.onresult = (e) => {
      texte = Array.from(e.results).map((x) => x[0].transcript).join(' ');
    };
    r.onerror = (e) => {
      erreur = e.error || 'erreur inconnue';
    };
    r.start();
    const minuterie = setTimeout(() => r.stop(), 10000);
    await fini;
    clearTimeout(minuterie);
    if (erreur) c.note('Erreur : ' + erreur);
    c.note('Texte reconnu : ' + (texte ? '« ' + texte + ' »' : 'aucun'));
    c.verdictAuto(!!texte, texte ? 'un texte a été reconnu' : 'aucun texte reconnu');
  }, true);
}

async function testSauvegarde(parent) {
  const c = carte(
    parent,
    'sauvegarde',
    '9. Sauvegarde en fichier',
    'Exporte un petit fichier, puis réimportez-le. Essayez les deux méthodes d\'export : on gardera celle qui marche.'
  );
  const fabriquer = () => {
    const donnees = { schema: 1, type: 'essai-sauvegarde', date: new Date().toISOString(), version: self.APP_VERSION };
    return new File([JSON.stringify(donnees, null, 2)], 'english-coach-essai.json', { type: 'application/json' });
  };
  c.bouton('Exporter (téléchargement)', async () => {
    const url = URL.createObjectURL(fabriquer());
    const a = document.createElement('a');
    a.href = url;
    a.download = 'english-coach-essai.json';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    c.note('Export par téléchargement : lancé.');
  }, true);
  c.bouton('Exporter (partage)', async () => {
    const fichier = fabriquer();
    if (!navigator.canShare || !navigator.canShare({ files: [fichier] })) {
      c.note('Export par partage : non disponible.');
      return;
    }
    await navigator.share({ files: [fichier], title: 'Sauvegarde English Coach' });
    c.note('Export par partage : terminé.');
  });
  const choix = document.createElement('input');
  choix.type = 'file';
  choix.accept = '.json,application/json';
  choix.addEventListener('change', async () => {
    const f = choix.files && choix.files[0];
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      c.note(`Import réussi : fichier du ${new Date(d.date).toLocaleString('fr-FR')}, type « ${d.type} ».`);
    } catch (e) {
      c.note('Import : fichier illisible (' + e.message + ').');
    }
    choix.value = '';
  });
  c.actions.append(choix);
  c.verdictManuel('Export puis import réussis ?');
}

function zoneRapport(parent) {
  const sec = document.createElement('section');
  sec.className = 'carte';
  sec.innerHTML = '<h2>Rapport</h2><p class="aide">Une fois les tests faits, copiez ce rapport et envoyez-le à Claude.</p><div class="actions"></div>';
  const zone = document.createElement('textarea');
  zone.readOnly = true;
  const construire = () => {
    const lignes = ['RAPPORT BANC D\'ESSAI — ' + horodatage(), ''];
    for (const e of rapport.values()) {
      lignes.push(`## ${e.titre} : ${e.verdict}`);
      e.lignes.forEach((l) => lignes.push('  ' + l));
      lignes.push('');
    }
    return lignes.join('\n');
  };
  const b = document.createElement('button');
  b.className = 'principal';
  b.textContent = 'Préparer et copier le rapport';
  b.addEventListener('click', async () => {
    zone.value = construire();
    try {
      await navigator.clipboard.writeText(zone.value);
      b.textContent = 'Rapport copié ✓';
    } catch (e) {
      // Copie automatique refusée : le texte reste affiché pour une copie à la main.
      zone.focus();
      zone.select();
      b.textContent = 'Copie refusée : copiez le texte ci-dessous';
    }
  });
  // Envoi par la feuille de partage : sur iPhone, le cadre ne se sélectionne pas à la main.
  const partager = document.createElement('button');
  partager.textContent = 'Envoyer le rapport (partage)';
  partager.addEventListener('click', async () => {
    zone.value = construire();
    if (!navigator.share) {
      partager.textContent = 'Partage non disponible';
      return;
    }
    try {
      await navigator.share({ title: 'Rapport banc d\'essai', text: zone.value });
    } catch (e) {
      /* partage annulé : rien à faire */
    }
  });
  sec.querySelector('.actions').append(b, partager);
  sec.append(zone);
  parent.append(sec);
}

// ---------- Écran ----------
export async function afficherBanc(el) {
  rapport = new Map();
  lecteur = new Audio();
  lecteur.preload = 'auto';

  const h = document.createElement('h1');
  h.textContent = 'Banc d\'essai iPhone';
  const p = document.createElement('p');
  p.className = 'aide';
  p.textContent = 'Faites les tests dans l\'ordre, depuis l\'icône de l\'écran d\'accueil. Répondez Oui ou Non quand c\'est demandé.';
  el.append(h, p);

  const tests = [testEnvironnement, testHorsLigne, testStockage, testSon, testVoix, testMicro, testEcho, testReconnaissance, testSauvegarde];
  for (const t of tests) {
    try {
      await t(el);
    } catch (e) {
      console.error(e);
    }
  }
  zoneRapport(el);
}
