# site

Faqja e projektit: ku nuk ka rrymë tani, kur kthehet, dhe sa herë, sa orë e pse ka mbetur pa rrymë secili vend. Punon, por ende nuk është publike. Kur del, e thotë [`RREGULLAT.md`](../RREGULLAT.md).

Është faqe statike: nuk ka server, nuk merr asgjë nga faqe të tjera dhe nuk mbledh asgjë për ata që e hapin. Jashtë del vetëm [raporti](#raportet-e-njerëzve) që e dërgon vetë njeriu. Rajoni i zgjedhur ruhet vetëm në shfletuesin e vizitorit. Krejt bashkë peshon rreth 90 KB, që të hapet edhe me internet të dobët. Historia e një vendi merret vetëm kur hapet ai: më së shumti 40 KB, sipas komunës.

## Si ndërtohet

Arkivi nuk është publik, por faqja mund të shihet me [ditën e shembullit](../data/shembuj/2026-12-18.json) dhe me një vit histori të shpikur:

```sh
npm run prova
```

Faqja hapet te `http://localhost:8026` dhe ndërtohet prapë sa herë që ruan një skedar. Kur te kodi ose te një listë ka gabim, mbetet ajo e fundit që punonte, dhe komanda e thotë çka duhet ndrequr. Pjesa pa internet provohet te veglat e shfletuesit: F12, „Network“, „Offline“, pastaj rifreskoje faqen.

Kush e ka arkivin e ndërton faqen e vërtetë:

```sh
node site/ndertoj.js --dosja ../pa-rryme-arkiv --dalja ../faqja
```

Ajo del për sot dhe për katër ditët e ardhshme, me krejt historinë që ka arkivi deri dje. Kur te arkivi mungon dita e sotme, komanda ndalet dhe nuk shkruan asgjë. Me `--prova 2026-12-18T12:20` ora ndalet te një ditë e kaluar, dhe faqja e thotë këtë në krye.

## Çka ka këtu

| Skedari | Për çka është |
| --- | --- |
| `index.html` | Shablloni i faqes |
| `si-numerohet.html` | Si bëhet një njoftim numër, me një ditë të vërtetë si shembull. Testet e krahasojnë me [shembullin e 18 dhjetorit](../data/shembuj/2026-12-18.json) |
| `viti.html` | Shablloni i faqes „Viti me numra“ |
| `shkarko.html` | Shablloni i faqes „Merri të dhënat“ |
| `stili.css` | Pamja, për telefon dhe kompjuter, e çelët dhe e errët |
| `gjuha.js` | Përkthimi, shumësi, numrat, datat dhe emrat e vendeve |
| `gjuhet` | Përkthimet në [serbisht](gjuhet/sr.json) dhe [anglisht](gjuhet/en.json) |
| `kerkimi.js` | Cilat shkrime janë i njëjti vend, cili vend del i pari dhe cilat ndërprerje i takojnë. Rregullën e shkrimeve e përdor edhe fjalori i skriptit |
| `faqja.js` | Renditja dhe tekstet e listës "Sot dhe nesër" |
| `lagjja.js` | Faqja e një vendi: gjendja tani, ditët dhe orët, muajt dhe arsyet |
| `raporti.js` | Raportet e njerëzve: formulari, çka pranohet dhe lista „Raporte të paverifikuara“ |
| `butonat.js` | Butonat, fusha e kërkimit dhe linket. Vetëm ky prek shfletuesin |
| `numrat.js` | Titujt, harta, vizatimet dhe tabelat e faqes „Viti me numra“. Përdoret vetëm kur ndërtohet faqja |
| `shkarko.js` | Linket e skedarëve për shkarkim dhe shpjegimi i kolonave. Përdoret vetëm kur ndërtohet faqja |
| `harta.js` | Kur prek një komunë te harta, numrat e saj dalin mbi të |
| `ndertoj.js` | Komanda që e ndërton faqen, skedarët e historisë dhe ata për shkarkim nga ditët e pastruara |
| `prova.js` | Komanda që e hap faqen te kompjuteri yt, me ditën e shembullit dhe histori të shpikur |
| `sw.js` | E ruan në telefon faqen e hapur herën e fundit, që të dalë edhe pa internet |
| `pa-js.css` | I fsheh butonat kur shfletuesi nuk ka JavaScript |
| `shkronjat` | Sofia Sans, me licencën [OFL](shkronjat/OFL.txt) |

## Rregullat e faqes

- **Nuk thotë kurrë që rryma ka.** Kur orari mbaron, shkruan "Orari mbaroi", sepse puna mund të zgjasë.
- **E thotë kur nuk di.** Rajoni që nuk u lexua, njoftimi bosh, ndërprerja që pret kontrollin dhe lista e paplotë tregohen me fjalë.
- **E thotë kur njoftimet nuk e përmendin një komunë.** Për Leposaviqin, për shembull, shkruan se nuk dihet kur ndalet rryma, jo se nuk ka ndërprerje. Kjo del nga arkivi vetë, pasi të ketë së paku një vit të plotë.
- **E thotë kur është e vjetër.** Pas 30 orësh pa lexim të ri del një paralajmërim në krye, dhe faqja nuk thotë më se për sot nuk ka ndërprerje, sepse ndërkohë mund të ketë dalë një njoftim.
- **Punon edhe pa JavaScript.** Lista e të dy ditëve është në vetë HTML-në.

## Gjuhët

Faqja del në shqip, në serbisht te `sr/` dhe në anglisht te `en/`. Kush e ndërron gjuhën mbetet te i njëjti vend.

- **Tekstet shkruhen shqip te vetë kodi:** `t('Tani pa rrymë')` te skedarët `.js` dhe `{{Tani pa rrymë}}` te shabllonet. Përkthimet janë te `gjuhet`, me tekstin shqip si çelës. Kush e ndryshon tekstin shqip e ndryshon edhe çelësin; testet e tregojnë tekstin që mbeti pa përkthim.
- **Përkthimi ndreqet te rreshti i vet.** Vendet si `{ora}` mbushen vetë dhe duhet të mbeten. Fjalët mes `[ ]` bëhen link. Gabimin e shkrimit e tregon `npm run listat`, me rreshtin dhe në atë gjuhë.
- **Fjala ndjek numrin.** Serbishtja thotë `1 sat`, `3 sata` dhe `5 sati`, prandaj tekste të tilla kanë `one`, `few` dhe `other`.
- **Askush nuk e shkarkon gjuhën që nuk e lexon.** Përkthimet hyjnë te skedarët kur ndërtohet faqja.
- **Arsyeja mbetet ashtu si te njoftimi,** shqip. Te gjuhët e tjera para saj del lloji i punimeve.
- **Komunat** dalin me emrin e secilës gjuhë. Fshatrat te serbishtja dalin me [emrin e tyre serbisht](../data/README.md#vendet-dhe-komunat), kur e kemi, kurse rrugët dhe lagjet mbeten si te njoftimi.

Përkthimin serbisht ende nuk e ka lexuar dikush që e ka gjuhë të nënës. Kush gjen gabim, [e ndreq vetë ose e thotë me një issue](../CONTRIBUTING.md#na-srpskom).

## Pa internet

Kur ndalet rryma, shpesh ndalet edhe interneti. Prandaj faqja që u hap një herë hapet edhe pa të, bashkë me historinë e vendeve që u panë. Ajo i ka edhe katër ditët në vijim, kështu që edhe faqja e djeshme e tregon ndërprerjen e sotme.

- **Kur ka internet, vlejnë gjithmonë të dhënat e reja.** Kur ai është shumë i dobët, pas katër sekondash del faqja e ruajtur.
- **Pa internet del një shënim në krye,** me kohën kur janë lexuar njoftimet.
- **Shkarkimet nuk ruhen,** sepse janë të mëdha.

## Shpejtësia dhe qasja

Faqja matet me [Lighthouse](https://developer.chrome.com/docs/lighthouse), si me telefon mesatar dhe internet 4G të ngadaltë. Te matja e fundit, më 2 janar 2027, secila faqe në të tri gjuhët mori 96 deri 100 pikë për shpejtësi dhe 100 për qasje. Nën 90 nuk duhet të bjerë.

- **Faqja nuk lëviz derisa hapet.** Shkronjat e telefonit e zënë vendin e shkronjave tona derisa të arrijnë ato, dhe kush vjen me link të një vendi e pret vendin e vet, jo listën e krejt Kosovës.
- **Kërkimi gatitet pak nga pak,** që telefoni i dobët të mos ngrijë.
- **Çdo gjë bëhet me tastierë,** dhe lexuesi i ekranit e dëgjon sa ndërprerje dalin pas çdo zgjedhjeje.
- **Ngjyra nuk është kurrë e vetmja shenjë.** Edhe numrat e hartës janë te tabela.
- **Shkronjat mund të dyfishohen** dhe asgjë nuk del jashtë ekranit.

## Kërkimi

Te fusha shkruhet fshati, lagjja, rruga ose komuna, dhe nën të dalin vendet, i pari ai që kërkohet. Krahas vendit shkruan komuna, dhe ndërprerja e radhës kur ka. Kur nuk ka, propozimi nuk thotë asgjë.

- **Shkrimi nuk ka rëndësi.** Pa `ë` e `ç`, me mbaresë ose me emrin tjetër: `peje`, `Pejës`, `qagllavice`, `Laplje Selo`, `Dragodan`. Kur ka një gabim, del emri i përafërt, por merret vetëm kur njeriu e pranon.
- **Emri që është në disa komuna** del për secilën. I pari është ai i rajonit të zgjedhur, pastaj ku ndalet rryma sot, pastaj komuna më e madhe. `dardania peje` e gjen drejt.
- **Më mirë një rresht më shumë.** Kur njoftimi shkruan vetëm `Stanoc`, ndërprerja del edhe te Stanoci i Poshtëm. Kur komuna e saj nuk dihet, mjafton emri.
- **Emri serbisht** gjen të njëjtin vend, me latinicë, pa shenja ose me cirilicë: `Čaglavica`, `djakovica`, `Добрево`. Fshatrat i gjen kështu te faqja serbisht dhe anglisht, komunat te të tria.
- **Edhe rrugët gjenden,** kur i ka përmendur së paku një njoftim. Në qytete KEDS-i shpesh i shkruan vetëm ato.
- **Linku ndahet.** `#prizren/ortakoll` e hap faqen e asaj lagjeje, `#komuna/prizren` listën e krejt komunës.

Fjalori (`kerkimi.json`, rreth 16 KB, me emrat serbisht 27 KB) merret pasi faqja të jetë hapur. Kur nuk arrin, kërkohet vetëm te ndërprerjet e këtyre ditëve.

Te viti 2026, rreth 28.900 emra nga 3.520 ndërprerje u kërkuan pa `ë` e `ç` dhe pa komunë: te 99,9% ndërprerja u gjet përmes propozimeve, te 90% me të parin. Pjesa tjetër janë zakonisht emra që i kanë disa qytete, si `Rr. Adem Jashari`.

## Faqja e vendit

Kush e zgjedh vendin e vet, e sheh a ka rrymë tani dhe kur kthehet, ndërprerjen e radhës, dhe për çdo vit sa ditë, sa orë e pse. Çdo ditë hapet, që të shihet prej nga vjen numri.

Para numrave faqja e thotë gjithmonë se defektet nuk hyjnë te ata, dhe sa ishin ato sipas ZRRE-së. Shpjegimin për lexuesit e ka `si-numerohet.html`. Rregullat e plota janë këto:

- **Numërohet njoftimi që e përmend vendin** ose një pjesë të tij, si `Barilevë te xhamia`, te komuna e vet. Njoftimi pa komunë të njohur nuk numërohet.
- **Ngjashmëria nuk mjafton.** `Rruga e Talinocit` është rrugë e Ferizajt, jo fshati, dhe `Qendra Tregtare` nuk është qendra e qytetit.
- **E njëjta orë numërohet një herë.** Kur dy dalje ndalen në të njëjtën kohë, orët nuk mblidhen dyfish.
- **Shuma është e vendit, jo e një shtëpie.** Ajo tregon sa kohë rryma ishte ndalur diku aty. Një shtëpi zakonisht e merr rrymën nga një dalje e vetme, prandaj krahas shumës del edhe dalja që u ndal më gjatë.
- **Dita e sotme hyn kur mbaron orari i saj.** Dita pa orar të qartë numërohet si ditë, por pa orë.
- **Nuk numërohen** defektet, [reduktimet](../data/README.md#ngjarjet), dhe ndërprerjet që KEDS-i i hoqi para se të kalonte dita.
- **E thotë çka nuk di.** Te lagjet e qyteteve shkruan se KEDS-i shpesh i përmend vetëm rrugët, dhe për çdo vit tregon sa njoftime të rajonit nuk u lexuan ose dolën bosh.

Rregullat u provuan duke i numëruar me dorë katër vende nga njoftimet e vitit 2026: një në Prishtinë, një në Prizren, një në Pejë dhe një në Drenas. Prova gjeti disa gabime të fjalorit, dhe pasi u ndreqën, çdo ditë dhe çdo orë doli njësoj.

## Raportet e njerëzve

Kush mbeti pa rrymë pa njoftim e raporton te faqja e vendit të vet: ditën, orën kur u ndal dhe orën kur u kthye. Formulari del vetëm kur faqja ndërtohet me adresën e [kutisë](../kutia/README.md), ku shkojnë raportet:

```sh
node site/ndertoj.js --dosja ../pa-rryme-arkiv --dalja ../faqja --raporto https://…
```

Te `npm run prova` ai punon pa kuti të vërtetë. Hape `#peje/vitomirice`: për 18 dhjetorin aty pret një raport i shpikur, 08:00 deri 09:30. Dërgoje edhe ti të njëjtin dhe rifreskoje faqen: ndërprerja del te lista.

- **Asnjë numër nuk varet prej tyre.** Raportet dalin te një skedar i vetin, `raportet.json`, të cilin nuk e lexojnë as historia, as viti me numra, as shkarkimi. Testi e ndërton faqen me mijëra raporte të rreme, dhe kërkon që çdo skedar tjetër të mbetet i njëjtë.
- **Një raport i vetëm nuk del.** Duhen së paku dy për të njëjtin vend, me më së shumti 90 minuta mes fillimeve. Ora që shfaqet është mesorja e tyre, prandaj një orë e shkruar gabim nuk e zhvendos. Mbi 20 raporte nuk numërohen më, që numri i madh të mos duket si provë.
- **Hiqen orët që KEDS-i i kishte lajmëruar.** Kur puna zgjati më shumë se njoftimi, mbetet vetëm koha pas tij.
- **Telefoni i mban mend raportet e veta,** që një njeri të mos numërohet si dy. Kush don vërtet, e anashkalon, dhe pikërisht për këtë raportet mbeten të paverifikuara.
- **Nuk ka fushë për tekst,** që askush të mos shkruajë emra ose telefona.
- **Te qyteti i madh kërkohet lagjja ose rruga,** sepse „Prishtinë“ nuk tregon se ku. Qyteti me më pak se pesë lagje te fjalori raportohet vetë, te faqja e komunës së tij.
- **Dalin 30 ditët e fundit.** Si merren nga kutia dhe si hiqet një raport i rremë, e thotë [`script`](../script/README.md#raportet-e-njerëzve).

## Viti me numra

Kosova për një vit, te `viti-2026.html`: sa orë u ndal një dalje në secilën komunë, ndërprerjet sipas muajit, dhe sa zgjasin sipas llojit të punimeve. Në fund janë tabelat me krejt numrat. Linku është në fund të kryefaqes.

- **Numrat i jep [komanda e statistikave](../script/README.md#statistikat),** me rregullat e saj. Faqja vetëm i shkruan, prandaj nuk mund të thotë diçka tjetër.
- **Titujt shkruhen vetë.** Kur ndryshon muaji ose lloji që prin, ndryshon edhe titulli. Me të verdhë është ajo për të cilën flet ai.
- **Viti e merr faqen** kur arkivi e ka që nga 1 janari dhe ka ndërprerje në së paku dy muaj. Derisa të mbarojë viti, faqja e thotë deri kur janë numrat.
- **Harta dhe tabela kanë të njëjtat shifra.** Ngjyra vjen nga orët e plota për një dalje, ato që shkruhen te tabela. Hapi i shkallëve zgjidhet vetë, që të jenë më së shumti pesë.
- **Mesatarja** e një komune ose e një lloji punimesh del vetëm kur ka së paku dhjetë ndërprerje. Komuna që ka më pak mbetet me vija.
- **Pa JavaScript** harta i ka ngjyrat, kurse numrat i jep tabela. Edhe lexuesi i ekranit i merr prej saj.
- **E thotë çka mungon:** njoftimet që nuk u lexuan ose dolën bosh, dhe komunat që nuk i përmend asnjë njoftim.

## Merri të dhënat

Te `shkarko.html` merren krejt ndërprerjet e arkivit, një vit për skedar: `.xlsx` për Excel, `.csv` për programe të tjera dhe `.json` me të gjitha fushat. Skedarët i bën [`shkarkimi.js`](../script/README.md#shkarkimi), sa herë që ndërtohet faqja. Linku është në fund të kryefaqes dhe në fund të vitit me numra.

- **Një rresht është një ndërprerje.** Prandaj numri i rreshtave del i njëjtë me numrin te viti me numra, përveç ndërprerjeve që KEDS-i i hoqi. Ato janë te skedari, me gjendjen `hequr`, dhe faqja e thotë sa janë.
- **Dita hyn pasi të kalojë,** si te numrat e tjerë të faqes.
- **Minutat janë të ndërprerjes, jo të daljeve.** Shuma e tyre nuk i jep orët e vitit me numra, dhe faqja e thotë këtë para se dikush t'i mbledhë.
- **Secila kolonë ka shpjegim,** te faqja dhe te fleta e dytë e Excel-it.
- **E thotë çka mungon:** njoftimet që nuk u lexuan ose dolën bosh, dhe rreshtat ku lista e vendeve mund të mos jetë e plotë.
