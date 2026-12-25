# Kurulum rehberi

## 1. Bilgisayarda çalıştırma

1. https://nodejs.org adresinden **Node.js LTS** kur. VS Code açıksa kapatıp yeniden aç.
2. Zip'e sağ tıkla, **Tümünü ayıkla** de. Zip'in içinden çalıştırma.
3. VS Code: **File > Open Folder** ile `tourist-guide-web` klasörünü seç. İçinde `package.json` görünmeli.
4. **Terminal > New Terminal** aç ve sırayla yaz:

```
npm install
npm run dev
```

Tarayıcı açılmazsa http://localhost:5173 adresine git. Durdurmak için `Ctrl + C`.

**Videoda bitmiş sürümü kullan.** İnternet gerçekten kesilince de açılan sürüm budur:

```
npm run build
npm start
```

Adresi: http://localhost:4000

## 2. Yapay zekayı açma

Anahtar yoksa site demo modunda çalışır. Planı kurallar yapar ve üstte "Demo mode, no live AI" yazar.

1. https://aistudio.google.com/apikey adresinde Google hesabınla bir Gemini anahtarı oluştur. Ücretsiz kota koşullarını o sayfada kontrol et.
2. `.env.example` dosyasını kopyala, kopyanın adını `.env` yap.
3. `GEMINI_API_KEY=` satırının sonuna anahtarı yapıştır, kaydet.
4. Terminalde `Ctrl + C`, sonra tekrar `npm start`.
5. Üstte "Live AI with ..." yazmalı.

`.env` dosyasını kimseye gönderme, videoda gösterme. GitHub'a otomatik olarak yüklenmez.

## 3. GitHub'a yükleme

1. VS Code'da soldaki **Source Control** simgesi, sonra **Publish to GitHub**.
2. **Public repository** seç.
3. GitHub sayfasında `.env` dosyasının olmadığını kontrol et.
4. Linki gizli sekmede aç.

Git bulunamadı derse önce https://git-scm.com adresinden Git kur.

## 4. Canlı link (Render)

1. https://render.com adresine GitHub hesabınla gir.
2. **New > Blueprint** seç ve projeni bağla. Ayarlar `render.yaml` dosyasından gelir.
3. `GEMINI_API_KEY` sorarsa anahtarını yaz. Demo modu için boş bırak.
4. Kurulum bitince verilen `onrender.com` linkini gizli sekmede aç.

Ücretsiz planda site 15 dakika kullanılmazsa uyur, ilk açılış yaklaşık bir dakika sürebilir. Videodan önce linki bir kez aç.

## Sorun çıkarsa

| Sorun | Çözüm |
|---|---|
| `npm is not recognized` | Node.js kurulu değil ya da VS Code yeniden açılmadı |
| `running scripts is disabled` | Terminalde `+` yanındaki oktan **Command Prompt** seç |
| `package.json` bulunamadı | Yanlış klasör açık |
| `EADDRINUSE` | Eski terminal hâlâ çalışıyor, onu kapat |
| "The server cannot be reached" | Terminaldeki program durmuş, yeniden başlat |
| "did not accept the API key" | Anahtar eksik ya da yanlış kopyalanmış |
| Haritada sokaklar yok | İnternet yok, site çizim haritasına geçer |
