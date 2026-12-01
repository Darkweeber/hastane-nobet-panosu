/*
 * Hastane Nöbet ve Duyuru Panosu — çekirdek mantık
 * Tarayıcıda window.NobetPanosu olarak, Node.js'te require() ile kullanılabilir.
 * DOM'a dokunmaz; bu sayede birim testleriyle doğrulanır.
 */
(function (kok, fabrika) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = fabrika();
  } else {
    kok.NobetPanosu = fabrika();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SURUM = 1;
  var DEPOLAMA_ANAHTARI = 'hastane-nobet-panosu:v1';
  var TARIH_DESENI = /^\d{4}-\d{2}-\d{2}$/;
  var SAAT_DESENI = /^([01]\d|2[0-3]):([0-5]\d)$/;

  var VARSAYILAN_AYARLAR = {
    kurum: 'Örnek Devlet Hastanesi',
    degisimSaati: '08:00',
    duyuruSuresiSn: 12
  };

  /* ---------- Tarih yardımcıları (yerel saat dilimi) ---------- */

  function ikiHane(sayi) {
    return (sayi < 10 ? '0' : '') + sayi;
  }

  function gunBasi(tarih) {
    return new Date(tarih.getFullYear(), tarih.getMonth(), tarih.getDate());
  }

  function tarihAnahtari(tarih) {
    return tarih.getFullYear() + '-' + ikiHane(tarih.getMonth() + 1) + '-' + ikiHane(tarih.getDate());
  }

  function gecerliTarihAnahtari(metin) {
    if (typeof metin !== 'string' || !TARIH_DESENI.test(metin)) return false;
    var t = anahtardanTarih(metin);
    return tarihAnahtari(t) === metin;
  }

  function anahtardanTarih(anahtar) {
    var p = anahtar.split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function gunEkle(tarih, gun) {
    return new Date(tarih.getFullYear(), tarih.getMonth(), tarih.getDate() + gun);
  }

  function saatDakika(saat) {
    var e = SAAT_DESENI.exec(saat);
    if (!e) throw new Error('Geçersiz saat: ' + saat + ' (SS:DD bekleniyor)');
    return Number(e[1]) * 60 + Number(e[2]);
  }

  /**
   * Nöbetler genellikle sabah değişir (ör. 08:00). Değişim saatinden önce
   * hâlâ bir önceki günün nöbetçileri görevdedir.
   */
  function etkinNobetTarihi(simdi, degisimSaati) {
    var dakika = simdi.getHours() * 60 + simdi.getMinutes();
    var sinir = saatDakika(degisimSaati || VARSAYILAN_AYARLAR.degisimSaati);
    return dakika < sinir ? gunEkle(gunBasi(simdi), -1) : gunBasi(simdi);
  }

  function tarihMetni(tarih, secenekler) {
    var t = typeof tarih === 'string' ? anahtardanTarih(tarih) : tarih;
    return new Intl.DateTimeFormat('tr-TR', secenekler || {
      day: 'numeric', month: 'long', year: 'numeric', weekday: 'long'
    }).format(t);
  }

  function saatMetni(tarih) {
    return ikiHane(tarih.getHours()) + ':' + ikiHane(tarih.getMinutes());
  }

  /* ---------- Metin yardımcıları ---------- */

  function htmlKacis(deger) {
    return String(deger == null ? '' : deger)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function temizle(deger) {
    return typeof deger === 'string' ? deger.trim().replace(/\s+/g, ' ') : '';
  }

  function trKarsilastir(a, b) {
    return a.localeCompare(b, 'tr', { sensitivity: 'base' });
  }

  var sayac = 0;
  function kimlikUret() {
    sayac += 1;
    return Date.now().toString(36) + '-' + sayac.toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  /* ---------- Veri modeli ---------- */

  function bosVeri() {
    return {
      surum: SURUM,
      ayarlar: Object.assign({}, VARSAYILAN_AYARLAR),
      birimler: [],
      nobetler: [],
      duyurular: []
    };
  }

  /**
   * Dışarıdan gelen veriyi (içe aktarılan JSON, localStorage) doğrular ve
   * eksik alanları tamamlanmış temiz bir kopya döndürür.
   */
  function veriDogrula(girdi) {
    var hatalar = [];
    var veri = bosVeri();

    if (!girdi || typeof girdi !== 'object' || Array.isArray(girdi)) {
      return { gecerli: false, hatalar: ['Veri bir JSON nesnesi olmalı.'], veri: veri };
    }

    var ayarlar = girdi.ayarlar && typeof girdi.ayarlar === 'object' ? girdi.ayarlar : {};
    if (temizle(ayarlar.kurum)) veri.ayarlar.kurum = temizle(ayarlar.kurum);
    if (ayarlar.degisimSaati !== undefined) {
      if (SAAT_DESENI.test(ayarlar.degisimSaati)) veri.ayarlar.degisimSaati = ayarlar.degisimSaati;
      else hatalar.push('Nöbet değişim saati SS:DD biçiminde olmalı.');
    }
    if (ayarlar.duyuruSuresiSn !== undefined) {
      var sn = Number(ayarlar.duyuruSuresiSn);
      if (Number.isFinite(sn) && sn >= 3 && sn <= 120) veri.ayarlar.duyuruSuresiSn = Math.round(sn);
      else hatalar.push('Duyuru geçiş süresi 3-120 saniye arasında olmalı.');
    }

    if (girdi.birimler !== undefined && !Array.isArray(girdi.birimler)) {
      hatalar.push('"birimler" bir liste olmalı.');
    }
    (Array.isArray(girdi.birimler) ? girdi.birimler : []).forEach(function (b) {
      var ad = temizle(b);
      if (ad && veri.birimler.indexOf(ad) === -1) veri.birimler.push(ad);
    });

    if (girdi.nobetler !== undefined && !Array.isArray(girdi.nobetler)) {
      hatalar.push('"nobetler" bir liste olmalı.');
    }
    (Array.isArray(girdi.nobetler) ? girdi.nobetler : []).forEach(function (n, i) {
      var kayit = n && typeof n === 'object' ? n : {};
      var tarih = kayit.tarih;
      var birim = temizle(kayit.birim);
      var ad = temizle(kayit.ad);
      if (!gecerliTarihAnahtari(tarih) || !birim || !ad) {
        hatalar.push((i + 1) + '. nöbet kaydı eksik ya da hatalı (tarih YYYY-AA-GG, birim ve ad zorunlu).');
        return;
      }
      veri.nobetler.push({
        id: typeof kayit.id === 'string' && kayit.id ? kayit.id : kimlikUret(),
        tarih: tarih,
        birim: birim,
        ad: ad,
        dahili: temizle(String(kayit.dahili == null ? '' : kayit.dahili))
      });
      if (veri.birimler.indexOf(birim) === -1) veri.birimler.push(birim);
    });

    if (girdi.duyurular !== undefined && !Array.isArray(girdi.duyurular)) {
      hatalar.push('"duyurular" bir liste olmalı.');
    }
    (Array.isArray(girdi.duyurular) ? girdi.duyurular : []).forEach(function (d, i) {
      var kayit = d && typeof d === 'object' ? d : {};
      var baslik = temizle(kayit.baslik);
      var baslangic = kayit.baslangic || '';
      var bitis = kayit.bitis || '';
      if (!baslik || (baslangic && !gecerliTarihAnahtari(baslangic)) || (bitis && !gecerliTarihAnahtari(bitis))) {
        hatalar.push((i + 1) + '. duyuru eksik ya da hatalı (başlık zorunlu, tarihler YYYY-AA-GG).');
        return;
      }
      if (baslangic && bitis && bitis < baslangic) {
        hatalar.push((i + 1) + '. duyurunun bitiş tarihi başlangıçtan önce.');
        return;
      }
      veri.duyurular.push({
        id: typeof kayit.id === 'string' && kayit.id ? kayit.id : kimlikUret(),
        baslik: baslik,
        metin: typeof kayit.metin === 'string' ? kayit.metin.trim() : '',
        baslangic: baslangic,
        bitis: bitis,
        oncelik: kayit.oncelik === 'yuksek' ? 'yuksek' : 'normal'
      });
    });

    return { gecerli: hatalar.length === 0, hatalar: hatalar, veri: veri };
  }

  /* ---------- Sorgular ---------- */

  function birimSirasi(veri) {
    return function (a, b) {
      var ia = veri.birimler.indexOf(a);
      var ib = veri.birimler.indexOf(b);
      if (ia === -1) ia = Number.MAX_SAFE_INTEGER;
      if (ib === -1) ib = Number.MAX_SAFE_INTEGER;
      return ia !== ib ? ia - ib : trKarsilastir(a, b);
    };
  }

  /** Belirli günün nöbetçilerini birimlere göre gruplar: [{ birim, kisiler: [...] }] */
  function gununNobetleri(veri, tarih) {
    var anahtar = typeof tarih === 'string' ? tarih : tarihAnahtari(tarih);
    var gruplar = {};
    veri.nobetler.forEach(function (n) {
      if (n.tarih !== anahtar) return;
      (gruplar[n.birim] = gruplar[n.birim] || []).push(n);
    });
    return Object.keys(gruplar)
      .sort(birimSirasi(veri))
      .map(function (birim) {
        return {
          birim: birim,
          kisiler: gruplar[birim].slice().sort(function (a, b) { return trKarsilastir(a.ad, b.ad); })
        };
      });
  }

  /** Bugün yayında olan duyurular: önce "yüksek" öncelikliler, sonra en yeni başlangıç. */
  function aktifDuyurular(veri, bugun) {
    var anahtar = typeof bugun === 'string' ? bugun : tarihAnahtari(bugun);
    return veri.duyurular
      .filter(function (d) {
        return (!d.baslangic || d.baslangic <= anahtar) && (!d.bitis || d.bitis >= anahtar);
      })
      .sort(function (a, b) {
        if (a.oncelik !== b.oncelik) return a.oncelik === 'yuksek' ? -1 : 1;
        return (b.baslangic || '').localeCompare(a.baslangic || '');
      });
  }

  function duyuruDurumu(duyuru, bugun) {
    var anahtar = typeof bugun === 'string' ? bugun : tarihAnahtari(bugun);
    if (duyuru.bitis && duyuru.bitis < anahtar) return 'bitti';
    if (duyuru.baslangic && duyuru.baslangic > anahtar) return 'planli';
    return 'aktif';
  }

  /** Yönetim ekranı için: başlangıçtan itibaren N gün içindeki nöbetler, tarih ve birime göre sıralı. */
  function aralikNobetleri(veri, baslangic, gunSayisi) {
    var ilk = typeof baslangic === 'string' ? baslangic : tarihAnahtari(baslangic);
    var son = tarihAnahtari(gunEkle(anahtardanTarih(ilk), gunSayisi - 1));
    var sirala = birimSirasi(veri);
    return veri.nobetler
      .filter(function (n) { return n.tarih >= ilk && n.tarih <= son; })
      .sort(function (a, b) {
        if (a.tarih !== b.tarih) return a.tarih < b.tarih ? -1 : 1;
        var bs = sirala(a.birim, b.birim);
        return bs !== 0 ? bs : trKarsilastir(a.ad, b.ad);
      });
  }

  /* ---------- Değişiklikler (yeni veri nesnesi döndürür) ---------- */

  function kopya(veri) {
    return JSON.parse(JSON.stringify(veri));
  }

  function nobetEkle(veri, kayit) {
    var sonuc = veriDogrula({ nobetler: [kayit] });
    if (!sonuc.gecerli) throw new Error(sonuc.hatalar[0].replace(/^1\. /, ''));
    var yeni = kopya(veri);
    var n = sonuc.veri.nobetler[0];
    var ayni = yeni.nobetler.some(function (x) {
      return x.tarih === n.tarih && x.birim === n.birim && trKarsilastir(x.ad, n.ad) === 0;
    });
    if (ayni) throw new Error('Bu kişi o gün bu birimde zaten nöbetçi olarak kayıtlı.');
    yeni.nobetler.push(n);
    if (yeni.birimler.indexOf(n.birim) === -1) yeni.birimler.push(n.birim);
    return yeni;
  }

  function duyuruEkle(veri, kayit) {
    var sonuc = veriDogrula({ duyurular: [kayit] });
    if (!sonuc.gecerli) throw new Error(sonuc.hatalar[0].replace(/^1\. /, ''));
    var yeni = kopya(veri);
    yeni.duyurular.push(sonuc.veri.duyurular[0]);
    return yeni;
  }

  function kayitSil(veri, liste, id) {
    var yeni = kopya(veri);
    yeni[liste] = yeni[liste].filter(function (x) { return x.id !== id; });
    return yeni;
  }

  function ayarlariGuncelle(veri, ayarlar) {
    var sonuc = veriDogrula({ ayarlar: ayarlar });
    if (!sonuc.gecerli) throw new Error(sonuc.hatalar[0]);
    var yeni = kopya(veri);
    yeni.ayarlar = sonuc.veri.ayarlar;
    return yeni;
  }

  /* ---------- Örnek veri (bugüne göre) ---------- */

  function ornekVeri(bugun) {
    var gun0 = gunBasi(bugun || new Date());
    var birimler = [
      'Acil Servis', 'Dahiliye', 'Genel Cerrahi', 'Kadın Hastalıkları ve Doğum',
      'Çocuk Sağlığı', 'Anestezi', 'Eczane', 'Bilgi İşlem'
    ];
    var hekimler = [
      'Dr. Ayşe Yılmaz', 'Dr. Mehmet Kaya', 'Dr. Zeynep Demir', 'Dr. Ali Çelik',
      'Dr. Elif Şahin', 'Dr. Mustafa Arslan', 'Dr. Fatma Koç', 'Dr. Emre Aydın',
      'Dr. Selin Öztürk', 'Dr. Burak Yıldız', 'Dr. Hülya Kurt', 'Dr. Can Özdemir'
    ];
    var eczacilar = ['Ecz. Derya Aksoy', 'Ecz. Murat Güneş', 'Ecz. Esra Tekin'];
    var bilgiIslem = ['Okan Polat', 'Gizem Erdoğan', 'Serkan Taş'];

    var veri = bosVeri();
    veri.birimler = birimler.slice();

    for (var g = -1; g <= 13; g++) {
      var tarih = tarihAnahtari(gunEkle(gun0, g));
      var gIndeks = g + 1;
      birimler.forEach(function (birim, b) {
        var ad;
        if (birim === 'Eczane') ad = eczacilar[(gIndeks + b) % eczacilar.length];
        else if (birim === 'Bilgi İşlem') ad = bilgiIslem[(gIndeks + b) % bilgiIslem.length];
        else ad = hekimler[(gIndeks * 3 + b) % hekimler.length];
        veri.nobetler.push({ id: kimlikUret(), tarih: tarih, birim: birim, ad: ad, dahili: String(2100 + b * 10) });
      });
      // Acil serviste iki hekim
      veri.nobetler.push({
        id: kimlikUret(), tarih: tarih, birim: 'Acil Servis',
        ad: hekimler[(gIndeks * 3 + 7) % hekimler.length], dahili: '2101'
      });
    }

    var t = function (n) { return tarihAnahtari(gunEkle(gun0, n)); };
    veri.duyurular = [
      {
        id: kimlikUret(), oncelik: 'yuksek', baslangic: t(-1), bitis: t(5),
        baslik: 'HBYS planlı bakım çalışması',
        metin: 'Bu hafta sonu 02:00–04:00 arasında HBYS\'de planlı bakım yapılacaktır. Bu sürede hasta kayıtları kâğıt formlarla alınacak, sistem açıldığında aktarılacaktır.'
      },
      {
        id: kimlikUret(), oncelik: 'normal', baslangic: t(0), bitis: t(7),
        baslik: 'Yangın tatbikatı',
        metin: 'Önümüzdeki hafta tüm katlarda yangın tatbikatı yapılacaktır. Lütfen biriminizin acil çıkış planını gözden geçiriniz.'
      },
      {
        id: kimlikUret(), oncelik: 'normal', baslangic: t(-3), bitis: t(20),
        baslik: 'Personel grip aşısı',
        metin: 'Grip aşısı yaptırmak isteyen personel Enfeksiyon Kontrol Hemşireliği ile iletişime geçebilir.'
      },
      {
        id: kimlikUret(), oncelik: 'normal', baslangic: t(-10), bitis: t(-2),
        baslik: 'Eski duyuru (süresi doldu)',
        metin: 'Süresi dolan duyurular panoda gösterilmez.'
      }
    ];
    return veri;
  }

  /* ---------- Saklama ---------- */

  function yerelYukle(depolama) {
    try {
      var ham = depolama && depolama.getItem(DEPOLAMA_ANAHTARI);
      if (!ham) return null;
      return veriDogrula(JSON.parse(ham)).veri;
    } catch (e) {
      return null;
    }
  }

  function yerelKaydet(depolama, veri) {
    depolama.setItem(DEPOLAMA_ANAHTARI, JSON.stringify(veri));
  }

  return {
    SURUM: SURUM,
    DEPOLAMA_ANAHTARI: DEPOLAMA_ANAHTARI,
    VARSAYILAN_AYARLAR: VARSAYILAN_AYARLAR,
    tarihAnahtari: tarihAnahtari,
    anahtardanTarih: anahtardanTarih,
    gecerliTarihAnahtari: gecerliTarihAnahtari,
    gunEkle: gunEkle,
    gunBasi: gunBasi,
    saatDakika: saatDakika,
    etkinNobetTarihi: etkinNobetTarihi,
    tarihMetni: tarihMetni,
    saatMetni: saatMetni,
    htmlKacis: htmlKacis,
    bosVeri: bosVeri,
    veriDogrula: veriDogrula,
    gununNobetleri: gununNobetleri,
    aktifDuyurular: aktifDuyurular,
    duyuruDurumu: duyuruDurumu,
    aralikNobetleri: aralikNobetleri,
    nobetEkle: nobetEkle,
    duyuruEkle: duyuruEkle,
    kayitSil: kayitSil,
    ayarlariGuncelle: ayarlariGuncelle,
    ornekVeri: ornekVeri,
    yerelYukle: yerelYukle,
    yerelKaydet: yerelKaydet
  };
});
