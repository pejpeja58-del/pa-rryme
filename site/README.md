# site

Faqja "Sot dhe nesër": ku nuk ka rrymë tani, kur kthehet dhe ku ndalet më vonë. Punon, por ende nuk është publike. Kur del, e thotë [`RREGULLAT.md`](../RREGULLAT.md).

Është faqe statike: nuk ka server, nuk merr asgjë nga faqe të tjera dhe nuk mbledh asgjë për ata që e hapin. Rajoni i zgjedhur ruhet vetëm në shfletuesin e vizitorit. Krejt bashkë peshon rreth 64 KB, që të hapet edhe me internet të dobët.

## Si ndërtohet

Arkivi nuk është publik, por faqja mund të shihet me ditën e shembullit:

```sh
mkdir -p ../prova/pastruar/2026
cp data/shembuj/2026-12-18.json ../prova/pastruar/2026/
node site/ndertoj.js --dosja ../prova --dalja ../faqja --prova 2026-12-18T12:20
npx serve ../faqja
```

`--prova` e ndal orën te një ditë e kaluar, dhe faqja e thotë këtë në krye. Pa të, faqja ndërtohet për sot dhe për katër ditët e ardhshme. Kur te arkivi mungon dita e sotme, komanda ndalet dhe nuk shkruan asgjë.

## Çka ka këtu

| Skedari | Për çka është |
| --- | --- |
| `index.html` | Shablloni i faqes |
| `stili.css` | Pamja, për telefon dhe kompjuter, e çelët dhe e errët |
| `faqja.js` | Renditja, kërkimi dhe tekstet. Punon te shfletuesi dhe te `ndertoj.js`. Rregullën e shkrimeve e përdor edhe fjalori |
| `ndertoj.js` | Komanda që e ndërton faqen nga ditët e pastruara |
| `pa-js.css` | I fsheh butonat kur shfletuesi nuk ka JavaScript |
| `shkronjat` | Sofia Sans, me licencën [OFL](shkronjat/OFL.txt) |

## Rregullat e faqes

- **Nuk thotë kurrë që rryma ka.** Kur orari mbaron, shkruan "Orari mbaroi", sepse puna mund të zgjasë.
- **E thotë kur nuk di.** Rajoni që nuk u lexua, njoftimi bosh, ndërprerja që pret kontrollin dhe lista e paplotë tregohen me fjalë.
- **E thotë kur është e vjetër.** Pas 30 orësh pa lexim të ri del një paralajmërim në krye.
- **Punon edhe pa JavaScript.** Lista e të dy ditëve është në vetë HTML-në.

Kërkimi i gjen fshatrat, lagjet, rrugët dhe komunat, edhe me shkrimin tjetër: `Prugovc` e gjen Prugocin, `Laplje Selo` e gjen Llapllasellën. Kur komuna e një ndërprerjeje nuk dihet, ajo del kur kërkohet rajoni ose stacioni i saj, që të mos fshihet.
