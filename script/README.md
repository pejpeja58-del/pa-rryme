# script

Programi që e mbush arkivin. Është në JavaScript dhe kërkon vetëm [Node.js](https://nodejs.org) 22.2 ose më të ri, pa asnjë paketë tjetër.

## Merr njoftimet

```sh
node script/merr.js --dosja ../pa-rryme-arkiv
```

Komanda e pyet faqen e KEDS-it për shtatë rajone dhe pesë ditë, nga sot e tutje, dhe i ruan përgjigjet origjinale te dosja që i jep. Dosja duhet të jetë jashtë kësaj repoje: origjinalet nuk bëhen publike, siç thonë [rregullat](../RREGULLAT.md).

| Opsioni | Çka bën |
| --- | --- |
| `--dosja` | Ku ruhen origjinalet. Është i detyrueshëm |
| `--nga` | Dita e parë, për shembull `2027-01-31`. Pa të merret dita e sotme |
| `--dite` | Sa ditë merren. Pa të merren pesë |
| `--faqja` | Adresë tjetër në vend të KEDS-it, vetëm për prova |

## Si sillet

- **Ngadalë:** mes dy kërkesave kalon së paku një sekondë.
- **Gabimi nuk është „pa njoftim“:** kur faqja nuk përgjigjet, kërkesa provohet edhe dy herë. Nëse prapë dështon, dita shënohet `gabim` dhe lexohet në kalimin tjetër.
- **Faqja e rënë nuk ngarkohet:** pas tri dështimeve radhazi skripti nuk pyet më.
- **Ditët e humbura kthehen:** çdo kalim i lexon edhe ditët e 30 ditëve të fundit që kanë mbetur pa u lexuar.
- **Ndryshimet ruhen:** kur një njoftim ndryshon ose hiqet, versioni i vjetër mbetet.
- **Viti kontrollohet:** kërkesa ka vetëm ditën dhe muajin, prandaj njoftimi i një viti tjetër nuk ruhet.

Te dosja dalin një skedar për çdo ditë, si `2027/2027-01-31.json`, dhe `kalimet/2027.jsonl`, me një rresht për çdo kalim.

## Nisja automatike

GitHub Actions e nis komandën në orët 01:13, 06:37, 12:41 dhe 18:23 sipas orës së Kosovës. Janë katër orare, sepse nisja mund të vonohet me orë ose të mos vijë fare. Faqja e KEDS-it prapë lexohet më së shumti dy herë në ditë, me së paku nëntë orë mes leximeve, dhe nisjet e tepërta mbarojnë pa e prekur. Njoftimet nuk humbin nga vonesa, sepse çdo kalim lexon pesë ditë përpara.

Nisja është te arkivi privat, sepse aty ruhen origjinalet.

Ajo përdor një version të caktuar të kodit, jo atë më të riun. Kështu asnjë ndryshim i bërë këtu nuk i prek të dhënat private para se ta shikojë dikush.

## Alarmi

Pas çdo kalimi, një punë më vete shikon a shkoi mirë. Kur jo, hap një issue te arkivi privat dhe ia cakton mbajtësit të projektit. Alarmi bie kur:

- asnjë njoftim nuk u lexua, ose kalimi u ndal para se të mbaronte
- disa kërkesa dështuan në dy kalime rresht
- një ditë nuk u kthye dot në rekorde
- [kontrolli](#kontrolli) ndali diçka
- faqja përgjigjet, por për katër ditë nuk jep asnjë njoftim (përveç rreth Vitit të Ri)

Më së shumti një alarm është i hapur. Ai mbyllet vetë kur rregullohet puna.

## Ndarja në ndërprerje

[`ndarja.js`](ndarja.js) e merr tekstin e një njoftimi dhe e ndan në blloqe. Një bllok është një ndërprerje, nga stacioni te arsyeja, me llojin e punimeve nga titulli mbi të.

- **Fillimi:** „Nga TS“, „Në NS“, „Stabilimenti“ dhe format e tjera që i përdor KEDS-i. Lista e trafostacioneve nuk hap blloqe të reja.
- **Fundi:** „Arsyeja“. Kur ajo mungon, blloku mbyllet te stacioni tjetër.
- **Dalja pa stacion** e merr stacionin e bllokut para saj.
- **Përsëritja në anglisht** kapërcehet.

## Ktheje në JSON

```sh
node script/ktheje.js --dosja ../pa-rryme-arkiv
```

Komanda i merr njoftimet e ruajtura dhe i kthen në rekorde sipas [modelit](../data/README.md). Me `--data 2027-01-31` kthehet vetëm ajo ditë. Rezultati mbetet te arkivi:

| Dosja | Çka ka |
| --- | --- |
| `pastruar` | Rekordet që e kaluan kontrollin |
| `dyshimta` | Çka u ndal, bashkë me arsyen. Dita pa gabime nuk ka skedar |
| `pritje` | Emrat që skripti nuk i njohu si vende |


- **Oraret:** kur daljet e një blloku kanë orare të ndryshme, secili orar bëhet rekord më vete.
- **Kodi që mungon** nxirret nga trafostacionet, me shënimin `kod_nga_trafostacioni`.
- **Emrat dhe komunat** vijnë nga [fjalori](../data/README.md#vendet-dhe-komunat). Shkrimi i ri i të njëjtit vend nuk llogaritet si ndryshim i njoftimit.
- **Vendet:** hiqen numrat e rrugëve e të shtëpive, trafostacionet dhe bizneset. „Rr. Sali Nivica“ kalon vetë. Emri pa „Rr.“ kalon vetëm kur del diku tjetër si rrugë në të njëjtin rajon, kur është te fjalori, ose kur e ka miratuar dikush. Fshati i fjalorit, si „Babaj Bokës“, kalon vetë. Emri me inicial, si „F. Fisteku“, kalon vetëm te lista e rrugëve, ose kur është shkurtesë që e njeh fjalori, si „N. Tereza“.
- **Numrat e gjatë** që nuk janë kode të rrjetit hiqen kudo, sepse mund të jenë telefona ose shifra konsumatori.
- **Vendimet** për emrat dhe për çka u ndal ruhen te `vendimet.json` e arkivit, jo këtu. Listat e fshatrave dhe të rrugëve janë te `fjalori.json`, po ashtu te arkivi.

Ditët e vjetra kthehen prapë çdo herë. Kështu një emër i miratuar sot hyn edhe te njoftimet e muajit të kaluar.

## Kontrolli

[`kontrolli.js`](kontrolli.js) është porta e fundit. I lexon vetëm fushat e gata dhe nuk i beson pjesës tjetër të skriptit. Kur gjen gabim, e ndal rekordin dhe e shkruan arsyen. [Modeli](../data/README.md#çka-ndalet) tregon çka ndalet.

Te njoftimet e vitit 2026 u ndalën 13 gjëra. Gjashtë u zgjidhën duke e ndrequr skriptin, dhe kështu u gjetën katër ndërprerje që mungonin, tri prej tyre të shkruara vetëm në anglisht. Shtatë të tjerat i shikoi dikush: një emër vendi u ndreq, dy rekorde hynë pa orar, kurse katër herë njoftimi ishte bosh, i papërfunduar ose me kod të gabuar.

Viti 2026 tani ka 3.520 ndërprerje dhe asnjë rekord në kontroll. Rreth 1.680 emra që fjalori nuk i njeh presin ende dikë t'i shohë.

Kur gabimi është te vetë njoftimi, vendimi shkruhet te `vendimet.json`, nën `shqyrtuar`. Çelësi kopjohet nga `dyshimta/`:

```json
"shqyrtuar": {
  "2027-03-12-51113333-paore: orar i dyshimtë": { "pse": "KEDS-i ka shkruar 10:30 deri 10:30.", "prano": true },
  "2027-03-12 Pejë: njoftim pa tekst": { "pse": "KEDS-i e publikoi njoftimin bosh." }
}
```

Me `prano` rekordi hyn te lista pa orar. Pa të mbetet jashtë, por nuk pret më kontroll.

## Statistikat

```sh
node script/statistikat.js --dosja ../pa-rryme-arkiv --viti 2026
```

Komanda i llogarit numrat e një viti nga ditët e pastruara: sa ndërprerje dhe sa orë, sipas muajit, rajonit, komunës dhe llojit të punimeve. Prej saj i merr numrat edhe faqja [„Viti me numra“](../site/README.md#viti-me-numra), prandaj çdo numër i faqes mund të rillogaritet.

| Opsioni | Çka bën |
| --- | --- |
| `--dosja` | Ku është arkivi. Është i detyrueshëm |
| `--viti` | Pa të merret viti i ditës së djeshme |
| `--deri` | Dita e fundit që numërohet. Dita e sotme dhe ato në vijim nuk numërohen kurrë, sepse mund të ndryshojnë |
| `--json` | Të njëjtët numra si JSON, bashkë me pjesët më të vogla nga të cilat mblidhen |

- **Ndërprerje** është një rekord. Ajo që KEDS-i e hoqi para se të kalonte dita nuk numërohet.
- **Orët janë të daljeve.** Kur dy dalje ndalen nga 3 orë, janë 6 orë.
- **E njëjta orë e një daljeje numërohet një herë.** Kur dy ndërprerje bien njëra mbi tjetrën, ora i takon të parës. Kështu pjesët e japin gjithmonë shumën.
- **Kur bie krejt stacioni, numërohet si një dalje,** sepse njoftimi nuk thotë gjithmonë cilat linja bien.
- **Numri i daljeve** i ka ato që u ndalën së paku një herë. Dalja që del te dy rajone i takon atij ku u njoftua më shpesh. Kodi i shkruar gabim te njoftimi numërohet si dalje më vete.
- **Orë për një dalje** janë orët e rajonit ose të komunës, të ndara me daljet e saj. Vetëm kështu krahasohen, sepse nuk janë njësoj të mëdha.
- **Komuna numërohet sikur të kishte vetëm ndërprerjet e saj.** Dalja që i furnizon dy komuna hyn te të dyja, prandaj komunat nuk mblidhen. Kur ndalet krejt stacioni, njoftimi i rendit të gjitha daljet dhe komunat bashkë; atëherë dalja numërohet vetëm te komunat ku del edhe vetëm, dhe kur nuk del kurrë vetëm, te komuna me më shumë vende.
- **Mesatarja** tregon sa zgjat një ndërprerje. Ato pa orar të qartë nuk hyjnë te ajo.
- **Çka mungon** del bashkë me numrat: njoftimet që nuk u lexuan ose dolën bosh, dhe komunat që nuk i përmend asnjë ndërprerje. Te viti 2026 këto janë Leposaviqi, Zubin Potoku dhe Mitrovica e Veriut.

Numrat e vitit 2026 u llogaritën edhe me një program tjetër, të shkruar veç, dhe dolën njësoj. Një muaj i një rajoni u numërua edhe me dorë nga njoftimet.

## Listat

```sh
npm run listat
```

Komanda i kontrollon [listat e vendeve](../data/README.md#vendet-dhe-komunat) dhe [përkthimet](../site/README.md#gjuhët), dhe për secilin gabim e jep skedarin, rreshtin dhe shpjegimin. Ato i ndreqin edhe njerëz që nuk dinë kod, prandaj mesazhi nuk flet me fjalë programuesish. Te përkthimet del edhe në gjuhën e skedarit. Te një pull request GitHub-i e vë mesazhin pranë vetë rreshtit.

JSON-in komanda e lexon me lexuesin e vet, sepse `JSON.parse` nuk e jep gjithmonë rreshtin dhe nuk e vëren emrin që del dy herë. Testi e krahason me `JSON.parse` te mbi një mijë tekste të prishura.

## Raportet e njerëzve

```sh
KUTIA_CELESI=… node script/raportet.js --dosja ../pa-rryme-arkiv --kutia https://…
```

Komanda i merr nga [kutia](../kutia/README.md) raportet që arkivi ende nuk i ka, dhe i shton te `raporte/2027.jsonl`, nga një rresht për secilin:

```json
{"id":12,"marre":"2027-03-12T18:05Z","vendi":"peje/vitomirice","data":"2027-03-12","nga":"18:30","deri":null}
```

`marre` është koha kur erdhi raporti, sipas orës botërore. `deri` është `null` kur ende nuk kishte rrymë.

Si bëhen prej tyre ndërprerjet e paverifikuara, e thotë [faqja](../site/README.md#raportet-e-njerëzve). Kjo llogaritet prapë sa herë që ndërtohet ajo, prandaj asgjë nuk fshihet: kur një raport është i rremë, rreshtit i shtohet `"hequr":true`. Kështu ai nuk vjen prapë nga kutia.

## Shkarkimi

[`shkarkimi.js`](shkarkimi.js) i bën tre skedarët e një viti: Excel, CSV dhe JSON. Nuk është komandë më vete; e thërret [ndërtuesi i faqes](../site/README.md#merri-të-dhënat).

- **Kolonat** janë te `KOLONAT`, secila me shpjegimin e vet. Kush shton një kolonë e shkruan shpjegimin një herë, dhe ai del te faqja e te fleta e dytë e Excel-it.
- **CSV-ja** ndahet me presje dhe nis me shenjën e UTF-8, që Excel-i t'i shfaqë mirë `ë` dhe `ç`. Excel-i i ndan kolonat sipas cilësimeve të kompjuterit: te kompjuteri që pret pikëpresje, krejt rreshti del në një kolonë. Prandaj për Excel është skedari `.xlsx`.
- **Asnjë qelizë nuk është formulë.** Teksti që do të niste me `=`, `+`, `-` ose `@` e humb atë shenjë.
- **Skedari Excel** shkruhet nga [`xlsx.js`](xlsx.js), pa asnjë paketë. Nga të njëjtat të dhëna del gjithmonë i njëjti skedar.

## Skedarët

| Skedari | Për çka është |
| --- | --- |
| [`merr.js`](merr.js) | Komanda dhe opsionet |
| [`kalimi.js`](kalimi.js) | Radha e kërkesave, pritjet dhe provat |
| [`keds.js`](keds.js) | Një kërkesë te KEDS-i dhe kontrolli i përgjigjes |
| [`arkivi.js`](arkivi.js) | Ruajtja dhe versionet |
| [`ndarja.js`](ndarja.js) | Nga teksti i njoftimit në blloqe |
| [`fushat.js`](fushat.js) | Nga blloku te stacioni, daljet, oraret dhe arsyeja |
| [`vendet.js`](vendet.js) | Ndarja e vendeve nga emrat |
| [`fjalori.js`](fjalori.js) | Një emër për çdo vend, dhe komuna e tij |
| [`bashkimi.js`](bashkimi.js) | Dyfishat dhe ndryshimet mes versioneve |
| [`kontrolli.js`](kontrolli.js) | Çka ndalet para ruajtjes |
| [`ktheje.js`](ktheje.js) | Komanda që e kthen arkivin në JSON |
| [`skema.js`](skema.js) | Kontrolli sipas `data/skema.json` |
| [`statistikat.js`](statistikat.js) | Numrat e një viti |
| [`raportet.js`](raportet.js) | Raportet e njerëzve: marrja nga kutia dhe bashkimi në ndërprerje |
| [`listat.js`](listat.js) | Gabimet e listave dhe të përkthimeve, me rreshtin |
| [`shkarkimi.js`](shkarkimi.js) | Tabela me shpjegimin e kolonave, CSV-ja dhe JSON-i për shkarkim |
| [`xlsx.js`](xlsx.js) | E shkruan skedarin Excel |
| [`nisja.js`](nisja.js) | E dallon skedarin e nisur si komandë nga ai i marrë me `import` |
| [`versioni.js`](versioni.js) | E thotë me fjalë kur Node-i është më i vjetër se ai që duhet |
| [`kufijte.js`](kufijte.js) | E përgatit [`data/kufijte.json`](../data/README.md#kufijtë-e-komunave) për hartën. Niset vetëm kur ndryshojnë kufijtë |
| [`merr.test.js`](merr.test.js), [`ndarja.test.js`](ndarja.test.js), [`fushat.test.js`](fushat.test.js), [`vendet.test.js`](vendet.test.js), [`fjalori.test.js`](fjalori.test.js), [`bashkimi.test.js`](bashkimi.test.js), [`kontrolli.test.js`](kontrolli.test.js), [`statistikat.test.js`](statistikat.test.js), [`raportet.test.js`](raportet.test.js), [`listat.test.js`](listat.test.js), [`shkarkimi.test.js`](shkarkimi.test.js), [`kufijte.test.js`](kufijte.test.js) | Testet, me njoftime të shpikura |

[`shembuj.test.js`](shembuj.test.js) e shkruan [shembullin me dorë](../data/shembuj/2026-12-18.json) si njoftim dhe kërkon që skripti t'i nxjerrë prapë po ato 23 ndërprerje.

Testet nisen me `npm test` dhe nuk e prekin faqen e KEDS-it. GitHub i nis vetë sa herë ndryshon kodi.

## Çka vjen

Shtatë ditë rresht arkivi krahasohet me dorë me faqen e KEDS-it (faza 15).
