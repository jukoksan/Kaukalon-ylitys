# Copilot Instructions – Kaukalon Ylitys

## Projektin yleiskuvaus

Tämä on **"Kaukalon Ylitys"** – selainpohjainen HTML5 Canvas -jääkiekkopeli lapsille. Pelaaja valitsee suomalaisen jääkiekkojoukkueen logon ja ylittää kaukalon alhaalta ylös väistellen ylhäältä tulevia vastustajien logoja. Peli muistuttaa "Frogger"/"Why did the chicken cross the road" -tyyppisiä pelejä.

## Tekninen arkkitehtuuri

### Teknologiat
- **Puhdas HTML5 + CSS3 + JavaScript (ES5+)** – ei frameworkeja, ei riippuvuuksia
- **HTML5 Canvas** – kaikki piirto tapahtuu yhdelle `<canvas>`-elementille
- **Web Audio API** – ääniefektit generoidaan ohjelmallisesti (ei äänitiedostoja)
- **localStorage** – ennätyksen tallennus

### Tiedostorakenne
```
├── index.html              # Pääsivu, lataa canvas + skriptit
├── css/style.css           # Fullscreen canvas, touch-optimointi
├── js/
│   ├── teams.js            # TEAMS-taulukko: joukkuetiedot (id, name, abbr, city, värit)
│   └── game.js             # Koko pelilogiikka (IIFE-moduulissa)
├── CHANGELOG.md            # Versionhallinta (Keep a Changelog)
├── README.md               # Dokumentaatio
└── .github/
    └── copilot-instructions.md  # Tämä tiedosto
```

### Pelitilat (STATE)
| Tila | Kuvaus |
|------|--------|
| `MENU` | Päävalikko – animoitu logo, PELAA-nappi |
| `SELECT` | Joukkueen valinta – 3-sarakkeen ruudukko |
| `PLAYING` | Aktiivinen pelitila – pelaaja liikkuu, esteet tulevat ylhäältä |
| `LEVEL_COMPLETE` | Kenttä läpäisty – partikkeliefekti, 2s viive |
| `GAME_OVER` | Peli ohi – pisteet, ennätys, uudestaan/valikko-napit |

### Pelin ydinmekaniikka (kaistapohjainen)
- **Kaistajärjestelmä**: aloituskaista (vasen) + 6 estekaistaa + maalikaista (oikea)
- **Pelaaja etenee** vasemmalta oikealle painamalla SEURAAVA-nappia (yksi kaista kerrallaan)
- **TAKAISIN-nappi** – peruuta edelliselle kaistalle
- **YLÖS/ALAS-napit** – väistä pystysuunnassa kaistan sisällä
- **Esteet** ovat muiden joukkueiden logoja, tulevat ylhäältä alas omissa kaistoissaan
- Pelaajan **valitsema joukkue ei esiinny esteenä**
- **Kenttä läpäisty** kun pelaaja saavuttaa oikean reunan maalikaistan
- Jokainen kenttä: esteet nopeampia + tiheämpi ilmestymistahti
- **3 elämää**, törmäyksen jälkeen 1.5s **suoja-aika** (vilkkuefekti)
- **Pistelasku**: kenttä × 100 pistettä

### Canvas-piirtojärjestys (PLAYING-tilassa)
1. `drawRink()` – jää, kaistat, viivat, laidat, vyöhyketekstit
2. `drawObstacles()` – vastustajien logot kaistoissa
3. `drawPlayer()` – pelaajan logo (vilkkuu suoja-aikana)
4. `drawParticles()` – partikkeliefektit
5. `drawHUD()` – yläpalkki (elämät, kenttä, pisteet)
6. `drawControls()` – alapainikkeet (SEURAAVA, TAKAISIN, YLÖS, ALAS + kaistaindikaattori)

### Layout (portrait-optimoitu)
- **HUD** (yläpalkki): ~5.5% ruudun korkeudesta
- **Kaukalo** (pelialue): HUD:n ja ohjaimien välissä, pelaaja etenee vasemmalta oikealle
- **Ohjaimet** (alapalkki): ~18% ruudun korkeudesta, SEURAAVA/TAKAISIN + YLÖS/ALAS

## Koodauskonventiot

### Yleistä
- Käytä **ES5-yhteensopivaa** JavaScriptiä (ei arrow functions, ei let/const pelilogiikassa)
  - Poikkeus: `teams.js` käyttää `const` koska se on pelkkä data
- Pelilogiikka on kääritty **IIFE:hen** (`(function() { 'use strict'; ... })()`)
- Käytä **prototypepohjaista** perintää (ei ES6 class)
- Muuttujien nimet **englanniksi**, UI-tekstit ja kommentit **suomeksi**
- Värit määritelty vakioina tiedoston yläosassa

### Joukkuetiedot (teams.js)
```javascript
{ id: 'tunniste', name: 'Nimi', abbr: 'LYH', city: 'Kaupunki', primary: '#hex', secondary: '#hex', text: '#hex' }
```
- `primary` = logon pääväri (ympyrän sisäväri)
- `secondary` = logon reunaväri (ulkokehä)
- `text` = lyhenteen tekstiväri

### Uuden joukkueen lisääminen
1. Lisää uusi rivi `TEAMS`-taulukkoon `js/teams.js`-tiedostossa
2. Valitse oikeat värit joukkueen virallisesta logosta
3. Päivitä joukkuemäärä `README.md`-tiedostossa
4. Lisää merkintä `CHANGELOG.md`-tiedostoon

### Uuden ominaisuuden lisääminen
1. Lisää tarvittavat ominaisuusmuuttujat `Game`-konstruktoriin
2. Päivitä `update()`- tai tila-spesifinen Update-funktio
3. Päivitä vastaava `render()`-funktio
4. Lisää syötteiden käsittely tarvittaessa
5. Päivitä `CHANGELOG.md`

## Kohderyhmä ja suunnitteluperiaatteet

- **Ensisijainen kohderyhmä**: lapset (5–12 v.)
- **Alusta**: mobiili, pystyasento (portrait)
- Pidetään peli **yksinkertaisena ja hauskana**
- **Selkeät värit** ja **isot painikkeet**
- **Ei mainoksia, ei ostoja, ei tilinluontia**
- Ääniefektit pieniä ja ei-pelottavia
- Visuaaliset efektit iloisia (konfettityylisiä partikkeleita)

## Testaamisohjeet

- Avaa `index.html` suoraan selaimessa (ei tarvitse palvelinta)
- Testaa **mobiililaitteella** tai selaimen DevToolsin responsive-tilassa (portrait)
- Testaa kaikki pelitilat: valikko → valinta → pelaaminen → kenttä läpäisty → peli ohi → uudestaan
- Varmista ettei valittu joukkue esiinny esteenä
- Tarkista että ennätys tallentuu selaimen uudelleenkäynnistyksen yli

## Versionhallinta

- Käytä [Semantic Versioning](https://semver.org/) -versiointia
- Dokumentoi kaikki muutokset `CHANGELOG.md`-tiedostoon [Keep a Changelog](https://keepachangelog.com/) -formaatissa
- Commit-viestit suomeksi, kuvaavia
- Branch-strategia: `main` = tuotanto, feature-branchit tarvittaessa
