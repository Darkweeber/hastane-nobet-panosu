/* Yönetim sayfası */
(function (N, K) {
  'use strict';

  var GUN_SAYISI = 7;
  var durum = { veri: null, kaynak: null, haftaBasi: N.gunBasi(new Date()) };
  var bildirimZamanlayici = null;

  function $(id) { return document.getElementById(id); }

  function el(etiket, sinif, metin) {
    var e = document.createElement(etiket);
    if (sinif) e.className = sinif;
    if (metin != null) e.textContent = metin;
    return e;
  }

  function bildir(mesaj, tur) {
    var kutu = $('bildirim');
    kutu.textContent = mesaj;
    kutu.className = 'bildirim' + (tur === 'hata' ? ' hata' : '');
    kutu.hidden = false;
    clearTimeout(bildirimZamanlayici);
    bildirimZamanlayici = setTimeout(function () { kutu.hidden = true; }, tur === 'hata' ? 6000 : 3000);
  }

  function uygula(islem, mesaj) {
    try {
      var yeni = islem(durum.veri);
      K.kaydet(yeni);
      durum.veri = yeni;
      durum.kaynak = 'yerel';
      ciz();
      if (mesaj) bildir(mesaj);
      return true;
    } catch (hata) {
      bildir(hata.message, 'hata');
      return false;
    }
  }

  function formVerisi(form) {
    var sonuc = {};
    new FormData(form).forEach(function (deger, ad) { sonuc[ad] = typeof deger === 'string' ? deger.trim() : deger; });
    return sonuc;
  }

  /* ---------- Çizim ---------- */

  function kaynakCiz() {
    var metinler = {
      yerel: 'Veriler bu tarayıcıda kayıtlı.',
      dosya: 'Veriler sunucudaki veri.json dosyasından okundu. Değişiklikler bu tarayıcıya kaydedilir.',
      ornek: 'Örnek veriler gösteriliyor.'
    };
    $('kaynak-bilgisi').textContent = durum.veri.ayarlar.kurum + ' · ' + metinler[durum.kaynak];
    $('ornek-bilgi').hidden = durum.kaynak !== 'ornek';
  }

  function birimleriCiz() {
    var liste = $('birim-secenekleri');
    liste.replaceChildren();
    durum.veri.birimler.forEach(function (b) {
      var secenek = document.createElement('option');
      secenek.value = b;
      liste.appendChild(secenek);
    });
  }

  function nobetTablosunuCiz() {
    var govde = $('nobet-tablosu');
    var basAnahtar = N.tarihAnahtari(durum.haftaBasi);
    var bugun = N.tarihAnahtari(new Date());
    var kayitlar = N.aralikNobetleri(durum.veri, basAnahtar, GUN_SAYISI);
    govde.replaceChildren();
    $('hafta-basi').value = basAnahtar;
    $('yazdir-baslik').textContent = durum.veri.ayarlar.kurum + ' — Nöbet listesi: ' +
      N.tarihMetni(basAnahtar, { day: 'numeric', month: 'long' }) + ' – ' +
      N.tarihMetni(N.gunEkle(durum.haftaBasi, GUN_SAYISI - 1), { day: 'numeric', month: 'long', year: 'numeric' });

    for (var g = 0; g < GUN_SAYISI; g++) {
      var anahtar = N.tarihAnahtari(N.gunEkle(durum.haftaBasi, g));
      var gunun = kayitlar.filter(function (k) { return k.tarih === anahtar; });
      var gunMetni = N.tarihMetni(anahtar, { day: 'numeric', month: 'short', weekday: 'short' });

      if (!gunun.length) {
        var bos = el('tr', 'bos-gun' + (anahtar === bugun ? ' bugun' : ''));
        bos.appendChild(el('td', 'tarih-hucre', gunMetni));
        var hucre = el('td', 'soluk', 'Kayıt yok');
        hucre.colSpan = 4;
        bos.appendChild(hucre);
        govde.appendChild(bos);
        continue;
      }

      gunun.forEach(function (k, i) {
        var tr = el('tr', (i === 0 ? 'gun-ilk' : '') + (anahtar === bugun ? ' bugun' : ''));
        tr.appendChild(el('td', 'tarih-hucre', i === 0 ? gunMetni : ''));
        tr.appendChild(el('td', null, k.birim));
        tr.appendChild(el('td', null, k.ad));
        tr.appendChild(el('td', 'soluk', k.dahili));
        var islem = el('td', 'islem');
        var sil = el('button', 'dugme-metin tehlike-metin', 'Sil');
        sil.type = 'button';
        sil.setAttribute('aria-label', k.ad + ' nöbetini sil');
        sil.addEventListener('click', function () {
          uygula(function (v) { return N.kayitSil(v, 'nobetler', k.id); }, 'Nöbet silindi.');
        });
        islem.appendChild(sil);
        tr.appendChild(islem);
        govde.appendChild(tr);
      });
    }
  }

  function duyurulariCiz() {
    var liste = $('duyuru-listesi');
    var bugun = new Date();
    var etiketler = { aktif: 'Yayında', planli: 'Planlandı', bitti: 'Süresi doldu' };
    liste.replaceChildren();

    var sirali = durum.veri.duyurular.slice().sort(function (a, b) {
      var sira = { aktif: 0, planli: 1, bitti: 2 };
      var fark = sira[N.duyuruDurumu(a, bugun)] - sira[N.duyuruDurumu(b, bugun)];
      return fark || (b.baslangic || '').localeCompare(a.baslangic || '');
    });

    if (!sirali.length) {
      liste.appendChild(el('li', 'soluk', 'Henüz duyuru yok.'));
      return;
    }

    sirali.forEach(function (d) {
      var durumu = N.duyuruDurumu(d, bugun);
      var li = el('li', 'duyuru-satiri ' + durumu);
      var ust = el('div', 'duyuru-satiri-ust');
      ust.appendChild(el('span', 'etiket ' + durumu, etiketler[durumu]));
      if (d.oncelik === 'yuksek') ust.appendChild(el('span', 'etiket onemli', 'Önemli'));
      ust.appendChild(el('strong', null, d.baslik));
      li.appendChild(ust);
      if (d.metin) li.appendChild(el('p', null, d.metin));

      var aralik = (d.baslangic ? N.tarihMetni(d.baslangic, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Hemen') +
        ' → ' + (d.bitis ? N.tarihMetni(d.bitis, { day: 'numeric', month: 'short', year: 'numeric' }) : 'süresiz');
      var alt = el('div', 'duyuru-satiri-alt');
      alt.appendChild(el('span', 'soluk', aralik));
      var sil = el('button', 'dugme-metin tehlike-metin', 'Sil');
      sil.type = 'button';
      sil.addEventListener('click', function () {
        uygula(function (v) { return N.kayitSil(v, 'duyurular', d.id); }, 'Duyuru silindi.');
      });
      alt.appendChild(sil);
      li.appendChild(alt);
      liste.appendChild(li);
    });
  }

  function ayarlariCiz() {
    var f = $('ayar-formu');
    f.kurum.value = durum.veri.ayarlar.kurum;
    f.degisimSaati.value = durum.veri.ayarlar.degisimSaati;
    f.duyuruSuresiSn.value = durum.veri.ayarlar.duyuruSuresiSn;
  }

  function ciz() {
    kaynakCiz();
    birimleriCiz();
    nobetTablosunuCiz();
    duyurulariCiz();
    ayarlariCiz();
  }

  /* ---------- Olaylar ---------- */

  function olaylariBagla() {
    var nobetFormu = $('nobet-formu');
    nobetFormu.tarih.value = N.tarihAnahtari(new Date());
    nobetFormu.addEventListener('submit', function (e) {
      e.preventDefault();
      var kayit = formVerisi(nobetFormu);
      var basarili = uygula(function (v) { return N.nobetEkle(v, kayit); }, kayit.ad + ' eklendi.');
      if (basarili) {
        nobetFormu.ad.value = '';
        nobetFormu.dahili.value = '';
        nobetFormu.ad.focus();
        // Eklenen tarih görünür haftada değilse tabloyu o haftaya kaydır.
        var t = N.anahtardanTarih(kayit.tarih);
        var son = N.gunEkle(durum.haftaBasi, GUN_SAYISI - 1);
        if (t < durum.haftaBasi || t > son) {
          durum.haftaBasi = t;
          nobetTablosunuCiz();
        }
      }
    });

    var duyuruFormu = $('duyuru-formu');
    duyuruFormu.baslangic.value = N.tarihAnahtari(new Date());
    duyuruFormu.addEventListener('submit', function (e) {
      e.preventDefault();
      var kayit = formVerisi(duyuruFormu);
      if (uygula(function (v) { return N.duyuruEkle(v, kayit); }, 'Duyuru eklendi.')) {
        duyuruFormu.reset();
        duyuruFormu.baslangic.value = N.tarihAnahtari(new Date());
      }
    });

    var ayarFormu = $('ayar-formu');
    ayarFormu.addEventListener('submit', function (e) {
      e.preventDefault();
      var ayarlar = formVerisi(ayarFormu);
      ayarlar.duyuruSuresiSn = Number(ayarlar.duyuruSuresiSn);
      uygula(function (v) { return N.ayarlariGuncelle(v, ayarlar); }, 'Ayarlar kaydedildi.');
    });

    $('onceki-hafta').addEventListener('click', function () {
      durum.haftaBasi = N.gunEkle(durum.haftaBasi, -GUN_SAYISI);
      nobetTablosunuCiz();
    });
    $('sonraki-hafta').addEventListener('click', function () {
      durum.haftaBasi = N.gunEkle(durum.haftaBasi, GUN_SAYISI);
      nobetTablosunuCiz();
    });
    $('bugune-don').addEventListener('click', function () {
      durum.haftaBasi = N.gunBasi(new Date());
      nobetTablosunuCiz();
    });
    $('hafta-basi').addEventListener('change', function (e) {
      if (N.gecerliTarihAnahtari(e.target.value)) {
        durum.haftaBasi = N.anahtardanTarih(e.target.value);
        nobetTablosunuCiz();
      }
    });
    $('yazdir').addEventListener('click', function () { window.print(); });

    $('disa-aktar').addEventListener('click', function () {
      var blob = new Blob([JSON.stringify(durum.veri, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'nobet-panosu-' + N.tarihAnahtari(new Date()) + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });

    $('ice-aktar').addEventListener('change', function (e) {
      var dosya = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!dosya) return;
      var okuyucu = new FileReader();
      okuyucu.onload = function () {
        var sonuc;
        try {
          sonuc = N.veriDogrula(JSON.parse(okuyucu.result));
        } catch (hata) {
          bildir('Dosya okunamadı: geçerli bir JSON değil.', 'hata');
          return;
        }
        if (!sonuc.veri.nobetler.length && !sonuc.veri.duyurular.length && sonuc.hatalar.length) {
          bildir('İçe aktarılacak geçerli kayıt bulunamadı: ' + sonuc.hatalar[0], 'hata');
          return;
        }
        if (sonuc.hatalar.length &&
            !window.confirm(sonuc.hatalar.length + ' kayıt hatalı olduğu için atlanacak. Geri kalanlar içe aktarılsın mı?')) {
          return;
        }
        uygula(function () { return sonuc.veri; },
          sonuc.veri.nobetler.length + ' nöbet ve ' + sonuc.veri.duyurular.length + ' duyuru içe aktarıldı.');
      };
      okuyucu.readAsText(dosya, 'utf-8');
    });

    $('ornek-yukle').addEventListener('click', function () {
      if (durum.kaynak !== 'ornek' && !window.confirm('Mevcut veriler örnek verilerle değiştirilecek. Devam edilsin mi?')) return;
      uygula(function () { return N.ornekVeri(new Date()); }, 'Örnek veriler yüklendi.');
    });

    $('tumunu-sil').addEventListener('click', function () {
      if (!window.confirm('Tüm nöbet ve duyuru kayıtları silinecek. Bu işlem geri alınamaz. Devam edilsin mi?')) return;
      uygula(function (v) {
        var bos = N.bosVeri();
        bos.ayarlar = v.ayarlar;
        return bos;
      }, 'Tüm kayıtlar silindi.');
    });
  }

  async function basla() {
    var sonuc = await K.veriYukle();
    durum.veri = sonuc.veri;
    durum.kaynak = sonuc.kaynak;
    olaylariBagla();
    ciz();
  }

  basla();
})(window.NobetPanosu, window.PanoKaynak);
