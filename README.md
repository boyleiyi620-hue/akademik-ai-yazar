# Akademik AI Yazar

Web + PWA tabanlı akademik makale **araştırma ve yazma asistanı**. Tamamen ücretsiz servislerle çalışır.

## Özellikler

- **Kaynak araştırması:** OpenAlex, Semantic Scholar, arXiv ve Crossref üzerinden tek sorguyla paralel arama; atıf sayısına göre sıralama, mükerrer filtreleme.
- **Dosya okuma:** PDF (pdfjs-dist ile tarayıcıda metne çevirme), TXT, MD, CSV, BIB, TEX, JSON yükleme.
- **AI yazıcı:** Google Gemini API (ücretsiz katman) ile seçili kaynaklar + yüklenen dosyalar bağlamında bölüm yazma, literatür özeti, research gap analizi, APA 7 kaynakça.
- **PWA:** manifest + service worker; masaüstü ve mobilde ana ekrana kurulabilir.
- **Gizlilik:** API anahtarı ve dosyalar yalnızca tarayıcıda (localStorage) saklanır. Hiçbir backend yok.

## Kurulum

```bash
npm install
npm run dev      # geliştirme
npm run build    # dist/ üretir
```

## Kullanım

1. **Ayarlar** sekmesine gidin ve Gemini API anahtarınızı girin.
   Ücretsiz anahtar: https://aistudio.google.com/apikey
2. **Araştırma** sekmesinde konu arayın, kullanacağınız makaleleri işaretleyin.
3. Kendi PDF'lerinizi **Dosyalarım** sekmesine yükleyin.
4. **AI Yazıcı**'da bölüm isteyin, çıktıyı Markdown olarak indirin.

> ⚠️ API anahtarınızı asla bu repoya commit etmeyin. Anahtar yalnızca sizin tarayıcınızda saklanır.

## Ücretsiz Yayınlama (GitHub Pages)

1. Repoda **Settings → Pages → Source: GitHub Actions** seçin.
2. Aşağıdaki workflow dosyasını `.github/workflows/deploy.yml` olarak ekleyin veya repo köküne gönderin:

```yaml
name: Deploy
on:
  push:
    branches: [main]
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm install --no-audit --no-fund && npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: ./dist
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

3. `main` dalına push yaptığınızda site otomatik yayınlanır.

## Teknoloji

React 18 + Vite, pdfjs-dist, Gemini REST API, OpenAlex / Semantic Scholar / arXiv / Crossref REST API'leri. Lisans: MIT.
