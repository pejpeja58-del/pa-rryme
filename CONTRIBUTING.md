# Si të kontribuosh

Projektin e bëjnë më të mirë edhe ata që nuk dinë kod: kush e njeh mirë komunën e vet, kush flet serbisht, kush gjen një gabim. Shkruaj në gjuhën që e ke më lehtë. Ky udhëzues është shkurt edhe [na srpskom](#na-srpskom) dhe [in English](#in-english).

> **Nuk ke rrymë tani?** Këtu askush nuk mund ta kthejë. Thirre KEDS-in pa pagesë: 0800 791 00.

## Çka nuk shkruhet këtu

Çka shkruan te GitHub-i e sheh kushdo, dhe mbetet te historia edhe kur e fshin. Prandaj kurrë:

- emra njerëzish, numra telefoni, shifra konsumatori ose numra shtëpish
- njoftime të KEDS-it të kopjuara krejt, si tekst ose si foto. Mjaftojnë dita, rajoni dhe fjala që është gabim

Kur gjen këtu diçka të tillë, ose një problem sigurie, mos hap issue. Përdor [raportin privat](SECURITY.md).

Ndërprerjet që KEDS-i nuk i lajmëroi nuk shkruhen këtu. Për to është formulari te faqja e secilit vend, që hapet bashkë me faqen.

## Pa kod

**Më e lehta** është një [issue](https://github.com/pejpeja58-del/pa-rryme/issues/new/choose): zgjedh formularin, shkruan çka di, dhe ndryshimin e bën dikush tjetër. Detyra të vogla për fillim ka [kjo listë](https://github.com/pejpeja58-del/pa-rryme/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22). Kush e merr njërën, e shkruan aty me një fjali, që të mos e bëjnë dy veta.

**Mund ta bësh edhe vetë,** te faqja e GitHub-it, pa instaluar asgjë. Duhet vetëm një llogari. Nuk mund të prishësh gjë, sepse ndryshimi shikohet para se të hyjë.

| Çka di ti | Skedari | Si shkruhet |
| --- | --- | --- |
| Një fshat shkruhet edhe ndryshe te njoftimet | [`data/vendet.json`](https://github.com/pejpeja58-del/pa-rryme/edit/main/data/vendet.json) | `"Drenoc": ["Dranoc"],` |
| Mungon një lagje e qytetit | [`data/lagjet.json`](https://github.com/pejpeja58-del/pa-rryme/edit/main/data/lagjet.json) | `"Tavnik": [],` |
| Mungon emri serbisht i një fshati, ose është gabim | [`data/vendet-sr.json`](https://github.com/pejpeja58-del/pa-rryme/edit/main/data/vendet-sr.json) | `"Drenoc": "Drenovac",` |
| Një fjali e faqes nuk tingëllon mirë | [`sr.json`](https://github.com/pejpeja58-del/pa-rryme/edit/main/site/gjuhet/sr.json) ose [`en.json`](https://github.com/pejpeja58-del/pa-rryme/edit/main/site/gjuhet/en.json) | ndryshohet vetëm pjesa pas `:` |

1. Hape skedarin nga tabela. Herën e parë shtyp „Fork this repository“, dhe GitHub-i e hap kopjen tënde.
2. Gjeje komunën me Ctrl+F, pastaj vendin, dhe ndryshoje. Thonjëzat, kllapat dhe presja në fund të rreshtit duhet të mbeten.
3. Shtyp „Commit changes…“, shkruaj me një fjali çka ndryshove, pastaj shtyp „Propose changes“.
4. Shtyp „Create pull request“, përgjigju pyetjeve dhe shtype edhe një herë.

Para se ta shtosh një emër:

- **Duhet ta dish vetë,** ose ta thotë një dokument i komunës. Mos kopjo nga Google Maps ose OpenStreetMap, sepse licencat e tyre nuk përputhen me këtë listë.
- **Emri shkruhet pa mbaresë:** `Komoran`, jo `Komorani`.
- **Mbaresat, `ë`, `ç` e `q` dhe shkronjat dyshe** i njeh vetë programi. `Vragolia` dhe `Vragolli` nuk duhet të shtohen te `Vragoli`.
- **Mahallat me emrin e një familjeje** nuk shtohen, sepse tregojnë kush jeton aty.

## Me kod

Duhen [Node.js](https://nodejs.org) 22.2 ose më i ri, dhe Git. Asgjë tjetër nuk instalohet. Shtyp „Fork“ te GitHub-i, pastaj:

```sh
git clone https://github.com/EMRI-YT/pa-rryme.git
cd pa-rryme
npm test
npm run prova
```

`npm run prova` e hap faqen te kompjuteri yt, me një ditë të vërtetë dhe me histori të shpikur, dhe e ndërton prapë sa herë që ruan një skedar. Kur Windows-i nuk e lejon `npm`, shkruaj `node --run test` dhe `node --run prova`.

- **Kodi është shqip,** edhe komentet dhe testet. Kush nuk e flet, le të shkruajë anglisht, dhe emrat i ndërrojmë bashkë.
- **Sjellja e re vjen me test.** Njoftimet, emrat e njerëzve dhe kodet e testeve janë të shpikura.
- **Asnjë paketë e re.** Projekti punon vetëm me atë që kanë Node-i dhe shfletuesi.
- **Faqja duhet t'i hapet kujtdo:** pa JavaScript, me telefon të vjetër, me internet të dobët dhe me lexues ekrani. Si matet kjo, e thotë [`site`](site/README.md#shpejtësia-dhe-qasja).
- **Teksti i ri i faqes** do edhe serbishten dhe anglishten. Kur nuk i di, thuaje te pull requesti, dhe i shkruan dikush tjetër.
- **Një punë për një herë.** Për ndryshim të madh hap së pari një issue, që të mos punosh kot.

Çka bën secila pjesë: [`script`](script/README.md), [`site`](site/README.md), [`data`](data/README.md).

## Çka ndodh pastaj

1. GitHub-i e kontrollon vetë ndryshimin. Herën e parë kontrolli pret derisa ta lejojë mbajtësi i projektit.
2. Kur del një kryq i kuq, hape „Files changed“. Te listat dhe te përkthimet gabimi shkruan pranë rreshtit. Ndreqe aty, te i njëjti pull request: tri pikat e skedarit, pastaj „Edit file“.
3. Mbajtësi e lexon, pyet kur diçka nuk është e qartë, dhe e pranon ose e thotë pse jo.
4. Emri yt i GitHub-it mbetet te historia e projektit.

## Edhe këto

- **Inteligjenca artificiale** mund të ndihmojë, por për atë që dërgon përgjigjesh ti. Lexoje, provoje dhe thuaje te pull requesti. Për emrat e vendeve dhe për serbishten ajo nuk është burim.
- **Licenca:** duke e dërguar ndryshimin pajtohesh që ai të dalë me [licencën e projektit](README.md#licenca).
- **Sjellja:** vlejnë [rregullat e sjelljes](CODE_OF_CONDUCT.md).
- **Ngece diku?** Atëherë gabimi është i këtij udhëzuesi. Na e thuaj me një issue.

## Na srpskom

Možete pomoći i bez programiranja. Najlakše je da otvorite [issue](https://github.com/pejpeja58-del/pa-rryme/issues/new/choose) na srpskom i napišete šta ne valja. Najviše nam treba neko kome je srpski maternji jezik: prevod još niko takav nije pročitao.

Možete ga ispraviti i sami, na samom GitHub-u. Rečenice su u [`sr.json`](https://github.com/pejpeja58-del/pa-rryme/edit/main/site/gjuhet/sr.json), a nazivi sela u [`vendet-sr.json`](https://github.com/pejpeja58-del/pa-rryme/edit/main/data/vendet-sr.json). Menja se samo deo posle dvotačke. Delovi kao `{ora}` i zagrade `[ ]` moraju da ostanu.

1. Otvorite datoteku i prvi put kliknite na „Fork this repository“.
2. Ispravite, pa kliknite na „Commit changes…“ i „Propose changes“.
3. Kliknite na „Create pull request“, odgovorite na pitanja i kliknite još jednom.

GitHub zatim sam proverava izmenu. Ako nešto nedostaje, poruka stoji pored reda, i na srpskom. Ne pišite imena ljudi, telefone, šifre potrošača ni kućne brojeve. Ako nemate struju, pozovite KEDS: 0800 791 00.

## In English

You can help without writing code: open an [issue](https://github.com/pejpeja58-del/pa-rryme/issues/new/choose) in English, or fix a sentence in [`en.json`](https://github.com/pejpeja58-del/pa-rryme/edit/main/site/gjuhet/en.json) right on GitHub. Change only the part after the colon, and keep marks such as `{ora}` and `[ ]`.

For code you need Node.js 22.2 or newer, and nothing else. `npm test` runs the tests, and `npm run prova` opens the site on your computer, with one real day and an invented history. The code, comments and tests are in Albanian. If you do not speak it, write in English and we will rename things together. New behaviour needs a test, and the project takes no dependencies.

Never post people's names, phone numbers, customer numbers or house numbers. If you find any here, or a security problem, use the [private report](SECURITY.md). If you used AI, say so, and check the result yourself.
