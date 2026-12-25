// Drapeau + 2 couleurs par équipe (reconnues d'après le nom de l'équipe)
const STYLES = [
  ['bresil', '🇧🇷', '#FFDF00', '#009C3B'],
  ['chine', '🇨🇳', '#DE2910', '#FFDE00'],
  ['portugal', '🇵🇹', '#DA291C', '#046A38'],
  ['norvege', '🇳🇴', '#BA0C2F', '#00205B'],
  ['suede', '🇸🇪', '#006AA7', '#FECC00'],
  ['japon', '🇯🇵', '#BC002D', '#FFFFFF'],
  ['coree', '🇰🇷', '#CD2E3A', '#0047A0'],
  ['congo', '🇨🇩', '#007FFF', '#F7D618'],
  ['panama', '🇵🇦', '#DA121A', '#072357'],
  ['canada', '🇨🇦', '#D80621', '#FFFFFF'],
  ['france', '🇫🇷', '#0055A4', '#EF4135'],
  ['mexique', '🇲🇽', '#006847', '#CE1126'],
  ['nigeria', '🇳🇬', '#008751', '#FFFFFF'],
  ['maroc', '🇲🇦', '#C1272D', '#006233'],
  ['algerie', '🇩🇿', '#006233', '#D21034'],
  ['tunisie', '🇹🇳', '#E70013', '#FFFFFF'],
  ['senegal', '🇸🇳', '#00853F', '#FDEF42'],
  ['cote d', '🇨🇮', '#F77F00', '#009E60'],
  ['cameroun', '🇨🇲', '#007A5E', '#FCD116'],
  ['argentine', '🇦🇷', '#74ACDF', '#FFFFFF'],
  ['espagne', '🇪🇸', '#AA151B', '#F1BF00'],
  ['italie', '🇮🇹', '#009246', '#CE2B37'],
  ['allemagne', '🇩🇪', '#DD0000', '#FFCE00'],
  ['angleterre', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', '#CF142B', '#FFFFFF'],
  ['belgique', '🇧🇪', '#FDDA24', '#EF3340'],
  ['pays-bas', '🇳🇱', '#FF6600', '#21468B'],
  ['nouvelle-zelande', '🇳🇿', '#FFFFFF', '#000000'],
  ['usa', '🇺🇸', '#B22234', '#3C3B6E'],
  ['etats-unis', '🇺🇸', '#B22234', '#3C3B6E'],
  ['tekka', '❄️', '#C9A24A', '#7CC8FF'], // or Tekka + bleu neige
];
const DEFAULT = ['❄️', '#7CC8FF', '#FFFFFF'];

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function teamStyle(team) {
  const t = norm(team);
  const hit = STYLES.find(([k]) => t.includes(k));
  const [flag, c1, c2] = hit ? hit.slice(1) : DEFAULT;
  return { flag, colors: [c1, c2] };
}

// "Tekka Romilly / Suède" -> plusieurs équipes
export const splitTeams = (team) => String(team || '').split(' / ').map((t) => t.trim()).filter(Boolean);

// Style d'un joueur (couleurs de sa 1re équipe, drapeaux de toutes) + libellé avec drapeaux
export function playerTeam(team) {
  const list = splitTeams(team);
  if (!list.length) return { label: '—', flags: '', colors: DEFAULT.slice(1) };
  const styles = list.map(teamStyle);
  return {
    label: list.map((t, i) => `${styles[i].flag} ${t}`).join(' / '),
    flags: styles.map((s) => s.flag).join(''),
    colors: styles[0].colors,
  };
}
