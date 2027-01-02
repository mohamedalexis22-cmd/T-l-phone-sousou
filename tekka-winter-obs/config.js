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
  // réseaux qui défilent dans le bandeau du bas (type : instagram, tiktok, twitch ou site)
  reseaux: [
    { type: 'instagram', nom: 'Instagram', compte: '@tekka_academie' },
    { type: 'tiktok', nom: 'TikTok', compte: '@tekka_academie' },
    { type: 'twitch', nom: 'Twitch', compte: 'twitch.tv/teekkaa_' },
    { type: 'site', nom: 'Site', compte: 'tekkaoff.fr' },
  ],

  // ---------- lives de tous les jours (scènes live-cam, live-jeu, pause, fin)
  horaire: 'EN LIVE TOUS LES SOIRS À PARTIR DE 21H',
  // titres prêts à l'emploi pour le thème du live (touche T dans OBS > Interagir)
titres: [
    'Découverte équipe',
    'React match Tekka Académie',
    'Tirage au sort de la Tekka Winter',
    'Présentation du format',
    'Tout est permis',
  ],
  // programme de la semaine : le thème s'affiche tout seul selon le jour (0 = dimanche ... 6 = samedi)
  // un thème choisi à la main avec la touche T remplace celui du jour, jusqu'au lendemain
  programme: {
    1: '',
    2: 'Découverte équipe',
    3: 'React match Tekka Académie',
    4: 'Découverte équipe',
    5: '',
    6: 'Tirage au sort de la Tekka Winter + présentation du format',
    0: 'Tout est permis',
  },
  // messages qui défilent en bas de l'écran (un toutes les 8 secondes)
  messages: [
    'EN LIVE TOUS LES SOIRS À PARTIR DE 21H',
    'TEKKA WINTER · TOURNOI DE FUTSAL · ROMILLY VS TROYES',
    'INSCRIS TON ÉQUIPE SUR TEKKAOFF.FR',
    '1 MAILLOT = 1 LANCER GAGNANT · TEKKAOFF.FR',
    'GRANDE FINALE LE 10 JANVIER À ROMILLY · 1000 €',
    'INSTA & TIKTOK : @TEKKA_ACADEMIE',
    'FOLLOW LA CHAÎNE : TWITCH.TV/TEEKKAA_',
  ],
  // compte à rebours affiché en haut à droite (J-11 ROMILLY...)
  calendrier: [
    { nom: 'ROMILLY', date: '2026-12-26' },
    { nom: 'TROYES', date: '2027-01-02' },
    { nom: 'GRANDE FINALE', date: '2027-01-10' },
  ],
  matchsParEquipe: 4,          // chaque équipe joue 4 matchs en poule unique
  horairesPoules: { debut: 14 * 60, match: 10, transition: 5 }, // minutes ; un seul terrain
  horairesFinales: { debut: 14 * 60, match: 20, periodes: 2, miTemps: 10, transition: 5, finalePeriodes: 2, finaleMiTemps: 15 }, // quarts et demies 2 × 10, finale locale 2 × 15
  dureeGrandeFinale: { periodes: 2, miTemps: 20 }, // grande finale du 10 janvier
  futsal: {
    jeu: [
      { titre: '5 contre 5', texte: '4 joueurs de champ et 1 gardien par équipe. Pas de hors-jeu.' },
      { titre: 'Changements illimités', texte: 'Remplacements à tout moment. Le joueur sort entièrement avant que son remplaçant entre.' },
      { titre: 'Touches & remises en jeu', texte: 'Touche au pied, ballon sur la ligne : à jouer rapidement, sans délai fixe. Corners, coups francs et sorties de but : 4 secondes.' },
      { titre: 'Gardien', texte: 'Sortie de but à la main. Les passes en retrait et les retours au gardien sont autorisés. 4 secondes pour jouer dans sa moitié.' },
    ],
    tacle: { titre: 'Tacle glissé interdit', texte: 'Règle Tekka : interdit aux joueurs de champ. Seul le gardien peut tacler dans sa propre surface.' },
    fautes: [
      { titre: 'Penalty classique · 6 m', texte: 'Faute passible d’un coup franc direct dans la surface = penalty à 6 mètres.' },
      { titre: 'Carton jaune', texte: 'Avertissement. Deux jaunes dans le même match entraînent l’exclusion, comme un rouge direct.' },
      { titre: 'Carton rouge', texte: 'Exclusion pour le match en cours uniquement. Aucune suspension automatique au match suivant. Toute sanction supplémentaire relève du comité exécutif.' },
      { titre: 'Retour à 5 joueurs', texte: 'L’équipe joue à 4 pendant 2 minutes ou jusqu’à un but encaissé avant ce délai. Un remplaçant entre ; le joueur exclu ne revient pas.' },
    ],
    egalite: { titre: 'En cas d’égalité', poules: 'Match nul autorisé : 1 point par équipe.', finale: 'Penalty MLS : 3 tentatives par équipe, puis mort subite si l’égalité persiste.' },
    chrono: { titre: 'Chrono en temps courant', texte: 'Le chrono continue de tourner lors des arrêts ordinaires. Arrêt uniquement sur penalty, blessure ou décision de l’arbitre.' },
  },
  qualifies: 8,                // les 8 premiers vont en quarts
  dureeAffiche: 60,            // secondes par équipe dans la scène "affiches"

  // Les deux écrans du règlement dans explication.html
  reglement: {
    equipement: [
      { titre: 'Chaussures de salle', statut: 'OBLIGATOIRE', texte: 'Chaussures propres. Aucune semelle en gomme noire.' },
      { titre: 'Protège-tibias', statut: 'FACULTATIF', texte: 'Si un joueur choisit de ne pas en porter, il assume ce choix et le risque de blessure.' },
      { titre: 'Maillots', statut: 'OBLIGATOIRE', texte: 'Les maillots du tournoi seront remis aux joueurs le jour même.' },
      { titre: 'Shorts', statut: 'PERSONNELS', texte: 'Aucun short fourni. Chaque joueur joue avec son propre short.' },
    ],
    vestiaires: {
      titre: 'Vestiaires',
      texte: 'Accès réservé aux joueurs, uniquement à l’heure attribuée.',
      carte: 'Carte joueur obligatoire pour être identifié. Sans carte, pas d’accès.'
    },
    salle: [
      { titre: 'Buvette & propreté', texte: 'Nourriture extérieure, sodas et jus venant de l’extérieur interdits. Buvette sur place pour faciliter le travail du staff et le nettoyage.' },
      { titre: 'Cigarettes & puffs', texte: 'Cigarettes, puffs et autres dispositifs de vapotage interdits à l’intérieur de la salle.' },
      { titre: 'Capitaine', texte: 'Chaque capitaine est responsable de son équipe et du matériel mis à disposition.' },
      { titre: 'Respect', texte: 'Aucune insulte, sur le terrain comme en tribunes. Sanctions possibles, aggravées en cas de récidive.' },
    ],
    retard: { titre: 'Retards', texte: 'Plus de 15 minutes de retard sans avoir prévenu au moins 1 heure à l’avance.', points: -2 },
    bareme: [
      { resultat: 'Victoire', points: 3 },
      { resultat: 'Match nul', points: 1 },
      { resultat: 'Défaite', points: 0 },
    ],
  },

  villes: {
    romilly: {
      nom: 'ROMILLY',
      couleur: '#e3263c',
      poule: 'sam. 26 déc.',
      finale: 'dim. 27 déc.',
      // Phase finale du dimanche : affiches des quarts (noms exacts des équipes ci-dessous) et horaires.
      // Demie 1 = vainqueurs Q1 / Q2, demie 2 = vainqueurs Q3 / Q4. Sans cette partie, les quarts suivent le classement (1-8, 4-5, 2-7, 3-6).
      phaseFinale: {
        quarts: [
          { a: 'Panama', b: 'Portugal', heure: '14h00' },
          { a: 'Mexique', b: 'Brésil', heure: '14h30' },
          { a: 'RD Congo', b: 'Chine', heure: '15h00' },
          { a: 'Norvège', b: 'Tekka 2', heure: '15h30' },
        ],
        demies: ['16h15', '16h45'],
        finale: '17h30',
      },
      // Équipes confirmées pour Romilly (11).
      equipes: [
        { nom: "Panama", code: 'pa', abbr: 'PAN', logo: 'assets/crests/pa.webp' },
        { nom: "Nigeria", code: 'ng', abbr: 'NGA', logo: 'assets/crests/ng.webp' },
        { nom: "Norvège", code: 'no', abbr: 'NOR', logo: 'assets/crests/no.webp' },
        { nom: "Chine", code: 'cn', abbr: 'CHN', logo: 'assets/crests/cn.webp' },
        { nom: "Mexique", code: 'mx', abbr: 'MEX', logo: 'assets/crests/mx.webp' },
        { nom: "Brésil", code: 'br', abbr: 'BRA', logo: 'assets/crests/br.webp' },
        { nom: "RD Congo", code: 'cd', abbr: 'RDC', logo: 'assets/crests/cd.webp' },
        { nom: "Japon", code: 'jp', abbr: 'JPN', logo: 'assets/crests/jp.webp' },
        { nom: "Portugal", code: 'pt', abbr: 'POR', logo: 'assets/crests/pt.webp' },
        { nom: "Tekka 1", code: 'tk', abbr: 'TK1', logo: 'assets/crests/tk.webp' },
        { nom: "Tekka 2", code: 'tk', abbr: 'TK2', logo: 'assets/crests/tk.webp' },
      ],
    },
    troyes: {
      nom: 'TROYES',
      couleur: '#66c9ff',
      poule: 'sam. 2 janv.',
      finale: 'dim. 3 janv.',
      // Matchs de poule officiels (dans l'ordre du jour). Ils remplacent le tirage au sort pour cette ville.
      // planning officiel du samedi 2 janvier (ordre et heures)
      matchs: [
        ['Portugal', 'France', '12h30'],
        ['Brésil', 'Algérie', '12h45'],
        ['Corée du Sud', 'Portugal', '13h00'],
        ['Algérie', 'France', '13h15'],
        ['Brésil', 'Portugal', '13h30'],
        ['Corée du Sud', 'France', '13h45'],
        ['Algérie', 'Canada', '14h00'],
        ['Portugal', 'Tekka', '14h15'],
        ['Brésil', 'France', '14h30'],
        ['Canada', 'Corée du Sud', '14h45'],
        ['Algérie', 'Tekka', '15h00'],
        ['Brésil', 'Suède', '15h15'],
        ['Chine', 'Corée du Sud', '15h30'],
        ['Norvège', 'Canada', '15h45'],
        ['Maroc', 'Tekka', '16h00'],
        ['Chine', 'Suède', '16h15'],
        ['Panama', 'Canada', '16h30'],
        ['Norvège', 'Tekka', '16h45'],
        ['Chine', 'Maroc', '17h00'],
        ['Panama', 'Suède', '17h15'],
        ['Norvège', 'Maroc', '17h30'],
        ['Panama', 'Chine', '17h45'],
        ['Norvège', 'Suède', '18h00'],
        ['Panama', 'Maroc', '18h15'],
      ],
      // Équipes confirmées pour Troyes (12).
      equipes: [
        { nom: "Panama", code: 'pa', abbr: 'PAN', logo: 'assets/crests/pa.webp' },
        { nom: "Norvège", code: 'no', abbr: 'NOR', logo: 'assets/crests/no.webp' },
        { nom: "Chine", code: 'cn', abbr: 'CHN', logo: 'assets/crests/cn.webp' },
        { nom: "Brésil", code: 'br', abbr: 'BRA', logo: 'assets/crests/br.webp' },
        { nom: "Maroc", code: 'ma', abbr: 'MAR', logo: 'assets/crests/ma.webp' },
        { nom: "Algérie", code: 'dz', abbr: 'ALG', logo: 'assets/crests/dz.webp' },
        { nom: "Canada", code: 'ca', abbr: 'CAN', logo: 'assets/crests/ca.webp' },
        { nom: "Suède", code: 'se', abbr: 'SUE', logo: 'assets/crests/se.webp' },
        { nom: "Corée du Sud", code: 'kr', abbr: 'COR', logo: 'assets/crests/kr.webp' },
        { nom: "Portugal", code: 'pt', abbr: 'POR', logo: 'assets/crests/pt.webp' },
        { nom: "France", code: 'fr', abbr: 'FRA', logo: 'assets/crests/fr.webp' },
        { nom: "Tekka", code: 'tk', abbr: 'TEK', logo: 'assets/crests/tk.webp' },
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
