// ============================================
// Liiga-joukkuetiedot
// Logotyypit: 'circle', 'shield', 'diamond', 'spade'
// ============================================
const TEAMS = [
    { id: 'ilves',    name: 'Ilves',    abbr: 'ILV', city: 'Tampere',       primary: '#FFD700', secondary: '#1A1A1A', text: '#1A1A1A', logo: 'diamond', logoFile: 'Ilves.png' },
    { id: 'assat',    name: 'Ässät',    abbr: 'ÄSS', city: 'Pori',          primary: '#1A1A1A', secondary: '#E8E8E8', text: '#E8E8E8', logo: 'spade',   logoFile: 'Ässät.png' },
    { id: 'hifk',     name: 'HIFK',     abbr: 'IFK', city: 'Helsinki',      primary: '#FFFFFF', secondary: '#003366', text: '#003366', logo: 'shield',  logoFile: 'IFK.png' },
    { id: 'pelicans', name: 'Pelicans', abbr: 'PEL', city: 'Lahti',         primary: '#F47920', secondary: '#1A1A1A', text: '#FFFFFF', logo: 'circle',  logoFile: 'Pelicans.png' },
    { id: 'saipa',    name: 'SaiPa',    abbr: 'SPA', city: 'Lappeenranta',  primary: '#FFD700', secondary: '#1A1A1A', text: '#1A1A1A', logo: 'diamond', logoFile: 'Saipa.png' },
    { id: 'karpat',   name: 'Kärpät',   abbr: 'KÄR', city: 'Oulu',         primary: '#FFD700', secondary: '#1A1A1A', text: '#1A1A1A', logo: 'circle',  logoFile: 'Kärpät.png' },
    { id: 'hpk',      name: 'HPK',      abbr: 'HPK', city: 'Hämeenlinna',   primary: '#F47920', secondary: '#1A1A1A', text: '#FFFFFF', logo: 'circle',  logoFile: 'HPK.png' },
    { id: 'lukko',    name: 'Lukko',    abbr: 'LUK', city: 'Rauma',         primary: '#C5960C', secondary: '#1A1A1A', text: '#1A1A1A', logo: 'shield',  logoFile: 'Lukko.png' },
    { id: 'tps',      name: 'TPS',      abbr: 'TPS', city: 'Turku',         primary: '#2A2A2A', secondary: '#E8E8E8', text: '#E8E8E8', logo: 'circle',  logoFile: 'TPS.png' },
    { id: 'tappara',  name: 'Tappara',  abbr: 'TAP', city: 'Tampere',       primary: '#003893', secondary: '#FFD700', text: '#FFD700', logo: 'shield',  logoFile: 'Tappara.png' },
    { id: 'jyp',      name: 'JYP',      abbr: 'JYP', city: 'Jyväskylä',    primary: '#CC0000', secondary: '#E8E8E8', text: '#E8E8E8', logo: 'circle',  logoFile: 'JYP.png' },
    { id: 'kalpa',    name: 'KalPa',    abbr: 'KLP', city: 'Kuopio',        primary: '#FFD700', secondary: '#1A1A1A', text: '#1A1A1A', logo: 'shield',  logoFile: 'Kalpa.png' },
    { id: 'sport',    name: 'Sport',    abbr: 'SPO', city: 'Vaasa',         primary: '#F47920', secondary: '#1A1A1A', text: '#FFFFFF', logo: 'diamond', logoFile: 'Sport.png' },
    { id: 'jukurit',  name: 'Jukurit',  abbr: 'JUK', city: 'Mikkeli',      primary: '#CC0000', secondary: '#1A1A1A', text: '#E8E8E8', logo: 'circle',  logoFile: 'Jukurit.png' },
    { id: 'jokerit',  name: 'Jokerit',  abbr: 'JOK', city: 'Helsinki',     primary: '#CC0000', secondary: '#FFD700', text: '#FFD700', logo: 'diamond', logoFile: 'Jokerit.png' },
];
