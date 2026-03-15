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

### Pelin ydinmekaniikka (Frogger-tyylinen)
- **Pystykaukalo**: oikean jääkiekkokaukalon grafiikka portrait-tilassa (pyöristetyt kulmat, maaliviivat, crease, siniset viivat, keskiviiva, aloitusympyrät)
- **Kaistajärjestelmä**: aloituskaista (alhaalla, lane 0) + 6 estekaistaa (lane 1–6) + maalikaista (ylhäällä, lane 7)
- **Pelaaja etenee** alhaalta ylös painamalla SEURAAVA-nappia (yksi kaista kerrallaan)
- **Vain SEURAAVA-nappi** – ajoituspohjainen pelattavuus (ei TAKAISIN/YLÖS/ALAS)
- **Esteet** ovat muiden joukkueiden logoja, liikkuvat **vaakasuunnassa** kaistoissaan (vuorotellen vasemmalle/oikealle)
- **Per-kaista spawn-järjestelmä**: jokaisella kaistalla oma ajastin ja suunta
- Pelaajan **valitsema joukkue ei esiinny esteenä**
- **Kenttä läpäisty** kun pelaaja saavuttaa yläosan maalikaistan (lane 7)
- Jokainen kenttä: esteet nopeampia + tiheämpi ilmestymistahti
- **3 elämää**, törmäyksen jälkeen 1.5s **suoja-aika** (vilkkuefekti)
- **Törmäysefekti**: punainen välähdys kaukalon päällä, "TÖRMÄYS!"-teksti, ruudun tärinä
- **Pistelasku**: kenttä × 100 pistettä

### Canvas-piirtojärjestys (PLAYING-tilassa)
1. `drawRink()` – oikea jääkiekkokaukalo (pyöristetyt kulmat, maaliviivat, crease, verkko, siniset/punaiset viivat, aloitusympyrät)
2. `drawObstacles()` – vastustajien logot kaistoissa (vaakasuora liike)
3. `drawPlayer()` – pelaajan logo ruudun keskellä (vilkkuu suoja-aikana)
4. `drawParticles()` – partikkeliefektit
5. `drawHitFlash()` – punainen törmäysvälähdys
6. `drawHUD()` – yläpalkki (elämät, kenttä, pisteet)
7. `drawControls()` – iso SEURAAVA-nappi + kaistaindikaattori

### Layout (portrait-optimoitu)
- **HUD** (yläpalkki): ~5.2% ruudun korkeudesta
- **Kaukalo** (pelialue): HUD:n ja ohjaimien välissä, pelaaja etenee alhaalta ylös
- **Ohjaimet** (alapalkki): ~10% ruudun korkeudesta, yksi iso SEURAAVA-nappi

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
{ id: 'tunniste', name: 'Nimi', abbr: 'LYH', city: 'Kaupunki', primary: '#hex', secondary: '#hex', text: '#hex', logo: 'shape' }
```
- `primary` = logon pääväri (ympyrän sisäväri)
- `secondary` = logon reunaväri (ulkokehä)
- `text` = lyhenteen tekstiväri
- `logo` = muoto: `'circle'`, `'shield'`, `'diamond'` tai `'spade'`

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
