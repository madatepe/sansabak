# Şansa Bak yayın rehberi

Bu sürüm sanal bakiyeli demodur. Netlify yalnızca arayüzü yayınlar. API Render’da, veritabanı Neon’da durur.

Sıra önemli: önce Neon, sonra Render, en son Netlify.

## 1. Neon: PostgreSQL

1. [https://console.neon.tech](https://console.neon.tech) adresine girin, hesap açın.
2. **New project** deyin. İsim: `sansabak`. Bölge olarak Europe seçin.
3. **Connection string** değerini kopyalayın. `sslmode=require` içermelidir.
4. Bu metni kimseyle paylaşmayın. Render’da `DATABASE_URL` olarak kullanılacak.

## 2. GitHub: kodu yükleyin

Proje henüz Git deposu değil. Netlify ve Render GitHub’dan çeker.

1. [https://github.com/new](https://github.com/new) ile boş bir repo açın. İsim: `sansabak`. README eklemeyin.
2. Bu klasörde:

```powershell
git init
git add .
git commit -m "Prepare Şansa Bak for Netlify, Render, and Neon"
git branch -M main
git remote add origin https://github.com/KULLANICI/sansabak.git
git push -u origin main
```

`.env` dosyaları `.gitignore` içindedir; şifreler GitHub’a gitmez.

## 3. Render: API

1. [https://dashboard.render.com](https://dashboard.render.com) hesabı açın, GitHub’ı bağlayın.
2. **New +** → **Web Service** → `sansabak` reposunu seçin.
3. Ayarlar:
   - Runtime: Node
   - Build command: `npm install --include=dev && npm run build --workspace=apps/api && npm run prisma:generate --workspace=apps/api && npm run prisma:push --workspace=apps/api`
   - Start command: `npm run start --workspace=apps/api`
   - Health check: `/health`
4. Environment:
   - `DATABASE_URL` = Neon connection string
   - `JWT_SECRET` = uzun rastgele bir metin
   - `CORS_ORIGIN` = önce `http://localhost:5173` yazın; Netlify adresi oluşunca virgülle ekleyin
   - `JWT_EXPIRES_IN` = `7d`
5. Deploy bitsin. Adres örneği: `https://sansabak-api.onrender.com`
6. Tarayıcıda `https://sansabak-api.onrender.com/health` açın. `{"ok":true}` görmelisiniz.

İlk demo verisi için Render Shell veya kendi bilgisayarınızdan Neon’a bir kez seed gerekir:

```powershell
$env:DATABASE_URL="NEON_BAGLANTI_CUMLESI"
npm run db:seed
```

Seed mevcut tabloları siler. Canlıda tekrar çalıştırmayın.

Ücretsiz Render servisi uykuya geçer; ilk istek 30–60 saniye sürebilir.

## 4. Netlify: arayüz

Ekrandaki **Build now** ajanını kullanmayın. **Import a Git repository** → **GitHub** seçin.

1. `sansabak` reposunu seçin.
2. Build ayarları `netlify.toml` dosyasından gelir:
   - Build command: `npm install && npm run build --workspace=apps/web`
   - Publish directory: `apps/web/dist`
3. **Environment variables** ekleyin:
   - Key: `VITE_API_URL`
   - Value: `https://sansabak-api.onrender.com`  
     Sonda `/` olmasın.
4. **Deploy** deyin.
5. Çıkan adresi kopyalayın, örneğin `https://sansabak.netlify.app`.

## 5. CORS’u bağlayın

Render’da `CORS_ORIGIN` değerini şöyle güncelleyin:

```text
http://localhost:5173,https://sansabak.netlify.app
```

Kaydedince Render API’yi yeniden başlatır.

## 6. Kontrol

1. Netlify adresini açın.
2. `deniz@sansabak.demo` / `Demo123!` ile girin.
3. Çekiliş listesi ve cüzdan görünmeli.

Giriş olmazsa sırayla bakın: `/health`, `VITE_API_URL`, `CORS_ORIGIN`, Neon `DATABASE_URL`.
