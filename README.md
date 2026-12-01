# 🏥 Hastane Nöbet ve Duyuru Panosu

[![CI](https://github.com/Darkweeber/hastane-nobet-panosu/actions/workflows/ci.yml/badge.svg)](https://github.com/Darkweeber/hastane-nobet-panosu/actions/workflows/ci.yml)
![JavaScript](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?logo=javascript&logoColor=black)
![Bağımlılık](https://img.shields.io/badge/bağımlılık-yok-brightgreen)
[![Lisans: MIT](https://img.shields.io/badge/lisans-MIT-green.svg)](LICENSE)

Hastane koridorları, bekleme alanları ve hemşire istasyonlarındaki TV'ler için **günün nöbetçileri ve duyurular** ekranı.
Sunucu, veritabanı ya da kurulum gerektirmez; bir tarayıcıda açmanız yeterli.

**🔗 Canlı demo:** https://darkweeber.github.io/hastane-nobet-panosu/
&nbsp;·&nbsp; **Yönetim:** https://darkweeber.github.io/hastane-nobet-panosu/yonetim.html

![Pano ekranı](docs/pano.jpg)

## ✨ Özellikler

**Pano (TV ekranı)**
- Büyük saat ve Türkçe tarih, birim birim **bugünün nöbetçileri** ve dahili numaraları
- **Nöbet değişim saati** desteği: saat 08:00'den önce hâlâ dünkü nöbetçiler gösterilir
- Otomatik dönen duyurular; **önemli** duyurular kırmızı vurguyla öne alınır, süresi dolanlar kendiliğinden kalkar
- Alt bantta kayan yazıyla **yarının nöbetçileri**
- Gece yarısı ve değişim saatinde kendini yeniler; `F` tuşuyla tam ekran

**Yönetim sayfası**
- Nöbet ekleme/silme, haftalık görünüm ve **yazdırılabilir nöbet listesi**
- Başlangıç–bitiş tarihli duyurular (yayında / planlandı / süresi doldu)
- Kurum adı, değişim saati ve duyuru geçiş süresi ayarları
- JSON olarak dışa/içe aktarma; hatalı kayıtlar ayıklanır, geçerliler korunur
- Aynı bilgisayarda açık olan pano, yönetimde yapılan değişikliği **anında** gösterir

![Yönetim sayfası](docs/yonetim.png)

## 🚀 Kullanım

### Tek bilgisayar (en basit)
1. Depoyu indirin ve `index.html` dosyasını TV'ye bağlı bilgisayarın tarayıcısında açın.
2. Aynı tarayıcıda `yonetim.html` sayfasını açıp nöbetleri ve duyuruları girin.
3. Panoda `F` tuşuna basarak tam ekrana geçin.

> Veriler tarayıcının yerel depolamasında (localStorage) tutulur. Gizli pencere kullanmayın.

### Birden fazla ekran
1. Yönetim sayfasında **JSON olarak dışa aktar** ile verileri indirin.
2. Dosyayı `veri.json` adıyla sitenin kök klasörüne koyun (IIS, Apache, GitHub Pages…). Biçim için [`veri.ornek.json`](veri.ornek.json) dosyasına bakın.
3. Ekranlar `index.html` adresini açtığında veriyi bu dosyadan okur ve 5 dakikada bir yeniler.

Veri önceliği: **tarayıcıda kayıtlı veri → `veri.json` → örnek veri**.

## 🗂️ Veri biçimi

```json
{
  "ayarlar": { "kurum": "Örnek Devlet Hastanesi", "degisimSaati": "08:00", "duyuruSuresiSn": 12 },
  "birimler": ["Acil Servis", "Dahiliye"],
  "nobetler": [
    { "tarih": "2026-12-01", "birim": "Acil Servis", "ad": "Dr. Ayşe Yılmaz", "dahili": "2100" }
  ],
  "duyurular": [
    { "baslik": "HBYS bakımı", "metin": "…", "baslangic": "2026-12-01", "bitis": "2026-12-06", "oncelik": "yuksek" }
  ]
}
```

`birimler` panodaki sıralamayı belirler; listede olmayan birimler sona eklenir.

## 🧪 Geliştirme

```bash
npm test          # Node.js yerleşik test çalıştırıcısı ile birim testleri (bağımlılık yok)
npm start         # http://localhost:8080 üzerinde yerel sunucu
```

```
.
├── index.html          # Pano (TV ekranı)
├── yonetim.html        # Yönetim sayfası
├── css/stil.css
├── js/
│   ├── cekirdek.js     # DOM'dan bağımsız iş mantığı (tarih, gruplama, doğrulama) — testli
│   ├── kaynak.js       # Veri kaynağı: localStorage → veri.json → örnek veri
│   ├── pano.js
│   └── yonetim.js
├── tests/              # node:test birim testleri
└── veri.ornek.json     # veri.json şablonu
```

Tüm kullanıcı girdileri ekrana `textContent` ile yazılır; HTML olarak yorumlanmaz.
Örnek verilerdeki kişi adları gerçek değildir.

## 📄 Lisans

[MIT](LICENSE) © Berat Çağlar
