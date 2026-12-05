# Apex Home Services — Google Ads hisoboti (2026-12-04)

Manba: Google Ads akkaunti (ocid 8697726941), "Все время" davri, soat zonasi GMT+05:00. Hisobot 4 dekabr 2026 holatiga.

## 1. Statistika

Kampaniya: **Search - Appliance and HVAC - Nassau Suffolk** (Maximize Clicks, $10/kun, 14 ta kalit so'z).

| Ko'rsatkich | Butun davr (30 noy – 4 dek) |
|---|---|
| Ko'rsatuvlar | 5 |
| Kliklar | 0 |
| CTR | 0 % |
| Xarajat | $0,00 |
| Konversiyalar | 0 |

**Muhim:** to'liq yoqilgan davr hali boshlanmagan. Reklama jadval bo'yicha **juma 4 dek 19:00 (Toshkent) dan dushanba 7 dek 19:00 gacha** ishlaydi (= 09:00 ET juma → 09:00 ET dushanba, jami 72 soat). Hozirgi 5 ko'rsatuv to'liq ishlash bo'lmagan davrdan. Shu sababli real CTR, CPC va lead narxi hali **ma'lum emas**. Pastdagi raqamlar kuzatuv emas, **stsenariy**.

Keyword Planner ham ishonchli hajm bermadi: akkauntda xarajat yo'qligi uchun har bir kalit so'z uchun faqat "10–100" oralig'i chiqdi, shuning uchun prognozda ishlatilmadi.

## 2. Kod tomonida nima qilingan

Commit `32961e4` (feat: Google Ads attribution and conversion measurement), `main` ga push qilingan, Vercel prod da env o'zgaruvchilari bor.

- **Attribution:** `gclid`, `gbraid`, `wbraid`, `utm_*` sessiya davomida saqlanadi, serverda whitelist qilinadi, `service_requests.attribution` ga yoziladi, adminda va Telegram xabarida ko'rinadi. Landing path va referrer host ham yoziladi (migratsiya `20261204100000`, qo'llangan).
- **GA4:** `page_location` faqat ruxsat etilgan reklama parametrlarini olib o'tadi, boshqa query va hash tashlanadi. Book Now URL sinxronizatsiyasi reklama parametrlarini saqlaydi.
- **Konversiya:** `form_submit` endi `event_id` (UUID, takrorlanishdan himoya) yuboradi. Faqat muvaffaqiyatli yuborishda ishlaydi, sinovlar bilan.
- **Rozilik darvozasi:** barcha tag va tigger'lar `analytics_allowed = true` bo'lganda ishlaydi (`NEXT_PUBLIC_ANALYTICS_READY=true`).
- **Hujjatlar:** `docs/GOOGLE_ADS_CONVERSION_SETUP.md`, `docs/LEGAL_APPROVAL_REQUIRED.md`.

**GTM (GTM-5JLZPN4Q), Version 5 nashr qilindi:** `Apex - Conversion Linker`, `Apex - Google Ads - form_submit`, `Apex - Google Ads - phone_click`, triggerlar va `Apex - event_id` o'zgaruvchisi. Avtomatik qo'shilgan `Google Ads AW-18603757791` tagi rozilik darvozasi orqali ishlashi uchun `Apex - init` ga o'tkazildi. GA4 da `form_submit` kalit hodisa qilindi.

**Ads tomonida:** konversiya ID `AW-18603757791`; `form_submit` (Primary) label `wVDtCJG6gsUdEN-h-6ZF`; `phone_click` label `_vN7CIOjh8UdEN-h-6ZF`. Kampaniya 6 ta NY okrugi, haftalik jadval, tugash sanasi 7 dek.

**Tekshirilmagan:** haqiqiy test so'rov bilan konversiya Ads'da yozilishi; Ads "Interactive phone numbers" shartlari (egasi qabul qiladi).

### Boshqa AI/dasturchi uchun prompt

```
Context: Apex Home Services (Next.js App Router, Supabase, Vercel, GTM-5JLZPN4Q, GA4 G-50J6LW5JET).
Already done (commit 32961e4): ad-click attribution (gclid/gbraid/wbraid/utm_*) captured per
session, whitelisted server-side and stored in service_requests.attribution with landing path and
referrer host; GA4 page_location keeps only allowlisted ad params; form_submit pushes an event_id
UUID used as the Google Ads Transaction ID; all analytics gated by NEXT_PUBLIC_ANALYTICS_READY and
the analytics_allowed dataLayer flag. GTM Version 5 is live with Conversion Linker plus Google Ads
conversion tags for form_submit (label wVDtCJG6gsUdEN-h-6ZF) and phone_click
(label _vN7CIOjh8UdEN-h-6ZF), conversion ID AW-18603757791.
Do NOT: use /l/<token> as a Google Ads final URL (strips query), invent business facts, or add
dependencies without need. Read node_modules/next/dist/docs before writing Next.js code.
Next tasks: (1) submit a test lead with ?gclid=test&utm_source=google and confirm the Ads tag fires
with a UUID transaction ID and the attribution row is stored, then delete the test request;
(2) once real leads exist, compare Ads conversions against service_requests rows (bots can fire
form_submit); (3) consider offline conversion import of the gclid for qualified leads.
Run npm run lint, typecheck and build before handoff.
```

## 3. Lead prognozi (stsenariy, kuzatuv emas)

Taxminlar: CPC va lead narxi oraliqlari sohaviy manbalardan ([99calls: appliance repair CPC ~$10,28, lead ~$37–55](https://blog.99calls.com/2026/06/12/google-ads-appliance-repair-lead-costs/)); sayt konversiya darajasi manbalarda 4,8–8,2 % ([WordStream](https://www.wordstream.com/blog/google-ads-benchmarks-2026), [Search Engine Land](https://searchengineland.com/google-ads-costs-rising-but-conversion-rates-improved-in-2025-477927)). Bular sotuvchi bloglari, Apex'ning o'z ma'lumoti emas. "Lead" = forma yoki qo'ng'iroq bosishi; hammasi ham haqiqiy ish bo'lmaydi.

**Bu hafta oxiri (72 soat, ~$30):** CPC ~$10 da ~3 klik, 0–1 lead. Maqsad lead emas, **konversiya zanjirini tekshirish**.

**Oylik ($10/kun ≈ $304, ~30 klik):**

| Stsenariy | Konversiya darajasi | Lead / oy | Narx / lead |
|---|---|---|---|
| Konservativ (yangi akkaunt) | 3 % | ~1 | ~$340 |
| Asosiy | 8 % | ~2–3 | ~$125 |
| Yaxshi (qo'ng'iroq bilan, sohaviy lead narxi) | ~20 % | ~6 | ~$50 |

CPC $6–13 oralig'ida kliklar 23–50 oralig'ida bo'ladi. **$30/kun ($912/oy)** bilan natija taxminan 3 baravar: ~3 / ~7 / ~18 lead.

Xulosa: $10/kun byudjet bilan realistik kutilma **oyiga 1–6 lead**. Statistik ishonchli xulosa uchun kamida 100 klik kerak, ya'ni oyiga ~$1000.

## 4. Keyingi oy rejasi (agar kampaniya davom ettirilsa)

Hozirgi tugash sanasi 7 dek. Davom ettirish sanani uzaytirishni talab qiladi, bu egasining qarori.

| Hafta | Ish | Mezon |
|---|---|---|
| 1 (4–7 dek) | Test lead yuborish, Ads konversiya holatini tekshirish. Birinchi 72 soatda stavka/byudjetni o'zgartirmaslik. | Tag test so'rovda ishladi, attribution adminda ko'rindi |
| 2 | Qidiruv so'rovlari hisoboti, salbiy kalit so'zlar. Eski `/contact` konversiyasini Secondary qilish. | Keraksiz klik ulushi kamaydi |
| 3 | Reklama matnlarini sinash, qo'ng'iroq/manzil assetlari, Quo qo'ng'iroqlari bilan solishtirish. | CTR va qo'ng'iroq soni |
| 4 | Oylik tahlil: CPC, lead narxi, haqiqiy ishlar. Byudjet qarori. | Lead narxi ≤ ish daromadining ~30 % ; ~15–30 konversiyadan keyin Maximize Conversions ni ko'rib chiqish |

Egasidan kerak: Ads "Interactive phone numbers" shartlarini qabul qilish, qaysi leadlar "malakali" ekanini belgilash, byudjet qarori.
