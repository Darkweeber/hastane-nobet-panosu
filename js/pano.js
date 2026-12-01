/* Pano (TV / bekleme alanı ekranı) */
(function (N, K) {
  'use strict';

  var durum = {
    veri: null,
    kaynak: null,
    duyurular: [],
    duyuruSira: 0,
    duyuruZamanlayici: null,
    cizimAnahtari: ''
  };

  function $(id) { return document.getElementById(id); }

  function el(etiket, sinif, metin) {
    var e = document.createElement(etiket);
    if (sinif) e.className = sinif;
    if (metin != null) e.textContent = metin;
    return e;
  }

  /* ---------- Nöbetçiler ---------- */

  function nobetleriCiz(simdi) {
    var v = durum.veri;
    var etkin = N.etkinNobetTarihi(simdi, v.ayarlar.degisimSaati);
    var gruplar = N.gununNobetleri(v, etkin);
    var kap = $('nobet-listesi');
    kap.replaceChildren();

    $('nobet-aciklama').textContent =
      N.tarihMetni(etkin, { day: 'numeric', month: 'long', weekday: 'long' }) +
      ' · değişim ' + v.ayarlar.degisimSaati;

    if (!gruplar.length) {
      kap.appendChild(el('p', 'bos-mesaj', 'Bu gün için nöbet kaydı bulunmuyor.'));
      return;
    }

    gruplar.forEach(function (g) {
      var kart = el('article', 'nobet-kart');
      kart.appendChild(el('h3', null, g.birim));
      var liste = el('ul');
      g.kisiler.forEach(function (k) {
        var li = el('li');
        li.appendChild(el('span', 'ad', k.ad));
        if (k.dahili) li.appendChild(el('span', 'dahili', '☎ ' + k.dahili));
        liste.appendChild(li);
      });
      kart.appendChild(liste);
      kap.appendChild(kart);
    });
  }

  /* ---------- Yarının nöbetçileri (kayan yazı) ---------- */

  function yarinCiz(simdi) {
    var v = durum.veri;
    var yarin = N.gunEkle(N.etkinNobetTarihi(simdi, v.ayarlar.degisimSaati), 1);
    var gruplar = N.gununNobetleri(v, yarin);
    var kap = $('yarin-listesi');
    kap.replaceChildren();

    if (!gruplar.length) {
      kap.classList.add('durgun');
      kap.textContent = 'Yarın için nöbet kaydı yok.';
      return;
    }

    var metin = gruplar.map(function (g) {
      return g.birim + ': ' + g.kisiler.map(function (k) { return k.ad; }).join(', ');
    }).join('     •     ');

    kap.classList.remove('durgun');
    // Kesintisiz kayma için metin iki kez eklenir.
    [0, 1].forEach(function (i) {
      var parca = el('span', 'kayan-parca', metin);
      if (i) parca.setAttribute('aria-hidden', 'true');
      kap.appendChild(parca);
    });
    kap.style.animationDuration = Math.max(25, Math.round(metin.length * 0.22)) + 's';
  }

  /* ---------- Duyurular ---------- */

  function duyuruGoster() {
    var alan = $('duyuru-alani');
    var noktalar = $('duyuru-noktalar');
    var liste = durum.duyurular;
    alan.replaceChildren();
    noktalar.replaceChildren();
    $('duyuru-sayac').textContent = liste.length > 1 ? (durum.duyuruSira + 1) + ' / ' + liste.length : '';

    if (!liste.length) {
      alan.className = 'duyuru-kart';
      alan.appendChild(el('p', 'bos-mesaj', 'Yayında duyuru bulunmuyor.'));
      return;
    }

    var d = liste[durum.duyuruSira];
    alan.className = 'duyuru-kart' + (d.oncelik === 'yuksek' ? ' onemli' : '');
    void alan.offsetWidth; // geçiş animasyonunu yeniden başlat
    alan.classList.add('gecis');

    if (d.oncelik === 'yuksek') alan.appendChild(el('span', 'onemli-rozet', 'ÖNEMLİ'));
    alan.appendChild(el('h3', null, d.baslik));
    d.metin.split(/\n+/).filter(Boolean).forEach(function (p) {
      alan.appendChild(el('p', null, p));
    });
    if (d.bitis) {
      alan.appendChild(el('p', 'duyuru-tarih',
        N.tarihMetni(d.bitis, { day: 'numeric', month: 'long', weekday: 'long' }) + ' tarihine kadar'));
    }

    if (liste.length > 1) {
      liste.forEach(function (_, i) {
        noktalar.appendChild(el('span', i === durum.duyuruSira ? 'nokta etkin' : 'nokta'));
      });
    }
  }

  function duyurulariCiz(simdi) {
    durum.duyurular = N.aktifDuyurular(durum.veri, simdi);
    if (durum.duyuruSira >= durum.duyurular.length) durum.duyuruSira = 0;
    duyuruGoster();

    clearInterval(durum.duyuruZamanlayici);
    if (durum.duyurular.length > 1) {
      durum.duyuruZamanlayici = setInterval(function () {
        durum.duyuruSira = (durum.duyuruSira + 1) % durum.duyurular.length;
        duyuruGoster();
      }, durum.veri.ayarlar.duyuruSuresiSn * 1000);
    }
  }

  /* ---------- Genel ---------- */

  function ciz(simdi) {
    var v = durum.veri;
    document.title = v.ayarlar.kurum + ' — Nöbet ve Duyuru Panosu';
    $('kurum').textContent = v.ayarlar.kurum;
    $('ornek-uyari').hidden = durum.kaynak !== 'ornek';
    nobetleriCiz(simdi);
    yarinCiz(simdi);
    duyurulariCiz(simdi);
  }

  function tik() {
    var simdi = new Date();
    $('saat').textContent = N.saatMetni(simdi);
    $('tarih').textContent = N.tarihMetni(simdi);

    // Gece yarısı ve nöbet değişim saatinde ekran kendiliğinden yenilenir.
    var anahtar = N.tarihAnahtari(simdi) + '|' +
      N.tarihAnahtari(N.etkinNobetTarihi(simdi, durum.veri.ayarlar.degisimSaati));
    if (anahtar !== durum.cizimAnahtari) {
      durum.cizimAnahtari = anahtar;
      ciz(simdi);
    }
  }

  async function yenile() {
    var sonuc = await K.veriYukle();
    durum.veri = sonuc.veri;
    durum.kaynak = sonuc.kaynak;
    durum.cizimAnahtari = '';
    tik();
  }

  function tamEkran() {
    if (!document.fullscreenElement) {
      if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  }

  async function basla() {
    await yenile();
    setInterval(tik, 1000);

    // Yönetim sayfası aynı tarayıcıda başka sekmede açıksa değişiklikler anında yansır.
    window.addEventListener('storage', function (e) {
      if (e.key === N.DEPOLAMA_ANAHTARI || e.key === null) yenile();
    });
    // veri.json kullanılıyorsa 5 dakikada bir yeniden okunur.
    setInterval(function () { if (durum.kaynak === 'dosya') yenile(); }, 5 * 60 * 1000);

    $('tam-ekran').addEventListener('click', tamEkran);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'f' || e.key === 'F') tamEkran();
    });
  }

  basla();
})(window.NobetPanosu, window.PanoKaynak);
