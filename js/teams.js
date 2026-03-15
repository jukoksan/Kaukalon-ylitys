// ============================================
// Liiga-joukkuetiedot
// ============================================
const TEAMS = [
    { id: 'ilves',    name: 'Ilves',    abbr: 'ILV', city: 'Tampere',       primary: '#FFD700', secondary: '#1A1A1A', text: '#1A1A1A' },
    { id: 'assat',    name: 'Ässät',    abbr: 'ÄSS', city: 'Pori',          primary: '#1A1A1A', secondary: '#E8E8E8', text: '#E8E8E8' },
    { id: 'hifk',     name: 'HIFK',     abbr: 'IFK', city: 'Helsinki',      primary: '#CC0000', secondary: '#003366', text: '#FFFFFF' },
    { id: 'pelicans', name: 'Pelicans', abbr: 'PEL', city: 'Lahti',         primary: '#F47920', secondary: '#1A1A1A', text: '#1A1A1A' },
    { id: 'saipa',    name: 'SaiPa',    abbr: 'SPA', city: 'Lappeenranta',  primary: '#FFD700', secondary: '#1A1A1A', text: '#1A1A1A' },
    { id: 'karpat',   name: 'Kärpät',   abbr: 'KÄR', city: 'Oulu',         primary: '#FFD700', secondary: '#1A1A1A', text: '#1A1A1A' },
    { id: 'hpk',      name: 'HPK',      abbr: 'HPK', city: 'Hämeenlinna',   primary: '#F47920', secondary: '#1A1A1A', text: '#1A1A1A' },
    { id: 'lukko',    name: 'Lukko',    abbr: 'LUK', city: 'Rauma',         primary: '#C5960C', secondary: '#1A1A1A', text: '#1A1A1A' },
    { id: 'tps',      name: 'TPS',      abbr: 'TPS', city: 'Turku',         primary: '#2A2A2A', secondary: '#E8E8E8', text: '#E8E8E8' },
    { id: 'tappara',  name: 'Tappara',  abbr: 'TAP', city: 'Tampere',       primary: '#003893', secondary: '#FFD700', text: '#FFD700' },
    { id: 'jyp',      name: 'JYP',      abbr: 'JYP', city: 'Jyväskylä',    primary: '#CC0000', secondary: '#E8E8E8', text: '#E8E8E8' },
    { id: 'kalpa',    name: 'KalPa',    abbr: 'KLP', city: 'Kuopio',        primary: '#FFD700', secondary: '#1A1A1A', text: '#1A1A1A' },
    { id: 'sport',    name: 'Sport',    abbr: 'SPO', city: 'Vaasa',         primary: '#F47920', secondary: '#1A1A1A', text: '#1A1A1A' },
    { id: 'jukurit',  name: 'Jukurit',  abbr: 'JUK', city: 'Mikkeli',      primary: '#CC0000', secondary: '#1A1A1A', text: '#E8E8E8' },
    { id: 'jokerit',  name: 'Jokerit',  abbr: 'JOK', city: 'Helsinki',     primary: '#CC0000', secondary: '#FFD700', text: '#FFD700' },
];
