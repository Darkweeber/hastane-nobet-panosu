/*
 * Veri kaynağı: önce tarayıcı depolaması (yönetim sayfasında girilen veriler),
 * yoksa sunucudaki veri.json, o da yoksa bugüne göre üretilen örnek veri.
 */
(function (N) {
  'use strict';

  function depolama() {
    try {
      var depo = window.localStorage;
      depo.getItem(N.DEPOLAMA_ANAHTARI);
      return depo;
    } catch (e) {
      return null;
    }
  }

  async function veriYukle() {
    var yerel = N.yerelYukle(depolama());
    if (yerel) return { veri: yerel, kaynak: 'yerel' };

    try {
      var yanit = await fetch('veri.json', { cache: 'no-store' });
      if (yanit.ok) {
        var sonuc = N.veriDogrula(await yanit.json());
        if (sonuc.hatalar.length) console.warn('veri.json uyarıları:', sonuc.hatalar);
        return { veri: sonuc.veri, kaynak: 'dosya' };
      }
    } catch (e) {
      // Dosya yok ya da sayfa file:// üzerinden açıldı; örnek veriye geçilir.
    }

    return { veri: N.ornekVeri(new Date()), kaynak: 'ornek' };
  }

  function kaydet(veri) {
    var depo = depolama();
    if (!depo) throw new Error('Tarayıcı depolaması kullanılamıyor (gizli pencere olabilir).');
    N.yerelKaydet(depo, veri);
  }

  function temizle() {
    var depo = depolama();
    if (depo) depo.removeItem(N.DEPOLAMA_ANAHTARI);
  }

  window.PanoKaynak = { veriYukle: veriYukle, kaydet: kaydet, temizle: temizle };
})(window.NobetPanosu);
