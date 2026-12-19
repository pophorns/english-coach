// Petite couche au-dessus d'IndexedDB (la base de données locale du navigateur).
// Étape 1.0 : un seul magasin « kv » (clé → valeur) pour le banc d'essai.
// Les magasins du vrai modèle de données (cartes, journal…) arriveront à
// l'étape 1.1 en augmentant VERSION_BASE.

const NOM_BASE = 'coach';
const VERSION_BASE = 1;

let promesseBase = null;

function ouvrir() {
  if (!promesseBase) {
    promesseBase = new Promise((resolve, reject) => {
      const req = indexedDB.open(NOM_BASE, VERSION_BASE);
      req.onupgradeneeded = () => {
        const base = req.result;
        if (!base.objectStoreNames.contains('kv')) base.createObjectStore('kv');
      };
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
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      })
  );
}

export function lire(magasin, cle) {
  return transaction(magasin, 'readonly', (m) => m.get(cle));
}

export function ecrire(magasin, cle, valeur) {
  return transaction(magasin, 'readwrite', (m) => m.put(valeur, cle));
}

export function supprimer(magasin, cle) {
  return transaction(magasin, 'readwrite', (m) => m.delete(cle));
}
