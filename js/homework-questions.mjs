// Grade 3 practice bank (Finnish UI). Each entry has one unequivocal
// answer; the first internal choice is the answer before shuffle.
const entry=(id,question,answer,wrong1,wrong2)=>Object.freeze({id,question,choices:Object.freeze([answer,wrong1,wrong2])});
export const SUBJECTS=Object.freeze([{id:'math',label:'Matematiikka'},{id:'geography',label:'Maantieto'},{id:'biology',label:'Biologia'},{id:'english',label:'Englanti'}].map(Object.freeze));
const math=[];
const m=(id,question,a,b,c,format=String)=>math.push(entry('math-'+id,question,...[a,b,c].map(n=>format(n))));
for(let i=0;i<24;i++){
 const a=12+i*2,b=5+i,s=a+b;
 m('add-'+i,'Laske '+a+' + '+b+'.',s,s-5,s+5);
 const x=34+i*2,y=7+i,d=x-y;
 m('sub-'+i,'Laske '+x+' − '+y+'.',d,d-2,d+5);
}
for(let a=2;a<=10;a++)for(let b=a;b<=10;b++)m('mul-'+a+'-'+b,'Laske '+a+' × '+b+'.',a*b,a*(b-1),a*(b+1));
for(let a=2;a<=9;a++)for(let b=2;b<=6;b++)m('div-'+a+'-'+b,'Laske '+(a*b)+' ÷ '+b+'.',a,a-1,a+1);
for(let i=1;i<=9;i++)m('length-'+i,'Kuinka monta senttimetriä on '+i+' metriä?',100*i,10*i,1000*i,n=>n+' cm');
for(let i=1;i<=6;i++){
 m('time-'+i,'Montako minuuttia on '+i+' tuntia?',60*i,60*i-10,60*i+10,n=>n+' min');
 const a=i*3+2;
 m('sequence-'+i,'Mikä on seuraava luku, kun lisäät aina viisi? '+a+', '+(a+5)+', '+(a+10)+', …',a+15,a+14,a+16);
}
const rows=source=>source.trim().split('\n').map(line=>line.split('|'));
const capitals=rows(`fi|Suomen|Helsinki|Turku|Tampere
se|Ruotsin|Tukholma|Göteborg|Malmö
no|Norjan|Oslo|Bergen|Trondheim
dk|Tanskan|Kööpenhamina|Aarhus|Odense
ee|Viron|Tallinna|Tartto|Pärnu
lv|Latvian|Riika|Tallinna|Vilna
lt|Liettuan|Vilna|Riika|Kaunas
is|Islannin|Reykjavík|Oslo|Helsinki
gb|Yhdistyneen kuningaskunnan|Lontoo|Manchester|Liverpool
fr|Ranskan|Pariisi|Lyon|Marseille
de|Saksan|Berliini|Hampuri|München
es|Espanjan|Madrid|Barcelona|Sevilla
it|Italian|Rooma|Milano|Napoli`);
const geoFacts=rows(`eq|Mikä viiva kiertää maapallon keskeltä pohjois- ja etelänavan puolivälissä?|Päiväntasaaja|Pituuspiiri|Napapiiri
map-n|Mihin ilmansuuntaan N tavallisesti osoittaa kartassa?|Pohjoiseen|Etelään|Itään
map-e|Mikä ilmansuunta sijaitsee tavallisessa pohjoiseen suunnatussa kartassa oikealla?|Itä|Länsi|Etelä
map-w|Mikä ilmansuunta on idän vastakohta?|Länsi|Etelä|Pohjoinen
map-s|Mikä ilmansuunta on pohjoisen vastakohta?|Etelä|Itä|Länsi
map-ne|Mikä väli-ilmansuunta on pohjoisen ja idän välissä?|Koillinen|Luode|Lounas
map-sw|Mikä väli-ilmansuunta on etelän ja lännen välissä?|Lounas|Koillinen|Kaakko
map-nw|Mikä väli-ilmansuunta on pohjoisen ja lännen välissä?|Luode|Kaakko|Koillinen
map-se|Mikä väli-ilmansuunta on etelän ja idän välissä?|Kaakko|Luode|Lounas
map-scale|Mitä kartan mittakaava kertoo?|Kartan ja todellisuuden etäisyyksien suhteen|Ilman lämpötilan|Paikan väkiluvun
map-symbol|Mistä näet kartassa käytettyjen merkkien merkitykset?|Merkkien selitteestä|Mittakaavan numerosta|Pohjoisnuolesta
globe|Mikä on karttapallo?|Maapallon pienoismalli|Ilmansuuntien mittari|Lämpömittari
pacific|Mikä valtameri sijaitsee Itä-Aasian ja Amerikkojen länsirannikon välissä?|Tyynimeri|Atlantin valtameri|Intian valtameri
atlantic|Mikä valtameri sijaitsee Euroopan ja Pohjois-Amerikan itärannikon välissä?|Atlantin valtameri|Tyynimeri|Intian valtameri
indian|Mikä valtameri sijaitsee Intian eteläpuolella?|Intian valtameri|Atlantin valtameri|Pohjoinen jäämeri
arctic|Mikä valtameri ympäröi pohjoisnapaa?|Pohjoinen jäämeri|Intian valtameri|Eteläinen jäämeri
med|Mikä meri erottaa Etelä-Euroopan Pohjois-Afrikasta?|Välimeri|Itämeri|Pohjanmeri
baltic|Minkä meren osa Suomenlahti on?|Itämeren|Välimeren|Punaisenmeren
island|Mitä tarkoittaa saari?|Veden kokonaan ympäröimää maa-aluetta|Kahden vuoren välistä laaksoa|Joen leveää suuta
peninsula|Mitä tarkoittaa niemi?|Maahan yhdistyvää, veteen työntyvää aluetta|Veden kokonaan ympäröimää maa-aluetta|Syvää merihautaa
lake|Mikä näistä on järvi eikä meri?|Saimaa|Itämeri|Välimeri
river|Mikä näistä on joki?|Niili|Sahara|Himalaja
sahara|Millä mantereella Saharan aavikko sijaitsee?|Afrikassa|Euroopassa|Australiassa
alps|Millä mantereella Alpit sijaitsevat?|Euroopassa|Etelä-Amerikassa|Afrikassa
antarctica|Mikä manner sijaitsee etelänavan ympärillä?|Etelämanner|Afrikka|Australia
fin-continent|Mihin maanosaan Suomi kuuluu?|Eurooppaan|Aasiaan|Afrikkaan
fin-west|Minkä maan kanssa Suomella on maaraja lännessä?|Ruotsin|Tanskan|Viron
fin-east|Minkä maan kanssa Suomella on pitkä maaraja idässä?|Venäjän|Latvian|Islannin
fin-north|Minkä maan kanssa Suomella on maarajaa pohjoisimmassa Lapissa?|Norjan|Viron|Saksan
fin-city|Mikä näistä kaupungeista sijaitsee Suomessa?|Oulu|Bergen|Tartto
fin-region|Missä Suomen maakunnassa Rovaniemi sijaitsee?|Lapissa|Uudellamaalla|Ahvenanmaalla
desert|Mikä on aavikkojen tavallinen yhteinen piirre?|Vähäinen sademäärä|Aina runsas lumisade|Jatkuva rankkasade
archipelago|Mitä saaristo tarkoittaa?|Saarten muodostamaa aluetta|Yhtä korkeaa vuorta|Maanalaista vesistöä
map-blue|Mitä sininen väri tavallisella maastokartalla usein kuvaa?|Vesistöjä|Teitä|Rakennuksia
map-road|Mitä kartalle piirretty tie esittää?|Kulkureittiä maalla|Pilven muotoa|Maan lämpötilaa
map-direction|Jos kartan pohjoisnuoli osoittaa ylös, missä on etelä?|Alhaalla|Ylhäällä|Oikealla
map-west|Jos kartan pohjoisnuoli osoittaa ylös, missä on länsi?|Vasemmalla|Oikealla|Ylhäällä
map-route|Mikä auttaa selvittämään, kuinka pitkä matka kartalla näkyvien paikkojen välillä on?|Mittakaava|Pohjoisnuoli|Kartan otsikko
country-ocean|Mikä näistä on maa eikä meri?|Ruotsi|Välimeri|Itämeri
finland-flag|Mitkä värit ovat Suomen lipussa?|Sininen ja valkoinen|Punainen ja keltainen|Vihreä ja musta
sweden-flag|Mitkä värit ovat Ruotsin lipussa?|Sininen ja keltainen|Punainen ja valkoinen|Musta ja vihreä
fin-south|Mikä näistä Suomen kaupungeista sijaitsee etelärannikolla?|Helsinki|Rovaniemi|Kuopio
fin-lapland|Mikä näistä alueista sijaitsee Suomen pohjoisosassa?|Lappi|Ahvenanmaa|Uusimaa
fin-turku|Mikä näistä on Suomen kaupunki?|Turku|Tukholma|Oslo
fin-archipelago|Mikä Suomen maakunnista koostuu saarista Itämeressä?|Ahvenanmaa|Lappi|Kainuu
fin-est|Mikä maa on Suomen eteläpuolella Suomenlahden toisella rannalla?|Viro|Norja|Islanti
asia-japan|Missä maanosassa Japani sijaitsee?|Aasiassa|Afrikassa|Euroopassa
europe-italy|Missä maanosassa Italia sijaitsee?|Euroopassa|Aasiassa|Etelä-Amerikassa
africa-kenya|Missä maanosassa Kenia sijaitsee?|Afrikassa|Euroopassa|Aasiassa
south-brazil|Missä maanosassa Brasilia sijaitsee?|Etelä-Amerikassa|Aasiassa|Euroopassa
north-canada|Missä maanosassa Kanada sijaitsee?|Pohjois-Amerikassa|Etelä-Amerikassa|Aasiassa
europe-norway|Missä maanosassa Norja sijaitsee?|Euroopassa|Afrikassa|Aasiassa
asia-china|Missä maanosassa Kiina sijaitsee?|Aasiassa|Euroopassa|Pohjois-Amerikassa
africa-south|Missä maanosassa Etelä-Afrikan valtio sijaitsee?|Afrikassa|Etelä-Amerikassa|Australiassa
lake-river|Mikä näistä on vesistö, joka tavallisesti virtaa kohti järveä tai merta?|Joki|Vuori|Metsä
coast|Mitä rantaviiva erottaa toisistaan?|Maan ja veden|Päivän ja yön|Kesän ja talven
mountain|Mikä on tavallisesti ympäröivää maastoa huomattavasti korkeampi?|Vuori|Laakso|Järvi
valley|Mitä laakso tarkoittaa?|Ympäröivää maastoa matalampaa aluetta|Vuoren huippua|Saarta`);
const geography=[...capitals.map(([id,country,a,b,c])=>entry('geo-capital-'+id,'Mikä on '+country+' pääkaupunki?',a,b,c)),...geoFacts.map(([id,q,a,b,c])=>entry('geo-'+id,q,a,b,c))];
const vocab=rows(`horse|hevonen|horse|cow|sheep
dog|koira|dog|duck|goat
cat|kissa|cat|mouse|rabbit
bird|lintu|bird|fish|frog
fish|kala|fish|horse|bee
rabbit|kani|rabbit|sheep|chicken
cow|lehmä|cow|pig|goat
sheep|lammas|sheep|fox|cow
pig|sika|pig|wolf|dog
butterfly|perhonen|butterfly|dragon|spider
apple|omena|apple|pear|orange
pear|päärynä|pear|peach|banana
banana|banaani|banana|grape|apple
bread|leipä|bread|cheese|rice
milk|maito|milk|juice|water
water|vesi|water|milk|tea
egg|kananmuna|egg|butter|soup
cheese|juusto|cheese|bread|fish
carrot|porkkana|carrot|potato|cucumber
potato|peruna|potato|carrot|tomato
red|punainen|red|blue|yellow
blue|sininen|blue|green|black
green|vihreä|green|white|pink
yellow|keltainen|yellow|purple|red
black|musta|black|brown|orange
white|valkoinen|white|gray|green
pink|vaaleanpunainen|pink|red|black
brown|ruskea|brown|blue|purple
school|koulu|school|park|shop
teacher|opettaja|teacher|doctor|driver
book|kirja|book|pencil|chair
pencil|lyijykynä|pencil|ruler|eraser
desk|pulpetti|desk|window|shoe
door|ovi|door|window|wall
window|ikkuna|window|door|roof
chair|tuoli|chair|table|bed
bed|sänky|bed|chair|shelf
kitchen|keittiö|kitchen|bedroom|garage
garden|puutarha|garden|street|station
bicycle|polkupyörä|bicycle|bus|train
train|juna|train|boat|bike
boat|vene|boat|car|plane
bus|linja-auto|bus|train|helicopter
bridge|silta|bridge|lake|field
forest|metsä|forest|desert|city
lake|järvi|lake|mountain|forest
mountain|vuori|mountain|river|island
snow|lumi|snow|rain|wind
rain|vesisade|rain|snow|sun
cloud|pilvi|cloud|moon|river
moon|kuu|moon|sun|star
sun|aurinko|sun|moon|cloud
summer|kesä|summer|winter|spring
winter|talvi|winter|autumn|summer
spring|kevät|spring|summer|winter
autumn|syksy|autumn|spring|summer
monday|maanantai|Monday|Wednesday|Friday
tuesday|tiistai|Tuesday|Thursday|Saturday
wednesday|keskiviikko|Wednesday|Monday|Sunday
thursday|torstai|Thursday|Tuesday|Friday
friday|perjantai|Friday|Wednesday|Saturday
saturday|lauantai|Saturday|Sunday|Monday
sunday|sunnuntai|Sunday|Tuesday|Thursday
hand|käsi|hand|foot|ear
foot|jalkaterä|foot|hand|nose
eye|silmä|eye|ear|mouth
ear|korva|ear|eye|nose
nose|nenä|nose|mouth|eye
mouth|suu|mouth|hand|ear
shoe|kenkä|shoe|hat|shirt
hat|hattu|hat|sock|coat
shirt|paita|shirt|shoe|glove
sock|sukka|sock|dress|hat
glove|käsine|glove|shoe|scarf
happy|iloinen|happy|sad|tired
sad|surullinen|sad|happy|tall
fast|nopea|fast|slow|quiet
slow|hidas|slow|fast|clean
small|pieni|small|big|warm
big|suuri|big|small|short`);
const grammar=rows(`am|Täydennä: I ___ happy.|am|is|are
is|Täydennä: She ___ my friend.|is|am|are
are|Täydennä: They ___ at school.|are|is|am
he-has|Täydennä: He ___ a blue bike.|has|have|having
we-have|Täydennä: We ___ two horses.|have|has|having
likes|Täydennä: Mia ___ cats.|likes|like|liking
play|Täydennä: They ___ football.|play|plays|playing
hello|Miten sanot englanniksi ”hei” tavatessasi jonkun?|Hello!|Good night!|Thank you!
thanks|Miten sanot ”kiitos” englanniksi?|Thank you!|Good morning!|Goodbye!
goodbye|Miten sanot ”näkemiin” englanniksi?|Goodbye!|Hello!|Please!
please|Miten sanot ”ole hyvä” kohteliaassa pyynnössä englanniksi?|Please|Sorry|Goodbye
sorry|Miten pyydät anteeksi englanniksi?|Sorry!|Hello!|Good night!
good-morning|Miten sanot ”hyvää huomenta” englanniksi?|Good morning!|Good evening!|Good night!
good-night|Miten sanot ”hyvää yötä” englanniksi?|Good night!|Good morning!|Thank you!
name|Miten kysyt englanniksi ”Mikä sinun nimesi on?”|What is your name?|How old are you?|Where are you?
age|Miten kysyt englanniksi ”Kuinka vanha olet?”|How old are you?|What is your name?|Where are you?
how-are-you|Miten kysyt englanniksi ”Mitä kuuluu?”|How are you?|What is this?|Where are you?
i-am-fine|Mitä ”I am fine.” tarkoittaa?|Minulle kuuluu hyvää.|Minulla on nälkä.|Olen koulussa.
sit-down|Mitä ”Sit down.” tarkoittaa?|Istu alas.|Nouse seisomaan.|Juokse nopeasti.
stand-up|Mitä ”Stand up.” tarkoittaa?|Nouse seisomaan.|Istu alas.|Mene kotiin.
plural-book|Mikä on sanan book monikko?|books|bookes|bookies
pronoun-she|Mikä englannin sana tarkoittaa tyttöön viittaavaa hän-sanaa?|she|he|we
pronoun-he|Mikä englannin sana tarkoittaa poikaan viittaavaa hän-sanaa?|he|she|they
pronoun-we|Mikä englannin sana tarkoittaa me?|we|they|I
possessive-my|Täydennä: This is ___ book. (minun)|my|your|his
possessive-our|Täydennä: This is ___ house. (meidän)|our|his|your`);
const nums=rows(`1|one|two|three
2|two|three|four
3|three|five|eight
4|four|five|six
5|five|six|seven
6|six|seven|eight
7|seven|eight|nine
8|eight|nine|ten
9|nine|five|two
10|ten|two|one
11|eleven|twelve|twenty
12|twelve|twenty|two
13|thirteen|thirty|three
14|fourteen|forty|four
15|fifteen|fifty|five
16|sixteen|sixty|six
17|seventeen|seventy|seven
18|eighteen|eighty|eight
19|nineteen|ninety|nine
20|twenty|twelve|two
30|thirty|thirteen|three
40|forty|fourteen|four
50|fifty|fifteen|five`);
const english=[...vocab.map(([id,word,a,b,c])=>entry('eng-vocab-'+id,'Mikä on englanniksi ”'+word+'”?',a,b,c)),...grammar.map(([id,q,a,b,c])=>entry('eng-grammar-'+id,q,a,b,c)),...nums.map(([n,a,b,c])=>entry('eng-number-'+n,'Miten lukusana '+n+' kirjoitetaan englanniksi?',a,b,c))];
const biology=`kidukset|Millä kala hengittää?|kiduksilla|keuhkoilla|evillä
hyonteisjalat|Montako jalkaa hyönteisellä on?|kuusi|kahdeksan|neljä
hamahakki|Montako jalkaa hämähäkillä on?|kahdeksan|kuusi|kymmenen
lintupeite|Mikä peittää linnun ihoa?|höyhenet|suomut|karvat
kalapeite|Mikä peittää useimpien kalojen ihoa?|suomut|höyhenet|karvat
nisakkaanpoikanen|Mitä nisäkkään poikanen syö ensimmäiseksi?|emon maitoa|ruohoa|siemeniä
perhonen|Mikä perhosen toukasta kehittyy ennen aikuista perhosta?|kotelo|muna|nuijapää
nuijapaa|Minkä eläimen poikanen nuijapää on?|sammakon|kalan|linnun
juuret|Millä kasvin osalla kasvi ottaa vettä maasta?|juurilla|kukilla|siemenillä
lehdet|Missä kasvin osassa yhteyttäminen pääosin tapahtuu?|lehdissä|juurissa|siemenissä
yhteyttaminen|Mistä kasvi saa energiaa yhteyttämiseen?|auringon valosta|kuun valosta|mullan hajusta
happi|Mitä kaasua kasvit tuottavat yhteyttäessään?|happea|heliumia|vetyä
hiilidioksidi|Mitä kaasua kasvit ottavat ilmasta yhteyttämiseen?|hiilidioksidia|heliumia|vetyä
siemen|Mistä uusi koivu voi kasvaa?|siemenestä|kivestä|itiöstä
kuusi|Mikä näistä puista on havupuu?|kuusi|koivu|haapa
koivu|Mikä näistä puista on lehtipuu?|koivu|mänty|kuusi
lehtikuusi|Mikä havupuu pudottaa neulasensa syksyllä?|lehtikuusi|mänty|kataja
manty|Mikä puu kasvattaa käpyjä ja pitkiä neulasia pareittain?|mänty|vaahtera|pihlaja
valkorunko|Minkä puun runko on valkoinen ja tuohinen?|koivun|männyn|kuusen
pihlaja|Minkä puun marjat ovat punaisissa tertuissa?|pihlajan|koivun|kuusen
terho|Minkä puun hedelmä terho on?|tammen|koivun|haavan
mustikka|Minkä värinen kypsä mustikka on?|sininen|keltainen|valkoinen
puolukka|Mikä näistä on punainen metsämarja?|puolukka|mustikka|juolukka
suomarja|Mikä oranssi marja kasvaa suolla?|hilla|mustikka|vadelma
kielo|Mikä on Suomen kansalliskukka?|kielo|voikukka|ruusu
karhu|Mikä on Suomen kansalliseläin?|karhu|hirvi|susi
joutsen|Mikä on Suomen kansallislintu?|laulujoutsen|varis|kurki
kansalliskala|Mikä on Suomen kansalliskala?|ahven|hauki|lohi
kansallispuu|Mikä on Suomen kansallispuu?|rauduskoivu|kuusi|tammi
karhutalvi|Miten karhu viettää talven?|talviunessa|muuttaa etelään|ui meressä
siilitalvi|Miten siili viettää talven?|horroksessa|muuttaa etelään|pesii puussa
orava|Miten orava valmistautuu talveen?|kerää ruokavarastoja|muuttaa etelään|kaivautuu pohjamutaan
muuttolintu|Mikä näistä on muuttolintu?|pääskynen|talitiainen|harakka
paikkalintu|Mikä näistä linnuista viettää talvenkin Suomessa?|talitiainen|haarapääsky|käki
janis|Minkä väriseksi metsäjäniksen turkki vaihtuu talveksi?|valkoiseksi|vihreäksi|siniseksi
hirvi|Mikä on Suomen suurin hirvieläin?|hirvi|metsäkauris|poro
kasvinsyoja|Mikä näistä eläimistä on kasvinsyöjä?|hirvi|susi|ilves
petoelain|Mikä näistä eläimistä on peto?|ilves|jänis|hirvi
sekasyoja|Mikä näistä eläimistä syö sekä kasveja että lihaa?|karhu|hirvi|jänis
saukko|Mikä näistä nisäkkäistä on taitava uimari?|saukko|orava|siili
lepakko|Mikä nisäkäs osaa lentää?|lepakko|orava|siili
pollo|Milloin useimmat pöllöt saalistavat?|yöllä|keskipäivällä|vain sateella
tikka|Mikä lintu hakkaa puuta nokallaan?|tikka|pääskynen|lokki
kaki|Mikä lintu munii muiden lintujen pesiin?|käki|varis|talitiainen
kyy|Mikä käärme on Suomessa myrkyllinen?|kyy|rantakäärme|vaskitsa
matelija|Mikä näistä on matelija?|sisilisko|sammakko|ahven
sammakkoelain|Mikä näistä on sammakkoeläin?|rupikonna|sisilisko|kyy
mehilainen|Mitä mehiläinen kerää kukista?|mettä|multaa|kiviä
polytys|Mikä kuljettaa siitepölyä kukasta toiseen?|kimalainen|kastemato|etana
kastemato|Missä kastemato elää?|maassa|puun latvassa|meren pinnalla
muurahaiset|Mikä eläin rakentaa keon neulasista?|muurahainen|mehiläinen|perhonen
sieni|Mikä näistä on sieni?|kantarelli|sammal|saniainen
karpassieni|Mikä näistä sienistä on myrkyllinen?|punakärpässieni|kantarelli|herkkutatti
sammal|Mikä kasvi peittää metsän pohjaa pehmeänä mattona?|sammal|voikukka|vehnä
sydan|Mikä elin pumppaa verta?|sydän|vatsa|keuhkot
keuhkot|Millä elimillä ihminen hengittää?|keuhkoilla|munuaisilla|vatsalla
aivot|Mikä elin ohjaa ajattelua ja liikkeitä?|aivot|sydän|maksa
luuranko|Mikä tukee ihmisen kehoa sisältä?|luuranko|iho|hiukset
aistit|Millä aistilla haju havaitaan?|hajuaistilla|kuuloaistilla|näköaistilla
kuulo|Millä elimellä ihminen kuulee?|korvalla|silmällä|nenällä
maitohampaat|Miksi lapsen ensimmäisiä hampaita kutsutaan?|maitohampaiksi|viisaudenhampaiksi|rautahampaiksi
varsa|Miksi hevosen poikasta kutsutaan?|varsaksi|vasikaksi|karitsaksi
vasikka|Miksi lehmän poikasta kutsutaan?|vasikaksi|varsaksi|kiliksi
karitsa|Miksi lampaan poikasta kutsutaan?|karitsaksi|porsaaksi|varsaksi
hevosenruoka|Mitä hevonen luonnostaan syö eniten?|heinää|lihaa|kalaa
kavio|Mikä hevosella on jalan päässä?|kavio|räpylä|tassu
ravintoketju|Mistä ravintoketju tavallisesti alkaa?|kasvista|pedosta|haaskansyöjästä`.split('\n').map(line=>{const [id,...rest]=line.split('|');return entry('bio-'+id,...rest);});
export const QUESTION_BANKS=Object.freeze({math:Object.freeze(math),geography:Object.freeze(geography),biology:Object.freeze(biology),english:Object.freeze(english)});
function shuffle(source,random){
 const items=[...source];
 for(let i=items.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[items[i],items[j]]=[items[j],items[i]];}
 return items;
}
export function drawHomework(subject,random=Math.random){
 if(!Object.hasOwn(QUESTION_BANKS,subject))throw new RangeError('Tuntematon oppiaine: '+subject);
 return shuffle(QUESTION_BANKS[subject],random).slice(0,20).map(({id,question,choices})=>{
  const answers=shuffle(choices,random);
  return {id,question,choices:answers,correct:answers.indexOf(choices[0])};
 });
}
