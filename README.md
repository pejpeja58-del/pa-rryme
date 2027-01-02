# Pa Rrymë

[![Testet](https://github.com/pejpeja58-del/pa-rryme/actions/workflows/testet.yml/badge.svg?branch=main)](https://github.com/pejpeja58-del/pa-rryme/actions/workflows/testet.yml)

**Arkiv i hapur i ndërprerjeve të planifikuara të rrymës në Kosovë.** Kush mbeti pa rrymë, kur, sa orë dhe pse.

[Faqja e KEDS-it](https://www.keds-energy.com/shq/punime-ne-rrjet/njoftime-per-punime-ne-rrjet/) i shfaq njoftimet vetëm për pesë ditë. Pa Rrymë i ruan, që secili të mund ta shohë lagjen e vet ndër muaj dhe vite.

> **Gjendja:** në ndërtim, faza 27 nga 30. Këtu janë rregullat, [udhëzuesi për kontribues](CONTRIBUTING.md), modeli i të dhënave, një ditë e plotë si shembull, fjalori i vendeve me komunat e tyre, komandat që i marrin njoftimet dhe i kthejnë në JSON, dhe faqja: lista "Sot dhe nesër", kërkimi, faqja e secilit vend me sa herë, sa orë e pse ka mbetur pa rrymë, shpjegimi si numërohet, viti me numra e me hartën e komunave, dhe të dhënat për shkarkim si Excel, CSV dhe JSON. Është gati edhe formulari për ndërprerjet që KEDS-i nuk i lajmëroi, por hapet bashkë me faqen. Faqja është në shqip, serbisht dhe anglisht. Arkivi e ka krejt vitin 2026, me 3.520 ndërprerje. Leximi automatik dy herë në ditë është në provë. Arkivi dhe faqja ende nuk janë publikë.

## Si do të punojë

1. Një skript i lexon njoftimet e KEDS-it dy herë në ditë.
2. Çdo ndërprerje bëhet një rekord JSON, pa të dhëna personale.
3. Faqja i tregon ndërprerjet sipas lagjes: sa herë, sa orë dhe pse.

## Rruga

- [x] **Themeli:** rregullat, modeli i të dhënave dhe shembujt e parë
- [ ] **Skripti:** njoftimi kthehet vetë në JSON
- [ ] **Automatizimi:** arkivi mbushet çdo ditë (në provë)
- [ ] **Faqja:** kërkim sipas lagjes
- [ ] **Shifrat:** statistika, hartë dhe shkarkim
- [ ] **Komuniteti:** udhëzues për kontribues dhe versioni 1.0 (jemi këtu)

## Çka ka në këtë repo

| Vendi | Për çka është |
| --- | --- |
| [`data`](data) | Modeli i të dhënave, skema, fjalori i vendeve dhe rekordet e pastruara |
| [`script`](script) | Programi që i merr dhe i pastron njoftimet |
| [`site`](site) | Faqja publike |
| [`kutia`](kutia) | Programi ku bien raportet e njerëzve |
| [`RREGULLAT.md`](RREGULLAT.md) | Çka marrim, çka heqim dhe kur bëhet publik arkivi |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Si të ndihmosh, me kod dhe pa kod |

## Çka duhet ta dish për të dhënat

- **Arkivi ende nuk është publik.** Del kur KEDS-i jep pëlqimin, ose kur një jurist konfirmon se pëlqimi nuk duhet.
- **Mbulon vetëm ndërprerjet e planifikuara.** Ndërprerjet e paplanifikuara ishin rreth 60% e orëve pa rrymë për konsumator në vitin 2025, sipas [raportit vjetor të ZRRE-së](https://www.ero-ks.org/zrre/sites/default/files/Publikimet/Raportet%20Vjetor/Raporti%20vjetor%202025.pdf) (f. 131), dhe ato nuk janë këtu. Njerëzit do të mund t'i raportojnë te faqja, por raportet dalin veçmas, si të paverifikuara, dhe [nuk hyjnë te asnjë numër](RREGULLAT.md#raportet-e-njerëzve).
- **Orët janë sipas njoftimit,** jo të matura në terren.
- **Veriu mungon.** Te njoftimet e vitit 2026 nuk ka asnjë ndërprerje për Leposaviqin, Zubin Potokun dhe Mitrovicën e Veriut, kurse nga Zveçani dalin vetëm disa fshatra. Kjo nuk do të thotë që atje rryma nuk u ndal.

## Kontribuo

Nuk duhet të dish kod. Mund t'i lidhësh shkrimet e fshatrave të komunës sate, ta shtosh lagjen që mungon, ose ta lexosh përkthimin serbisht, nëse e ke gjuhë të nënës. Hapat i ka [udhëzuesi për kontribues](CONTRIBUTING.md), kurse detyrat e vogla për fillim janë [te issue-t](https://github.com/pejpeja58-del/pa-rryme/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22).

Mos shkruaj askund emra njerëzish, telefona, shifra konsumatori ose adresa, sepse issue-t i sheh kushdo. Vlejnë edhe [rregullat e sjelljes](CODE_OF_CONDUCT.md).

## Licenca

Kodi ka licencën [MIT](LICENSE). Rekordet në `data` do të dalin me [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), kur arkivi të bëhet publik. Kufijtë e komunave te [`data/kufijte.json`](data/README.md#kufijtë-e-komunave) janë © kontribuesit e OpenStreetMap, me licencën [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).

Projekti është i pavarur dhe nuk ka lidhje me KEDS-in, KESCO-n, KOSTT-in ose ZRRE-në.

## In English

Pa Rrymë ("without power" in Albanian) is an open archive of planned power outages in Kosovo. It collects the notices published by KEDS, the distribution operator, removes any personal data, and will let anyone look up their neighbourhood and download the records.

The project is at an early stage: the rules, the data model, one full example day, a dictionary of places with their municipalities, the commands that fetch the notices and turn them into JSON, and the site itself are here: the "today and tomorrow" list, the search, a page for each place showing how often, how long and why its power was cut, an explanation of how the numbers are counted, a page with the year in figures, including a map by municipality, and a download page with the records as Excel, CSV and JSON. A form for unannounced cuts is ready too; such reports are shown separately as unverified and never enter the statistics. The site is in Albanian, Serbian and English. The municipal boundaries are © OpenStreetMap contributors, ODbL. The archive and the live site are not public yet.

You can help in Albanian, Serbian or English, with or without code: see [how to contribute](CONTRIBUTING.md#in-english).

## Na srpskom

Pa Rrymë („bez struje“ na albanskom) je otvorena arhiva planiranih isključenja struje na Kosovu. Prikuplja obaveštenja KEDS-a, uklanja lične podatke i pokazuje za svako mesto koliko puta, koliko sati i zašto je ostalo bez struje. Stranica je na albanskom, srpskom i engleskom.

Projekat je u izradi, a arhiva i stranica još nisu javne. Srpski prevod još nije pregledao niko kome je to maternji jezik. Kako da pomognete, i bez programiranja, piše u [uputstvu](CONTRIBUTING.md#na-srpskom).
