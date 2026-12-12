/*!
 * Portal Kelulusan — portal publik (murid & orang tua)
 * Rute: #/ (beranda) · #/cek · #/hasil · #/verifikasi?k=KODE · #/bantuan
 */
(function () {
  'use strict';
  var $ = PK.$, esc = PK.esc, ik = PK.ikon;
  var info = PK.ambil('info');          // SWR: tampilkan cache dulu, segarkan di belakang
  var timerHitung = null, timerInfo = null, sibuk = false;

  var GELOMBANG = '<svg class="gelombang" viewBox="0 0 1440 180" preserveAspectRatio="none" aria-hidden="true">' +
    '<path d="M0 96c180 40 360 52 540 30s360-70 540-62 270 46 360 58v58H0Z" fill="rgba(255,255,255,.06)"/>' +
    '<path d="M0 128c200 26 380 24 560 4s340-50 520-38 270 40 360 44v42H0Z" fill="rgba(255,255,255,.08)"/>' +
    '<path d="M0 156c220 14 420 10 620-6s360-26 520-14 220 22 300 24v20H0Z" fill="rgba(255,255,255,.10)"/>' +
    '<path d="M0 172h1440v8H0Z" fill="#F5F8FC"/></svg>';

  /* ------------------------------------------------------------ Data */
  function muatInfo(paksa) {
    return PK.api('publik.info', {}, { tanpaToken: true, timeout: 20000 }).then(function (d) {
      info = d; PK.simpan('info', d);
      terapkanIdentitas();
      return d;
    }).catch(function (e) { if (!info || paksa) throw e; return info; });
  }
  function rilisMs() { return info && info.periode ? PK.ms(info.periode.waktu_rilis) : 0; }
  function tutupMs() { return info && info.periode ? PK.ms(info.periode.waktu_tutup) : 0; }
  /** Status dihitung dari jam server (offset) agar formulir terbuka tepat waktu tanpa memuat ulang. */
  function status() {
    if (!info) return 'MEMUAT';
    var s = info.status, now = PK.sekarang(), r = rilisMs(), t = tutupMs();
    if (info.resmi && r) {
      if (t && now >= t) return 'DITUTUP';
      if (now >= r) return 'DIBUKA';
      return 'MENUNGGU';
    }
    return s;
  }
  function istilah() { return (info && info.istilah && info.istilah.murid) || 'murid'; }

  function terapkanIdentitas() {
    if (!info) return;
    var s = info.sekolah || {};
    PK.tz = s.zona_waktu || 'Asia/Jakarta';
    PK.terapkanAksen(s.warna_aksen);
    $('#nama-sekolah').textContent = s.nama || 'Portal Kelulusan';
    $('#sub-sekolah').textContent = 'Portal Kelulusan' + (s.jenjang ? ' · ' + s.jenjang : '');
    $('#kaki-sekolah').textContent = s.nama || 'Portal Kelulusan';
    document.title = 'Portal Kelulusan — ' + (s.nama || '');
    PK.logo(s.logo_versi).then(function (src) { $('#logo').innerHTML = PK.htmlLogo(src); });
  }

  /* ------------------------------------------------------------ Router */
  var RUTE = { '': beranda, 'cek': halamanCek, 'hasil': halamanHasil, 'verifikasi': halamanVerifikasi, 'bantuan': halamanBantuan };
  function rute() {
    var h = location.hash.replace(/^#\/?/, ''), q = {};
    var i = h.indexOf('?');
    if (i > -1) { h.slice(i + 1).split('&').forEach(function (p) { var kv = p.split('='); q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); }); h = h.slice(0, i); }
    var nama = RUTE[h] ? h : '';
    clearInterval(timerHitung);
    PK.$$('.nav-utama a').forEach(function (a) { if (a.dataset.rute === (nama || 'beranda')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    tutupMenu();
    RUTE[nama](q);
    window.scrollTo(0, 0);
  }
  function tutupMenu() { $('#nav-utama').classList.remove('buka'); $('#tombol-menu').setAttribute('aria-expanded', 'false'); }

  /* ------------------------------------------------------------ Hitung mundur */
  function sisaWaktu(target) {
    var d = Math.max(0, target - PK.sekarang()), s = Math.floor(d / 1000);
    return { total: d, hari: Math.floor(s / 86400), jam: Math.floor(s % 86400 / 3600), menit: Math.floor(s % 3600 / 60), detik: s % 60 };
  }
  var dua = function (n) { return (n < 10 ? '0' : '') + n; };
  function mulaiHitung(target, perDetik, saatNol) {
    clearInterval(timerHitung);
    var jalan = function () {
      var w = sisaWaktu(target);
      perDetik(w);
      if (w.total <= 0) { clearInterval(timerHitung); if (saatNol) saatNol(); }
    };
    jalan();
    timerHitung = setInterval(jalan, 1000);
  }

  /* ------------------------------------------------------------ Beranda */
  function beranda() {
    var st = status(), p = (info && info.periode) || {}, s = (info && info.sekolah) || {};
    var labelStatus = { MENUNGGU: 'Pengumuman belum dibuka', DIBUKA: 'Pengumuman telah dibuka', DITUTUP: 'Masa pengecekan telah berakhir', TERTUNDA: 'Pengumuman sedang disiapkan', BELUM_DIJADWALKAN: 'Jadwal belum ditetapkan', BELUM_ADA: 'Belum ada pengumuman', MEMUAT: 'Memuat…' }[st] || '';
    var html = '<section class="hero">' + GELOMBANG + '<div class="dalam">' +
      '<span class="pil-status ' + (st === 'DIBUKA' ? 'buka' : '') + '"><i></i>' + esc(labelStatus) + '</span>' +
      '<h1>' + esc(p.judul || 'Pengumuman Kelulusan') + '</h1>' +
      '<p class="sub">' + esc(s.nama || '') + (p.tahun_ajaran ? ' · Tahun Ajaran ' + esc(p.tahun_ajaran) : '') + '</p>';
    if (st === 'MENUNGGU') {
      html += '<div class="hitung" role="timer" aria-live="off">' + ['Hari', 'Jam', 'Menit', 'Detik'].map(function (l) { return '<div class="sel"><b data-h="' + l + '">--</b><span>' + l + '</span></div>'; }).join('') + '</div>' +
        '<p class="jadwal">Pengumuman dibuka pada <b>' + esc(PK.tgl(rilisMs(), { hari: true, jam: true })) + '</b></p>' +
        '<div class="aksi"><a class="tombol emas besar" href="#/cek">' + ik('id-card') + 'Siapkan Data Cek</a><a class="tombol sekunder besar" href="#/bantuan">Panduan</a></div>';
    } else if (st === 'DIBUKA') {
      html += '<p class="jadwal" style="margin-top:22px">Dibuka sejak <b>' + esc(PK.tgl(rilisMs(), { hari: true, jam: true })) + '</b>' + (tutupMs() ? ' hingga ' + esc(PK.tgl(tutupMs(), { jam: true })) : '') + '</p>' +
        '<div class="aksi"><a class="tombol emas besar" href="#/cek">' + ik('search') + 'Cek Kelulusan Sekarang</a><a class="tombol sekunder besar" href="#/verifikasi">' + ik('shield-check') + 'Verifikasi SKL</a></div>';
    } else if (st === 'DITUTUP') {
      html += '<p class="jadwal" style="margin-top:22px">Pengecekan hasil telah ditutup. Keaslian SKL tetap dapat diverifikasi.</p>' +
        '<div class="aksi"><a class="tombol emas besar" href="#/verifikasi">' + ik('shield-check') + 'Verifikasi Dokumen</a></div>';
    } else if (st === 'TERTUNDA') {
      html += '<p class="jadwal" style="margin-top:22px">Sekolah sedang menuntaskan proses pengumuman. Halaman ini akan diperbarui otomatis.</p>';
    } else if (st !== 'MEMUAT') {
      html += '<p class="jadwal" style="margin-top:22px">Sekolah belum menetapkan jadwal pengumuman. Silakan kembali lagi nanti.</p>';
    }
    html += '</div></section>';

    html += '<div class="wadah tumpang"><div class="fitur">' +
      kartuFitur('id-card', '', 'Siapkan NISN & Kode Akses', 'Gunakan 10 digit NISN, tanggal lahir, dan kode akses 8 karakter dari wali kelas. Kode bersifat rahasia.') +
      kartuFitur('file-badge', 'emas', 'Unduh SKL Ber-QR', 'Yang dinyatakan lulus dapat langsung mengunduh Surat Keterangan Lulus (PDF) dengan kode QR verifikasi.') +
      kartuFitur('shield-check', '', 'Verifikasi Keaslian', 'Sekolah lanjutan dan orang tua dapat memeriksa keaslian SKL dengan memindai QR atau memasukkan kodenya.') +
      '</div>';
    if (p.teks_pengumuman || p.info_pengambilan) {
      html += '<section class="bagian"><div class="kartu pad">' +
        (p.teks_pengumuman ? '<div class="bagian-judul">' + ik('message-square') + '<h2>Pengumuman Sekolah</h2></div><p class="pengumuman">' + esc(p.teks_pengumuman) + '</p>' : '') +
        (p.info_pengambilan ? '<div class="catatan info" style="margin-top:16px">' + ik('info') + '<div><b>Informasi pengambilan dokumen</b><br>' + esc(p.info_pengambilan) + '</div></div>' : '') +
        '</div></section>';
    }
    if (p.jadwal_rombel && p.jadwal_rombel.length) {
      html += '<section class="bagian"><div class="kartu"><div class="kartu-kepala"><h3>Jadwal Rilis per Rombel</h3></div><div class="tabel-wadah"><table class="tabel"><thead><tr><th>Rombel</th><th>Dibuka</th></tr></thead><tbody>' +
        p.jadwal_rombel.map(function (r) { return '<tr><td class="nama">' + esc(r.nama) + '</td><td>' + esc(PK.tgl(r.rilis, { hari: true, jam: true })) + '</td></tr>'; }).join('') +
        '</tbody></table></div></div></section>';
    }
    html += '</div>';
    $('#halaman').innerHTML = html;

    if (st === 'MENUNGGU') {
      mulaiHitung(rilisMs(), function (w) {
        var m = { Hari: w.hari, Jam: w.jam, Menit: w.menit, Detik: w.detik };
        PK.$$('[data-h]').forEach(function (b) { b.textContent = dua(m[b.dataset.h]); });
      }, function () { setTimeout(beranda, 300); });
    }
  }
  function kartuFitur(ikon, kelas, judul, isi) {
    return '<div class="kartu"><div class="lencana ' + kelas + '">' + ik(ikon, 'b') + '</div><h3>' + esc(judul) + '</h3><p>' + esc(isi) + '</p></div>';
  }

  function kepalaHalaman(judul, sub) {
    var s = (info && info.sekolah) || {}, p = (info && info.periode) || {};
    return '<section class="kepala-halaman">' + GELOMBANG + '<div class="dalam"><span class="pil-status ' + (status() === 'DIBUKA' ? 'buka' : '') + '"><i></i>' +
      esc(s.nama || 'Portal Kelulusan') + (p.tahun_ajaran ? ' · TA ' + esc(p.tahun_ajaran) : '') + '</span><h1>' + esc(judul) + '</h1><p>' + esc(sub) + '</p></div></section>';
  }

  /* ------------------------------------------------------------ Cek */
  function halamanCek() {
    var thn = new Date().getFullYear(), opsiTahun = '';
    for (var y = thn - 9; y >= thn - 25; y--) opsiTahun += '<option value="' + y + '">' + y + '</option>';
    var opsiTgl = ''; for (var d = 1; d <= 31; d++) opsiTgl += '<option value="' + dua(d) + '">' + d + '</option>';
    var opsiBln = PK.BULAN.map(function (b, i) { return '<option value="' + dua(i + 1) + '">' + b + '</option>'; }).join('');
    var draf = PK.ambil('draf-cek') || {};
    $('#halaman').innerHTML = kepalaHalaman('Cek Kelulusan', 'Masukkan data sesuai kartu kode akses dari sekolah.') +
      '<div class="wadah tumpang"><div class="tata-cek">' +
      '<form class="kartu form-cek" id="form-cek" novalidate autocomplete="off">' +
        '<h2>Data ' + esc(istilah().replace(/^./, function (c) { return c.toUpperCase(); })) + '</h2><p>Ketiga data wajib diisi dan harus sesuai dengan data sekolah.</p>' +
        '<div class="tumpuk">' +
        '<div class="medan"><label for="nisn">NISN <span class="hitung-digit" id="hitung-nisn">0 / 10</span></label>' +
          '<input class="masukan mono" id="nisn" name="nisn" inputmode="numeric" pattern="[0-9]*" maxlength="10" placeholder="10 digit angka" autocomplete="off" value="' + esc(draf.nisn || '') + '">' +
          '<div class="bantu">Nomor Induk Siswa Nasional, 10 angka tanpa spasi.</div></div>' +
        '<div class="medan"><span class="label" id="lbl-tgl">Tanggal Lahir</span><div class="tgl-lahir" role="group" aria-labelledby="lbl-tgl">' +
          '<select class="masukan" id="tgl-h" aria-label="Tanggal"><option value="">Tgl</option>' + opsiTgl + '</select>' +
          '<select class="masukan" id="tgl-b" aria-label="Bulan"><option value="">Bulan</option>' + opsiBln + '</select>' +
          '<select class="masukan" id="tgl-t" aria-label="Tahun"><option value="">Tahun</option>' + opsiTahun + '</select></div></div>' +
        '<div class="medan"><label for="kode">Kode Akses</label>' +
          '<div class="masukan-grup"><input class="masukan kode" id="kode" name="kode" maxlength="9" placeholder="XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false">' +
          '<button type="button" class="tombol hantu ikon-saja tombol-dalam" id="lihat-kode" aria-label="Sembunyikan kode">' + ik('eye') + '</button></div>' +
          '<div class="bantu">8 karakter huruf/angka dari kartu yang dibagikan wali kelas.</div></div>' +
        '</div>' +
        '<div id="galat-cek" class="status-kirim" aria-live="assertive"></div>' +
        '<button class="tombol besar tombol-cek" id="tombol-cek" type="submit">' + ik('search') + '<span>Lihat Hasil Kelulusan</span></button>' +
        '<p class="redup kecil" style="margin-top:12px;text-align:center" id="ket-cek"></p>' +
      '</form>' +
      '<aside class="kartu pad"><div class="bagian-judul">' + ik('list-checks') + '<h3>Sebelum mengecek</h3></div><ul class="daftar-tips">' +
        '<li><span class="no">1</span><span>Siapkan <b>kartu kode akses</b> dari wali kelas. Jangan bagikan kode kepada orang lain.</span></li>' +
        '<li><span class="no">2</span><span>Pastikan <b>tanggal lahir</b> sama dengan yang tercatat di rapor.</span></li>' +
        '<li><span class="no">3</span><span>Formulir dapat diisi lebih dulu; tombol aktif <b>otomatis</b> saat pengumuman dibuka.</span></li>' +
        '<li><span class="no">4</span><span>Bila gagal 5 kali, pengecekan untuk NISN itu dikunci sementara.</span></li>' +
      '</ul></aside></div></div>';

    if (draf.tgl) { var t = draf.tgl.split('-'); $('#tgl-t').value = t[0]; $('#tgl-b').value = t[1]; $('#tgl-h').value = t[2]; }
    var nisn = $('#nisn'), kode = $('#kode');
    var segarkanHitung = function () { var n = nisn.value.length; $('#hitung-nisn').textContent = n + ' / 10'; $('#hitung-nisn').classList.toggle('penuh', n === 10); };
    nisn.addEventListener('input', function () { nisn.value = nisn.value.replace(/\D/g, '').slice(0, 10); segarkanHitung(); nisn.removeAttribute('aria-invalid'); simpanDraf(); });
    kode.addEventListener('input', function () {
      var v = kode.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      kode.value = v.length > 4 ? v.slice(0, 4) + '-' + v.slice(4) : v;
      kode.removeAttribute('aria-invalid');
    });
    ['#tgl-h', '#tgl-b', '#tgl-t'].forEach(function (s) { $(s).addEventListener('change', function () { $(s).removeAttribute('aria-invalid'); simpanDraf(); }); });
    $('#lihat-kode').onclick = function () {
      var samar = kode.type === 'text';
      kode.type = samar ? 'password' : 'text';
      this.innerHTML = ik(samar ? 'eye-off' : 'eye');
      this.setAttribute('aria-label', samar ? 'Tampilkan kode' : 'Sembunyikan kode');
    };
    segarkanHitung();
    $('#form-cek').addEventListener('submit', kirimCek);
    aturTombolCek();
    (nisn.value ? kode : nisn).focus({ preventScroll: true });
  }
  function simpanDraf() {
    // Hanya NISN & tanggal lahir yang diingat dalam sesi tab ini; kode akses TIDAK disimpan.
    PK.simpan('draf-cek', { nisn: $('#nisn').value, tgl: [$('#tgl-t').value, $('#tgl-b').value, $('#tgl-h').value].join('-') });
  }
  function aturTombolCek() {
    var b = $('#tombol-cek'), ket = $('#ket-cek'); if (!b) return;
    var st = status();
    if (st === 'MENUNGGU') {
      b.disabled = true;
      mulaiHitung(rilisMs(), function (w) {
        b.querySelector('span').textContent = 'Dibuka dalam ' + (w.hari ? w.hari + ' hari ' : '') + dua(w.jam) + ':' + dua(w.menit) + ':' + dua(w.detik);
        ket.textContent = 'Pengumuman dibuka ' + PK.tgl(rilisMs(), { hari: true, jam: true }) + '.';
      }, function () { b.disabled = false; b.querySelector('span').textContent = 'Lihat Hasil Kelulusan'; ket.textContent = 'Pengumuman telah dibuka.'; });
    } else if (st === 'DIBUKA') {
      b.disabled = false; ket.textContent = tutupMs() ? 'Pengecekan dibuka hingga ' + PK.tgl(tutupMs(), { jam: true }) + '.' : '';
    } else {
      b.disabled = true;
      b.querySelector('span').textContent = st === 'DITUTUP' ? 'Masa pengecekan berakhir' : 'Belum dibuka';
      ket.innerHTML = st === 'DITUTUP' ? 'Untuk memeriksa keaslian SKL, gunakan <a href="#/verifikasi">Verifikasi Dokumen</a>.' : 'Jadwal pengumuman belum ditetapkan sekolah.';
    }
  }
  function tampilGalat(html, jenis) { $('#galat-cek').innerHTML = html ? '<div class="catatan ' + (jenis || 'galat') + '">' + ik(jenis === 'info' ? 'info' : 'circle-alert') + '<div>' + html + '</div></div>' : ''; }

  function kirimCek(e) {
    e.preventDefault();
    if (sibuk) return;
    var nisn = $('#nisn').value, kode = $('#kode').value.replace(/-/g, '');
    var th = $('#tgl-t').value, bl = $('#tgl-b').value, hr = $('#tgl-h').value;
    var salah = [];
    if (nisn.length !== 10) { $('#nisn').setAttribute('aria-invalid', 'true'); salah.push('NISN harus 10 digit'); }
    if (!th || !bl || !hr) { ['#tgl-h', '#tgl-b', '#tgl-t'].forEach(function (s) { if (!$(s).value) $(s).setAttribute('aria-invalid', 'true'); }); salah.push('tanggal lahir belum lengkap'); }
    else if (new Date(th + '-' + bl + '-' + hr + 'T00:00:00').getDate() !== +hr) { $('#tgl-h').setAttribute('aria-invalid', 'true'); salah.push('tanggal lahir tidak valid'); }
    if (kode.length !== 8) { $('#kode').setAttribute('aria-invalid', 'true'); salah.push('kode akses harus 8 karakter'); }
    if (salah.length) { tampilGalat('Periksa kembali: ' + esc(salah.join(', ')) + '.'); return; }
    if (status() !== 'DIBUKA') { aturTombolCek(); return; }

    sibuk = true;
    var b = $('#tombol-cek'), label = b.querySelector('span');
    b.disabled = true; b.querySelector('svg').outerHTML = ik('loader-circle', 'putar');
    tampilGalat('');
    // Sebar beban pada menit-menit awal rilis (ratusan murid menekan tombol bersamaan).
    var sejak = PK.sekarang() - rilisMs();
    var jeda = sejak >= 0 && sejak < 180000 ? Math.round(Math.random() * 8000 * (1 - sejak / 180000)) : 0;
    var mulai = Date.now();
    var hitungJeda = setInterval(function () {
      var sisa = Math.ceil((jeda - (Date.now() - mulai)) / 1000);
      label.textContent = sisa > 0 ? 'Antre sebentar… ' + sisa : 'Memeriksa data…';
    }, 250);
    label.textContent = jeda > 900 ? 'Antre sebentar…' : 'Memeriksa data…';
    if (jeda > 900) tampilGalat('Banyak yang mengakses bersamaan. Permintaan Anda diantrekan beberapa detik agar server tetap lancar.', 'info');

    PK.tidur(jeda).then(function () {
      return PK.api('publik.cek', { nisn: nisn, tgl: th + '-' + bl + '-' + hr, kode: kode }, {
        tanpaToken: true, idempoten: true, ulang: 4, timeout: 25000,
        onUlang: function (n, ms) { tampilGalat('Server sedang padat. Mencoba lagi otomatis (' + n + '/4) dalam ' + Math.ceil(ms / 1000) + ' detik…', 'info'); }
      });
    }).then(function (d) {
      d._waktu = Date.now();
      PK.simpan('hasil', d);
      catat(d.tiket, 'CEK');
      location.hash = '#/hasil';
    }).catch(function (e) {
      var k = e.kode;
      if (k === 'DATA_TIDAK_COCOK') tampilGalat('<b>Data tidak cocok.</b> Periksa kembali NISN, tanggal lahir, dan kode akses. Bila yakin sudah benar, hubungi wali kelas.');
      else if (k === 'TERKUNCI') tampilGalat('<b>Pengecekan untuk NISN ini dikunci sementara</b> karena terlalu banyak percobaan. Coba lagi sekitar ' + Math.ceil(((e.extra && e.extra.sisa_detik) || 900) / 60) + ' menit lagi.');
      else if (k === 'BELUM_DIBUKA') {
        if (e.extra && e.extra.rilis && info && info.periode && !(info.periode.jadwal_rombel || []).length) info.periode.waktu_rilis = new Date(e.extra.rilis).toISOString();
        tampilGalat('Pengumuman ' + (e.extra && e.extra.sisa_detik ? 'untuk rombel Anda dibuka dalam ' + Math.ceil(e.extra.sisa_detik / 60) + ' menit' : 'belum dibuka') + '.', 'info');
        muatInfo().then(aturTombolCek);
      } else if (k === 'DITUTUP') { tampilGalat('Masa pengecekan telah berakhir. Keaslian SKL tetap dapat diperiksa di <a href="#/verifikasi">Verifikasi Dokumen</a>.'); muatInfo().then(aturTombolCek); }
      else if (k === 'FORMAT') tampilGalat(esc(e.message));
      else tampilGalat('<b>Belum berhasil terhubung.</b> ' + esc(e.message) + ' <button type="button" class="tombol mini sekunder" id="coba-lagi" style="margin-left:6px">Coba lagi</button>');
      var c = $('#coba-lagi'); if (c) c.onclick = function () { $('#form-cek').requestSubmit ? $('#form-cek').requestSubmit() : kirimCek({ preventDefault: function () {} }); };
    }).then(function () {
      clearInterval(hitungJeda); sibuk = false;
      var bb = $('#tombol-cek'); if (!bb) return;
      bb.querySelector('svg').outerHTML = ik('search');
      bb.querySelector('span').textContent = 'Lihat Hasil Kelulusan';
      aturTombolCek();
    });
  }

  function catat(tiket, jenis) {
    if (!tiket) return;
    if (!PK.catatForm(info && info.catatan, { tiket: tiket, jenis: jenis })) {
      PK.api('publik.catat', { tiket: tiket, jenis: jenis, waktu: new Date().toISOString() }, { tanpaToken: true, ulang: 0 }).catch(function () {});
    }
  }

  /* ------------------------------------------------------------ Hasil */
  function halamanHasil() {
    var d = PK.ambil('hasil');
    if (!d || Date.now() - d._waktu > 30 * 60e3) { PK.hapus('hasil'); location.replace('#/cek'); return; }
    var s = (info && info.sekolah) || {}, p = (info && info.periode) || {};
    var st = d.status, kls = st === 'LULUS' ? '' : st === 'TIDAK_LULUS' ? 'tl' : 'dt';
    var lencana = st === 'LULUS' ? '<span class="lencana-status lulus">' + ik('award', 'b') + 'LULUS</span>'
      : st === 'TIDAK_LULUS' ? '<span class="lencana-status tl">TIDAK LULUS</span>'
      : '<span class="lencana-status dt">' + ik('hourglass', 'b') + 'DITUNDA</span>';
    var pesanBaku = st === 'LULUS' ? 'Selamat! Berdasarkan hasil rapat dewan guru, Anda dinyatakan memenuhi kriteria kelulusan dari ' + (d.sekolah || s.nama || 'satuan pendidikan') + '. Teruslah belajar dan berkarya.'
      : st === 'TIDAK_LULUS' ? 'Berdasarkan keputusan rapat dewan guru, Anda belum dapat dinyatakan lulus pada tahun ajaran ini. Sekolah siap mendampingi langkah selanjutnya bersama orang tua/wali.'
      : 'Penetapan status kelulusan Anda ditunda sementara karena masih ada hal yang perlu diselesaikan. Ikuti langkah di bawah ini.';

    var html = '<div class="wadah" style="padding-top:28px"><div class="hasil-wadah"><article class="kartu kartu-hasil ' + kls + '" aria-labelledby="nama-murid">' +
      '<div class="pita-atas"></div>' + (st === 'LULUS' ? '<div class="konfeti" aria-hidden="true"></div>' : '') +
      '<div class="hasil-kepala"><span class="logo-kotak" id="logo-hasil">' + $('#logo').innerHTML + '</span><div><div class="nama-sek">' + esc(d.sekolah || s.nama) + '</div><div class="redup kecil">Pengumuman Kelulusan · Tahun Ajaran ' + esc(d.tahun_ajaran || p.tahun_ajaran || '') + '</div></div></div>' +
      '<div class="hasil-badan"><div class="nama-murid" id="nama-murid">' + esc(d.nama) + '</div>' +
      '<div class="identitas"><div>NISN<b class="mono">' + esc(d.nisn_samar) + '</b></div><div>Rombel / Kelas<b>' + esc(d.rombel || '—') + '</b></div></div>' +
      lencana + '<p class="pesan">' + esc(pesanBaku) + '</p></div>';

    if (d.pesan) html += '<div class="hasil-seksi"><div class="catatan ' + (st === 'LULUS' ? 'info' : 'warn') + '">' + ik('message-square') + '<div><b>Pesan dari sekolah</b><br>' + esc(d.pesan) + '</div></div></div>';

    if (st === 'LULUS') {
      if (p.info_pengambilan) html += '<div class="hasil-seksi"><div class="catatan netral">' + ik('calendar-clock') + '<div><b>Pengambilan dokumen</b><br>' + esc(p.info_pengambilan) + '</div></div></div>';
      html += '<div class="hasil-seksi">' + (d.skl && d.skl.url
        ? '<div class="kartu-skl"><div class="ikon-dok">' + ik('file-badge', 'b') + '</div><div><div class="tebal" style="color:var(--navy)">Surat Keterangan Lulus (SKL)</div><div class="redup kecil mono">No. ' + esc(d.skl.nomor) + '</div><span class="pita ok titik" style="margin-top:6px">Terbit</span></div>' +
          '<div class="aksi"><a class="tombol" id="unduh-skl" href="' + esc(d.skl.url) + '" target="_blank" rel="noopener">' + ik('download') + 'Unduh SKL (PDF)</a>' +
          '<a class="tombol sekunder" href="#/verifikasi?k=' + encodeURIComponent(d.skl.kode_verifikasi || '') + '">' + ik('shield-check') + 'Verifikasi</a></div></div>'
        : '<div class="catatan netral">' + ik('hourglass') + '<div><b>SKL sedang disiapkan sekolah.</b><br>' + (d.skl && d.skl.nomor ? 'Nomor ' + esc(d.skl.nomor) + '. ' : '') + 'Silakan cek kembali beberapa saat lagi atau ambil dokumen sesuai informasi sekolah.</div></div>') + '</div>';
    } else {
      var kontak = [];
      if (d.wali) kontak.push('<li><b>Wali kelas:</b> ' + esc(d.wali) + '</li>');
      if (p.kontak) kontak.push('<li>' + esc(p.kontak) + '</li>');
      html += '<div class="hasil-seksi"><h4>' + (st === 'DITUNDA' ? 'Langkah penyelesaian' : 'Pendampingan sekolah') + '</h4><ol class="langkah">' +
        (st === 'DITUNDA'
          ? '<li>Temui wali kelas' + (d.rombel ? ' ' + esc(d.rombel) : '') + ' untuk mengetahui hal yang perlu dilengkapi.</li><li>Selesaikan kelengkapan bersama orang tua/wali sesuai arahan sekolah.</li><li>Cek kembali portal ini setelah sekolah memperbarui status Anda.</li>'
          : '<li>Diskusikan hasil ini bersama orang tua/wali dengan tenang.</li><li>Hubungi wali kelas atau guru BK untuk penjelasan dan rencana pendampingan.</li><li>Sekolah akan membantu menentukan langkah terbaik berikutnya.</li>') +
        '</ol>' + (kontak.length ? '<ul style="margin:12px 0 0;padding-left:18px;color:var(--teks-2)">' + kontak.join('') + '</ul>' : '') + '</div>';
    }
    html += '<div class="hasil-aksi"><button class="tombol sekunder" id="cek-lain">' + ik('rotate-ccw') + 'Cek NISN Lain</button>' +
      (st === 'LULUS' ? '<button class="tombol sekunder" id="bagikan">' + ik('share-2') + 'Bagikan Portal</button>' : '') +
      '<button class="tombol hantu" id="selesai">' + ik('log-out') + 'Selesai</button></div></article>' +
      '<p class="redup kecil" style="text-align:center;margin-top:14px">Demi privasi, hasil ini hanya tersimpan di tab ini dan terhapus otomatis setelah 30 menit.</p></div></div>';
    $('#halaman').innerHTML = html;

    if (st === 'LULUS') konfeti($('.konfeti'));
    var u = $('#unduh-skl'); if (u) u.addEventListener('click', function () { catat(d.tiket, 'UNDUH'); });
    $('#cek-lain').onclick = function () { PK.hapus('hasil'); PK.hapus('draf-cek'); location.hash = '#/cek'; };
    $('#selesai').onclick = function () { PK.hapus('hasil'); PK.hapus('draf-cek'); location.hash = '#/'; };
    var bg = $('#bagikan');
    if (bg) bg.onclick = function () {
      var url = (info && info.url_portal) || location.href.split('#')[0];
      if (navigator.share) navigator.share({ title: 'Portal Kelulusan ' + (s.nama || ''), url: url }).catch(function () {});
      else PK.salin(url).then(function () { PK.toast('Tautan portal disalin.', 'ok'); });
    };
  }
  function konfeti(w) {
    if (!w || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var warna = ['#D5A84B', '#2878B8', '#1E7A4C', '#F3D98B', '#9FC3E7'], html = '';
    for (var i = 0; i < 26; i++) html += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;background:' + warna[i % 5] + ';animation-delay:' + (Math.random() * 0.7).toFixed(2) + 's;transform:rotate(' + Math.round(Math.random() * 180) + 'deg)"></i>';
    w.innerHTML = html;
    setTimeout(function () { w.innerHTML = ''; }, 4000);
  }

  /* ------------------------------------------------------------ Verifikasi */
  function halamanVerifikasi(q) {
    $('#halaman').innerHTML = kepalaHalaman('Verifikasi Keaslian Dokumen', 'Masukkan kode verifikasi pada SKL atau pindai kode QR-nya.') +
      '<div class="wadah tumpang"><div class="hasil-wadah tumpuk">' +
      '<form class="kartu pad" id="form-v" novalidate><div class="medan"><label for="kode-v">Kode verifikasi dokumen</label>' +
      '<div class="baris" style="align-items:stretch"><input class="masukan kode" id="kode-v" maxlength="14" placeholder="12 karakter" autocomplete="off" spellcheck="false" value="' + esc(q.k || '') + '">' +
      '<button class="tombol" type="submit" id="tombol-v">' + ik('shield-check') + '<span>Periksa</span></button></div>' +
      '<div class="bantu">Kode tercetak di bawah QR pada Surat Keterangan Lulus.</div></div></form>' +
      '<div id="hasil-v" aria-live="polite"></div></div></div>';
    $('#form-v').addEventListener('submit', function (e) { e.preventDefault(); periksa($('#kode-v').value); });
    if (q.k) periksa(q.k);
  }
  function periksa(k) {
    k = String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    var w = $('#hasil-v'), b = $('#tombol-v');
    if (k.length < 8) { w.innerHTML = '<div class="catatan galat">' + ik('circle-alert') + '<div>Masukkan kode verifikasi yang lengkap.</div></div>'; return; }
    b.disabled = true; b.querySelector('svg').outerHTML = ik('loader-circle', 'putar');
    w.innerHTML = '<div class="kartu pad"><div class="kerangka" style="width:40%;height:18px"></div><div class="kerangka" style="margin-top:14px"></div><div class="kerangka" style="margin-top:10px;width:70%"></div></div>';
    PK.api('publik.verifikasi', { kode: k }, { tanpaToken: true }).then(function (d) {
      var MAP = {
        VALID: ['ok', 'badge-check', 'Dokumen Asli', 'SKL ini tercatat resmi dan masih berlaku.'],
        DIGANTI: ['warn', 'refresh-cw', 'Versi Baru Tersedia', 'SKL ini telah digantikan dengan versi terbaru.'],
        DICABUT: ['galat', 'shield-x', 'Tidak Berlaku', 'SKL ini telah dicabut oleh sekolah.'],
        TIDAK_DITEMUKAN: ['netral', 'search-x', 'Kode Tidak Dikenal', 'Kode tidak ditemukan di arsip sekolah. Periksa kembali penulisan kode.'],
        BELUM_TERBIT: ['netral', 'hourglass', 'Belum Dapat Diverifikasi', 'Dokumen dengan kode ini belum diterbitkan.']
      }[d.status] || ['netral', 'info', d.status, ''];
      var baris = function (l, v) { return v ? '<div class="v-baris"><span>' + esc(l) + '</span><b>' + esc(v) + '</b></div>' : ''; };
      w.innerHTML = '<div class="kartu pad v-hasil ' + esc(d.status) + '"><div class="baris" style="margin-bottom:12px"><span class="pita ' + MAP[0] + '">' + ik(MAP[1]) + esc(d.status.replace('_', ' ')) + '</span><h3>' + esc(MAP[2]) + '</h3></div>' +
        '<p class="redup" style="margin-bottom:12px">' + esc(MAP[3]) + '</p>' +
        baris('Jenis dokumen', d.jenis) + baris('Nama', d.nama) + baris('NISN', d.nisn_samar) + baris('Nomor surat', d.nomor) +
        baris('Sekolah', d.sekolah) + baris('Tanggal terbit', d.tanggal_terbit ? PK.tglLahir(d.tanggal_terbit) : '') +
        baris('Alasan', d.alasan) + (d.pengganti ? baris('Diganti oleh', 'SKL nomor ' + d.pengganti) : '') +
        baris('Kode', d.kode) + '</div>';
    }).catch(function (e) {
      w.innerHTML = '<div class="catatan galat">' + ik('wifi-off') + '<div>' + esc(e.message) + '</div></div>';
    }).then(function () { b.disabled = false; b.querySelector('svg').outerHTML = ik('shield-check'); });
  }

  /* ------------------------------------------------------------ Bantuan */
  function halamanBantuan() {
    var s = (info && info.sekolah) || {}, p = (info && info.periode) || {};
    var t = function (tanya, jawab) { return '<details class="tanya"><summary>' + esc(tanya) + ik('chevron-down') + '</summary><div>' + jawab + '</div></details>'; };
    $('#halaman').innerHTML = kepalaHalaman('Bantuan', 'Pertanyaan yang sering diajukan seputar pengumuman kelulusan.') +
      '<div class="wadah tumpang"><div class="tata-cek"><div>' +
      t('Dari mana saya mendapatkan kode akses?', 'Kode akses 8 karakter dibagikan oleh wali kelas dalam bentuk kartu. Setiap ' + esc(istilah()) + ' memiliki kode yang berbeda dan bersifat rahasia.') +
      t('Saya lupa atau kehilangan kode akses.', 'Hubungi wali kelas atau tata usaha sekolah. Sekolah dapat mencetak ulang atau membuat kode baru untuk Anda.') +
      t('Muncul pesan “Data tidak cocok”.', 'Periksa kembali NISN (10 digit), tanggal lahir sesuai rapor, dan kode akses. Huruf O dan angka 0, serta huruf I dan angka 1, tidak dipakai pada kode akses.') +
      t('Pengecekan saya terkunci.', 'Setelah 5 kali gagal, pengecekan untuk NISN tersebut dikunci sementara (sekitar 15 menit) untuk melindungi data Anda. Tunggu, lalu coba lagi dengan data yang benar.') +
      t('Halaman lambat saat pengumuman dibuka.', 'Ratusan ' + esc(istilah()) + ' mengakses bersamaan pada menit pertama. Portal mengatur antrean otomatis; cukup tunggu tanpa menekan tombol berulang kali.') +
      t('Bagaimana memastikan SKL asli?', 'Pindai kode QR pada SKL atau masukkan kode verifikasinya di menu <a href="#/verifikasi">Verifikasi Dokumen</a>.') +
      '</div><aside class="kartu pad"><div class="bagian-judul">' + ik('phone') + '<h3>Kontak Sekolah</h3></div>' +
      '<p class="tebal" style="color:var(--navy)">' + esc(s.nama || '') + '</p><p class="redup kecil" style="margin-top:4px">' + esc(s.alamat || '') + '</p>' +
      (p.kontak ? '<p style="margin-top:12px;white-space:pre-line">' + esc(p.kontak) + '</p>' : '') +
      (s.telepon ? '<p style="margin-top:8px">' + ik('phone', 'k') + ' ' + esc(s.telepon) + '</p>' : '') +
      (s.email ? '<p style="margin-top:6px">' + esc(s.email) + '</p>' : '') +
      '</aside></div></div>';
  }

  /* ------------------------------------------------------------ Mulai */
  function layarGalat(e) {
    $('#halaman').innerHTML = '<div class="kartu layar-galat">' + ik('wifi-off', 'xl') + '<h2>Portal belum dapat dimuat</h2><p class="redup" style="margin:8px 0 18px">' + esc(e.message) + '</p><button class="tombol" id="ulang">' + ik('refresh-cw') + 'Coba lagi</button></div>';
    $('#ulang').onclick = function () { mulai(); };
  }
  function jadwalkanSegar() {
    clearTimeout(timerInfo);
    if (document.visibilityState !== 'visible') return;
    var r = rilisMs(), sisa = r - PK.sekarang();
    // Segarkan tiap 5 menit; tepat sebelum rilis segarkan lebih rapat agar perubahan jadwal terbaca.
    var jeda = sisa > 0 && sisa < 6 * 60e3 ? Math.max(15000, sisa - 45000) : 5 * 60e3;
    timerInfo = setTimeout(function () {
      var stLama = status();
      muatInfo().then(function () { if (status() !== stLama) segarkanTampilan(); jadwalkanSegar(); }, jadwalkanSegar);
    }, jeda);
  }
  /** Perbarui tampilan setelah info baru tanpa menghapus isian formulir yang sedang diketik. */
  function segarkanTampilan() {
    var h = location.hash.replace(/^#\/?/, '').split('?')[0];
    if (h === 'cek' && $('#form-cek')) aturTombolCek();
    else if (!RUTE[h] || h === '') rute();
  }
  function mulai() {
    var sudah = !!info;
    if (sudah) { terapkanIdentitas(); rute(); }
    else $('#halaman').innerHTML = '<div class="wadah" style="padding:60px 20px"><div class="kerangka" style="height:28px;width:50%;margin:0 auto"></div><div class="kerangka" style="height:16px;width:30%;margin:16px auto 0"></div></div>';
    muatInfo(!sudah).then(function () {
      if (!sudah) rute(); else segarkanTampilan();
      jadwalkanSegar();
    }).catch(layarGalat);
  }

  document.getElementById('tahun').textContent = new Date().getFullYear();
  $('#tombol-menu').onclick = function () { var n = $('#nav-utama'); var b = !n.classList.contains('buka'); n.classList.toggle('buka', b); this.setAttribute('aria-expanded', String(b)); };
  window.addEventListener('hashchange', rute);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') jadwalkanSegar(); else clearTimeout(timerInfo); });
  mulai();

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
})();
