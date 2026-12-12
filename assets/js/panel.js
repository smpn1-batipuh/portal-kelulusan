/*!
 * Portal Kelulusan — panel staf: sesi, kerangka, menu, router, state & komponen bersama.
 * Prinsip cepat: semua data dimuat SEKALI lewat 'boot' lalu disimpan di memori + sessionStorage.
 * Pindah menu, cari, filter, dan paginasi dikerjakan di peramban (tanpa menunggu server).
 * Perubahan ditampilkan seketika (optimistis) lalu disimpan di belakang layar.
 */
(function () {
  'use strict';
  var $ = PK.$, esc = PK.esc, ik = PK.ikon;
  var P = window.P = { halaman: {}, aksi: {}, ubah: {}, S: null, ui: { tabel: {} } };
  var KODE_PERAN = { SUPER_ADMIN: 'SA', ADMIN_SEKOLAH: 'AS', OPERATOR: 'OP', KEPALA_SEKOLAH: 'KS', WALI_KELAS: 'WK' };
  P.peran = function () { return P.S ? KODE_PERAN[P.S.user.peran] : ''; };
  P.bisa = function (daftar) { return daftar === '*' || daftar.indexOf(P.peran()) > -1; };

  /* ============================================================ Sesi */
  function simpanSesi(token, user) { PK.token = token; PK.simpan('sesi', { token: token, user: user }); }
  function hapusSesi() { PK.token = null; P.S = null; PK.hapus('sesi'); PK.hapus('boot'); clearInterval(P._timerSegar); }
  PK.onSesiHabis = function () {
    if (!PK.token) return;
    hapusSesi();
    tampilMasuk('Sesi Anda berakhir. Silakan masuk kembali.');
  };
  P.keluar = function () {
    var t = PK.token;
    hapusSesi();
    if (t) PK.api('auth.keluar', {}, { tanpaToken: true }).catch(function () {});
    tampilMasuk();
  };

  var GELOMBANG = '<svg class="gelombang" viewBox="0 0 1440 260" preserveAspectRatio="none" aria-hidden="true"><path d="M0 140c180 50 360 64 540 36s360-90 540-80 270 60 360 74v90H0Z" fill="rgba(255,255,255,.06)"/><path d="M0 186c200 32 380 30 560 6s340-64 520-48 270 50 360 56v60H0Z" fill="rgba(255,255,255,.08)"/><path d="M0 224c220 18 420 12 620-8s360-32 520-18 220 28 300 30v30H0Z" fill="rgba(255,255,255,.10)"/></svg>';

  function tampilMasuk(pesan) {
    document.title = 'Masuk — Panel Staf';
    var ingat = PK.ambil('ingat-user', true) || '';
    var info = PK.ambil('info-sekolah', true) || {};
    $('#akar').innerHTML = '<div class="layar-masuk">' +
      '<div class="masuk-kiri"><form class="masuk-kartu" id="form-masuk" novalidate>' +
        '<div class="merek-panel"><span class="logo-kotak" id="logo-masuk">' + PK.LOGO_BAWAAN + '</span><div><b style="color:var(--navy)">Panel Staf</b><div class="redup kecil" id="nama-sek-masuk">' + esc(info.nama || 'Portal Kelulusan') + '</div></div></div>' +
        '<h1>Masuk</h1><p class="sub">Gunakan akun yang diberikan Admin Sekolah untuk mengelola data kelulusan.</p>' +
        (pesan ? '<div class="catatan warn" style="margin-bottom:16px">' + ik('info') + '<div>' + esc(pesan) + '</div></div>' : '') +
        '<div id="galat-masuk" aria-live="assertive"></div>' +
        '<div class="tumpuk">' +
        '<div class="medan"><label for="u">Nama Pengguna</label><input class="masukan" id="u" autocomplete="username" autocapitalize="none" spellcheck="false" value="' + esc(ingat) + '"></div>' +
        '<div class="medan"><label for="s">Kata Sandi</label><div class="masukan-grup"><input class="masukan" id="s" type="password" autocomplete="current-password">' +
          '<button type="button" class="tombol hantu ikon-saja tombol-dalam" id="lihat-s" aria-label="Tampilkan kata sandi">' + ik('eye') + '</button></div>' +
          '<div class="capslock" id="caps">' + ik('triangle-alert', 'k') + 'Caps Lock aktif — periksa huruf kapital.</div></div>' +
        '<label class="cek"><input type="checkbox" id="ingat"' + (ingat ? ' checked' : '') + '> Ingat nama pengguna di perangkat ini</label>' +
        '</div>' +
        '<button class="tombol besar isi-penuh" style="margin-top:22px" id="tombol-masuk" type="submit">' + ik('log-out') + '<span>Masuk ke Panel</span></button>' +
        '<p class="redup kecil" style="margin-top:16px;text-align:center">Lupa kata sandi? Hubungi Admin Sekolah untuk reset.</p>' +
        '<p class="kecil" style="margin-top:10px;text-align:center"><a href="../">' + ik('arrow-left', 'k') + ' Kembali ke Portal Publik</a></p>' +
      '</form></div>' +
      '<div class="masuk-kanan">' + GELOMBANG + '<div class="isi"><span class="pita emas">' + ik('lock', 'k') + 'Akses terbatas staf sekolah</span>' +
        '<h2>Panel Administrasi Kelulusan</h2><p>' + esc(info.nama || '') + '</p><ul>' +
        '<li>' + ik('file-spreadsheet') + '<span>Impor data murid & nilai dari Excel, lalu validasi bersama wali kelas.</span></li>' +
        '<li>' + ik('badge-check') + '<span>Persetujuan Kepala Sekolah sebelum hasil dapat diumumkan.</span></li>' +
        '<li>' + ik('file-badge') + '<span>SKL PDF ber-QR dibuat massal dan dapat diverifikasi publik.</span></li>' +
        '<li>' + ik('shield-check') + '<span>Hasil tetap rahasia hingga waktu pengumuman tiba.</span></li></ul></div></div></div>';
    var s = $('#s');
    s.addEventListener('keyup', function (e) { $('#caps').classList.toggle('aktif', !!(e.getModifierState && e.getModifierState('CapsLock'))); });
    $('#lihat-s').onclick = function () { var t = s.type === 'password'; s.type = t ? 'text' : 'password'; this.innerHTML = ik(t ? 'eye-off' : 'eye'); };
    $('#form-masuk').addEventListener('submit', masuk);
    (ingat ? s : $('#u')).focus();
    if (info.logo_versi) PK.logo(info.logo_versi).then(function (src) { if (src && $('#logo-masuk')) $('#logo-masuk').innerHTML = PK.htmlLogo(src); });
  }

  function masuk(e) {
    e.preventDefault();
    var u = $('#u').value.trim(), s = $('#s').value, b = $('#tombol-masuk');
    if (!u || !s) { $('#galat-masuk').innerHTML = '<div class="catatan galat" style="margin-bottom:14px">' + ik('circle-alert') + '<div>Isi nama pengguna dan kata sandi.</div></div>'; return; }
    b.disabled = true; b.querySelector('svg').outerHTML = ik('loader-circle', 'putar'); b.querySelector('span').textContent = 'Memeriksa…';
    if ($('#ingat').checked) PK.simpan('ingat-user', u, true); else PK.hapus('ingat-user', true);
    PK.api('auth.login', { username: u, sandi: s }, { tanpaToken: true, timeout: 25000 }).then(function (d) {
      simpanSesi(d.token, d.user);
      if (d.user.wajib_ganti_sandi) return tampilGantiSandi(d.user, s);
      return mulaiAplikasi();
    }).catch(function (err) {
      $('#galat-masuk').innerHTML = '<div class="catatan galat" style="margin-bottom:14px">' + ik('circle-alert') + '<div>' + esc(err.message) + '</div></div>';
      b.disabled = false; b.querySelector('svg').outerHTML = ik('log-out'); b.querySelector('span').textContent = 'Masuk ke Panel';
      $('#s').select();
    });
  }

  function formSandi(sandiLama) {
    return '<div class="tumpuk">' + (sandiLama ? '' : '<div class="medan"><label for="s-lama">Kata sandi saat ini</label><input class="masukan" type="password" id="s-lama" autocomplete="current-password"></div>') +
      '<div class="medan"><label for="s-baru">Kata sandi baru</label><input class="masukan" type="password" id="s-baru" autocomplete="new-password"><div class="bantu">Minimal 10 karakter, mengandung huruf dan angka.</div></div>' +
      '<div class="medan"><label for="s-ulang">Ulangi kata sandi baru</label><input class="masukan" type="password" id="s-ulang" autocomplete="new-password"></div></div>';
  }
  function cekSandiBaru(m) {
    var b = $('#s-baru', m).value, u = $('#s-ulang', m).value;
    if (b.length < 10 || !/[A-Za-z]/.test(b) || !/\d/.test(b)) return 'Kata sandi baru minimal 10 karakter dan mengandung huruf serta angka.';
    if (b !== u) return 'Ulangan kata sandi tidak sama.';
    return '';
  }
  function tampilGantiSandi(user, sandiLama) {
    $('#akar').innerHTML = '<div class="layar-masuk"><div class="masuk-kiri"><form class="masuk-kartu" id="form-ganti" novalidate>' +
      '<span class="pita warn" style="margin-bottom:16px">' + ik('key-round', 'k') + 'Langkah wajib</span><h1>Buat kata sandi baru</h1><p class="sub">Halo, ' + esc(user.nama) + '. Kata sandi sementara harus diganti sebelum memakai panel.</p>' +
      '<div id="galat-ganti"></div>' + formSandi(true) +
      '<button class="tombol besar isi-penuh" style="margin-top:22px" type="submit" id="tombol-ganti">' + ik('check') + '<span>Simpan & Lanjutkan</span></button></form></div>' +
      '<div class="masuk-kanan">' + GELOMBANG + '<div class="isi"><h2>Lindungi data murid</h2><p>Gunakan kata sandi unik yang tidak dipakai di layanan lain, dan jangan bagikan kepada siapa pun.</p></div></div></div>';
    $('#s-baru').focus();
    $('#form-ganti').addEventListener('submit', function (e) {
      e.preventDefault();
      var g = cekSandiBaru(document);
      if (g) { $('#galat-ganti').innerHTML = '<div class="catatan galat" style="margin-bottom:14px">' + ik('circle-alert') + '<div>' + esc(g) + '</div></div>'; return; }
      var b = $('#tombol-ganti'); b.disabled = true;
      PK.api('auth.gantiSandi', { lama: sandiLama, baru: $('#s-baru').value }).then(function () {
        PK.toast('Kata sandi berhasil diganti.', 'ok');
        return mulaiAplikasi();
      }).catch(function (err) { b.disabled = false; $('#galat-ganti').innerHTML = '<div class="catatan galat" style="margin-bottom:14px">' + ik('circle-alert') + '<div>' + esc(err.message) + '</div></div>'; });
    });
  }
  P.gantiSandi = function () {
    PK.modal({
      judul: 'Ganti kata sandi', isi: '<div id="galat-gs"></div>' + formSandi(false),
      tombol: [{ teks: 'Batal', kelas: 'sekunder' }, { teks: 'Simpan', aksi: function (m, b) {
        var g = cekSandiBaru(m.el);
        if (g) { $('#galat-gs', m.el).innerHTML = '<div class="catatan galat" style="margin-bottom:12px">' + ik('circle-alert') + '<div>' + esc(g) + '</div></div>'; return; }
        b.disabled = true;
        PK.api('auth.gantiSandi', { lama: $('#s-lama', m.el).value, baru: $('#s-baru', m.el).value }).then(function () {
          m.tutup(); PK.toast('Kata sandi berhasil diganti.', 'ok');
        }).catch(function (e) { b.disabled = false; $('#galat-gs', m.el).innerHTML = '<div class="catatan galat" style="margin-bottom:12px">' + ik('circle-alert') + '<div>' + esc(e.message) + '</div></div>'; });
      } }]
    });
  };

  /* ============================================================ Boot & state */
  function terimaBoot(d) {
    P.S = d;
    PK.tz = (d.sekolah && d.sekolah.zona_waktu) || 'Asia/Jakarta';
    PK.terapkanAksen(d.sekolah && d.sekolah.warna_aksen);
    PK.simpan('info-sekolah', { nama: d.sekolah && d.sekolah.nama, logo_versi: d.platform.logo_versi }, true);
    indeksUlang();
    simpanBoot();
  }
  var simpanBoot = PK.debounce(function () { if (P.S) PK.simpan('boot', P.S); }, 400);
  function indeksUlang() {
    var S = P.S;
    S._murid = {}; S.murid.forEach(function (m) { S._murid[m.id_murid] = m; });
    S._rombel = {}; S.rombel.forEach(function (r) { S._rombel[r.id_rombel] = r; });
  }
  /** Gabungkan baris murid yang dikembalikan server (hasil aksi tulis). */
  P.gabungMurid = function (list) {
    var S = P.S;
    (list || []).forEach(function (m) {
      var lama = S._murid[m.id_murid];
      if (lama) Object.keys(lama).forEach(function (k) { delete lama[k]; });
      if (lama) Object.assign(lama, m); else { S.murid.push(m); S._murid[m.id_murid] = m; }
    });
    simpanBoot();
  };
  P.hapusMurid = function (ids) {
    var set = {}; ids.forEach(function (i) { set[i] = 1; });
    P.S.murid = P.S.murid.filter(function (m) { return !set[m.id_murid]; });
    indeksUlang(); simpanBoot();
  };
  P.terimaBoot = function (d) { terimaBoot(d); renderKerangka(); };
  /** Sedang melihat arsip (periode selain periode aktif) → hanya baca. */
  P.arsip = function () { var S = P.S; return !!(S && S.periode && S.periode_aktif && S.periode.id_periode !== S.periode_aktif); };
  P.setPeriode = function (p) { if (p) { P.S.periode = p; P.S.status_efektif = statusEfektif(p); } renderKerangka(); simpanBoot(); };
  function statusEfektif(p) {
    var st = p.status || 'DRAF', now = PK.sekarang();
    if (st === 'DISETUJUI') { var r = PK.ms(p.waktu_rilis), t = PK.ms(p.waktu_tutup); if (t && now >= t) return 'DITUTUP'; if (r && now >= r) return 'TERBIT'; }
    return st;
  }
  P.statusEfektif = statusEfektif;
  P.draf = function () { return !!P.S.periode && (P.S.periode.status || 'DRAF') === 'DRAF' && !P.arsip(); };

  /** Muat ulang dari server. paksa=false → kirim versi; server menjawab 'tidak_berubah' bila sama. */
  P.muatBoot = function (paksa) {
    var data = { id_periode: P._periodeLihat || undefined };
    if (!paksa && P.S && P.S.versi) data.ver = P.S.versi;
    setSinkron('muat');
    return PK.api('boot', data, { tanpaBatch: true }).then(function (d) {
      setSinkron('ok');
      if (d.tidak_berubah) {
        if (P.S && d.status_efektif !== P.S.status_efektif) { P.S.status_efektif = d.status_efektif; renderKerangka(); }
        return false;
      }
      terimaBoot(d);
      renderKerangka();
      return true;
    }).catch(function (e) { setSinkron('galat', e.message); throw e; });
  };

  function mulaiAplikasi() {
    var simpanan = PK.ambil('boot');
    if (simpanan && simpanan.user && P.S === null) { terimaBoot(simpanan); renderKerangka(); }
    else $('#akar').innerHTML = '<div style="display:grid;place-items:center;min-height:100vh"><div class="baris redup">' + ik('loader-circle', 'putar') + ' Memuat panel…</div></div>';
    return P.muatBoot(!simpanan).catch(function (e) {
      if (!P.S) {
        $('#akar').innerHTML = '<div class="kartu pad" style="max-width:480px;margin:80px auto;text-align:center">' + ik('wifi-off', 'xl') + '<h2 style="margin-top:12px">Panel belum dapat dimuat</h2><p class="redup" style="margin:8px 0 18px">' + esc(e.message) + '</p><div class="baris" style="justify-content:center"><button class="tombol sekunder" id="ke-masuk">Masuk ulang</button><button class="tombol" id="muat-ulang">Coba lagi</button></div></div>';
        $('#muat-ulang').onclick = function () { location.reload(); };
        $('#ke-masuk').onclick = function () { P.keluar(); };
      }
    }).then(function () {
      clearInterval(P._timerSegar);
      // Revalidasi ringan tiap 60 detik saat tab terlihat (tanpa unduh ulang bila tidak ada perubahan).
      P._timerSegar = setInterval(function () { if (document.visibilityState === 'visible' && PK.token && !P._sibukTulis) P.muatBoot(false).catch(function () {}); }, 60000);
    });
  }

  /* ============================================================ Indikator sinkron */
  var timerSinkron;
  function setSinkron(st, pesan) {
    var el = $('#sinkron'); if (!el) return;
    clearTimeout(timerSinkron);
    var peta = { muat: ['refresh-cw putar', 'Menyegarkan…', ''], simpan: ['loader-circle putar', 'Menyimpan…', 'simpan'], ok: ['circle-check', 'Tersimpan', ''], galat: ['circle-alert', pesan || 'Gagal tersambung', 'galat'] };
    var x = peta[st] || peta.ok, nama = x[0].split(' ');
    el.className = 'status-sinkron ' + x[2];
    el.innerHTML = ik(nama[0], nama[1] || '') + '<span>' + esc(x[1]) + '</span>';
    el.title = pesan || '';
    if (st === 'ok') timerSinkron = setTimeout(function () { el.innerHTML = ik('circle-check') + '<span>Tersinkron ' + PK.jam(Date.now()) + '</span>'; }, 1500);
  }
  P.setSinkron = setSinkron;
  /** Bungkus aksi tulis: indikator + kunci revalidasi + toast galat. */
  P.tulis = function (aksi, data, opsi) {
    P._sibukTulis = (P._sibukTulis || 0) + 1;
    setSinkron('simpan');
    return PK.api(aksi, data, opsi).then(function (d) { setSinkron('ok'); return d; }, function (e) {
      setSinkron('galat', e.message);
      if (!(opsi && opsi.diam)) PK.toast(e.message, 'galat');
      throw e;
    }).finally(function () { P._sibukTulis--; });
  };

  /* ============================================================ Menu */
  var MENU = [
    { grup: 'Ringkasan', item: [{ id: 'dasbor', label: 'Dasbor', ikon: 'layout-dashboard', peran: '*' }] },
    { grup: 'Data & Persetujuan', item: [
      { id: 'murid', label: 'Data Murid', ikon: 'users', peran: ['AS', 'OP', 'KS', 'WK', 'SA'], data: true, lencana: function (S) { return S.murid.length; } },
      { id: 'impor', label: 'Impor Excel', ikon: 'file-up', peran: ['AS', 'OP'] },
      { id: 'validasi', label: 'Validasi', ikon: 'clipboard-check', peran: ['AS', 'WK'], lencana: function (S) { return S.murid.filter(function (m) { return m.status_validasi !== 'VALID'; }).length; } },
      { id: 'hasil', label: 'Hasil Kelulusan', ikon: 'award', peran: ['AS', 'OP'] },
      { id: 'kode', label: 'Kode Akses', ikon: 'key-round', peran: ['AS', 'OP', 'WK'] },
      { id: 'persetujuan', label: 'Persetujuan', ikon: 'badge-check', peran: ['AS', 'OP', 'KS'], lencana: function (S) { return S.periode && S.periode.status === 'DIAJUKAN' && P.peran() === 'KS' ? 1 : 0; } }
    ] },
    { grup: 'Rilis & Dokumen', item: [
      { id: 'jadwal', label: 'Jadwal & Pengumuman', ikon: 'calendar-clock', peran: ['AS', 'OP'] },
      { id: 'dokumen', label: 'Dokumen SKL', ikon: 'file-badge', peran: ['AS', 'OP', 'KS'] },
      { id: 'rilis', label: 'Kesiapan Rilis', ikon: 'radio', peran: ['AS', 'OP', 'KS'] },
      { id: 'laporan', label: 'Laporan', ikon: 'chart-column', peran: ['AS', 'OP', 'KS', 'WK'] }
    ] },
    { grup: 'Sistem', item: [
      { id: 'pengguna', label: 'Pengguna & Wali', ikon: 'user-cog', peran: ['AS', 'SA'] },
      { id: 'audit', label: 'Log Audit', ikon: 'history', peran: ['AS', 'KS', 'SA'] },
      { id: 'pengaturan', label: 'Pengaturan', ikon: 'settings', peran: ['AS', 'SA'] },
      { id: 'backup', label: 'Backup', ikon: 'database-backup', peran: ['AS', 'SA'] }
    ] }
  ];
  function menuBoleh(it) {
    if (!P.bisa(it.peran)) return false;
    if (it.data && !P.S.data_tersedia) return false;
    return true;
  }
  P.menuBoleh = function (id) { var ada = false; MENU.forEach(function (g) { g.item.forEach(function (it) { if (it.id === id && menuBoleh(it)) ada = true; }); }); return ada; };

  /* ============================================================ Kerangka */
  function renderKerangka() {
    var S = P.S; if (!S) return;
    if (!$('#isi')) {
      $('#akar').innerHTML = '<div class="aplikasi"><aside class="sisi" id="sisi" aria-label="Navigasi panel"></aside>' +
        '<div class="utama"><header class="bilah-panel"><button class="tombol hantu ikon-saja tombol-sisi" id="buka-sisi" aria-label="Buka menu">' + ik('menu') + '</button>' +
        '<div class="judul"><h1 id="judul-hal">Dasbor</h1><span id="sub-hal"></span></div>' +
        '<div class="kanan"><span class="status-sinkron" id="sinkron"></span>' +
        '<select class="masukan pemilih-periode" id="pilih-periode" aria-label="Periode"></select>' +
        '<button class="tombol hantu ikon-saja" id="segarkan" aria-label="Muat ulang data" title="Muat ulang data">' + ik('refresh-cw') + '</button></div></header>' +
        '<main class="isi" id="isi" tabindex="-1"></main></div></div>';
      pasangPeristiwa();
    }
    renderSisi();
    var sel = $('#pilih-periode');
    sel.innerHTML = S.semua_periode.slice().reverse().map(function (p) { return '<option value="' + esc(p.id_periode) + '"' + (S.periode && p.id_periode === S.periode.id_periode ? ' selected' : '') + '>' + esc('TA ' + p.tahun_ajaran) + '</option>'; }).join('');
    sel.hidden = S.semua_periode.length < 2;
    navigasi(true);
  }
  function renderSisi() {
    var S = P.S, u = S.user, aktif = halamanKini();
    var html = '<div class="kepala-sisi"><span class="logo-kotak" id="logo-sisi">' + PK.LOGO_BAWAAN + '</span><div><b>Panel Kelulusan</b><span>' + esc(S.sekolah.nama || '') + '</span></div></div><nav>';
    MENU.forEach(function (g) {
      var item = g.item.filter(menuBoleh);
      if (!item.length) return;
      html += '<div class="kelompok">' + esc(g.grup) + '</div>';
      item.forEach(function (it) {
        var n = it.lencana ? it.lencana(S) : 0;
        html += '<a class="menu' + (aktif === it.id ? ' aktif' : '') + '" href="#/' + it.id + '"' + (aktif === it.id ? ' aria-current="page"' : '') + '>' + ik(it.ikon) + '<span>' + esc(it.label) + '</span>' + (n ? '<span class="lencana-menu">' + (n > 999 ? '999+' : n) + '</span>' : '') + '</a>';
      });
    });
    html += '</nav><div class="kaki-sisi"><button class="profil tombol hantu isi-penuh" style="justify-content:flex-start;min-height:52px;--t-fg:#fff" data-aksi="akun"><span class="avatar">' + esc(PK.inisial(u.nama)) + '</span><span style="text-align:left;min-width:0"><b>' + esc(u.nama) + '</b><span>' + esc(u.label_peran || u.peran) + (u.darurat ? ' · darurat' : '') + '</span></span></button>' +
      '<button class="tombol tombol-keluar" data-aksi="keluar">' + ik('log-out') + 'Keluar</button></div>';
    $('#sisi').innerHTML = html;
    PK.logo(S.platform.logo_versi).then(function (src) { if (src && $('#logo-sisi')) $('#logo-sisi').innerHTML = PK.htmlLogo(src); });
  }
  P.renderSisi = function () { if ($('#sisi')) renderSisi(); };

  function halamanKini() {
    var h = location.hash.replace(/^#\/?/, '').split('?')[0];
    return P.halaman[h] && P.menuBoleh(h) ? h : 'dasbor';
  }
  P.parameter = function () { var q = {}, i = location.hash.indexOf('?'); if (i > -1) location.hash.slice(i + 1).split('&').forEach(function (p) { var kv = p.split('='); q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); }); return q; };

  var halamanTerakhir = null;
  function navigasi(segarSaja) {
    if (!P.S || !$('#isi')) return;
    var id = halamanKini(), h = P.halaman[id];
    if (P._hentikan) { try { P._hentikan(); } catch (e) { /* abaikan */ } P._hentikan = null; }
    PK.$$('#sisi a.menu').forEach(function (a) { var on = a.getAttribute('href') === '#/' + id; a.classList.toggle('aktif', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('#judul-hal').textContent = h.judul;
    $('#sub-hal').textContent = typeof h.sub === 'function' ? h.sub() : (h.sub || '');
    document.title = h.judul + ' — Panel Kelulusan';
    var isi = $('#isi');
    h.render(isi, P.parameter());
    if (!segarSaja || halamanTerakhir !== id) { isi.scrollTop = 0; window.scrollTo(0, 0); }
    halamanTerakhir = id;
    tutupSisi();
  }
  P.render = function () { navigasi(true); };

  function bukaSisi() { $('#sisi').classList.add('buka'); var t = document.createElement('div'); t.className = 'tirai'; t.id = 'tirai'; t.onclick = tutupSisi; document.body.appendChild(t); }
  function tutupSisi() { var s = $('#sisi'); if (s) s.classList.remove('buka'); var t = $('#tirai'); if (t) t.remove(); }

  /* ============================================================ Delegasi peristiwa */
  function pasangPeristiwa() {
    $('#buka-sisi').onclick = bukaSisi;
    $('#segarkan').onclick = function () { var b = this; b.disabled = true; P.muatBoot(true).then(function () { PK.toast('Data diperbarui dari server.', 'ok'); }, function () {}).finally(function () { b.disabled = false; }); };
    $('#pilih-periode').onchange = function () { P._periodeLihat = this.value; P.muatBoot(true).catch(function () {}); };
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-aksi]');
      if (!el || (!$('#akar').contains(el) && !el.closest('.laci, .modal'))) return;
      var fn = P.aksi[el.dataset.aksi];
      if (!fn) return;
      if (!/^(INPUT|SELECT|TEXTAREA|LABEL)$/.test(e.target.tagName)) e.preventDefault();
      fn(el, e);
    });
    // 'input' untuk ketikan (teks/cari/angka/textarea); 'change' untuk pilihan (select, kotak centang, tanggal, berkas).
    var KETIK = /^(text|search|number|email|tel|url|password)$/;
    var tanganiUbah = function (e, jenis) {
      var el = e.target.closest('[data-ubah]');
      if (!el) return;
      var ketik = el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && KETIK.test(el.type));
      if ((jenis === 'input') !== ketik) return;
      var fn = P.ubah[el.dataset.ubah];
      if (fn) fn(el, e);
    };
    document.addEventListener('input', function (e) { tanganiUbah(e, 'input'); });
    document.addEventListener('change', function (e) { tanganiUbah(e, 'change'); });
  }
  P.aksi.keluar = function () { PK.konfirmasi({ judul: 'Keluar dari panel?', pesan: 'Data yang tersimpan sementara di tab ini akan dihapus.', ya: 'Keluar' }).then(function (y) { if (y) P.keluar(); }); };
  P.aksi.akun = function () {
    var u = P.S.user;
    PK.modal({ judul: 'Akun saya', isi: '<dl class="daftar-def"><dt>Nama</dt><dd>' + esc(u.nama) + '</dd><dt>Nama pengguna</dt><dd>' + esc(u.username || '-') + '</dd><dt>Peran</dt><dd>' + esc(u.label_peran || u.peran) + '</dd><dt>Masuk terakhir</dt><dd>' + esc(PK.tgl(u.login_terakhir, { jam: true })) + '</dd></dl>',
      tombol: [{ teks: 'Tutup', kelas: 'sekunder' }].concat(u.darurat ? [] : [{ teks: 'Ganti kata sandi', ikon: 'key-round', aksi: function (m) { m.tutup(); P.gantiSandi(); } }]) });
  };

  /* ============================================================ Komponen bersama */
  P.pita = {
    kelulusan: function (s) {
      if (s === 'LULUS') return '<span class="pita ok">Lulus</span>';
      if (s === 'TIDAK_LULUS') return '<span class="pita netral">Tidak Lulus</span>';
      if (s === 'DITUNDA') return '<span class="pita warn">Ditunda</span>';
      if (s === 'TERSEMBUNYI') return '<span class="pita draf">' + ik('lock', 'k') + 'Rahasia</span>';
      return '<span class="pita galat titik">Belum diisi</span>';
    },
    validasi: function (s) {
      if (s === 'VALID') return '<span class="pita ok">' + ik('check', 'k') + 'Valid</span>';
      if (s === 'PERLU_PERBAIKAN') return '<span class="pita galat">Perlu Perbaikan</span>';
      return '<span class="pita netral titik">Belum</span>';
    },
    periode: function (s) {
      var m = { DRAF: ['draf', 'Draf'], DIAJUKAN: ['warn', 'Menunggu Persetujuan'], DISETUJUI: ['info', 'Disetujui'], TERBIT: ['ok', 'Terbit'], DITUTUP: ['netral', 'Ditutup'], KOSONG: ['netral', 'Belum ada periode'] }[s] || ['netral', s];
      return '<span class="pita ' + m[0] + ' titik">' + esc(m[1]) + '</span>';
    }
  };
  P.alurStatus = function () {
    var st = P.S.status_efektif, urut = ['DRAF', 'DIAJUKAN', 'DISETUJUI', 'TERBIT'], label = { DRAF: 'Draf', DIAJUKAN: 'Diajukan', DISETUJUI: 'Disetujui', TERBIT: 'Terbit' };
    var i = st === 'DITUTUP' ? 4 : urut.indexOf(st);
    return '<div class="alur-status">' + urut.map(function (s, k) {
      return (k ? '<span class="panah">' + ik('chevron-right', 'k') + '</span>' : '') + '<span class="tahap ' + (k < i ? 'lewat' : k === i ? 'kini' : '') + '">' + (k < i ? ik('check', 'k') : '') + label[s] + '</span>';
    }).join('') + '</div>';
  };

  /** Paginasi sisi klien. Mengembalikan { baris, nav } */
  P.halamankan = function (id, list, per) {
    per = per || 50;
    var st = P.ui.tabel[id] = P.ui.tabel[id] || { hal: 1 };
    var total = list.length, jmlHal = Math.max(1, Math.ceil(total / per));
    if (st.hal > jmlHal) st.hal = jmlHal;
    var awal = (st.hal - 1) * per, baris = list.slice(awal, awal + per);
    var nav = '<div class="halaman-nav"><span>' + (total ? 'Menampilkan ' + PK.angka(awal + 1) + '–' + PK.angka(awal + baris.length) + ' dari ' + PK.angka(total) : 'Tidak ada data') + '</span>' +
      (jmlHal > 1 ? '<div class="baris"><button class="tombol mini sekunder" data-aksi="hal" data-tabel="' + id + '" data-ke="' + (st.hal - 1) + '"' + (st.hal <= 1 ? ' disabled' : '') + ' aria-label="Sebelumnya">' + ik('chevron-left', 'k') + '</button>' +
        '<span style="padding:0 8px">Hal. ' + st.hal + ' / ' + jmlHal + '</span>' +
        '<button class="tombol mini sekunder" data-aksi="hal" data-tabel="' + id + '" data-ke="' + (st.hal + 1) + '"' + (st.hal >= jmlHal ? ' disabled' : '') + ' aria-label="Berikutnya">' + ik('chevron-right', 'k') + '</button></div>' : '') + '</div>';
    return { baris: baris, nav: nav };
  };
  P.aksi.hal = function (el) { var st = P.ui.tabel[el.dataset.tabel]; st.hal = Number(el.dataset.ke); if (st.render) st.render(); };

  P.kosong = function (ikon, judul, sub, aksiHtml) {
    return '<div class="kosong">' + ik(ikon, 'xl') + '<div class="tebal" style="color:var(--navy)">' + esc(judul) + '</div>' + (sub ? '<div class="kecil" style="margin-top:4px">' + esc(sub) + '</div>' : '') + (aksiHtml ? '<div style="margin-top:14px">' + aksiHtml + '</div>' : '') + '</div>';
  };

  /** Laci (panel samping) */
  P.laci = function (o) {
    P.tutupLaci();
    var latar = document.createElement('div'); latar.className = 'laci-latar'; latar.id = 'laci-latar';
    var el = document.createElement('aside'); el.className = 'laci'; el.id = 'laci'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="laci-kepala">' + (o.kepala || '') + '<button class="tombol hantu ikon-saja" style="margin-left:auto" data-aksi="tutup-laci" aria-label="Tutup">' + ik('x') + '</button></div><div class="laci-isi" id="laci-isi">' + (o.isi || '') + '</div>' + (o.kaki ? '<div class="laci-kaki" id="laci-kaki">' + o.kaki + '</div>' : '');
    latar.onclick = P.tutupLaci;
    document.body.appendChild(latar); document.body.appendChild(el);
    P._escLaci = function (e) { if (e.key === 'Escape' && !document.querySelector('.modal-latar')) P.tutupLaci(); };
    document.addEventListener('keydown', P._escLaci);
    setTimeout(function () { var f = el.querySelector('[data-aksi="tutup-laci"]'); if (f) f.focus(); }, 20);
    return el;
  };
  P.tutupLaci = function () { var a = $('#laci'), b = $('#laci-latar'); if (a) a.remove(); if (b) b.remove(); if (P._escLaci) document.removeEventListener('keydown', P._escLaci); };
  P.aksi['tutup-laci'] = P.tutupLaci;

  /** Cetak: isi #cetak lalu panggil dialog cetak peramban (Simpan sebagai PDF tersedia). */
  P.cetak = function (html, judul) {
    var c = $('#cetak');
    c.innerHTML = html;
    var lama = document.title; if (judul) document.title = judul;
    document.body.classList.add('mencetak');
    var selesai = function () { document.body.classList.remove('mencetak'); document.title = lama; window.removeEventListener('afterprint', selesai); };
    window.addEventListener('afterprint', selesai);
    setTimeout(function () { window.print(); setTimeout(selesai, 500); }, 60);
  };
  P.kop = function (logoSrc) {
    var s = P.S.sekolah;
    return '<div class="kop">' + (logoSrc ? '<img src="' + esc(logoSrc) + '" alt="">' : PK.LOGO_BAWAAN.replace('<svg', '<svg style="background:#102A43;border-radius:8px;padding:8px"')) + '<div class="teks">' +
      (s.instansi_induk ? '<div>' + esc(s.instansi_induk) + '</div>' : '') + (s.kop_baris_1 ? '<div>' + esc(s.kop_baris_1) + '</div>' : '') +
      '<b>' + esc(String(s.nama || '').toUpperCase()) + '</b><div style="font-size:9pt">' + esc([s.alamat, s.kecamatan ? 'Kec. ' + s.kecamatan : '', s.kabupaten, s.provinsi, s.kode_pos].filter(Boolean).join(', ')) + '</div></div></div>';
  };
  P.logoSrc = function () { return PK.logo(P.S.platform.logo_versi); };

  /** Ekspor XLSX */
  P.eksporXlsx = function (nama, sheets) { PK.unduh(nama, XLSXMini.tulis(sheets)); };

  /* ============================================================ Mulai */
  window.addEventListener('hashchange', function () { navigasi(false); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && PK.token && P.S && !P._sibukTulis) P.muatBoot(false).catch(function () {}); });
  window.addEventListener('beforeunload', function (e) { if (P._sibukTulis || (P.adaAntrean && P.adaAntrean())) { e.preventDefault(); e.returnValue = ''; } });

  P.mulai = function () {
    var sesi = PK.ambil('sesi');
    if (sesi && sesi.token) { PK.token = sesi.token; mulaiAplikasi(); }
    else tampilMasuk();
  };
})();
