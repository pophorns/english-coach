// Écran « Voix » : écouter les voix anglaises du téléphone et en choisir une.
import { listerVoix, voixActuelle, choisir, essayer } from './voix.js';

const PHRASE = 'I\'ll look into it and get back to you as soon as possible.';
const ACCENTS = { 'en-us': 'américain', 'en-gb': 'britannique', 'en-au': 'australien', 'en-ie': 'irlandais', 'en-in': 'indien', 'en-za': 'sud-africain', 'en-ca': 'canadien', 'en-nz': 'néo-zélandais' };

function el(balise, classe, texte) {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

function bouton(texte, classe, action) {
  const b = el('button', classe, texte);
  b.addEventListener('click', action);
  return b;
}

export async function afficherVoix(vue) {
  async function dessiner() {
    const { voix: actuelle, choisie } = await voixActuelle();
    const voix = listerVoix(); // lue après l'attente : la liste arrive parfois avec un léger retard
    vue.innerHTML = '';
    const c = el('section', 'carte');
    c.append(el('h1', '', 'Voix'));
    c.append(el('p', 'aide', 'Touchez « Écouter » pour comparer, puis « Choisir ». L\'accent américain est la référence de l\'application.'));
    c.append(el('p', '', 'Voix utilisée : ' + (actuelle ? actuelle.name : 'celle du téléphone par défaut') + (choisie ? '' : ' (choix automatique)')));
    if (!voix.length) c.append(el('p', 'aide', 'Aucune voix anglaise trouvée sur cet appareil.'));

    // Même voix = même identifiant, ou même prénom et même accent (cas d'un doublon retiré de la liste).
    const prenom = (x) => x.name.split(/[ (]/)[0] + '|' + x.lang.replace('_', '-').toLowerCase();
    const estActuelle = (v) => !!actuelle && (v.voiceURI === actuelle.voiceURI || (!/^(Microsoft|Google) /.test(v.name) && prenom(v) === prenom(actuelle)));
    for (const v of voix) {
      const code = v.lang.replace('_', '-').toLowerCase();
      const ligne = el('div', 'voix-ligne');
      const texte = el('div', 'voix-nom');
      texte.append(el('div', 'theme-titre', v.name + (estActuelle(v) ? ' ✓' : '')), el('div', 'aide', 'Accent ' + (ACCENTS[code] || v.lang)));
      const actions = el('div', 'actions');
      actions.append(
        bouton('Écouter', 'petit', () => essayer(v, PHRASE)),
        bouton('Choisir', 'petit', async () => {
          await choisir(v);
          await dessiner();
          essayer(v, PHRASE);
        })
      );
      ligne.append(texte, actions);
      c.append(ligne);
    }
    if (choisie) c.append(bouton('Revenir au choix automatique', 'large', async () => { await choisir(null); await dessiner(); }));
    vue.append(c);

    const aide = el('section', 'carte');
    aide.append(
      el('h2', '', 'Obtenir de meilleures voix'),
      el('p', 'aide', 'Sur l\'iPhone : Réglages › Accessibilité › Contenu énoncé › Voix › Anglais. Choisissez une voix et téléchargez sa version « Améliorée » ou « Premium ». Revenez ensuite sur cet écran.'),
      el('p', 'aide', 'Il est possible que l\'application ne voie pas toutes les voix téléchargées : cela dépend de l\'iPhone.')
    );
    const retour = el('a', 'bouton large', 'Retour à l\'accueil');
    retour.href = '#/';
    aide.append(retour);
    vue.append(aide);
  }

  // Sur certains appareils la liste des voix arrive un peu après l'ouverture de l'écran :
  // on redessine quand elle change, et une fois encore après une seconde.
  if ('speechSynthesis' in window) {
    const rafraichir = () => { if (location.hash === '#/voix') dessiner(); else speechSynthesis.removeEventListener('voiceschanged', rafraichir); };
    speechSynthesis.addEventListener('voiceschanged', rafraichir);
    setTimeout(() => { if (location.hash === '#/voix' && !vue.querySelector('.voix-ligne')) dessiner(); }, 1000);
  }
  await dessiner();
}
