// =====================================================================
//  TEKKA WINTER — réglages du tournoi (à modifier ici, rien d'autre)
//  Après une modif : clic droit sur la source OBS > "Actualiser".
// =====================================================================
window.TEKKA = {
  nom: 'TEKKA WINTER',
  sousTitre: 'TOURNOI DE FUTSAL',
  twitch: 'twitch.tv/teekkaa_',
  site: 'TEKKAOFF.FR',
  insta: '@tekka_academie',
  matchsParEquipe: 4,          // chaque équipe joue 4 matchs en poule unique
  qualifies: 8,                // les 8 premiers vont en quarts
  dureeAffiche: 60,            // secondes par équipe dans la scène "affiches"

  villes: {
    romilly: {
      nom: 'ROMILLY',
      couleur: '#D9443A',
      poule: 'sam. 26 déc.',
      finale: 'dim. 27 déc.',
      // NOMS PROVISOIRES : remplace par les vraies équipes.
      // code = drapeau (code pays à 2 lettres, ou gb-eng, gb-sct...). Laisse '' si pas de drapeau.
      // abbr = les 3 lettres en gros (comme sur les affiches Insta). Si absent : 3 premières lettres du nom.
      // NOR et CHN (Romilly) viennent des affiches Insta. RDC : ville à confirmer.
      equipes: [
        { nom: 'Norvège', code: 'no', abbr: 'NOR' },
        { nom: 'Chine', code: 'cn', abbr: 'CHN' },
        { nom: 'RD Congo', code: 'cd', abbr: 'RDC' },
        { nom: 'Maroc', code: 'ma', abbr: 'MAR' },
        { nom: 'Japon', code: 'jp', abbr: 'JPN' },
        { nom: 'Sénégal', code: 'sn', abbr: 'SEN' },
        { nom: 'Algérie', code: 'dz', abbr: 'ALG' },
        { nom: 'Portugal', code: 'pt', abbr: 'POR' },
        { nom: 'Argentine', code: 'ar', abbr: 'ARG' },
      ],
    },
    troyes: {
      nom: 'TROYES',
      couleur: '#2F6BFF',
      poule: 'sam. 2 janv.',
      finale: 'dim. 3 janv.',
      // COR, BRA et NOR (Troyes) viennent des affiches Insta, le reste est provisoire.
      equipes: [
        { nom: 'Corée', code: 'kr', abbr: 'COR' },
        { nom: 'Brésil', code: 'br', abbr: 'BRA' },
        { nom: 'Norvège', code: 'no', abbr: 'NOR' },
        { nom: 'Allemagne', code: 'de', abbr: 'ALL' },
        { nom: 'Angleterre', code: 'gb-eng', abbr: 'ANG' },
        { nom: 'Belgique', code: 'be', abbr: 'BEL' },
        { nom: 'France', code: 'fr', abbr: 'FRA' },
        { nom: "Côte d'Ivoire", code: 'ci', abbr: 'CIV' },
        { nom: 'Cameroun', code: 'cm', abbr: 'CMR' },
        { nom: 'Tunisie', code: 'tn', abbr: 'TUN' },
        { nom: 'Mexique', code: 'mx', abbr: 'MEX' },
      ],
    },
  },

  grandeFinale: {
    date: '10 janvier',
    lieu: 'ROMILLY',
    dotation: 1000,
    leverDeRideau: 'Match pour la 3e place',
    programme: ['Entrée des joueurs', 'Speaker', 'DJ', 'Défis à la mi-temps', 'Remise du chèque'],
  },
};
