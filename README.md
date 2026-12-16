# Şansa Bak

Ürün çekiliş pazaryeri. Bu sürüm kapalı geliştirme ortamıdır: sanal bakiye kullanır, gerçek ödeme veya lisanslı çekiliş hizmeti değildir.

## Ne yapar?

- Katılımcı çekilişe bilet alır. Biletler %100 dolmadan sonuç üretilmez.
- Kazanan tek bilettir. Kaybeden biletlere nakit iade yoktur.
- Çekiliş bitince kaybeden katılımcıların bir kısmına, yönetim oranına göre **bilet hakkı** yazılır.
- Bilet hakkı başka çekilişte kullanılır, nakde çevrilmez ve fiyat tavanı vardır.
- Süre sonunda dolmayan çekiliş ilan edilen uzatmadan sonra iptal olur; nakit %100, hak ile alınan bilet yine hak olarak iade edilir.
- Şansa Bak ana kiracıdır. ABC OTO kendi alanında bağımsız çekiliş açabilir.

## Kurulum

Yerel PostgreSQL 16 gerekir. Bu makinede Windows servisi yoksa:

```powershell
powershell -File scripts/start-db.ps1
```

Veritabanı: `postgresql://postgres:sansabak@127.0.0.1:5432/sansabak`

```powershell
npm install
npm run db:setup
npm run dev
```

- Arayüz: http://localhost:5173
- API: http://localhost:3001

## Demo hesaplar

Şifre hepsi için `Demo123!`

| Hesap | Rol |
|---|---|
| deniz@sansabak.demo | Katılımcı |
| ece@sansabak.demo | Katılımcı |
| yonetim@sansabak.demo | Platform yönetimi |
| finans@sansabak.demo | Finans hazırlık |
| onay@sansabak.demo | Finans ikinci onay |
| nova@sansabak.demo | Tedarikçi |
| yatirimci@sansabak.demo | Yatırımcı |
| denetci@sansabak.demo | Denetçi |
| admin@abcoto.demo | ABC OTO yöneticisi |
| uye@abcoto.demo | ABC OTO katılımcısı |

Hızlı sonuç için kulaklık çekilişinde 2 bilet kalır. Yönetim ekranındaki **Demo doldur** kalan biletleri havuz kaydıyla tamamlar.

## Bilinen sınırlar

- Gerçek kart, havale, KYC ve ödeme kuruluşu yoktur.
- Sonuç motoru sunucu tarafında kriptografik rastgelelik kullanır; bağımsız dış doğrulama yoktur.
- React Native uygulaması bu sürümde yoktur; web REST sözleşmesi sonraki mobil istemci için hazırdır.
- Kiracı kendi alan adı ve canlı ödeme hesabı bağlamaz.
- Demo bilet adetleri sunum için küçültülmüştür.

POC referansı ayrı klasörde durur: `Sansli_Gunum_V0.1_Devir_Paketi`. Bu repo onun kopyası değildir.

## Yayın

Ayrıntılı adımlar [DEPLOY.md](DEPLOY.md) içindedir. Özet: Neon PostgreSQL, Render API, Netlify arayüz.
