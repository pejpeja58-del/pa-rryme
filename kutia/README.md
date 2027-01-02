# kutia

Programi i vogël ku bien [raportet e njerëzve](../site/README.md#raportet-e-njerëzve). Faqja është statike dhe nuk ka ku t'i ruajë vetë, prandaj kjo është e vetmja pjesë e projektit që ka nevojë për server. Punon te [Cloudflare Workers](https://developers.cloudflare.com/workers/) me planin falas, dhe raportet i mban te databaza D1.

Kutia ende nuk është hapur. Pa të, faqja nuk e ka formularin.

## Çka ruan

Vendin, ditën, orën kur u ndal rryma, orën kur u kthye, dhe kohën kur erdhi raporti. Asgjë tjetër: as adresën e internetit, as llojin e telefonit, as gjuhën. Kush dërgon edhe fusha të tjera, ato nuk ruhen.

## Si mbrohet

- **Nuk ka ku të shkruhet tekst.** Vendi është pjesa e linkut të tij, si `peje/vitomirice`. Ora nuk mund të jetë në të ardhmen, as më shumë se shtatë ditë prapa. Testi kërkon që kutia dhe formulari të pranojnë saktësisht të njëjtat orë.
- **Dërgon vetëm faqja.** Një faqe tjetër nuk mund të dërgojë raporte përmes vizitorëve të vet.
- **Më së shumti 20 raporte në minutë** nga e njëjta lidhje. Kufiri nuk është më i ulët, sepse te interneti i telefonit shumë njerëz e kanë të njëjtën adresë. Numërimi mbahet vetëm në kujtesë.
- **Raportet i merr vetëm arkivi,** që e ka çelësin. Kutia i fshin pas 30 ditësh.
- **Nuk vjen faturë.** Kur kalohet kufiri i planit falas, kutia nuk pranon më deri të nesërmen. Faqja dhe arkivi punojnë edhe pa të.

Kush don vërtet të dërgojë raporte të rreme, i kalon këta kufij. Prandaj mbrojtja kryesore është [rregulli](../RREGULLAT.md#raportet-e-njerëzve) që asnjë numër nuk llogaritet nga raportet.

## Si hapet

Duhen [Node.js](https://nodejs.org) dhe një llogari falas te Cloudflare. Te kjo dosje:

1. Te `wrangler.jsonc` shkruaje adresën e faqes te `FAQJA`, pa rrugën pas saj.
2. `npx wrangler login`, pastaj `npx wrangler deploy`. Kjo e hap kutinë bashkë me databazën, dhe e jep adresën e saj.
3. `npx wrangler secret put CELESI`. Çelësi është një fjalë e gjatë dhe e rastit. Nuk shkruhet te asnjë skedar.

Me adresën që doli ndërtohet [faqja](../site/README.md#raportet-e-njerëzve), dhe me të njëjtin çelës i merr raportet [arkivi](../script/README.md#raportet-e-njerëzve).

## Prova

`npm run prova` e përdor të njëjtin kod pa asnjë llogari: raportet i shkruan te dosja `prova`. Me `npx wrangler dev` kutia niset te ky kompjuter ashtu si te Cloudflare-i, me databazë të vetën.
