// Écran d'accueil : séance du jour et avancement par thème.
import { tout } from './db.js';
import { chargerContenu } from './contenu.js';
import { composerSeance, estMaitrisee } from './planif.js';
import { nouveauxDuJour } from './seance.js';
import { elementsAApprendre, lirePositionnement, lireEcartes } from './parcours.js';

function el(balise, classe, texte) {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

function lien(texte, classe, cible) {
  const a = el('a', classe, texte);
  a.href = cible;
  return a;
}

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

export async function afficherAccueil(vue) {
  const contenu = await chargerContenu();
  const cartes = await tout('cartes');
  const position = await lirePositionnement();
  const ecartes = await lireEcartes();
  const proposables = await elementsAApprendre(contenu);
  const rangDepart = position ? contenu.niveaux.indexOf(position.niveau) : 0;

  // --- Test de niveau ---
  const test = el('section', 'carte');
  if (!position) {
    test.append(el('h1', '', 'Commencez par le test de niveau'));
    test.append(el('p', 'aide', 'Cinq à dix minutes. Il évite de vous faire revoir ce que vous savez déjà : sans lui, les séances partent du tout début.'));
    test.append(lien('Faire le test de niveau', 'bouton principal large', '#/test'));
  } else {
    const jour = new Date(position.date).toLocaleDateString('fr-FR');
    test.append(el('h2', '', 'Niveau de départ : ' + position.niveau));
    test.append(el('p', 'aide', `D'après le test du ${jour}.`));
    test.append(lien('Refaire le test ›', 'lien-discret', '#/test'));
  }
  vue.append(test);

  const { revues, nouveaux } = composerSeance({
    cartes,
    elements: proposables,
    maintenant: Date.now(),
    nouveauxDejaFaits: await nouveauxDuJour(),
  });

  // --- Séance du jour ---
  const seance = el('section', 'carte');
  seance.append(el('h1', '', 'Séance du jour'));
  if (revues.length || nouveaux.length) {
    // Estimation : 15 s par révision, 60 s par nouveauté (découverte + première écoute).
    const minutes = Math.max(1, Math.round((revues.length * 15 + nouveaux.length * 60) / 60));
    seance.append(el('p', 'aide', `${pluriel(revues.length, 'révision')} · ${pluriel(nouveaux.length, 'nouveauté')} · environ ${minutes} min`));
    seance.append(lien('Commencer', 'bouton ' + (position ? 'principal ' : '') + 'large', '#/seance'));
  } else {
    seance.append(el('p', 'aide', 'Séance du jour terminée. Revenez demain pour vos révisions.'));
    const connus = new Set(cartes.map((c) => c.element));
    if (proposables.some((e) => !connus.has(e.id))) seance.append(lien('Apprendre 5 nouveautés de plus', 'bouton large', '#/seance-plus'));
  }
  vue.append(seance);

  // --- Avancement par thème ---
  const parElement = new Map();
  for (const c of cartes) if (c.type === 'ecoute') parElement.set(c.element, c);
  const themes = el('section', 'carte');
  themes.append(el('h2', '', 'Thèmes'), el('p', 'aide', 'Touchez un thème pour le travailler, quel que soit son niveau.'));
  for (const t of contenu.themes) {
    const horsParcours = contenu.niveaux.indexOf(t.niveau) < rangDepart;
    const vus = t.elements.filter((e) => parElement.has(e.id)).length;
    const connus = t.elements.filter((e) => ecartes.has(e.id)).length;
    const maitrises = t.elements.filter((e) => parElement.has(e.id) && estMaitrisee(parElement.get(e.id))).length;
    const ligne = el('a', 'theme');
    ligne.href = '#/theme/' + t.id;
    ligne.append(el('div', 'theme-titre', `${t.titre} (${t.niveau}) ›`));
    const detail = horsParcours && !vus
      ? 'Sous votre niveau de départ : absent de la séance du jour'
      : `${vus} / ${t.elements.length} découverts · ${pluriel(maitrises, 'maîtrisé')}` + (connus ? ` · ${pluriel(connus, 'déjà connu')}` : '');
    ligne.append(el('div', 'aide', detail));
    const barre = el('div', 'barre');
    const rempli = el('div', 'barre-rempli');
    rempli.style.width = Math.round((vus / t.elements.length) * 100) + '%';
    barre.append(rempli);
    ligne.append(barre);
    themes.append(ligne);
  }
  vue.append(themes);

  // --- Outils ---
  const outils = el('section', 'carte');
  outils.append(el('h2', '', 'Outils'), lien('Changer la voix ›', 'lien-discret', '#/voix'), el('br'), lien('Banc d\'essai iPhone ›', 'lien-discret', '#/banc'));
  vue.append(outils);
}
