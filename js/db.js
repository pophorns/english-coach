// Petite couche au-dessus d'IndexedDB (la base de données locale du navigateur).
//
// Magasins :
//   kv      : réglages et petites valeurs (clé → valeur)
//   cartes  : une fiche par carte de révision (clé = id de la carte)
//   journal : une ligne par réponse donnée (numéro automatique)
//
// Pour ajouter un magasin : augmenter VERSION_BASE et compléter « miseANiveau ».

const NOM_BASE = 'coach';
const VERSION_BASE = 2;

let promesseBase = null;

function miseANiveau(base) {
  if (!base.objectStoreNames.contains('kv')) base.createObjectStore('kv');
  if (!base.objectStoreNames.contains('cartes')) base.createObjectStore('cartes', { keyPath: 'id' });
  if (!base.objectStoreNames.contains('journal')) base.createObjectStore('journal', { autoIncrement: true });
}

function ouvrir() {
  if (!promesseBase) {
    promesseBase = new Promise((resolve, reject) => {
      const req = indexedDB.open(NOM_BASE, VERSION_BASE);
      req.onupgradeneeded = () => miseANiveau(req.result);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return promesseBase;
}

function transaction(magasin, mode, action) {
  return ouvrir().then(
    (base) =>
      new Promise((resolve, reject) => {
        const tx = base.transaction(magasin, mode);
        const req = action(tx.objectStore(magasin));
        tx.oncomplete = () => resolve(req ? req.result : undefined);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      })
  );
}

// --- Magasin clé → valeur (kv) ---
export function lire(magasin, cle) {
  return transaction(magasin, 'readonly', (m) => m.get(cle));
}

export function ecrire(magasin, cle, valeur) {
  return transaction(magasin, 'readwrite', (m) => m.put(valeur, cle));
}

export function supprimer(magasin, cle) {
  return transaction(magasin, 'readwrite', (m) => m.delete(cle));
}

// --- Magasins de fiches (cartes, journal) ---
// Enregistre une ou plusieurs fiches en une seule opération.
export function poser(magasin, fiches) {
  const liste = Array.isArray(fiches) ? fiches : [fiches];
  return transaction(magasin, 'readwrite', (m) => {
    liste.forEach((f) => m.put(f));
    return null;
  });
}

// Renvoie toutes les fiches d'un magasin.
export function tout(magasin) {
  return transaction(magasin, 'readonly', (m) => m.getAll());
}
