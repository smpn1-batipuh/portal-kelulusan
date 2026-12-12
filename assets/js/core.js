/*!
 * Portal Kelulusan — inti klien (dipakai portal publik & panel staf)
 * - Klien API: POST text/plain (tanpa preflight CORS), batas waktu, ulang otomatis
 *   dengan jeda eksponensial, de-duplikasi permintaan baca yang sedang berjalan,
 *   dan batcher (beberapa aksi baca dalam satu eksekusi server).
 * - Waktu server: selisih jam perangkat dihitung dari setiap respons.
 * - Utilitas UI: ikon, toast, modal, konfirmasi, format tanggal Indonesia.
 */
(function () {
  'use strict';
  var PK = window.PK = window.PK || {};
  var CFG = window.PK_CONFIG || {};
  PK.offset = 0;          // waktu server − waktu perangkat (ms)
  PK.token = null;        // token sesi staf (panel)
  var rttTerbaik = Infinity;

  /* ------------------------------------------------------------ Galat */
  function Galat(kode, pesan, extra) {
    var e = new Error(pesan || 'Terjadi kesalahan.');
    e.kode = kode || 'GALAT'; e.extra = extra || {};
    return e;
  }
  PK.Galat = Galat;
  var tidur = PK.tidur = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* ------------------------------------------------------------ API */
  var AKSI_BACA = /^(batch|boot|auth\.me|publik\.(info|verifikasi|logo)|murid\.detail|kode\.daftar|dokumen\.(list|templat|pratinjau)|rilis\.status|laporan\.akses|audit\.list|backup\.list|platform\.statistik)$/;
  var inflight = {}, epochTulis = 0, antre = [], antreTimer = null;

  function kirim(body, opts) {
    if (!CFG.GAS_URL || /GANTI_DENGAN/.test(CFG.GAS_URL)) {
      return Promise.reject(Galat('BELUM_DIATUR', 'Alamat server (GAS_URL) belum diisi di assets/js/config.js.'));
    }
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var tm = setTimeout(function () { if (ctrl) ctrl.abort(); }, opts.timeout || 30000);
    var t0 = Date.now();
    return fetch(CFG.GAS_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body), signal: ctrl ? ctrl.signal : undefined,
      redirect: 'follow', cache: 'no-store', credentials: 'omit'
    }).then(function (r) {
      if (!r.ok) throw Galat('HTTP_' + r.status, 'Server merespons ' + r.status + '. Coba lagi sebentar.');
      return r.json();
    }).then(function (j) {
      var t1 = Date.now(), rtt = t1 - t0;
      if (j && j.serverTime && rtt <= rttTerbaik * 1.5) {
        rttTerbaik = Math.min(rttTerbaik, rtt);
        PK.offset = j.serverTime - (t0 + rtt / 2);
      }
      return j;
    }, function (e) {
      if (e && e.kode) throw e;
      if (e && e.name === 'AbortError') throw Galat('WAKTU_HABIS', 'Koneksi terlalu lama. Periksa sinyal internet lalu coba lagi.');
      if (e instanceof SyntaxError) throw Galat('RESPON_RUSAK', 'Respons server tidak terbaca. Coba lagi.');
      throw Galat('JARINGAN', navigator.onLine === false ? 'Perangkat sedang luring (offline).' : 'Tidak dapat terhubung ke server. Periksa koneksi internet.');
    }).finally(function () { clearTimeout(tm); });
  }

  var BISA_ULANG_BACA = { JARINGAN: 1, WAKTU_HABIS: 1, SERVER_PADAT: 1, SEDANG_DISIAPKAN: 1, RESPON_RUSAK: 1, HTTP_500: 1, HTTP_502: 1, HTTP_503: 1, HTTP_429: 1 };

  function jalankan(action, data, opts) {
    opts = opts || {};
    var baca = AKSI_BACA.test(action) || opts.idempoten;
    var maks = opts.ulang != null ? opts.ulang : (baca ? 3 : 2);
    var coba = 0;
    var body = { action: action, data: data || {} };
    if (PK.token && !opts.tanpaToken) body.token = PK.token;
    function sekali() {
      return kirim(body, opts).then(function (j) {
        if (j && j.ok) return j.data;
        var g = (j && j.galat) || {};
        throw Galat(g.kode, g.pesan, g);
      }).catch(function (e) {
        // Aksi tulis hanya diulang bila server menolak SEBELUM menjalankan (SERVER_PADAT).
        var boleh = coba < maks && (baca ? BISA_ULANG_BACA[e.kode] : e.kode === 'SERVER_PADAT');
        if (!boleh) {
          if (e.kode === 'SESI_HABIS' && PK.onSesiHabis) PK.onSesiHabis();
          throw e;
        }
        coba++;
        var dasar = e.extra && e.extra.coba_lagi_detik ? e.extra.coba_lagi_detik * 1000 : Math.min(16000, 1000 * Math.pow(2, coba));
        var jeda = dasar + Math.random() * 1000;
        if (opts.onUlang) opts.onUlang(coba, jeda, e);
        return tidur(jeda).then(sekali);
      });
    }
    return sekali();
  }

  function kuras() {
    var q = antre; antre = []; antreTimer = null;
    while (q.length) {
      var bag = q.splice(0, 8);
      if (bag.length === 1) { var x = bag[0]; jalankan(x.action, x.data, x.opts).then(x.res, x.rej); continue; }
      (function (bag) {
        jalankan('batch', { calls: bag.map(function (x) { return { action: x.action, data: x.data }; }) })
          .then(function (hasil) {
            bag.forEach(function (x, i) {
              var r = hasil[i] || {};
              if (r.ok) x.res(r.data);
              else { var g = r.galat || {}; if (g.kode === 'SESI_HABIS' && PK.onSesiHabis) PK.onSesiHabis(); x.rej(Galat(g.kode, g.pesan, g)); }
            });
          }, function (e) { bag.forEach(function (x) { x.rej(e); }); });
      })(bag);
    }
  }

  /**
   * PK.api(aksi, data, opsi) → Promise<data>
   * Aksi baca yang identik & sedang berjalan menumpang satu permintaan; aksi baca staf
   * dalam tick yang sama digabung menjadi satu 'batch'.
   */
  PK.api = function (action, data, opts) {
    opts = opts || {};
    if (!AKSI_BACA.test(action)) { epochTulis++; return jalankan(action, data, opts); }
    var k = epochTulis + '|' + action + '|' + JSON.stringify(data || {});
    if (inflight[k]) return inflight[k];
    var p = PK.token && !opts.tanpaBatch && action.indexOf('publik.') !== 0
      ? new Promise(function (res, rej) {
          antre.push({ action: action, data: data || {}, opts: opts, res: res, rej: rej });
          if (!antreTimer) antreTimer = setTimeout(kuras, 0);
        })
      : jalankan(action, data, opts);
    inflight[k] = p;
    var hapus = function () { delete inflight[k]; };
    p.then(hapus, hapus);
    return p;
  };

  /** Kirim catatan tanpa menunggu & tanpa memakai slot server (Google Form). */
  PK.catatForm = function (catatan, isian) {
    try {
      if (!catatan || !catatan.url || !catatan.e || !catatan.e.tiket) return false;
      var f = new URLSearchParams();
      f.append('entry.' + catatan.e.tiket, isian.tiket);
      f.append('entry.' + catatan.e.jenis, isian.jenis);
      if (catatan.e.waktu) f.append('entry.' + catatan.e.waktu, new Date().toISOString());
      fetch(catatan.url, { method: 'POST', mode: 'no-cors', body: f, keepalive: true, credentials: 'omit' }).catch(function () {});
      return true;
    } catch (e) { return false; }
  };

  PK.sekarang = function () { return Date.now() + PK.offset; };

  /* ------------------------------------------------------------ Penyimpanan */
  PK.simpan = function (k, v, lokal) { try { (lokal ? localStorage : sessionStorage).setItem('pk.' + k, JSON.stringify(v)); } catch (e) { /* mode privat */ } };
  PK.ambil = function (k, lokal) { try { var s = (lokal ? localStorage : sessionStorage).getItem('pk.' + k); return s ? JSON.parse(s) : null; } catch (e) { return null; } };
  PK.hapus = function (k, lokal) { try { (lokal ? localStorage : sessionStorage).removeItem('pk.' + k); } catch (e) { /* abaikan */ } };

  /* ------------------------------------------------------------ DOM */
  PK.$ = function (s, r) { return (r || document).querySelector(s); };
  PK.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  PK.esc = function (s) { return s == null ? '' : String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); };
  PK.ikon = function (n, c) { return '<svg class="ikon ' + (c || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };
  PK.debounce = function (fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; };
  PK.inisial = function (nama) { return String(nama || '?').replace(/[^A-Za-z\s]/g, '').trim().split(/\s+/).slice(0, 2).map(function (x) { return x.charAt(0); }).join('').toUpperCase() || '?'; };

  /* ------------------------------------------------------------ Toast */
  PK.toast = function (pesan, jenis, durasi) {
    var w = document.getElementById('toast-wadah');
    if (!w) { w = document.createElement('div'); w.id = 'toast-wadah'; w.setAttribute('role', 'status'); w.setAttribute('aria-live', 'polite'); document.body.appendChild(w); }
    var ik = { ok: 'circle-check', galat: 'circle-alert', warn: 'triangle-alert' }[jenis] || 'info';
    var el = document.createElement('div');
    el.className = 'toast ' + (jenis || '');
    el.innerHTML = PK.ikon(ik) + '<div>' + PK.esc(pesan) + '</div><button class="tutup-toast" aria-label="Tutup">' + PK.ikon('x', 'k') + '</button>';
    w.appendChild(el);
    var hapus = function () { if (el.parentNode) el.parentNode.removeChild(el); };
    el.querySelector('button').onclick = hapus;
    setTimeout(hapus, durasi || (jenis === 'galat' ? 6000 : 3500));
    while (w.children.length > 3) w.removeChild(w.firstChild);
  };

  /* ------------------------------------------------------------ Modal */
  var tumpukanModal = [];
  PK.modal = function (o) {
    var latar = document.createElement('div');
    latar.className = 'modal-latar';
    latar.innerHTML = '<div class="modal ' + (o.lebar ? 'lebar' : '') + '" role="dialog" aria-modal="true" aria-labelledby="judul-modal-' + tumpukanModal.length + '">' +
      '<div class="modal-kepala"><h3 id="judul-modal-' + tumpukanModal.length + '">' + PK.esc(o.judul || '') + '</h3><button class="tombol hantu ikon-saja" data-tutup aria-label="Tutup">' + PK.ikon('x') + '</button></div>' +
      '<div class="modal-isi">' + (o.isi || '') + '</div>' +
      (o.kaki !== false ? '<div class="modal-kaki"></div>' : '') + '</div>';
    var kaki = latar.querySelector('.modal-kaki');
    var fokusSebelum = document.activeElement;
    var m = { el: latar.querySelector('.modal'), isi: latar.querySelector('.modal-isi') };
    m.tutup = function (nilai) {
      if (!latar.parentNode) return;
      latar.parentNode.removeChild(latar);
      tumpukanModal.splice(tumpukanModal.indexOf(m), 1);
      document.removeEventListener('keydown', kunci);
      if (fokusSebelum && fokusSebelum.focus) fokusSebelum.focus();
      if (o.onTutup) o.onTutup(nilai);
    };
    (o.tombol || []).forEach(function (t) {
      var b = document.createElement('button');
      b.className = 'tombol ' + (t.kelas || '');
      b.innerHTML = (t.ikon ? PK.ikon(t.ikon) : '') + PK.esc(t.teks);
      b.onclick = function () { if (t.aksi) t.aksi(m, b); else m.tutup(); };
      if (t.id) b.id = t.id;
      kaki.appendChild(b);
    });
    function kunci(e) {
      if (tumpukanModal[tumpukanModal.length - 1] !== m) return;
      if (e.key === 'Escape' && o.esc !== false) m.tutup();
      if (e.key === 'Tab') {
        var f = PK.$$('button:not([disabled]),input:not([disabled]),select,textarea,a[href]', m.el).filter(function (x) { return x.offsetParent !== null; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    }
    document.addEventListener('keydown', kunci);
    latar.addEventListener('mousedown', function (e) { if (e.target === latar && o.esc !== false) m.tutup(); });
    latar.querySelector('[data-tutup]').onclick = function () { m.tutup(); };
    document.body.appendChild(latar);
    tumpukanModal.push(m);
    setTimeout(function () { var f = m.el.querySelector('[autofocus],input,select,textarea') || m.el.querySelector('.modal-kaki .tombol:last-child'); if (f) f.focus(); }, 30);
    if (o.onBuka) o.onBuka(m);
    return m;
  };

  /** Konfirmasi tanpa window.confirm. Bila o.input, mengembalikan teks; batal → null/false. */
  PK.konfirmasi = function (o) {
    return new Promise(function (selesai) {
      var hasil = null;
      var inputHtml = o.input ? '<div class="medan" style="margin-top:14px"><label for="konf-in">' + PK.esc(o.input.label) + '</label>' +
        (o.input.panjang ? '<textarea id="konf-in" class="masukan" maxlength="500"></textarea>' : '<input id="konf-in" class="masukan" autocomplete="off">') +
        (o.input.bantu ? '<div class="bantu">' + PK.esc(o.input.bantu) + '</div>' : '') + '</div>' : '';
      PK.modal({
        judul: o.judul, isi: '<div class="redup" style="line-height:1.6">' + (o.html || PK.esc(o.pesan || '')) + '</div>' + inputHtml,
        onTutup: function () { selesai(hasil); },
        tombol: [
          { teks: o.batal || 'Batal', kelas: 'sekunder' },
          { teks: o.ya || 'Ya, lanjutkan', kelas: o.bahaya ? 'bahaya' : '', aksi: function (m) {
            if (o.input) {
              var v = PK.$('#konf-in', m.el).value.trim();
              if ((o.input.min || 0) > v.length || (o.input.sama && v !== o.input.sama)) { PK.$('#konf-in', m.el).setAttribute('aria-invalid', 'true'); PK.$('#konf-in', m.el).focus(); return; }
              hasil = v;
            } else hasil = true;
            m.tutup();
          } }
        ]
      });
    });
  };

  /* ------------------------------------------------------------ Format */
  PK.tz = 'Asia/Jakarta';
  var ZONA = { 'Asia/Jakarta': ['WIB', 7], 'Asia/Makassar': ['WITA', 8], 'Asia/Jayapura': ['WIT', 9] };
  PK.zona = function () { return (ZONA[PK.tz] || ZONA['Asia/Jakarta'])[0]; };
  PK.ms = function (x) { if (!x) return 0; if (typeof x === 'number') return x; var t = Date.parse(x); return isNaN(t) ? 0 : t; };
  var fmtCache = {};
  function fmt(opsi) { var k = PK.tz + JSON.stringify(opsi); return fmtCache[k] || (fmtCache[k] = new Intl.DateTimeFormat('id-ID', Object.assign({ timeZone: PK.tz }, opsi))); }
  /** 5 Mei 2026 · Senin, 5 Mei 2026 pukul 10.00 WIB */
  PK.tgl = function (x, o) {
    var t = PK.ms(x); if (!t) return '—';
    o = o || {};
    var s = fmt({ weekday: o.hari ? 'long' : undefined, day: 'numeric', month: o.pendek ? 'short' : 'long', year: 'numeric' }).format(t);
    if (o.jam) s += (o.pendek ? ', ' : ' pukul ') + fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t).replace(':', '.') + ' ' + PK.zona();
    return s;
  };
  PK.jam = function (x) { var t = PK.ms(x); return t ? fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t).replace(':', '.') : '—'; };
  /** Tanggal lahir 'yyyy-mm-dd' → '14 Agustus 2011' (tanpa geser zona). */
  PK.tglLahir = function (s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); if (!m) return s || '—';
    return +m[3] + ' ' + PK.BULAN[+m[2] - 1] + ' ' + m[1];
  };
  PK.BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  PK.angka = function (n) { return new Intl.NumberFormat('id-ID').format(Number(n) || 0); };
  PK.relatif = function (x) {
    var d = (PK.sekarang() - PK.ms(x)) / 1000; if (!PK.ms(x)) return '—';
    if (d < 60) return 'baru saja'; if (d < 3600) return Math.floor(d / 60) + ' menit lalu';
    if (d < 86400) return Math.floor(d / 3600) + ' jam lalu'; if (d < 172800) return 'kemarin';
    return PK.tgl(x, { pendek: true });
  };
  /** ISO ↔ nilai <input type="datetime-local"> pada zona sekolah (WIB/WITA/WIT tanpa DST). */
  PK.keInputLokal = function (iso) {
    var t = PK.ms(iso); if (!t) return '';
    var j = (ZONA[PK.tz] || ZONA['Asia/Jakarta'])[1];
    return new Date(t + j * 3600e3).toISOString().slice(0, 16);
  };
  PK.dariInputLokal = function (v) {
    if (!v) return '';
    var j = (ZONA[PK.tz] || ZONA['Asia/Jakarta'])[1];
    return v.slice(0, 16) + ':00+' + ('0' + j).slice(-2) + ':00';
  };

  /* ------------------------------------------------------------ Lain-lain */
  PK.unduh = function (nama, isi, mime) {
    var blob = isi instanceof Blob ? isi : new Blob([isi], { type: mime || 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nama;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  PK.salin = function (teks) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(teks);
    var t = document.createElement('textarea'); t.value = teks; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); } finally { t.remove(); }
    return Promise.resolve();
  };

  /** Terapkan warna aksen sekolah (sudah diperiksa kontrasnya di server). */
  PK.terapkanAksen = function (hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return;
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    var gelap = function (f) { return '#' + [r, g, b].map(function (c) { return ('0' + Math.round(c * f).toString(16)).slice(-2); }).join(''); };
    var s = document.documentElement.style;
    s.setProperty('--aksi', hex); s.setProperty('--aksi-hover', gelap(0.86)); s.setProperty('--aksi-tekan', gelap(0.74));
    s.setProperty('--aksi-lembut', 'rgba(' + r + ',' + g + ',' + b + ',.10)');
    s.setProperty('--fokus', '0 0 0 3px rgba(' + r + ',' + g + ',' + b + ',.35)');
  };

  /** Logo sekolah: disimpan di localStorage per versi → hanya diunduh sekali. */
  PK.logo = function (versi) {
    var simpanan = PK.ambil('logo', true);
    if (!versi) return Promise.resolve(null);
    if (simpanan && simpanan.v === versi) return Promise.resolve(simpanan.src);
    return PK.api('publik.logo', {}, { tanpaToken: true }).then(function (d) {
      var src = d && d.b64 ? 'data:' + d.mime + ';base64,' + d.b64 : null;
      PK.simpan('logo', { v: versi, src: src }, true);
      return src;
    }).catch(function () { return simpanan ? simpanan.src : null; });
  };
  PK.LOGO_BAWAAN = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 6 3 12.5 16 19l13-6.5L16 6Z" fill="#D5A84B"/><path d="M8.5 15.3v5.2c0 1.9 3.4 3.9 7.5 3.9s7.5-2 7.5-3.9v-5.2L16 19l-7.5-3.7Z" fill="#fff"/><path d="M27 13.5v6.2" stroke="#D5A84B" stroke-width="1.8" stroke-linecap="round"/><circle cx="27" cy="21" r="1.4" fill="#D5A84B"/></svg>';
  PK.htmlLogo = function (src) { return src ? '<img src="' + PK.esc(src) + '" alt="Logo sekolah">' : PK.LOGO_BAWAAN; };
})();
