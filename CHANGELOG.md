# Changelog

Kaikki merkittävät muutokset tähän projektiin dokumentoidaan tässä tiedostossa.

Muoto perustuu [Keep a Changelog](https://keepachangelog.com/fi/1.0.0/) -standardiin
ja projekti noudattaa [Semantic Versioning](https://semver.org/lang/fi/) -versiointia.

## [Unreleased]

## [4.1.0] - 2026-03-15

### Lisätty
- VAIKEA-vaikeustaso: kaikki estesarakkeet aktiivisia alusta asti, ei turva-alueita

## [4.0.0] - 2026-03-15

### Muutettu
- **Pelimekaniikka kokonaan uusiksi**: pelaaja etenee vasemmalta oikealle vaakakaukalossa
- Esteet (vastustajien logot) liikkuvat pystysuunnassa ylhäältä ja alhaalta
- Kamera scrollaa oikealle pelaajan edetessä – 9 siirtymää kaukalon reunaan
- Kaukalo piirretty vaakatasoon (landscape) oikeilla jääkiekkokaukalon merkinnöillä
- Pelialue clipattu ja kamera-transform mahdollistaa scrollauksen
- Portrait-optimoitu puhelimen näytölle: HUD ylhäällä, SEURAAVA-nappi alhaalla

## [3.2.0] - 2026-03-15

### Muutettu
- Joukkuetiedot siirretty `game.js`-tiedostoon – `teams.js` poistettu
- Joukkuetiedot yksinkertaistettu: vain `id`, `name`, `logoFile` (värit ja muodot poistettu)
- Käytetään vain `logos/`-kansion PNG-kuvia joukkuelogoina
- Piirrettyjen logomuotojen fallback korvattu yksinkertaisella ympyrä + nimi -fallbackilla

### Poistettu
- `js/teams.js` – erillinen joukkuetiedosto
- `drawShape()`-funktio (kilpi/timantti/pata/ympyrä-muodot)
- Joukkueiden väritiedot (`primary`, `secondary`, `text`) ja muototiedot (`logo`, `abbr`, `city`)

## [3.0.0] - 2026-03-15

### Muutettu
- **Frogger-tyylinen pelimekaniikka**: pelaaja etenee alhaalta ylös pystykaukalossa
- Esteet liikkuvat vaakasuunnassa kaistoissa (vuorotellen vasemmalle/oikealle)
- Vain yksi iso SEURAAVA-nappi – ajoituspohjainen pelattavuus
- Poistettu TAKAISIN-, YLÖS- ja ALAS-napit
- **Oikean jääkiekkokaukalon grafiikka**: pyöristetyt kulmat, maaliviivat, crease-alueet, maaliverkkoristikko, siniset viivat, punainen keskiviiva, keskiympyrä, aloitusympyrät hash-merkeillä
- **Törmäysefekti**: punainen välähdys kaukalon päällä, "TÖRMÄYS!"-teksti, ruudun tärinä
- **Joukkuelogojen muodot**: ympyrä, kilpi, timantti ja pata – logomuoto per joukkue
- Per-kaista spawn-järjestelmä tasopohjainen vaikeusasteella
- Kaukalon layout optimoitu portrait-tilaan (pienemmät ohjaimet, suurempi pelialue)

### Lisätty
- `logo`-kenttä joukkuetietoihin (`teams.js`) – muoto per joukkue
- Törmäysilmoitus "TÖRMÄYS!" + "Elämiä jäljellä"
- Kaista-ilmaisinpallot SEURAAVA-napin sisällä

## [2.0.0] - 2026-03-15

### Muutettu
- **Pelimekaniikka kokonaan uusiksi**: kaistapohjainen eteneminen vasemmalta oikealle
- Pelaaja etenee painamalla SEURAAVA-nappia (askel kerrallaan kaistalta toiselle)
- TAKAISIN-nappi peruuttamiseen
- YLÖS/ALAS-napit väistelyyn pystysuunnassa
- 6 estekaistaa + aloitus- ja maalikaistat
- Esteet tulevat ylhäältä alas kaistoihin
- Kaukalo näkyy nyt sivusuunnassa (vasen→oikea ylitys)
- Ohjauspainikkeet: SEURAAVA, TAKAISIN, YLÖS, ALAS
- Kaistaindikaattori ohjaimien alla
- Näppäimistöohjaus: nuolinäppäimet/WASD (oikea=seuraava, vasen=takaisin)

## [1.1.0] - 2026-03-15

### Lisätty
- Jokerit-joukkue (Helsinki) lisätty peliin – nyt 15 joukkuetta
- CHANGELOG.md versionhallintaan
- `.github/copilot-instructions.md` – tekoälyohjeet kehittäjille

## [1.0.0] - 2026-03-15

### Lisätty
- Pelin ydinlogiikka (Canvas-pohjainen pelimoottori)
- 14 Liiga-joukkuetta valittavaksi (Ilves, Ässät, HIFK, Tappara, Kärpät, HPK, Pelicans, SaiPa, Lukko, TPS, JYP, KalPa, Sport, Jukurit)
- Joukkueen valintanäkymä (3-sarakkeen ruudukko)
- Jääkiekkokaukalon grafiikka (siniset viivat, punainen keskiviiva, aloitusympyrät, laidat)
- Progressiivinen kenttäjärjestelmä (vaikeutuu joka tasolla)
- 3 elämää ja suoja-aika törmäyksen jälkeen
- Pistelasku (kenttä × 100 pistettä)
- Ennätyksen tallennus (localStorage)
- Ääniefektit (Web Audio API) – liikkuminen, törmäys, kentän läpäisy, peli ohi
- Partikkeliefektit (kentän läpäisy ja törmäys)
- Ruudun tärinäefekti törmäyksessä
- Mobiiliohjaus (touchscreen-nuolipainikkeet)
- Näppäimistöohjaus (nuolinäppäimet + WASD)
- Responsiivinen layout (pystyasento, mobiilioptimoidtu)
- Päävalikko animoidulla logolla
- Game Over -näkymä tilastoilla ja uudelleenpeluumahdollisuudella
- README.md (asennus-, pelaamis- ja julkaisuohjeet)
- .gitignore

---

### Versiointi

- **MAJOR** (X.0.0) – suuret muutokset, uudet pelitilat, yhteensopimattomat muutokset
- **MINOR** (0.X.0) – uudet ominaisuudet, joukkueet, kentät, power-upit
- **PATCH** (0.0.X) – bugikorjaukset, pienet visuaaliset parannukset, tasapainotus
