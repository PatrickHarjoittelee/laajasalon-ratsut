# Laajasalon Ratsut

Selaimessa pyörivä 3D-ratsastuspeli, joka sijoittuu oikeaan Laajasaloon (Helsinki). Alkuperäinen peli: omat nimet, mallit ja mekaniikat.

## Käynnistys

Ei palvelinpuolta eikä build-vaihetta. Tarvitaan vain staattinen web-palvelin:

```bash
cd laajasalon-ratsut
python3 -m http.server 8000
# avaa http://localhost:8000
```

`?demo=1` osoitteen perässä käyttää keksittyä demoaluetta (ei verkkoyhteyttä tarvita).

## Miten maailma syntyy

- Selain hakee Laajasalon tiet, rakennukset, metsät, vedet, rantaviivan ja kioskit OpenStreetMapista (Overpass API).
- Data jäsennetään ja renderöidään selaimessa Three.js:llä. Haku tehdään kerran, ja tulos välimuistitetaan `localStorage`en 7 päiväksi.
- Vieraspeli tallentuu selaimeen. Kaveripelin palvelin käsittelee pelitunnusta, kaveruuksia ja tuloksia. Oma pelitili lisää valinnaisen pilvitallennuksen.
- Valo seuraa Helsingin oikeaa auringon asemaa (`L` = aina päivä).

### Kasvit ja kuvan tarkkuus

- Metsät ja pensaikot tulevat OpenStreetMapista, yksittäiset puut lajeineen ja kokoineen sekä pensas- ja kukkaistutukset kaupungin avoimesta datasta (`data/vihrea.json`, päivitys: `node tools/fetch-hel.mjs`). Pihojen ja puistojen harva puusto on arvioitu.
- Puut ja pensaat eivät kasva teillä, taloissa, radoilla eikä kohteiden edessä. Kameran eteen jäävä puu häipyy.
- Ruohotupsuja on vain hevosen ympärillä, ja ne häipyvät reunaa kohti.
- Asetukset > Kuvan tarkkuus: Automaattinen, Kevyt, Normaali tai Tarkka (`js/detail.mjs`). Automaattinen keventää kuvaa, jos peli hidastuu.
- Tiet, talot ja lamput piirretään ruutuina (`js/tiles.js`), joten näkymän ulkopuoliset osat eivät kuormita.

### Talot ja pinnat kaupungin rekisteristä

- `data/rakennettu.json` (`node tools/fetch-hel.mjs`): talon tyyppi, julkisivu, kerrokset ja valmistumisvuosi sekä teiden, polkujen ja kenttien pinta 3 m ruuduissa.
- `js/built.mjs` yhdistää tiedot OSM-taloihin ja valitsee ulkonäön: omakoti-, rivi- ja kerrostalot, mökit, vajat, autotallit, koulut, kaupat, toimistot, hallit ja kirkot. Seinät ovat puuta, tiiltä, betonia, rappausta tai peltiä (`js/facades.js`).
- Tie vaihtaa pintaa siellä missä oikeakin: asfaltti, kävelytien asfaltti, punainen pyörätie, betonikivi, noppakivi, kivituhka, sora, hiekka, pururata, puu ja maapolku. Kopse seuraa pintaa.
- Puuttuvat tiedot arvioidaan koon ja rakenteen mukaan.

### Tiepinnat ja vesi

- Tie käyttää asfalttia, soraa, maapohjaa tai kiveystä OpenStreetMapin `surface`-tiedon mukaan. Vanhoilla kartoilla polut näyttävät soralta ja muut tiet asfaltilta, kunnes pintatieto on mukana seuraavassa kartta-ajossa.
- Soran ajourat, rakeet ja kiveyksen saumat piirretään jaetuilla pintatekstuureilla. Vedessä on hitaasti liikkuvaa väreilyä, ja sävy vaalenee maastokartan rantaa kohti. Ei erillistä heijastusrenderöintiä.
- Kosketuslaitteilla käytetään pienempiä tietekstuureja ja yksinkertaisempaa veden väreilyä. Ajofysiikka ja minikartta eivät muutu.

## Pelaaminen

Puhelimella voit vaihtaa Asetukset-rattaasta kosketusohjaussauvan oikealle tai vasemmalle. Kaikki viisi toimintopainiketta siirtyvät toiselle puolelle. Valinta säilyy seuraavaan pelikertaan, ohjaussuunnat pysyvät samoina.

| Näppäin | Toiminto |
|---|---|
| W A S D / nuolet | ratsasta |
| X | kävely |
| Shift | laukka (omat jalkojen liikkeet; ravi on oletus) |
| G | autolaukka päälle tai pois kisan aikana |
| E | talli / kioski / Saaren ratsastusliike / oman kodin ovi sisään ja ulos |
| H | aseta koti ja kotitalli tähän |
| R | selästä alas; maassa ylös, taluta, irrota tai kutsu hevonen |
| T | valikko (pikamatka, pelikoti, hevosen nimi/väri) |
| Q / Valikko > Tehtäväkirja | löydöt, toimitukset, aikakisat ja omat löydöt |
| M / minikartan painallus | iso kartta: kaikki maamerkit, vedä, zoomaa, napauta paikkaa pikamatkaa varten |
| L | päivä/oikea valo |
| T > Varjot | varjot päälle/pois (oletuksena päällä vain tietokoneella) |
| hiiri (vedä) / rulla, + ja − | kamera ja zoom (kosketuslaitteella nipistys) |

Kosketuslaitteella: ruudun joystick, Laukka-, E- ja valikkopainikkeet.

Ohjaus on vaimennettu (`js/steering.mjs`): kääntyminen kiihtyy ja hidastuu pehmeästi, ja eteen työnnetty joystick kulkee suoraan, vaikka peukalo olisi noin 15° vinossa.

- **Maamerkit:** kuusi kaupungin palvelukartan koira-aitausta, koulut, kirkot, kauppakeskus, uimarannat, venesatamat, kirjasto sekä oikeat kioskit, kaupat ja pizzeriat haetaan OpenStreetMapista. Majakat näkyvät kauas, ja uuden paikan löytäminen antaa kolikoita.
- **Ruokakaupat:** kaikki kartta-alueen Alepat, S-marketit, Prisma, K-Marketit, K-Supermarketit ja Lidlit ovat OpenStreetMapin mukaisilla paikoillaan (`js/grocery-sites.mjs`, 27.12.2026). Lasiovi, portti ja kyltti ovat oikean rakennuksen kadunpuoleisessa seinässä; kauppakeskusten kaupoilla kyltit ovat pääoven päällä. Kyltit ja karttamerkit on piirretty peliin ketjujen väreillä, eivätkä ketjut liity peliin. Päivitys: `node tools/groceries.mjs osm.json`.
- **Hoitotallit:** ruoki, juota, harjaa, lepuuta. Kotitalli on ilmainen.
- **Kioskit:** kaverit saapuvat, voit tarjota jäätelöä tai kahvit, jutella ja kutsua heidät mukaan ratsastamaan.
- **Koti:** Valitse kuvitteellinen pelikoti kartalta pelivalikon tai H-näppäimen kautta. Älä valitse oikeaa kotiasi. Ovesta pääsee sisään E:llä: keittiö, ruokapöytä sekä sohva ja televisio. Hevonen odottaa pihalla. E:llä voi myös laittaa hellalla ruokaa, syödä sen pöydässä ja istua sohvalle katsomaan televisiota.
- **Kotitalli:** sisään voi ratsastaa tai taluttaa. Hevosella on oma karsina nimikyltteineen, ja tallin valikosta sen voi viedä sinne suoraan (`js/homestead.js`).
- **Rotujen ominaisuudet (1–5, `js/breed-traits.mjs`):** huippunopeus on rodulle ominainen (35–70 km/h; suomenhevonen ja vuonohevonen arvioita), ruokavarasto 10 kWh ja energian kulutus 400 Wh/km pykälältä. Vatsa toimii kuin akku: ruoka kuluu matkan mukaan, ja toimintamatka on varasto jaettuna kulutuksella. Vauhti säätelee kulutusta: kävely 50 %, ravi 70 %, laukka 100 % ja kiitolaukka 150 %. Kulutus vaikuttaa myös Energia-mittariin. Varasto ja kulutus ovat pelitasapainoa, eivät mittaustietoa oikeista roduista.
- **Energia:** vähäinen energia hidastaa hevosta, mutta ei estä ratsastamista. Seisomalla tai kävelyvauhdissa enintään 3 m/s energia palautuu 10 prosenttiyksikköä minuutissa; uinti ja hypyt eivät palauta energiaa.
- **Pikamatka** maksaa 3 kolikkoa.
- **Kilparadat:** maahan piirretty punainen lanka ja nuolet näyttävät reitin. Lanka näkyy vasta, kun kisa on käynnissä, silloin myös minikartalla.
- **Maastokisat (Tullisaari ja Jollas):** noin 2,5 km eli rodun mukaan noin 2:05–4:15 kiitolaukkaa. Pelaaja ratsastaa itse sauvalla ja vauhtinapilla. Autolaukan (hevonen laukkaa itse) saa päälle asetuksista, radan valikosta tai tietokoneella G-näppäimestä; se on oletuksena pois ja valinta muistetaan. Pelaaja hyppää puunrunkojen, tukkipinojen, kukkapenkkien, pensasaitojen ja parkkeeratun auton yli. Kolautus lisää 3 s, ohitettu este tai portti 10 s. Rodun mukaan lasketussa tavoiteajassa ratsastettu kisa tuo joka kerta 30 kolikkoa ja yhteisen listan ykkösajan rikkominen 200. Reitit: `js/xc-routes.mjs` (`node tools/xc-routes.mjs` etsii uudet), esteet: `js/xc-course.mjs`.
- **Kolikot** tulevat ratsastamisesta ja 24 kultaisesta hevosenkengästä.
- **Oma ratsastaja:** valitse tyttö tai poika, ihon sävy, silmien väri, kasvonpiirteet, hiusten väri, pituus ja leikkaus, lasit sekä paita, housut ja varusteet. Kampaukset ja kuosit (esimerkiksi raidat, ruudut, vinoruudut ja sivupaneelit) ovat valittavissa kummallekin hahmolle. Kasvojen ja hiusten valinnoissa esikatselu tarkentuu hahmoon; ratsastuskypärä pysyy käytössä pelissä. Omistamiaan tuotteita voi vaihtaa ilmaiseksi valikosta.
- **Kauppakeskukset:** Saari, Hertsin nykyinen kartoitettu Megahertsi-liikesiipi, REDI ja Kulosaaren ostoskeskuksen itäinen liikesiipi käyttävät samaa käveltävää, valaistua keskikäytävä- ja myymälärunkoa. Rakennusten ulkorajat ja korkeus perustuvat kartta-aineistoon; ulko-ovet on sovitettu tunnettuihin OSM-sisäänkäynteihin. REDIn tornit ja muut erilliset rakennusosat säilyvät. Keskikäytävän molemmin puolin on kaksi myymälää avoimin lasiovin: ratsastustarvikkeet, lemmikkikauppa ja kaksi ruoka-/herkkukauppaa. Sisätilan katto ja kameraa peittävä julkisivu väistyvät näkymästä mutta törmäykset säilyvät. Hevonen jää ulkopuolelle kauppakeskuskohtaiseen kiinnityspaikkaan. Pikamatka on käytettävissä joka keskuksessa alkuperäisellä pelikassalla. Sisätilat, myymälöiden valikoima, kulkujärjestely ja hevosen kiinnityspaikat ovat fiktiivisiä pelielementtejä, eivät oikeita pohjapiirroksia tai ohjeita hevosen kanssa asiointiin. Lähteet: dev/saari-mall-sources.md ja dev/mall-sites-sources.md.
- **Uusi kauppakeskus:** Lisää js/mall-sites.mjs-tiedostoon yksilöllinen tunniste, nimi, olemassa olevien karttakerroksen rakennusosien tunnisteet, niiden kartoitettu korkeus ja matalan kerroksen sisäänkäyntipiste. Tarvittaessa anna vierekkäisten osien yhteinen ulkoraja ja erillisten rakennusten tunnisteet (excludeIds), jotka eivät saa osua myymäläkäytävälle. Sama mallPlan/buildMall-rakentaja sovittaa myymälät, esteet, kiinnityspaikan, sisävalaistuksen ja opasteet. Pelivalikko, ostot, karttamerkki ja pikamatka tulevat automaattisesti. Tarkista dev/malls-integration.test.mjs ja dev/regions.test.mjs oikeilla karttapaketeilla sekä sisäänkäynnin ja myymälöiden saavutettavuus. Jos lähdeaineisto muuttuu, generoi kaikki aluepaketit AGENTS.md:n mukaan.
- **Varusteet ja lemmikit:** Kauppakeskusten sisällä on kuvitteellinen lemmikkikauppa. Ratsastusliikkeissä on neljä uutta satulahuopaa, kolme loimea, lemmikkilaukullinen satula, kolme kypärää, T-paita ja pikee. Omat varusteet vaihdetaan pelivalikosta; loimi näkyy hevosen päällä vain jalan ollessa. Lemmikkikaupassa on yhdeksän koira-, kissa- ja kapybaravaihtoehtoa sekä kolme juhlapantaa. Ensimmäisen lemmikin hinta sisältää laukun, mikäli sitä ei vielä omista. Yksi lemmikki kerrallaan matkustaa mukana laukussa tai jalan hihnassa. Pelivalikko → Omat lemmikit: jätä tai hae lemmikki oman kodin luona. Varusteet, vaatteet, lemmikit ja pannat voi sovittaa käännettävässä 3D-esikatselussa ennen ostamista. Jokaisella lemmikkivaihtoehdolla on kolme turkin väritystä; omistetun lemmikin väri vaihdetaan ilmaiseksi kohdassa Omat lemmikit. Laukussa eläimen istuma-asento ja koko sovitetaan laukun sisämittoihin. Omistukset, värit, pannat ja mukana oleva lemmikki säilyvät paikallisessa tallennuksessa, ja ne varmuuskopioidaan vain suojatun pelitilin pilvitallennukseen. Ei oikeaa rahaa.
- **Hinnasto:** todellista hintatasoa mukailevat pelieurohinnat. Koirat 850–1100, kissat 150 ja fiktiiviset kapybarat 750; laukkulisä 150, satulahuovat 30–45, loimet 55–85, kypärät 70–145 ja satulat 450–750. Ruoka- ja hoitotuotteissa pienemmät hinnat; vesi, oman tallin hoito, perusvarusteet ja jo omistettujen tuotteiden käyttöönotto ilmaisia. Pelihinnat eivät ole todellisia kauppatarjouksia. Palkinnot ja omistukset säilyvät.

## Palvelukuvaus

Vanhemmille jaettava yhden näkymän esite on `info/` (myös tulostettava); se käyttää trailerin olemassa olevia kuvia ja linkittää palvelukuvaukseen. Palvelukuvauksen Avaa peli avaa normaalisti pelin, Luo oma pelitili käyttää `?tili=1`-käyttöliittymäohjausta (ei tunnistetta tai automaattista tilinluontia). Uusi pelaaja luo ensin hahmon, sitten avautuu Oma pelitili; aiemmin aloittanut pääsee suoraan tilivalikkoon. Kaverikutsut ja tililinkit ovat etusijalla. Tarina, palvelun sisältö, tietosuoja, tekninen selostus ja arkkitehtuuri ovat sivulla `pk/` (julkaistuna `https://<käyttäjä>.github.io/<repo>/pk`). Sivu avautuu myös pelistä: Asetukset > Palvelukuvaus. Päivitä `pk/index.html`, kun yhteispeli, tietosuoja tai arkkitehtuuri muuttuu. Fontti Barlow (SIL OFL) on kansiossa `pk/fontit/`.

## Tehtävät ja kolikot

- **20 tehtävää:** 8 löytöä, 8 toimitusta ja 4 aikakisaa. Valitse tehtävä kirjasta ja käytä vihjettä. E poimii lähellä olevan esineen tai luovuttaa sen oikealle vastaanottajalle. Omat löydöt jäävät kokoelmaan; yhden voi ottaa käyttöön satulan onnenkoruna.
- **2 esterataa:** numeroidut esteet järjestyksessä, +2 s jokaisesta pudotetusta rimasta. **2 maastorataa:** noin 2,5 km esteitä ja portteja kiitolaukalla, kolautus +3 s ja ohitus +10 s. Aikaraja koskee korjattua loppuaikaa.
- **Palkinnot:** kustakin tehtävästä saa kolikot kerran, maastokisoista jokaisella tavoiteajassa ratsastetulla kerralla. Saaren kaupassa voi ostaa ratsastusvarusteita. Herkkuja ja heti syötäviä porkkanoita saa sekä kioskeilta että Saaren kaupasta. Ei oikeaa rahaa.

Testit: `node --test dev/*.test.mjs`.

## Oma pelitili

Pelaa ensin vieraspeliä tai avaa aiempi peli. Valitse pelivalikosta **Oma pelitili** ja suojaa nykyinen ratsastaja laitteen pääsyavaimella. Vanha tunniste ei enää toimi. Pääsyavain tarvitsee ajantasaisen selaimen ja laitteen lukituksen. Kirjaudu uudella laitteella samalla pääsyavaimella tai avaa vanhalta laitteelta luomasi siirtolinkki. Linkki on voimassa 10 minuuttia ja toimii vain kerran. Pidä se omana tietonasi. Siirtolinkillä liitetty laite ei voi kutsua uusia laitteita. Laite muistetaan 30 päivää. Pääsyavaimen säilyminen riippuu laitteen avainhallinnasta.

Peli tarkistaa muutokset 20 sekunnin välein ja yrittää tallennusta myös välilehteä piilotettaessa. Valitse **Tallenna nyt** ennen laitteen vaihtoa. Jos toinen laite on edellä, valitse **Lataa pilvitallennus**. Tämä korvaa paikallisen pelitilanteen. Uudella laitteella sijainnin jako on aluksi pois päältä. Koti, päivän läksyt ja laiteasetukset jäävät paikallisiksi. Pelin voi yhä avata samalla selainprofiililla ilman tunnistautumista, joten kirjaudu ulos yhteiskäyttölaitteella.

Sähköpostitoiminnot näkyvät vain, jos erillisessä pelipalvelussa on määritetty lähettäjä. Vahvistuslinkki avataan samalla selaimella kuin alkuperäinen peli. Kirjautumislinkistä voi valita yhden saman sähköpostin profiileista.

## Kaverit (valinnainen)

Julkaistu peli käyttää oletuksena LC-Tallin omaa pelipalvelinta ja erillistä pelitietokantaa. Palvelin ei edellytä kirjautumista. Peli toimii myös yksin. Yhteyden voi katkaista tai palauttaa valikosta Kaverit > Yhteys. Valinta säilyy samalla selaimella.

1. Avaa valikosta Kaverit (F). Kerro pelissä näkyvä kaverikoodi ja alias tutulle kaverille.
2. Kaveri valitsee Lisää kaveri koodilla ja lähettää pyynnön. Tarkista kaverin alias ennen hyväksymistä.
3. Kun olette molemmat pelissä ja jaatte sijaintinne, näette toisenne kartalla. Sijainti päivittyy yhteispelissä noin sekunnin välein. Ilman aktiivisia kavereita peli tarkistaa yhteyden noin kuuden sekunnin välein.

Julkaisun yhteystesti käyttää kahta väliaikaista tunnusta ja poistaa ne lopuksi. Testin voi ajaa erikseen komennolla `CHECK_GAME_SERVER=1 node --test dev/multiplayer.test.mjs`.

**Vaihtoehtoinen oma Apps Script -palvelin ylläpitäjälle**
1. Luo oma tyhjä projekti osoitteessa https://script.google.com/ ja liitä `apps-script/Code.gs`. Projektin Yleiskatsaus > OAuth-käyttöoikeudet ei saa vaatia Sheets-, Drive- tai muita tilitietojen käyttöoikeuksia.
2. Deploy > New deployment > Web app (Execute as: Me, Access: Anyone). Kopioi `/exec`-osoite.
3. Tallenna osoite GitHubiin: Settings > Secrets and variables > Actions > New repository secret, nimi `PELIPALVELIN`. Julkaisu lisää osoitteen peliin koodattuna, joten sitä ei ole repossa eikä valikossa. Koodaus ei ole salaus: selaimen verkkoliikenteestä osoitteen voi yhä löytää. Pelidata tallentuu vain tämän projektin Script Properties -varastoon. Älä jaa editorilinkkiä. Pilottikäyttöön, ei suurten pelaajamäärien palvelimeksi.

**Oman Apps Script -palvelimen päivitys**. Kun `apps-script/Code.gs` muuttuu, liitä uusi sisältö samaan projektiin ja valitse Deploy > Manage deployments > kynä > Version: New version > Deploy. Osoite ja tiedot säilyvät. Tulostaulu toimii vasta tämän jälkeen.

**Tietosuojan ja lasten turvallisuuden periaatteet:**
- Pelissä näkyy vain **satunnainen alias** (adjektiivi + eläin, esim. "Tuulinen Hylje"). Palvelin korvaa muun nimen yleisnimellä Ratsastaja.
- Oikea henkilö tunnistetaan vain pelin ulkopuolella: kaverit vaihtavat kaverikoodin ja aliaksen siellä, missä he muutenkin viestivät tai soittavat.
- Kaveruus vaatii molemminpuolisen lisäyksen. Pelaajia ei voi hakea eikä selata, ja palvelin vastaa kaveripyyntöön aina samalla tavalla, joten se ei paljasta koodin olemassaoloa.
- Chattiä ei ole, vain valmiita pikaviestejä (`C`), joissa ei ole numeroita. Verkon yli kulkee vain viestin järjestysnumero 0–13 (palvelin ei välitä muita), ei tekstiä. Myös kutsu kulkee pelkkinä koordinaatteina, ja vastaanottaja päättelee kohteen nimen omasta datastaan.
- Sijainti on pelimaailman sijainti (ei GPS) ja näkyy vain molemminpuolisille kavereille. Sijainnin jaon voi kytkeä pois.
- Kaveri näkee myös ratsastajasi vaatteet ja hiukset, hevosen varusteet, mukana olevan lemmikin ja sen, istutko. Verkossa kulkevat vain pelin valikoiman järjestysnumerot, ja nekin vain, kun sijainnin jako on päällä.
- Kaveri näkee kisaennätyksesi Pelivalikon Ennätykset-taulussa. Verkossa kulkee vain radan järjestysnumero ja aika, ja vain kun sijainnin jako on päällä. Kaverin ajat tallentuvat selaimeen ja poistuvat, kun kaveruus puretaan.
- Kaveri saa ilmoituksen, kun läpäiset radan ensimmäistä kertaa tai rikot oman, kaveriporukan tai radan ennätyksen. Viimeisin uutinen kulkee vuorokauden ajan samoilla ehdoilla: vain numeroina ja vain, kun sijainnin jako on päällä.
- Kauppojen plakaateissa ja viesteissä on oletuksena vain pelin omia pelitarjouksia pelikolikoilla. Oikeiden kauppiaiden mainokset ja kupongit näkyvät vasta, kun aikuinen sallii ne. Hallinta, rajapinta ja käyttöönotto: `apps-script/KAUPPIAS.md`.
- Maastokisojen tulostaulussa (10 parasta rataa kohti) näkyvät kaikille palveluun yhdistäneille vain alias ja aika, ei kaverikoodia, sijaintia eikä tunnistetta. Aika tulee pelaajan omasta selaimesta, joten lista sopii tutun porukan leikkimieliseen kisaan; palvelin hylkää vain mahdottomat ajat.
- Pelikoti valitaan kartalta ilman osoitehakua; valitse kuvitteellinen paikka, ei oikeaa kotiasi. Kodin ja kotitallin koordinaatit tallentuvat selaimeen. Uuden tai siirretyn kodin jako on pois päältä. Myös aiemmin jaetut kodit piilotetaan päivityksen yhteydessä säilyttäen rakennukset. Hyväksytyille kavereille voi jakaa kuvitteellisen pelikodin erikseen (Kaverit > Koti näkyy kavereille). Jaon peruminen välittyy yhteyden päivittyessä.

Paikallinen testipalvelin: `node dev/mock-api.js` (osoite `http://localhost:8790`).

## Puhelimella

Kosketusohjaus: joystick, Laukka- ja E-painikkeet sekä valikko. Kameraa käännetään vetämällä näytöstä. Pikselitiheys ja näkyvyysetäisyys on kevennetty kosketuslaitteilla.

### Liikenne ja hevosen hoito

Kauppakeskus Saaren itäpuolella kulkee autoja ja busseja noin 125 metrin tieosuudella. Viereisellä väylällä liikkuu jalankulkijoita ja pyöräilijöitä. Raitiovaunut kulkevat omilla reiteillään.

- Kävelyvauhdissa jalankulkijaan tai pyöräilijään osumisesta ei tule sakkoa. Vasta toteutunut vähintään 5 m/s (18 km/h) hevosen liike ja kova osuma aiheuttavat 100 pelieuron sakon (saldo voi laskea nollaan). Botti kaatuu tyylitellysti, nousee ja jatkaa reittiä. Samasta kosketuksesta ei sakoteta toistuvasti. Kovasta osumasta kuuluu tömähdys ja pelimäinen ”aiiiij!”. Törmäysäänet noudattavat peliäänien voimakkuutta ja mykistystä.
- Väistä bussia ja raitiovaunua. Henkilöauton voit pelissä ylittää hyppäämällä tai laskeutua sen katolle ja hypätä uudelleen.
- Ajoneuvokolarissa kuuluu metallinen rysähdys. Auto tai bussi vähentää energiaa 50 prosenttiyksikköä, raitiovaunu tyhjentää sen. Ruoka, juoma, puhtaus ja mieliala eivät muutu osumasta. Yksi kosketus aiheuttaa vain yhden energiahäviön. Onnistuneesta autohypystä ei kuulu rysähdystä. Ratsastaja jää satulaan ja voi jatkaa matkaa myös energian ollessa nollassa.
- Energia palautuu levossa tai kävelyvauhdissa. Vanhan tallennuksen törmäyshoitoon liittyvä lukitus poistuu ilman tallennettujen hoitomittarien nollausta tai täyttöä.

## Lähteet ja lisenssit

- Karttadata © [OpenStreetMapin tekijät](https://www.openstreetmap.org/copyright) (ODbL). Kartta-aineistojen ODbL-oikeudet ja lähdetiedot koskevat myös ladattavia OSM-pohjaisia aineistoja.
- [Helsingin kaupungin avoimet paikkatiedot](https://kartta.hel.fi/avoindata/): puurekisteri, rakennusrekisteri, liikenneväylät ja YLRE:n pinnat, viherosat ja aidat, Maavesi, kantakartta ja Korkeusmalli 2021 (1 m). [Palvelukartta](https://palvelukartta.hel.fi/): palvelujen sijainnit ja nimet. © Helsingin kaupunki, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- © [HSL 24.12.2026](https://www.hsl.fi/hsl/avoin-data), GTFS-raitioreitit 11 ja 12, CC BY 4.0.
- Aineistot on yhdistetty, rajattu, yksinkertaistettu ja muunnettu pelin 3D-maailmaan; liikenne ja rakenteet ovat pelimalleja. Lähteet näkyvät latausruudussa ja ovat aina luettavissa Pelivalikosta tai ison kartan ⓘ-painikkeella. Aluevalinnassa vain lähtö-/kotialue valitaan oletuksena. Muut voi valita käsin tai ne latautuvat matkalla.
- Three.js (MIT) on kopioitu kansioon `vendor/`.

## Valmiiksi haettu karttadata (suositus julkaisuun)

Jotta jokaisen pelaajan selaimen ei tarvitse kutsua Overpassia, hae data kerran ja tallenna se pelin mukaan:

```bash
node tools/fetch-osm.mjs   # luo data/laajasalo.json (tarvitsee verkkoyhteyden, Node 18+)
```

Peli lataa `data/laajasalo.json`-tiedoston ensisijaisesti ja käyttää Overpassia vain, jos tiedostoa ei ole.

## Julkaisu GitHub Pagesiin

1. Luo oma (julkinen) repo ja vie `laajasalon-ratsut/`-kansion sisältö repon juureen.
2. Settings > Pages > Source: **GitHub Actions**.
3. Työnkulku `.github/workflows/pages.yml` julkaisee sivun ja hakee OSM-datan GitHubin omalta palvelimelta viikoittain (`tools/fetch-osm.mjs`). Jos Overpass rajoittaa pyyntöjä, käytetään repoon tallennettua `data/laajasalo.json`-tiedostoa tai pelaajan selain hakee datan itse ensimmäisellä käynnillä ja välimuistittaa sen.
4. Kehitystiedostot (`dev/`, `tools/`, `apps-script/`) poistetaan julkaisusta.

Osoite on muotoa `https://<käyttäjä>.github.io/<repo>/`.

## Maasto ja talojen muodot

- **Korkeuserot:** `data/elevation.bin` (10 m ruudukko, leivottu Helsingin kaupungin 1 m korkeusmallista 2021, CC BY 4.0; sama tiedosto kertoo maa-alueen, ja sillat piirretään veden yli `js/road-shape.mjs`:ssä; `python3 tools/bake-elevation.py` uusii sen). Maasto on tekstuuroitu heightfield; tiet, talot, puut, radat ja kamera seuraavat maanpintaa (`world.heightAt`). Debug: `?demo=1&elev=1`.
- **Puut:** kuusella, männyllä, koivulla ja lehtipuulla on lähellä kaksi muotoa, joissa on oksat, kaarna ja neulas- tai lehtitupsut (`js/tree-models.js`). Latvus huojuu tuulessa. Kauempana puut yksinkertaistuvat.
- **Siltojen valot:** Kruunusiltojen valopylväät, kaiteiden valonauhat ja Kruunuvuorensillan pyloni syttyvät hämärässä, samoin ratikoiden ikkunat (`js/bridge-lights.js`). Näppäin L (aina päivä) pitää ne sammuksissa.
- **Kalliot:** OSM `natural=bare_rock`, `cliff`, `stone` + satunnaisia lohkareita metsissä.
- **Talot:** OSM-tunnisteet `roof:shape`, `roof:height`, `building:colour`, `roof:colour`, `building:material`, `min_height`, `building:part` ohjaavat muotoa ja väriä.

- **Urheilukentät:** Stansvikin kaksi tenniskenttää sekä Laajasalon hallit, neljä yksityistä ulkotenniskenttää, neljä kaupungin tenniskenttää, kaksi padelkenttää, jalkapallokentät, noin 250 m juoksurata ja ulkokuntosali mallinnetaan OSM:n, Helsingin palvelukartan ja 2025–2026 ortoilmakuvien perusteella. Ääriviivat ja sijainnit kartasta, merkinnät, aidat, maalit ja liikuntavälineet pelillisiä arvioita. Lähteet: dev/sports-sites-sources.md.

## Alias (ratsastajan nimi)

Alias = adjektiivi + eläin (ei numeroita), jonka pelaaja valitsee itse ensimmäisellä käynnistyksellä ja jonka voi vaihtaa Kaverit-valikosta. Pelipalvelin varmistaa, ettei kahdella pelaajalla ole samaa aliasta (`aliasTaken`). Vaihtoehtoisen Apps Script -palvelun lähdekoodi on `apps-script/Code.gs`.

## LC - Talli (Stansvik)

Pelin otsikko on **LC - Talli** (peliversio: Laajasalon Ratsut). Talli sijaitsee Stansvikin historiallisessa puistossa (sijainti haetaan OSM:n Pisara Stansvik -ravintolan ja lähimmän puiston perusteella, `js/lctalli.js`): iso talli pilttuineen, ulkokenttä ja sisäkenttä harjoitusesteineen. Tiet jätetään pois tallin alueelta ja maasto tasoitetaan. Botit (Roosa, Milla, Sara, Beki, Mia, Peppiina) asuvat tallissa: osa on pilttuissa, osa ratsastaa kentillä, ja kioskeilla tapaat tallin botteja.

Tallin kuvitteellisilla ulkotarhoilla on kolmessa aidatussa nurmitarhassa viisi eri rotuista, satulatonta hevosta. Ne seisoskelevat ja laiduntavat oman rytminsä mukaan; portit ovat avoinna ja tarhojen aidat sekä seisovat hevoset rajoittavat kulkua. Tarhat seuraavat todellista pelimaastoa, eivät muuta tietä tai korkeuksia, ja ne jätetään pois, jos paikka ei kartassa sovellu. Rakennuksissa on laudoitusta, puitteita, liukuovia, kattorakenteita, karsinoiden varusteita ja maneesin yksityiskohtia; seinä- ja kattokoristeet häipyvät kameran edestä muun rakenteen mukana. Pelin kentät ja talli eivät kuvaa oikeaa nykyistä tallitoimintaa Stansvikissa.

- Aidat ja kaiteet: Helsingin kaupungin YLRE:n viivadata (CC BY 4.0), `data/fences.json`, päivitys `node tools/fetch-fences.mjs`. Korkeudet ovat pelillisiä arvioita. Matalan tavallisen puu- tai teräsaidan yli voi hypätä laukasta, korkeat verkko- ja suoja-aidat estävät kulun. Kioskeilta saa vettä hevoselle maksutta.
- Raitiolinjojen 11 ja 12 reitit perustuvat HSL:n 24.12.2026 GTFS-aineistoon (CC BY 4.0); raitiovaunut liikkuvat pelissä simuloidusti, eivät reaaliaikaisen aikataulun mukaan. Koirapuistojen alueet © OpenStreetMapin tekijät, sijainnit ja nimet Helsingin palvelukartta (CC BY 4.0).

### Läntinen karttalaajennus (Kulosaari, Kalasatama, Korkeasaari ja Merihaka)
Länsiosa käyttää Helsingin kaupungin avointa geodataa (CC BY 4.0): Liikenneväylät, Rakennukset_alue_rekisteritiedot, Puurekisteri_piste, YLRE_Viherosat_alue, Maavesi_maa_alueet_yleistetty (WFS) ja Korkeusmalli_2021_1m (WCS). Pohja jaettuna pieniin staattisiin `data/west/`-tiedostoihin. Rakennusten korkeudet perustuvat saatavilla oleviin kerroslukuihin, katujen leveydet ovat pelin luokkakohtaisia arvioita. Alkuperäinen OSM-alue, sen koordinaattiorigo ja pintarekisterin ruudukko eivät muutu. Länsiosa ei sisällä kaikkia katu- tai rakennusyksityiskohtia; kartta on pelillinen esitys, ei navigointiohje.

- Kruunuvuorensillan, Finkensillan, Korkeasaarensillan, Kulosaarensillan, Mustikkamaansillan, Isoisänsillan ja Hakaniemensillan ääriviivat ovat OpenStreetMapin aineistosta (ODbL). Siltakannet, pylonit, köydet, tuet ja estävät kaiteet ovat omia pelillisiä 3D-malleja. Korkeusprofiilit ovat yksinkertaistettuja, eivät mittausmalleja. Finkensillan alle jäävä merialue tarkennettu Helsingin kantakartan Merialue_kantakartasta-aineistolla (CC BY 4.0, päivitetty 23.12.2026), ks. tools/refine-finke-mask.py.
- Kalasataman 5 tornitaloa ja REDI sekä Korkeasaaren nimettyjä rakennuksia tunnistetaan kaupungin rakennusrekisterin ääriviivoista. Tornien korkeudet perustuvat julkaistuihin kattokorkeuksiin; ulkoasut ovat tyyliteltyjä. Lähteet: dev/west-landmarks-sources.md.
- Korkeasaaren pelillinen vierailualue: osta portilta pysyvä 15 pelieuron pääsylippu jalan, tai ansaitse tilapäinen vierailu saapumalla ratsulla uiden. Pelin läpikulkureitit ja poistuminen ovat vapaita. Tämä on fiktiivinen pelisääntö, ei oikea lipun hinta, pääsy- tai turvallisuusohje.

- **Venesatamat ja laiturit:** `data/marinas.json` sisältää OSM:n 24.12.2026 map API -aineistosta 602 laituria, 59 aallonmurtajaa ja 32 venesatamakohdetta laajennetulla kartalla (© OpenStreetMapin tekijät, ODbL). Aluemuotoisten kohteiden ääriviivat ovat kartasta, viivamuotoisten leveydet perustuvat tunnisteeseen tai pelimallin arvioon. Puinen kansi, betoni, kiviset aallonmurtajat ja paikallaan olevat veneet ovat pelimalleja; niiden korkeus ja veneiden paikat eivät kuvaa mitattuja rakenteita tai tosiaikaisia veneitä. Kartta ei ole kulku- tai navigointiohje.
- Laajennetulla länsialueella 28 karttaan perustuvaa kauppaa/kioskia/kahvilaa, kolme fiktiivistä pelitallia ja yhdeksän lisäkoirapuistoa. Kaikissa 15 pelin koirapuistossa on aidan ulkopuolella pelin oma hoitopiste: vesi +60 ja puhtaus +35 ilmaiseksi. Oikeiden toimipaikkojen aukioloa tai hevospalveluita ei luvata. Lähteet `dev/west-services-sources.md`.
- **Elävä katukuva ja meri:** satamissa ja yksittäisten kartoitettujen laitureiden vierellä on pelillisiä moottori- ja purjeveneitä. Merellä liikkuvien koristeveneiden reitit tarkistetaan maa- ja kansigeometriaa vasten. `data/parking.json` sisältää OSM:n 24.12.2026 map API -aineistosta kartoitettuja maanpäällisiä pysäköintialueita ja nimenomaisesti merkittyjä pitkittäispysäköinnin katuosuuksia (ODbL; `tools/pack-parking.py`). Autojen paikat ovat pelillisiä arvioita, eivät pysäköintiohje tai reaaliaikainen tilanne. Staattiset autot eivät muuta kulkusääntöjä. Koiranulkoiluttajat liikkuvat kartan jalankulkureiteillä; samalla hihnalla kulkevasta koirasta ei tule erillistä törmäyssakkoa. Piirtomäärää rajataan pelaajan ympäristön ja laitteen tarkkuustason mukaan.
- **Rakennusten perustukset:** talojen alin ikkuna- ja ovikerros nostetaan pohjan todellisen korkeimman maastokohdan yläpuolelle. Kivijalan alaosa jatkuu rinteen alle; maaston leikkaus muotoilee näkyvän sokkelin. Kartoitettu pohja, kulkuesteet ja tunnetut tornien kattokorkeudet säilyvät. Pelillinen korkeusmalli ei ole mittatarkka rakennuksen perustamis- tai sisääntulosuunnitelma.
- **Kauppakeskus Saari:** kaksi kartoitettua rakennusosaa yhdistetään käveltäväksi pelimalliksi. Suuret lasipinnat, tasainen myymälälattia, todellinen itäisen sisäänkäynnin sijainti, porrasvapaa ramppi ja hevosen kiinnityspaikka. Ratsastustarvikkeiden ja lemmikkien osto sekä kahden ruokaliikkeen herkut, porkkanat ja vesi käyttävät olemassa olevaa pelikassaa; hevonen odottaa ulkona. Pelin ulkopuolinen karttamerkki säilyy nopean matkustamisen paikkana. Myymälöiden paikat ja kiinnityspiste ovat fiktiivisiä pelielementtejä, eivät oikea pohjapiirros tai ohje hevosen kanssa asiointiin. Lähteet: dev/saari-mall-sources.md.

### Aloitusnäytön kuvake ja koko näyttö

Laajasalon Ratsut voidaan asentaa selaimen valikon kautta ("Asenna sovellus"
tai "Lisää aloitusnäyttöön"). Manifesti pyytää koko näytön näyttötilaa;
selain voi käyttää sovellusnäkymää varatilana. Jo aiemmin luotu tavallinen
pikakuvake voi vaatia poistamisen ja uuden asennuksen. Asetuksissa (ratas)
voi myös kytkeä selaimen koko näytön päälle ja pois tuetuissa selaimissa.
Peli käyttää samaa URL-osoitetta ja tallennustapaa kuin selaimessa; se
tarvitsee edelleen verkkoyhteyden eikä lisää päivityksiä välimuistiin lukitsevaa
service workeria. Sulje muut peli-ikkunat ennen uuden avaamista.

### Korkeasaaren karkulaiset

Korkeasaaren kuudessa eläintalossa voi katsella eläimiä lasin läpi. Lähesty pitkää ikkunaseinää ja paina E tai puhelimen toimintopainiketta. Sama painike tai liikkuminen lopettaa katselun.

Apinatarhan ovi jäi lukitsematta! Tehtävä alkaa saarella automaattisesti. Minikartan keltainen viiva näyttää suunnan lähimmälle karkulaiselle. Ota yksi apina selkään toimintopainikkeella ja seuraa viivaa apinatarhan ovelle. Palauta apina samalla painikkeella. Jokaisesta palautuksesta saa 100 pelieuroa, yhteensä 1 500. Edistyminen näkyy tehtäväkirjassa ja tallentuu peliin.

### Kartta-alueiden valinta

Aloitusruudussa kaikki seitsemän pelialuetta ovat valmiiksi valittuina. Lähtöalue pysyy mukana. Jos poistat rastin, alueen talojen 3D-mallit, valaisimet ja istutukset rakennetaan alueen lähestyessä. Tiet, maasto, rakennusten pohjat, liikenne ja matkakohteet ovat yhteisiä. Aluerajat ovat pelin omia.

Iso kartta aukeaa pelaajan kohdalta. Lyhyemmän sivun reunaan on noin kilometri. Harmaiden alueiden nuolimerkkejä voi painaa pikamatkaa varten. Ratsastaessa ja kävellessä lataus alkaa taustalla jo 500 metrin päässä alueen lähimmästä rajasta. Liike jatkuu myös hitaalla yhteydellä. Pikamatka odottaa tarvittaessa saman latauksen valmistumista. Alue säilyy muistissa pelikerran ajan.

Päivitä kaikki kartta-aineistot komennolla `node tools/regions.mjs` karttalähteiden muuttuessa ja lisää kaikki `data/regions/`-tiedostot samaan julkaisuun. Koko kartta ja yksittäin avatut alueet käyttävät samoja paketteja. PR-tarkistus vertaa jokaisen paketin sisältöä lähteistä uudelleen tuotettuun versioon. Ajastettu lähdehaku ei yksin muuta pelissä näkyvää karttaa.

### Liikenne kartalla

Saaren edustan lisäksi autoja ja busseja kulkee leveillä tieosuuksilla, joiden pituus on vähintään 145 metriä ja leveys vähintään 6,5 metriä. Lähellä pelaajaa on käytössä enintään kolme tällaista tieosuutta kosketuslaitteella ja viisi tietokoneella. Linjojen 11 ja 12 ratikoiden laskennallinen vuoroväli on pelissä enintään 80 sekuntia suuntaansa. Ajoneuvot käyttävät samoja malleja ja törmäyssääntöjä kaikilla kartta-alueilla.

### Koulut ja läksyt

Koulujen pelillinen yhteinen luokkahuone käyttää olemassa olevia
karttarakennuksia (sisätilat, pulpetit ja hevosparkit ovat kuvitteellisia).
Kävele luokkaan, valitse pulpetti ja istu toimintopainikkeella. Läksyt voi tehdä myös omassa kodissa istumalla ruokapöytään. Ensimmäinen
versio on 3. luokan harjoittelutasolla: matematiikka, maantieto, biologia ja englanti.
Neljästä aineesta kolme on tarjolla joka päivä uusin kysymyksin, ja poisjäävä aine vaihtuu päivittäin.
Kunkin aineen 20 kysymystä arvotaan suuremmasta pankista, kolme vaihtoehtoa
sekoitetaan; oikeasta +2 pelieuroa, väärästä −1 (saldo ei mene alle nollan).
Keskeyttäminen säilyttää saman kysymyslistan ja vastatut kysymykset.

Ensimmäinen aine on tehtävä, kun päivän pelaaminen alkaa. Kun velvoite on
täytetty, seuraava tasatunti Suomen ajassa avaa seuraavan velvoitteen;
tekemättömät tunnit eivät kasaannu. Kaikki kolme voi tehdä heti. Kun
läksyvelvoite on auki, muut tehtävät, ostaminen ja hevosen hoitaminen
lukitaan; koulumatka ja kotimatka ovat tällöin ilmaisia myös hevosen energian ollessa nollassa.
Päivän kolme suoritusta säilytetään selaimen pelitallennuksessa ja
nollataan seuraavana Suomen kalenteripäivänä, ei sivun päivityksessä.
Läksyt eivät kerää oikeaa ikää tai luokkatietoja, eikä kaveripalvelu
tallenna niitä; kellonajat perustuvat laitteen kelloon, eivät palvelimen
todentamaan moninpeliaikaan.

### Kutsu kaveri peliin
Pelivalikko → Kaverit → Kutsu kaveri peliin: jaa tai kopioi julkinen kaverikoodilinkki. Linkki ei sisällä tilin kirjautumistunnusta. Uusi pelaaja valitsee hahmonsa ja aloittaa kutsulla; olemassa oleva pelaaja voi lähettää kaveripyynnön mutta ei saa uuden tilin palkintoa. Kaveruus vaatii edelleen molemminpuolisen hyväksynnän; kutsulla aloittaneen sijainnin jako on aluksi pois päältä.

LC-Tallin oletuspalvelimella uusi pelaaja ja kutsuja saavat kumpikin 500 pelieuroa, kun kutsuja on suojannut pelitilinsä ennen uuden pelaajan ensimmäistä palvelinrekisteröintiä ja uusi pelaaja suojaa tilinsä pääsyavaimella tai vahvistetulla sähköpostilla. Enintään viidestä uudesta tilistä kutsujaa kohden viimeisen 24 tunnin aikana voi saada palkinnon. Palvelin kirjaa uuden tilin palkinnon kerran ja hyvittää kutsujalle sen seuraavan pilvitallennuksen yhteydessä. Pelkkä linkin avaaminen, aiempi vierastili, oman koodin käyttäminen tai olemassa olevan tilin palautus eivät tuota palkintoa. Peliraha ei ole oikeaa rahaa.

### Pururatakisat
Laajasalon Yliskylän ja Aittasaaren pururatakisoissa kierretään kartan oikeita
ulkoilureittejä 15 portin kautta. Näiden paikallisten kisojen ajat ja palkinnot
tallentuvat pelitallennukseen; kahden alkuperäisen pitkän maastoradan
verkkotulostaulut pysyvät käytössä. Aittasaaren puusilta säilyy puupintaisena.
Havumetsän tiheys, puulajit sekä golfkentän pelilliset väylät ja liput ovat
maisemallisia arvioita, eivät mitattuja puu- tai golfkenttätietoja. Golfkentän
reunoilla ja metsäsaarekkeissa on kuusikkoa ja keskellä pelillinen kallionousu.
Pururatakisoissa kiitolaukka on käytettävissä rodun huippunopeudella;
tavoiteajat säilyvät ennallaan. Vauhdin voi myös pudottaa mutkassa.
Karttalinjaukset: © OpenStreetMap contributors (ODbL).

### Paikalliset metsäalueet
Pelin puustoa on täydennetty Tullisaaren ja Stansvikin mäntyvaltaisissa metsissä,
Kaitalahden ja hopeakaivosten havumetsissä, Pyysaaren harvassa männikössä sekä
Jollaksentien rantakoivikossa, Jollaksen itäisessä kuusi-mäntymetsässä ja
Yliskylän/Tiiliruukinlahden mäntyvaltaisissa sekametsissä, Vartiosaaren
havumetsissä, Tammisalon ja Herttoniemen kartanonpuiston lehtimetsissä sekä
Perä-Jollaksen, Puuskaniemen ja Santahaminan männiköissä.
Vartiosaaren luoteisrinteen kuusikko ja mäntyvaltainen muu saari ovat
maisemallinen sovellus kaupungin maisemaselvityksestä (Helsinki 2022).
https://www.hel.fi/static/public/hela/Kaupunkiymparistolautakunta/Suomi/Paatos/2022/Kymp_2022-12-13_Kylk_39_Pk/C3F8A720-D01A-CE41-97EB-84811CD00000/Liite.pdf#page=36
Paikat ja puulajit ovat pelillisiä arvioita paikallistiedon ja kartan perusteella.
Kaupungin rekisteripuut säilyvät. Aineiston rakennukset, tiet, vesialueet,
kosteikot, avoimet kentät ja rakennustyömaat jätetään vapaiksi.
