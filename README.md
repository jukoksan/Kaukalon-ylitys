# 🏒 Kaukalon Ylitys

Selainpohjainen jääkiekkopeli, jossa valitsemasi Liiga-joukkueen logo ylittää kaukalon väistellen ylhäältä tulevia vastustajien logoja! Peli on tarkoitettu lapsille ja sitä pelataan puhelimella pystyasennossa.

## 🎮 Pelaaminen

1. Paina **PELAA** päävalikossa
2. **Valitse joukkueesi** – napauta haluamasi joukkueen logoa
3. Paina **PELAA ▶** aloittaaksesi
4. **Ylitä kaukalo** liikkumalla nuolipainikkeilla alhaalta ylös "MAALI!"-alueelle
5. **Väistä vastustajia** – ylhäältä tulee muiden joukkueiden logoja!
6. Kentän läpäistyäsi seuraava kenttä on vaikeampi

### Ohjaus

| Alusta | Ohjaus |
|--------|--------|
| 📱 Mobiili | Ruudun alareunassa olevat nuolipainikkeet |
| 💻 Tietokone | Nuolinäppäimet tai WASD |

### Pelisäännöt

- Sinulla on **3 elämää** (❤️)
- Törmääminen vastustajan logoon vie yhden elämän
- Törmäyksen jälkeen saat hetken **suoja-ajan** (pelaaja vilkkuu)
- Jokainen kenttä antaa **pisteitä** (kenttä × 100)
- **Ennätys** tallentuu automaattisesti selaimeesi

## 📊 Kenttäjärjestelmä

| Kenttä | Vaikeustaso |
|--------|-------------|
| 1–3 | Helppo – hitaat esteet, harva ilmestymistahti |
| 4–6 | Keskivaikea – nopeammat esteet |
| 7–9 | Vaikea – tiheä ilmestymistahti |
| 10+ | Erittäin vaikea – tarvitset hyvät refleksit! |

## 🚀 Asentaminen ja käynnistäminen

### Paikallinen käynnistys

1. Kloonaa repositorio:
   ```bash
   git clone https://github.com/<käyttäjänimi>/ilveksen-kaukalon-ylitys.git
   ```
2. Avaa `index.html` selaimessa (esim. tuplaklikkaa tiedostoa)

> **Vinkki:** Peli toimii suoraan avaamalla `index.html` – palvelinta ei tarvita!

### GitHub Pages -julkaisu

1. Luo uusi repository GitHubissa
2. Pushaa koodi repositorioon
3. Mene repositorion **Settings** → **Pages**
4. Valitse Source: **Deploy from a branch**
5. Valitse Branch: **main**, kansio: **/ (root)**
6. Paina **Save**
7. Peli on pian saatavilla: `https://<käyttäjänimi>.github.io/ilveksen-kaukalon-ylitys/`

## 🛠️ Teknologiat

- **HTML5 Canvas** – pelin piirto
- **Vanilla JavaScript (ES5+)** – pelilogiikka
- **CSS3** – responsiivinen asettelu
- **Web Audio API** – ääniefektit
- **localStorage** – ennätyksen tallennus

## 📁 Tiedostorakenne

```
├── index.html          # Pääsivu
├── css/
│   └── style.css       # Tyylit (fullscreen canvas)
├── js/
│   └── game.js         # Koko pelilogiikka (sisältää joukkuetiedot)
├── logos/              # Joukkueiden logot (PNG)
├── README.md           # Tämä tiedosto
└── .gitignore          # Git-asetukset
```

## 🏒 Joukkueet

Pelissä on 15 joukkuetta:

| Joukkue | Kaupunki | Joukkue | Kaupunki |
|---------|----------|---------|----------|
| Ilves | Tampere | Lukko | Rauma |
| Ässät | Pori | TPS | Turku |
| HIFK | Helsinki | Tappara | Tampere |
| Pelicans | Lahti | JYP | Jyväskylä |
| SaiPa | Lappeenranta | KalPa | Kuopio |
| Kärpät | Oulu | Sport | Vaasa |
| HPK | Hämeenlinna | Jukurit | Mikkeli |
| Jokerit | Helsinki | | |

## 📋 Lisenssi

MIT License – vapaa käyttö, muokkaus ja jakelu.
