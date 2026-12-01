'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../js/cekirdek.js');

function veriOlustur() {
  return N.veriDogrula({
    birimler: ['Acil Servis', 'Dahiliye'],
    nobetler: [
      { tarih: '2026-12-01', birim: 'Dahiliye', ad: 'Dr. Zeynep Demir', dahili: 2110 },
      { tarih: '2026-12-01', birim: 'Acil Servis', ad: 'Dr. Mehmet Kaya' },
      { tarih: '2026-12-01', birim: 'Acil Servis', ad: 'Dr. Ayşe Yılmaz' },
      { tarih: '2026-12-01', birim: 'Çocuk Sağlığı', ad: 'Dr. Can Özdemir' },
      { tarih: '2026-12-01', birim: 'Bilgi İşlem', ad: 'Okan Polat' },
      { tarih: '2026-12-02', birim: 'Acil Servis', ad: 'Dr. Ali Çelik' }
    ],
    duyurular: [
      { baslik: 'Normal eski', baslangic: '2026-11-20', bitis: '2026-12-10' },
      { baslik: 'Normal yeni', baslangic: '2026-11-30', bitis: '' },
      { baslik: 'Önemli', baslangic: '2026-11-01', bitis: '2026-12-01', oncelik: 'yuksek' },
      { baslik: 'Süresi dolmuş', baslangic: '2026-11-01', bitis: '2026-11-30' },
      { baslik: 'İleri tarihli', baslangic: '2026-12-05', bitis: '2026-12-09' }
    ]
  }).veri;
}

test('tarihAnahtari yerel tarihi YYYY-AA-GG olarak verir', () => {
  assert.equal(N.tarihAnahtari(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(N.tarihAnahtari(new Date(2026, 11, 31)), '2026-12-31');
});

test('gecerliTarihAnahtari olmayan günleri reddeder', () => {
  assert.equal(N.gecerliTarihAnahtari('2026-02-28'), true);
  assert.equal(N.gecerliTarihAnahtari('2026-02-30'), false);
  assert.equal(N.gecerliTarihAnahtari('2026-2-3'), false);
  assert.equal(N.gecerliTarihAnahtari(20261201), false);
});

test('gunEkle ay ve yıl sınırlarını doğru geçer', () => {
  assert.equal(N.tarihAnahtari(N.gunEkle(new Date(2026, 11, 31), 1)), '2027-01-01');
  assert.equal(N.tarihAnahtari(N.gunEkle(new Date(2026, 2, 1), -1)), '2026-02-28');
});

test('etkinNobetTarihi değişim saatinden önce bir önceki günü verir', () => {
  assert.equal(N.tarihAnahtari(N.etkinNobetTarihi(new Date(2026, 11, 2, 7, 59), '08:00')), '2026-12-01');
  assert.equal(N.tarihAnahtari(N.etkinNobetTarihi(new Date(2026, 11, 2, 8, 0), '08:00')), '2026-12-02');
  assert.equal(N.tarihAnahtari(N.etkinNobetTarihi(new Date(2026, 11, 2, 0, 30), '00:00')), '2026-12-02');
  assert.equal(N.tarihAnahtari(N.etkinNobetTarihi(new Date(2027, 0, 1, 3, 0), '08:00')), '2026-12-31');
});

test('saatDakika geçersiz saati reddeder', () => {
  assert.equal(N.saatDakika('08:30'), 510);
  assert.throws(() => N.saatDakika('24:00'));
  assert.throws(() => N.saatDakika('8:30'));
});

test('tarihMetni Türkçe tarih üretir', () => {
  assert.equal(N.tarihMetni('2026-12-01'), '1 Aralık 2026 Salı');
});

test('htmlKacis özel karakterleri kodlar', () => {
  assert.equal(N.htmlKacis('<img src=x onerror="a">&\''), '&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;');
  assert.equal(N.htmlKacis(null), '');
});

test('gununNobetleri birim listesindeki sıraya ve ada göre gruplar', () => {
  // Listede olmayan birimler ilk görüldükleri sırayla listenin sonuna eklenir.
  const gruplar = N.gununNobetleri(veriOlustur(), '2026-12-01');
  assert.deepEqual(gruplar.map((g) => g.birim), ['Acil Servis', 'Dahiliye', 'Çocuk Sağlığı', 'Bilgi İşlem']);
  assert.deepEqual(gruplar[0].kisiler.map((k) => k.ad), ['Dr. Ayşe Yılmaz', 'Dr. Mehmet Kaya']);
  assert.equal(gruplar[1].kisiler[0].dahili, '2110');
});

test('gununNobetleri kayıt yoksa boş liste döndürür', () => {
  assert.deepEqual(N.gununNobetleri(veriOlustur(), '2027-01-01'), []);
});

test('aktifDuyurular süresi dolanları ve ileri tarihlileri çıkarır, önemliyi öne alır', () => {
  const basliklar = N.aktifDuyurular(veriOlustur(), '2026-12-01').map((d) => d.baslik);
  assert.deepEqual(basliklar, ['Önemli', 'Normal yeni', 'Normal eski']);
});

test('duyuruDurumu aktif/planlı/bitti ayırır', () => {
  const v = veriOlustur();
  const bul = (b) => v.duyurular.find((d) => d.baslik === b);
  assert.equal(N.duyuruDurumu(bul('Normal eski'), '2026-12-01'), 'aktif');
  assert.equal(N.duyuruDurumu(bul('İleri tarihli'), '2026-12-01'), 'planli');
  assert.equal(N.duyuruDurumu(bul('Süresi dolmuş'), '2026-12-01'), 'bitti');
});

test('aralikNobetleri verilen gün aralığını sıralı döndürür', () => {
  const liste = N.aralikNobetleri(veriOlustur(), '2026-12-01', 2);
  assert.equal(liste.length, 6);
  assert.equal(liste[0].ad, 'Dr. Ayşe Yılmaz');
  assert.equal(liste[liste.length - 1].tarih, '2026-12-02');
  assert.equal(N.aralikNobetleri(veriOlustur(), '2026-12-02', 1).length, 1);
});

test('veriDogrula hatalı kayıtları raporlar ama geçerlileri korur', () => {
  const sonuc = N.veriDogrula({
    ayarlar: { degisimSaati: '25:00', duyuruSuresiSn: 1 },
    nobetler: [
      { tarih: '2026-12-01', birim: 'Acil Servis', ad: '  Dr.   Ayşe  Yılmaz ' },
      { tarih: '01.12.2026', birim: 'Acil Servis', ad: 'Hatalı Tarih' },
      { tarih: '2026-12-01', birim: '', ad: 'Birimsiz' }
    ],
    duyurular: [{ baslik: '' }, { baslik: 'Ters', baslangic: '2026-12-05', bitis: '2026-12-01' }]
  });
  assert.equal(sonuc.gecerli, false);
  assert.equal(sonuc.hatalar.length, 6);
  assert.equal(sonuc.veri.nobetler.length, 1);
  assert.equal(sonuc.veri.nobetler[0].ad, 'Dr. Ayşe Yılmaz');
  assert.equal(sonuc.veri.ayarlar.degisimSaati, '08:00');
  assert.deepEqual(sonuc.veri.birimler, ['Acil Servis']);
});

test('veriDogrula nesne olmayan girdiyi reddeder', () => {
  assert.equal(N.veriDogrula([]).gecerli, false);
  assert.equal(N.veriDogrula(null).gecerli, false);
  assert.equal(N.veriDogrula('metin').gecerli, false);
});

test('nobetEkle yeni kopya döndürür ve aynı kaydı engeller', () => {
  const v = N.bosVeri();
  const v2 = N.nobetEkle(v, { tarih: '2026-12-01', birim: 'Eczane', ad: 'Ecz. Derya Aksoy' });
  assert.equal(v.nobetler.length, 0, 'orijinal değişmemeli');
  assert.equal(v2.nobetler.length, 1);
  assert.deepEqual(v2.birimler, ['Eczane']);
  assert.throws(() => N.nobetEkle(v2, { tarih: '2026-12-01', birim: 'Eczane', ad: 'ecz. derya aksoy' }), /zaten/);
  assert.throws(() => N.nobetEkle(v2, { tarih: '', birim: 'Eczane', ad: 'X' }), /hatalı/);
});

test('duyuruEkle ve kayitSil', () => {
  let v = N.duyuruEkle(N.bosVeri(), { baslik: 'Toplantı', metin: 'Saat 14:00', bitis: '2026-12-10', oncelik: 'yuksek' });
  assert.equal(v.duyurular.length, 1);
  assert.equal(v.duyurular[0].oncelik, 'yuksek');
  v = N.kayitSil(v, 'duyurular', v.duyurular[0].id);
  assert.equal(v.duyurular.length, 0);
});

test('ayarlariGuncelle geçersiz değeri reddeder', () => {
  const v = N.ayarlariGuncelle(N.bosVeri(), { kurum: 'Örnek Şehir Hastanesi', degisimSaati: '07:30', duyuruSuresiSn: 15 });
  assert.equal(v.ayarlar.kurum, 'Örnek Şehir Hastanesi');
  assert.equal(v.ayarlar.degisimSaati, '07:30');
  assert.throws(() => N.ayarlariGuncelle(v, { degisimSaati: 'sabah' }));
});

test('ornekVeri bugüne göre nöbet ve aktif duyuru üretir', () => {
  const bugun = new Date(2026, 11, 1, 10, 0);
  const v = N.ornekVeri(bugun);
  assert.equal(N.veriDogrula(v).gecerli, true);
  const bugunku = N.gununNobetleri(v, bugun);
  assert.equal(bugunku.length, 8);
  assert.equal(bugunku[0].birim, 'Acil Servis');
  assert.equal(bugunku[0].kisiler.length, 2);
  assert.equal(N.aktifDuyurular(v, bugun).length, 3);
  assert.equal(N.aktifDuyurular(v, bugun)[0].oncelik, 'yuksek');
});

test('ornekVeri aynı gün aynı kişiyi iki birime yazmaz', () => {
  const v = N.ornekVeri(new Date(2026, 11, 1));
  const gunler = {};
  v.nobetler.forEach((n) => {
    gunler[n.tarih] = gunler[n.tarih] || new Set();
    assert.equal(gunler[n.tarih].has(n.ad), false, n.tarih + ' ' + n.ad);
    gunler[n.tarih].add(n.ad);
  });
});

test('yerelYukle/yerelKaydet bozuk veride çökmez', () => {
  const bellek = {};
  const depo = { getItem: (k) => bellek[k] ?? null, setItem: (k, v) => { bellek[k] = v; } };
  assert.equal(N.yerelYukle(depo), null);
  const v = N.nobetEkle(N.bosVeri(), { tarih: '2026-12-01', birim: 'Eczane', ad: 'Ecz. Esra Tekin' });
  N.yerelKaydet(depo, v);
  assert.equal(N.yerelYukle(depo).nobetler[0].ad, 'Ecz. Esra Tekin');
  bellek[N.DEPOLAMA_ANAHTARI] = '{bozuk json';
  assert.equal(N.yerelYukle(depo), null);
});

test('veri.ornek.json şablonu geçerlidir', () => {
  const sonuc = N.veriDogrula(require('../veri.ornek.json'));
  assert.deepEqual(sonuc.hatalar, []);
  assert.ok(sonuc.veri.nobetler.length > 0);
});
