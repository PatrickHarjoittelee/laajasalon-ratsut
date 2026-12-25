# Kartta-aineistot

Tee sama kartan yksityiskohtia koskeva päivitys kaikkiin kartta-aineistoihin. Käytä samaa mallinnuskoodia ja samaa aineistoversiota koko kartalle, alussa valituille alueille ja myöhemmin ladattaville alueille. Säilytä paikalliset maamerkit ja aluekohtaiset erot.

Kun karttalähteet, aluejako tai pakkaustapa muuttuvat, suorita projektin juuressa `node tools/regions.mjs`. Lisää yhteinen pohja sekä kaikkien alueiden muuttuneet paketit samalle PR:lle. Älä muokkaa paketteja käsin.

Aja `node dev/regions.test.mjs` ennen yhdistämistä. Jos lähteet ja julkaistavat paketit poikkeavat, päivitä koko pakettisarja ja aja testi uudelleen.
