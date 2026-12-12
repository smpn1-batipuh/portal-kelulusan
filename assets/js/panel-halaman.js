/*!
 * Portal Kelulusan — halaman-halaman panel staf.
 * Setiap halaman dirender dari state di memori (P.S) sehingga perpindahan menu instan.
 */
(function () {
  'use strict';
  var $ = PK.$, $$ = PK.$$, esc = PK.esc, ik = PK.ikon, H = P.halaman, A = P.aksi, U = P.ubah;
  var S = function () { return P.S; };
  var namaRombel = function (id) { var r = S()._rombel[id]; return r ? r.nama_rombel : '—'; };
  var urutMurid = function (a, b) { return String(a.nama_rombel || '').localeCompare(String(b.nama_rombel || ''), 'id', { numeric: true }) || String(a.nama).localeCompare(String(b.nama), 'id'); };
  var cocok = function (m, q) { return !q || (m.nama + ' ' + m.nisn + ' ' + (m.nis || '')).toLowerCase().indexOf(q) > -1; };
  var istilah = function () { return S().platform.sebutan_murid || 'murid'; };
  var Kapital = function (s) { return String(s).replace(/^./, function (c) { return c.toUpperCase(); }); };
  var opsiRombel = function (pilih, semua) { return (semua ? '<option value="">' + esc(semua) + '</option>' : '') + S().rombel.map(function (r) { return '<option value="' + esc(r.id_rombel) + '"' + (r.id_rombel === pilih ? ' selected' : '') + '>' + esc(r.nama_rombel) + '</option>'; }).join(''); };
  var bisaUbahData = function () { return P.bisa(['AS', 'OP']) && P.draf(); };
  var bisaTulis = function (peran) { return P.bisa(peran) && !P.arsip(); };
  var bannerKunci = function () {
    var p = S().periode; if (!p || P.draf()) return '';
    if (P.arsip()) return '<div class="catatan netral" style="margin-bottom:16px">' + ik('archive') + '<div><b>Arsip TA ' + esc(p.tahun_ajaran) + ' — hanya baca.</b> Pilih periode aktif di kanan atas untuk mengelola data.</div></div>';
    return '<div class="catatan ' + (p.status === 'DIAJUKAN' ? 'warn' : 'info') + '" style="margin-bottom:16px">' + ik('lock') + '<div>' +
      (p.status === 'DIAJUKAN' ? '<b>Data sedang diajukan ke Kepala Sekolah.</b> Perubahan data dikunci. Tarik pengajuan di menu Persetujuan bila perlu memperbaiki.' : '<b>Data telah disetujui dan dikunci.</b> Perubahan memerlukan Buka Kunci oleh Admin Sekolah (menu Persetujuan).') + '</div></div>';
  };
  var tanpaPeriode = function (el) { el.innerHTML = '<div class="kartu">' + P.kosong('calendar', 'Belum ada periode', 'Buat periode kelulusan di menu Pengaturan → Periode.') + '</div>'; };
  var tanpaAkses = function (el) { el.innerHTML = '<div class="kartu">' + P.kosong('lock', 'Data sekolah tidak ditampilkan', 'Super Admin hanya dapat melihat data murid saat Admin Sekolah membuka Akses Dukungan.') + '</div>'; };
  function hitung(list) {
    var r = { total: list.length, valid: 0, perbaikan: 0, terisi: 0, LULUS: 0, TIDAK_LULUS: 0, DITUNDA: 0, kode: 0, skl: 0, cek: 0, unduh: 0 };
    list.forEach(function (m) {
      if (m.status_validasi === 'VALID') r.valid++; else if (m.status_validasi === 'PERLU_PERBAIKAN') r.perbaikan++;
      if (m.status_kelulusan) { r.terisi++; if (r[m.status_kelulusan] !== undefined) r[m.status_kelulusan]++; }
      if (m.ada_kode) r.kode++; if (m.skl) r.skl++; if (m.dicek_pertama) r.cek++; if (m.diunduh_pertama) r.unduh++;
    });
    return r;
  }
  var persen = function (a, b) { return b ? Math.round(a * 100 / b) : 0; };

  /* =================================================================== DASBOR */
  H.dasbor = {
    judul: 'Dasbor', sub: function () { var p = S().periode; return p ? 'Tahun Ajaran ' + p.tahun_ajaran : 'Ringkasan'; },
    render: function (el) {
      var s = S(), p = s.periode;
      if (!s.data_tersedia) return dasborPlatform(el);
      if (!p) return tanpaPeriode(el);
      var r = hitung(s.murid), wk = P.peran() === 'WK', st = s.status_efektif;
      var kpi = function (label, angka, total, ikon, kelas) {
        return '<div class="kartu"><div class="lencana-kpi">' + ik(ikon) + '</div><div class="label">' + esc(label) + '</div><div class="angka">' + PK.angka(angka) + (total != null ? ' <small>/ ' + PK.angka(total) + '</small>' : '') + '</div>' +
          (total != null ? '<div class="progres ' + (kelas || '') + '"><i style="width:' + persen(angka, total) + '%"></i></div>' : '<div class="progres"><i style="width:100%"></i></div>') + '</div>';
      };
      var html = '<div class="kepala-isi"><div><h2>' + (wk ? 'Ringkasan Rombel ' + esc(s.rombel.map(function (x) { return x.nama_rombel; }).join(', ')) : 'Ringkasan Kelulusan') + '</h2><p>' + esc(s.sekolah.nama) + ' · ' + esc(p.judul || '') + '</p></div><div>' + P.alurStatus() + '</div></div>';
      html += '<div class="kpi">' + kpi('Total ' + Kapital(istilah()), r.total, null, 'users') + kpi('Data tervalidasi', r.valid, r.total, 'clipboard-check', 'ok') +
        (wk ? kpi('Kode akses dibuat', r.kode, r.total, 'key-round') : kpi('Status ditetapkan', r.terisi, r.total, 'award')) +
        (st === 'TERBIT' || st === 'DITUTUP' ? kpi('Sudah cek hasil', r.cek, r.total, 'eye', 'emas') : wk ? kpi('Perlu perbaikan', r.perbaikan, r.total, 'triangle-alert') : kpi('SKL terbit', r.skl, r.LULUS || null, 'file-badge', 'emas')) + '</div>';
      // Langkah berikutnya
      html += '<div class="dua-kolom"><div class="tumpuk">' + kartuLangkah(r) + '<div class="kartu"><div class="kartu-kepala"><h3>Kelengkapan per Rombel</h3><span class="redup kecil">valid & status terisi</span></div><div class="kartu-isi">';
      var per = {};
      s.murid.forEach(function (m) { var k = m.id_rombel || '-'; per[k] = per[k] || []; per[k].push(m); });
      var rb = s.rombel.filter(function (x) { return per[x.id_rombel]; });
      html += rb.length ? rb.map(function (x) {
        var l = per[x.id_rombel], h = hitung(l), skor = wk ? persen(h.valid, h.total) : persen(h.valid + h.terisi, h.total * 2);
        return '<div class="bar-rombel"><span><b>' + esc(x.nama_rombel) + '</b> <span class="redup kecil">(' + h.total + ')</span></span><div class="progres ' + (skor === 100 ? 'ok' : '') + '"><i style="width:' + skor + '%"></i></div><span class="kanan tebal" style="text-align:right">' + skor + '%</span></div>';
      }).join('') : P.kosong('users', 'Belum ada data ' + istilah(), P.bisa(['AS', 'OP']) ? 'Mulai dengan impor data dari Excel.' : '', P.bisa(['AS', 'OP']) ? '<a class="tombol" href="#/impor">' + ik('file-up') + 'Impor Excel</a>' : '');
      html += '</div></div></div><div class="tumpuk">';
      if (!wk || s.platform.wali_lihat_hasil || st === 'TERBIT' || st === 'DITUTUP') {
        var tot = r.total || 1;
        html += '<div class="kartu"><div class="kartu-kepala"><h3>Distribusi Status</h3></div><div class="kartu-isi"><div class="distribusi">' +
          '<i style="width:' + (r.LULUS * 100 / tot) + '%;background:var(--ok)"></i><i style="width:' + (r.TIDAK_LULUS * 100 / tot) + '%;background:#7A8A9A"></i><i style="width:' + (r.DITUNDA * 100 / tot) + '%;background:var(--emas)"></i></div>' +
          '<div class="legenda"><span style="--w:var(--ok)">Lulus ' + r.LULUS + '</span><span style="--w:#7A8A9A">Tidak lulus ' + r.TIDAK_LULUS + '</span><span style="--w:var(--emas)">Ditunda ' + r.DITUNDA + '</span><span style="--w:var(--garis)">Belum ' + (r.total - r.terisi) + '</span></div></div></div>';
      }
      html += '<div class="kartu"><div class="kartu-kepala"><h3>Jadwal</h3>' + P.pita.periode(st) + '</div><div class="kartu-isi"><dl class="daftar-def">' +
        '<dt>Dibuka</dt><dd>' + esc(p.waktu_rilis ? PK.tgl(p.waktu_rilis, { hari: true, jam: true }) : 'Belum ditetapkan') + '</dd>' +
        '<dt>Ditutup</dt><dd>' + esc(p.waktu_tutup ? PK.tgl(p.waktu_tutup, { jam: true }) : '—') + '</dd>' +
        '<dt>Nomor SK</dt><dd>' + esc(p.nomor_sk || '—') + '</dd></dl>' +
        (p.catatan_kepsek && p.status === 'DRAF' ? '<div class="catatan warn" style="margin-top:12px">' + ik('message-square') + '<div><b>Catatan Kepala Sekolah:</b> ' + esc(p.catatan_kepsek) + '</div></div>' : '') +
        '</div></div></div></div>';
      el.innerHTML = html;
    }
  };
  function kartuLangkah(r) {
    var s = S(), p = s.periode, st = s.status_efektif, peran = P.peran(), langkah = [];
    if (peran === 'WK') {
      if (r.total - r.valid > 0 && P.draf()) langkah.push(['clipboard-check', 'Periksa dan validasi ' + (r.total - r.valid) + ' data ' + istilah() + '.', '#/validasi', 'Buka Validasi']);
      if (r.kode) langkah.push(['printer', 'Cetak dan bagikan kartu kode akses kepada ' + istilah() + '.', '#/kode', 'Cetak Kartu']);
    } else if (peran === 'KS') {
      if (p.status === 'DIAJUKAN') langkah.push(['badge-check', 'Data kelulusan menunggu persetujuan Anda.', '#/persetujuan', 'Tinjau & Setujui']);
      else if (st === 'DRAF') langkah.push(['hourglass', 'Operator sedang menyiapkan data. Anda akan diberi tahu saat data diajukan.', '', '']);
      else langkah.push(['radio', 'Pantau kesiapan dan jalannya pengumuman.', '#/rilis', 'Kesiapan Rilis']);
    } else {
      if (!r.total) langkah.push(['file-up', 'Impor data ' + istilah() + ' dari Excel.', '#/impor', 'Impor Excel']);
      else if (st === 'DRAF') {
        if (r.total - r.kode) langkah.push(['key-round', (r.total - r.kode) + ' ' + istilah() + ' belum punya kode akses.', '#/kode', 'Buat Kode']);
        if (r.total - r.valid) langkah.push(['clipboard-check', (r.total - r.valid) + ' data belum divalidasi wali kelas.', '#/murid', 'Lihat Data']);
        if (r.total - r.terisi) langkah.push(['award', (r.total - r.terisi) + ' status kelulusan belum diisi.', '#/hasil', 'Isi Status']);
        if (!p.waktu_rilis) langkah.push(['calendar-clock', 'Tetapkan waktu pengumuman.', '#/jadwal', 'Atur Jadwal']);
        if (!langkah.length) langkah.push(['send', 'Data lengkap. Ajukan ke Kepala Sekolah untuk disetujui.', '#/persetujuan', 'Ajukan']);
      } else if (p.status === 'DIAJUKAN') langkah.push(['hourglass', 'Menunggu persetujuan Kepala Sekolah.', '#/persetujuan', 'Lihat']);
      else if (st === 'DISETUJUI') {
        if (r.skl < r.LULUS) langkah.push(['file-badge', 'Buat SKL PDF untuk ' + (r.LULUS - r.skl) + ' ' + istilah() + '.', '#/dokumen', 'Proses SKL']);
        langkah.push(['radio', 'Periksa daftar kesiapan rilis sebelum waktu pengumuman.', '#/rilis', 'Kesiapan Rilis']);
      } else langkah.push(['activity', 'Pengumuman berjalan. Pantau akses ' + istilah() + '.', '#/rilis', 'Pantau']);
    }
    if (!langkah.length) return '';
    return '<div class="kartu"><div class="kartu-kepala"><h3>Langkah berikutnya</h3></div><div class="kartu-isi"><ul class="daftar-cek">' + langkah.map(function (l) {
      return '<li>' + ik(l[0]) + '<div style="flex:1">' + esc(l[1]) + '</div>' + (l[2] ? '<a class="tombol kecil sekunder" href="' + l[2] + '">' + esc(l[3]) + '</a>' : '') + '</li>';
    }).join('') + '</ul></div></div>';
  }
  function dasborPlatform(el) {
    var s = S(), pf = s.platform, aktif = PK.ms(pf.akses_dukungan_sampai) > PK.sekarang();
    el.innerHTML = '<div class="kepala-isi"><div><h2>Dasbor Platform</h2><p>' + esc(s.sekolah.nama) + '</p></div></div><div class="dua-kolom"><div class="kartu pad tumpuk">' +
      '<h3>Status instalasi</h3><dl class="daftar-def"><dt>Sekolah</dt><dd>' + esc(s.sekolah.nama) + '</dd><dt>Jenjang</dt><dd>' + esc(s.sekolah.jenjang || '—') + '</dd><dt>Periode aktif</dt><dd>' + (s.periode ? esc('TA ' + s.periode.tahun_ajaran) + ' ' + P.pita.periode(s.status_efektif) : '—') + '</dd>' +
      '<dt>Alamat portal</dt><dd>' + esc(pf.url_portal || 'Belum diisi') + '</dd><dt>Kanal catatan</dt><dd>' + (pf.kanal_catatan ? 'Aktif (Google Form)' : 'Cadangan') + '</dd><dt>Pengguna</dt><dd>' + s.pengguna.length + ' akun</dd></dl></div>' +
      '<div class="kartu pad"><h3>Akses Dukungan</h3><p class="redup" style="margin:8px 0 14px">Data ' + esc(istilah()) + ' hanya terlihat oleh Super Admin bila Admin Sekolah membuka Akses Dukungan untuk waktu terbatas.</p>' +
      (aktif ? '<div class="catatan ok">' + ik('lock-open') + '<div>Aktif hingga ' + esc(PK.tgl(pf.akses_dukungan_sampai, { jam: true })) + '</div></div>' : '<div class="catatan netral">' + ik('lock') + '<div>Tidak aktif.</div></div>') + '</div></div>';
  }

  /* =================================================================== DATA MURID */
  var fMurid = { q: '', rombel: '', validasi: '', status: '' }, pilihMurid = {};
  H.murid = {
    judul: 'Data Murid', sub: function () { return 'Data & Persetujuan · ' + S().murid.length + ' ' + istilah(); },
    render: function (el) {
      var s = S();
      if (!s.data_tersedia) return tanpaAkses(el);
      if (!s.periode) return tanpaPeriode(el);
      var ubah = bisaUbahData();
      el.innerHTML = bannerKunci() + '<div class="kepala-isi"><div><h2>Data ' + Kapital(istilah()) + '</h2><p>Klik baris untuk melihat detail, nilai, kode akses, dan riwayat perubahan.</p></div><div class="aksi">' +
        '<button class="tombol sekunder" data-aksi="ekspor-murid">' + ik('download') + 'Ekspor</button>' +
        (ubah ? '<a class="tombol sekunder" href="#/impor">' + ik('file-up') + 'Impor Excel</a><button class="tombol" data-aksi="tambah-murid">' + ik('plus') + 'Tambah</button>' : '') + '</div></div>' +
        '<div class="kartu"><div class="alat"><div class="cari">' + ik('search') + '<input class="masukan kecil" type="search" placeholder="Cari nama, NISN, atau NIS…" data-ubah="f-murid" data-f="q" value="' + esc(fMurid.q) + '" aria-label="Cari"></div>' +
        (s.rombel.length > 1 ? '<select class="masukan kecil" data-ubah="f-murid" data-f="rombel" aria-label="Rombel">' + opsiRombel(fMurid.rombel, 'Semua rombel') + '</select>' : '') +
        '<select class="masukan kecil" data-ubah="f-murid" data-f="validasi" aria-label="Validasi"><option value="">Semua validasi</option><option value="VALID">Valid</option><option value="BELUM">Belum</option><option value="PERLU_PERBAIKAN">Perlu perbaikan</option></select>' +
        (P.peran() !== 'WK' ? '<select class="masukan kecil" data-ubah="f-murid" data-f="status" aria-label="Status"><option value="">Semua status</option><option value="LULUS">Lulus</option><option value="TIDAK_LULUS">Tidak lulus</option><option value="DITUNDA">Ditunda</option><option value="-">Belum diisi</option></select>' : '') +
        '<button class="tombol mini hantu" data-aksi="reset-f-murid">Reset</button></div><div id="bilah-pilih-murid"></div><div class="tabel-wadah"><table class="tabel"><thead><tr>' +
        (ubah ? '<th class="cek-sel"><input type="checkbox" aria-label="Pilih semua di halaman" data-ubah="pilih-semua-murid"></th>' : '') +
        '<th class="sembunyi-hp">NISN</th><th>Nama</th><th>Rombel</th><th class="sembunyi-hp">Tgl Lahir</th><th>Validasi</th><th class="tengah sembunyi-hp">Kode</th><th>Kelulusan</th><th class="sembunyi-hp"></th></tr></thead><tbody id="tb-murid"></tbody></table></div><div id="nav-murid"></div></div>';
      ['validasi', 'status'].forEach(function (f) { var x = el.querySelector('[data-f="' + f + '"]'); if (x) x.value = fMurid[f]; });
      P.ui.tabel.murid = P.ui.tabel.murid || { hal: 1 };
      P.ui.tabel.murid.render = renderTabelMurid;
      renderTabelMurid();
    }
  };
  function saringMurid() {
    var q = fMurid.q.toLowerCase().trim();
    return S().murid.filter(function (m) {
      if (fMurid.rombel && m.id_rombel !== fMurid.rombel) return false;
      if (fMurid.validasi && (m.status_validasi || 'BELUM') !== fMurid.validasi) return false;
      if (fMurid.status && (fMurid.status === '-' ? !!m.status_kelulusan : m.status_kelulusan !== fMurid.status)) return false;
      return cocok(m, q);
    }).sort(urutMurid);
  }
  function renderTabelMurid() {
    var tb = $('#tb-murid'); if (!tb) return;
    var ubah = bisaUbahData(), list = saringMurid(), h = P.halamankan('murid', list, 50);
    tb.innerHTML = h.baris.length ? h.baris.map(function (m) {
      return '<tr data-aksi="detail-murid" data-id="' + esc(m.id_murid) + '" style="cursor:pointer" class="' + (pilihMurid[m.id_murid] ? 'dipilih' : '') + '">' +
        (ubah ? '<td class="cek-sel" data-aksi="noop"><input type="checkbox" data-ubah="pilih-murid" data-id="' + esc(m.id_murid) + '"' + (pilihMurid[m.id_murid] ? ' checked' : '') + ' aria-label="Pilih ' + esc(m.nama) + '"></td>' : '') +
        '<td class="mono sembunyi-hp">' + esc(m.nisn) + '</td><td class="nama">' + esc(m.nama) + '<div class="baris-kecil"><span class="hanya-hp mono">' + esc(m.nisn) + ' · </span>NIS ' + esc(m.nis || '-') + ' · ' + esc(m.jk || '-') + '</div></td>' +
        '<td>' + esc(m.nama_rombel || '—') + '</td><td class="sembunyi-hp">' + esc(PK.tglLahir(m.tanggal_lahir)) + '</td><td>' + P.pita.validasi(m.status_validasi) + '</td>' +
        '<td class="tengah sembunyi-hp">' + (m.ada_kode ? '<span title="Kode dibuat" style="color:var(--ok)">' + ik('circle-check', 'k') + '</span>' : '<span title="Belum ada kode" style="color:var(--teks-3)">' + ik('circle-x', 'k') + '</span>') + '</td>' +
        '<td>' + P.pita.kelulusan(m.status_kelulusan) + '</td><td class="kanan sembunyi-hp" style="color:var(--teks-3)">' + ik('chevron-right', 'k') + '</td></tr>';
    }).join('') : '<tr><td colspan="9">' + P.kosong('search-x', S().murid.length ? 'Tidak ada yang cocok dengan filter' : 'Belum ada data', S().murid.length ? 'Ubah kata kunci atau reset filter.' : '') + '</td></tr>';
    $('#nav-murid').innerHTML = h.nav;
    renderBilahPilih();
  }
  function renderBilahPilih() {
    var n = Object.keys(pilihMurid).length, w = $('#bilah-pilih-murid'); if (!w) return;
    w.innerHTML = n ? '<div class="bilah-pilih"><b>' + n + ' dipilih</b><button class="tombol mini sekunder" data-aksi="batal-pilih-murid">Batalkan pilihan</button><button class="tombol mini bahaya" data-aksi="hapus-murid-pilih" style="margin-left:auto">' + ik('trash-2', 'k') + 'Hapus</button></div>' : '';
  }
  U['f-murid'] = function (el) { fMurid[el.dataset.f] = el.value; P.ui.tabel.murid.hal = 1; if (el.dataset.f === 'q') cariTunda(); else renderTabelMurid(); };
  var cariTunda = PK.debounce(renderTabelMurid, 120);
  A['reset-f-murid'] = function () { fMurid = { q: '', rombel: '', validasi: '', status: '' }; P.render(); };
  A.noop = function () {};
  U['pilih-murid'] = function (el) { if (el.checked) pilihMurid[el.dataset.id] = 1; else delete pilihMurid[el.dataset.id]; el.closest('tr').classList.toggle('dipilih', el.checked); renderBilahPilih(); };
  U['pilih-semua-murid'] = function (el) { $$('[data-ubah="pilih-murid"]').forEach(function (c) { c.checked = el.checked; if (el.checked) pilihMurid[c.dataset.id] = 1; else delete pilihMurid[c.dataset.id]; c.closest('tr').classList.toggle('dipilih', el.checked); }); renderBilahPilih(); };
  A['batal-pilih-murid'] = function () { pilihMurid = {}; renderTabelMurid(); };
  A['hapus-murid-pilih'] = function () {
    var ids = Object.keys(pilihMurid);
    PK.konfirmasi({ judul: 'Hapus ' + ids.length + ' data ' + istilah() + '?', pesan: 'Data identitas, nilai, status, dan kode akses mereka akan dihapus. Tindakan ini tercatat di log audit.', ya: 'Hapus', bahaya: true }).then(function (y) {
      if (!y) return;
      var cadang = ids.map(function (id) { return S()._murid[id]; });
      P.hapusMurid(ids); pilihMurid = {}; renderTabelMurid();
      P.tulis('murid.hapus', { ids: ids }).then(function () { PK.toast(ids.length + ' data dihapus.', 'ok'); P.renderSisi(); })
        .catch(function () { P.gabungMurid(cadang); P.S.murid = P.S.murid.slice(); renderTabelMurid(); });
    });
  };
  A['ekspor-murid'] = function () {
    var wk = P.peran() === 'WK', list = saringMurid();
    var kol = [{ judul: 'nisn', lebar: 14 }, { judul: 'nis', lebar: 10 }, { judul: 'nama', lebar: 32 }, { judul: 'jk', lebar: 5 }, { judul: 'tempat_lahir', lebar: 18 }, { judul: 'tanggal_lahir', lebar: 13 }, { judul: 'nama_ortu', lebar: 26 }, { judul: 'rombel', lebar: 10 }, { judul: 'validasi', lebar: 16 }].concat(wk ? [] : [{ judul: 'status_kelulusan', lebar: 16 }, { judul: 'nomor_skl', lebar: 24 }]);
    P.eksporXlsx('data-' + istilah() + '-' + (S().periode.tahun_ajaran || '').replace('/', '-') + '.xlsx', [{ nama: 'Data', kolom: kol, baris: list.map(function (m) {
      var r = [m.nisn, m.nis, m.nama, m.jk, m.tempat_lahir, m.tanggal_lahir, m.nama_ortu, m.nama_rombel, m.status_validasi || 'BELUM'];
      return wk ? r : r.concat([m.status_kelulusan || '', m.nomor_skl || '']);
    }) }]);
  };

  /* ---------- Detail murid (laci) ---------- */
  var cacheDetail = {};
  A['detail-murid'] = function (el, e) { if (e && e.target.closest('input,button,a')) return; bukaDetail(el.dataset.id); };
  A['tambah-murid'] = function () { bukaDetail(null); };
  function bukaDetail(id, tab) {
    var m = id ? S()._murid[id] : { id_murid: '', nisn: '', nis: '', nama: '', jk: '', tempat_lahir: '', tanggal_lahir: '', nama_ortu: '', id_rombel: fMurid.rombel || '' };
    if (!m) return;
    var ubah = bisaUbahData();
    var laci = P.laci({
      kepala: '<span class="avatar" style="background:var(--aksi-lembut);color:var(--aksi)">' + esc(id ? PK.inisial(m.nama) : '+') + '</span><div><h3>' + esc(id ? m.nama : 'Tambah ' + istilah()) + '</h3>' + (id ? '<div class="redup kecil mono">' + esc(m.nisn) + ' · ' + esc(m.nama_rombel || '—') + '</div>' : '') + '</div>',
      isi: id ? '<div class="tab" role="tablist"><button role="tab" data-aksi="tab-detail" data-tab="identitas">Identitas</button><button role="tab" data-aksi="tab-detail" data-tab="nilai">Nilai</button>' +
        (P.bisa(['AS', 'OP', 'WK']) ? '<button role="tab" data-aksi="tab-detail" data-tab="kode">Kode Akses</button>' : '') + '<button role="tab" data-aksi="tab-detail" data-tab="riwayat">Riwayat</button></div><div id="isi-tab"></div>' : '<div id="isi-tab"></div>',
      kaki: ubah ? '<button class="tombol sekunder" data-aksi="tutup-laci">Batal</button><button class="tombol" data-aksi="simpan-murid" id="simpan-murid">' + ik('check') + 'Simpan</button>' : ''
    });
    laci.dataset.id = id || '';
    tabDetail(tab || 'identitas');
  }
  A['tab-detail'] = function (el) { tabDetail(el.dataset.tab); };
  function tabDetail(tab) {
    var laci = $('#laci'); if (!laci) return;
    var id = laci.dataset.id, m = id ? S()._murid[id] : null, w = $('#isi-tab'), ubah = bisaUbahData();
    $$('#laci .tab button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === tab)); });
    var kaki = $('#laci-kaki'); if (kaki) kaki.hidden = tab !== 'identitas';
    if (tab === 'identitas') {
      m = m || { nisn: '', nis: '', nama: '', jk: '', tempat_lahir: '', tanggal_lahir: '', nama_ortu: '', id_rombel: fMurid.rombel || '' };
      var f = function (k, label, tipe, ext) { return '<div class="medan"><label for="f-' + k + '">' + label + '</label><input class="masukan" id="f-' + k + '" data-k="' + k + '" type="' + (tipe || 'text') + '" value="' + esc(m[k] || '') + '"' + (ubah ? '' : ' disabled') + (ext || '') + '></div>'; };
      w.innerHTML = (m.status_validasi === 'PERLU_PERBAIKAN' ? '<div class="catatan galat" style="margin-bottom:14px">' + ik('triangle-alert') + '<div><b>Perlu perbaikan:</b> ' + esc(m.catatan_validasi || '-') + '<br><span class="kecil">oleh ' + esc(m.divalidasi_oleh || '-') + '</span></div></div>' : '') +
        (m.id_murid ? '<div class="baris wrap" style="margin-bottom:14px">' + P.pita.validasi(m.status_validasi) + P.pita.kelulusan(m.status_kelulusan) + (m.nomor_skl ? '<span class="pita info mono">' + esc(m.nomor_skl) + '</span>' : '') + '</div>' : '') +
        '<div class="tumpuk" id="form-murid">' + '<div class="grid-2">' + f('nisn', 'NISN', 'text', ' inputmode="numeric" maxlength="10"') + f('nis', 'NIS') + '</div>' + f('nama', 'Nama lengkap') +
        '<div class="grid-2"><div class="medan"><label for="f-jk">Jenis kelamin</label><select class="masukan" id="f-jk" data-k="jk"' + (ubah ? '' : ' disabled') + '><option value="">—</option><option value="L"' + (m.jk === 'L' ? ' selected' : '') + '>Laki-laki</option><option value="P"' + (m.jk === 'P' ? ' selected' : '') + '>Perempuan</option></select></div>' +
        '<div class="medan"><label for="f-id_rombel">Rombel</label><select class="masukan" id="f-id_rombel" data-k="id_rombel"' + (ubah ? '' : ' disabled') + '><option value="">—</option>' + opsiRombel(m.id_rombel) + '</select></div></div>' +
        '<div class="grid-2">' + f('tempat_lahir', 'Tempat lahir') + f('tanggal_lahir', 'Tanggal lahir', 'date') + '</div>' + f('nama_ortu', 'Nama orang tua/wali') + '</div>' +
        (ubah && m.id_murid ? '<p class="redup kecil" style="margin-top:14px">' + ik('info', 'k') + ' Mengubah identitas akan mengembalikan status validasi ke "Belum".</p>' : '') +
        (!ubah && P.bisa(['AS', 'OP']) ? '<p class="redup kecil" style="margin-top:14px">Data terkunci sesuai status periode.</p>' : '');
      if (!m.id_murid) setTimeout(function () { var x = $('#f-nisn'); if (x) x.focus(); }, 30);
      return;
    }
    if (tab === 'kode') {
      w.innerHTML = '<div class="kartu pad" style="text-align:center"><p class="redup">Kode akses bersifat rahasia. Setiap kali ditampilkan, tindakan Anda dicatat di log audit.</p>' +
        '<div id="kode-tampil" style="margin:18px 0"><button class="tombol" data-aksi="lihat-kode">' + ik('eye') + 'Tampilkan kode</button></div>' +
        (bisaTulis(['AS', 'OP']) && S().status_efektif !== 'DITUTUP' ? '<button class="tombol kecil hantu" data-aksi="reset-kode-murid">' + ik('rotate-ccw', 'k') + 'Buat ulang kode</button>' : '') + '</div>';
      return;
    }
    // nilai & riwayat butuh detail dari server (di-cache per murid)
    var tampil = function (d) {
      if (!$('#laci') || $('#laci').dataset.id !== id) return;
      if (tab === 'nilai') {
        var rata = d.nilai.length ? d.nilai.reduce(function (a, b) { return a + Number(b.nilai || 0); }, 0) / d.nilai.length : 0;
        w.innerHTML = d.nilai.length ? '<table class="tabel"><thead><tr><th>Mata pelajaran</th><th class="kanan">Nilai</th></tr></thead><tbody>' + d.nilai.map(function (n) { return '<tr><td>' + esc(n.mapel) + '</td><td class="kanan tebal">' + esc(n.nilai) + '</td></tr>'; }).join('') +
          '<tr><td class="tebal">Rata-rata</td><td class="kanan tebal">' + rata.toFixed(2).replace('.', ',') + '</td></tr></tbody></table>' : P.kosong('file-spreadsheet', 'Belum ada nilai', 'Impor nilai lewat menu Impor Excel → Nilai.');
      } else {
        w.innerHTML = d.riwayat.length ? '<ul class="garis-waktu">' + d.riwayat.map(function (a) { return '<li><b>' + esc(a.aksi.replace(/_/g, ' ').toLowerCase()) + '</b> · ' + esc(PK.relatif(a.waktu)) + '<div class="redup kecil">' + esc(a.catatan || '') + '</div></li>'; }).join('') + '</ul>' : P.kosong('history', 'Belum ada riwayat');
      }
    };
    if (cacheDetail[id]) tampil(cacheDetail[id]);
    else w.innerHTML = '<div class="kerangka" style="width:60%"></div><div class="kerangka" style="margin-top:12px"></div><div class="kerangka" style="margin-top:12px;width:80%"></div>';
    PK.api('murid.detail', { id_murid: id }).then(function (d) { cacheDetail[id] = d; tampil(d); }).catch(function (e) { if (!cacheDetail[id]) w.innerHTML = '<div class="catatan galat">' + ik('circle-alert') + '<div>' + esc(e.message) + '</div></div>'; });
  }
  A['lihat-kode'] = function (el) {
    var id = $('#laci').dataset.id; el.disabled = true;
    PK.api('murid.detail', { id_murid: id, lihatKode: true }, { tanpaBatch: true }).then(function (d) {
      var k = d.kode || '';
      $('#kode-tampil').innerHTML = k ? '<div class="mono" style="font-size:30px;font-weight:800;letter-spacing:.18em;color:var(--navy)">' + esc(k.slice(0, 4) + '-' + k.slice(4)) + '</div><button class="tombol mini sekunder" style="margin-top:10px" data-aksi="salin-kode" data-k="' + esc(k) + '">' + ik('copy', 'k') + 'Salin</button>' : '<p>Belum ada kode. Buat kode di menu Kode Akses.</p>';
    }).catch(function (e) { el.disabled = false; PK.toast(e.message, 'galat'); });
  };
  A['salin-kode'] = function (el) { PK.salin(el.dataset.k).then(function () { PK.toast('Kode disalin.', 'ok'); }); };
  A['reset-kode-murid'] = function () {
    var id = $('#laci').dataset.id, m = S()._murid[id];
    PK.konfirmasi({ judul: 'Buat ulang kode akses?', pesan: 'Kode lama ' + m.nama + ' tidak berlaku lagi. Cetak ulang kartunya setelah ini.', ya: 'Buat ulang', bahaya: true }).then(function (y) {
      if (!y) return;
      P.tulis('kode.buat', { cakupan: 'MURID', id_murid: id }).then(function () { m.ada_kode = true; PK.toast('Kode baru dibuat.', 'ok'); A['lihat-kode']($('[data-aksi="lihat-kode"]') || document.createElement('button')); });
    });
  };
  A['simpan-murid'] = function (b) {
    var laci = $('#laci'), id = laci.dataset.id, data = { id_murid: id || undefined };
    $$('#form-murid [data-k]').forEach(function (x) { data[x.dataset.k] = x.value.trim(); });
    var salah = [];
    data.nisn = data.nisn.replace(/\D/g, '');
    if (data.nisn.length < 6 || data.nisn.length > 10) salah.push('NISN 10 digit');
    if (!data.nama) salah.push('nama');
    if (!data.tanggal_lahir) salah.push('tanggal lahir');
    if (salah.length) { PK.toast('Lengkapi: ' + salah.join(', ') + '.', 'warn'); return; }
    b.disabled = true;
    P.tulis('murid.simpan', { murid: data }).then(function (d) {
      P.gabungMurid(d.murid); delete cacheDetail[id];
      if (!id) P.S.murid = P.S.murid.slice();
      P.tutupLaci(); P.render(); P.renderSisi();
      PK.toast(id ? 'Perubahan disimpan.' : 'Data ' + istilah() + ' ditambahkan.', 'ok');
    }).catch(function () { b.disabled = false; });
  };

  /* =================================================================== IMPOR */
  var imp = { mode: 'murid', langkah: 1, berkas: null, baris: [], galat: {}, uji: null, proses: 0 };
  var KOLOM_MURID = ['nisn', 'nis', 'nama', 'jk', 'tempat_lahir', 'tanggal_lahir', 'nama_ortu', 'rombel'];
  var SINONIM = { nisn: 'nisn', nis: 'nis', nipd: 'nis', nama: 'nama', namalengkap: 'nama', namasiswa: 'nama', namamurid: 'nama', namapesertadidik: 'nama', jk: 'jk', jeniskelamin: 'jk', lp: 'jk', tempatlahir: 'tempat_lahir', tempat: 'tempat_lahir', tanggallahir: 'tanggal_lahir', tgllahir: 'tanggal_lahir', namaortu: 'nama_ortu', namaorangtua: 'nama_ortu', namaorangtuawali: 'nama_ortu', namawali: 'nama_ortu', namaayah: 'nama_ortu', namaibu: 'nama_ortu', namaibukandung: 'nama_ortu', rombel: 'rombel', kelas: 'rombel', rombonganbelajar: 'rombel', rombelsaatini: 'rombel' };
  var normKol = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
  H.impor = {
    judul: 'Impor Excel', sub: 'Data & Persetujuan · Unggah & validasi berkas',
    render: function (el) {
      if (!S().periode) return tanpaPeriode(el);
      var langkah = ['Unggah berkas', 'Pratinjau & periksa', 'Selesai'];
      el.innerHTML = bannerKunci() + '<div class="kepala-isi"><div><h2>Impor dari Excel</h2><p>Gunakan templat agar kolom terbaca otomatis. Impor aman diulang: NISN yang sama diperbarui, bukan digandakan.</p></div><div class="aksi"><button class="tombol sekunder" data-aksi="unduh-templat">' + ik('download') + 'Unduh Templat (.xlsx)</button></div></div>' +
        '<div class="tab" role="tablist"><button role="tab" aria-selected="' + (imp.mode === 'murid') + '" data-aksi="mode-impor" data-mode="murid">Data ' + Kapital(istilah()) + '</button><button role="tab" aria-selected="' + (imp.mode === 'nilai') + '" data-aksi="mode-impor" data-mode="nilai">Nilai</button></div>' +
        '<div class="langkah-impor">' + langkah.map(function (l, i) { return '<span class="' + (imp.langkah === i + 1 ? 'kini' : imp.langkah > i + 1 ? 'lewat' : '') + '"><b>' + (imp.langkah > i + 1 ? '✓' : i + 1) + '</b>' + l + '</span>'; }).join('') + '</div><div id="isi-impor"></div>';
      renderImpor();
    }
  };
  function renderImpor() {
    var w = $('#isi-impor'); if (!w) return;
    if (!bisaUbahData()) { w.innerHTML = '<div class="kartu">' + P.kosong('lock', 'Impor tidak tersedia', 'Data hanya dapat diubah saat periode berstatus Draf.') + '</div>'; return; }
    if (imp.langkah === 1) {
      w.innerHTML = '<div class="kartu pad"><label class="zona-unggah" id="zona" for="berkas-impor">' + ik('upload', 'xl') + '<div class="tebal" style="color:var(--navy);font-size:16px">Tarik & letakkan berkas Excel di sini</div><div class="redup kecil" style="margin-top:6px">atau klik untuk memilih berkas .xlsx / .csv (maks. 5 MB)</div></label>' +
        '<input type="file" id="berkas-impor" accept=".xlsx,.csv" hidden data-ubah="berkas-impor"><div id="galat-berkas" style="margin-top:14px"></div>' +
        '<div class="catatan info" style="margin-top:16px">' + ik('info') + '<div>' + (imp.mode === 'murid' ? 'Kolom wajib: <b>nisn, nama, tanggal_lahir, rombel</b>. Kolom lain: nis, jk (L/P), tempat_lahir, nama_ortu. Tanggal boleh berformat tanggal Excel, 2011-08-14, atau 14/08/2011.' : 'Kolom pertama <b>nisn</b>, lalu satu kolom per mata pelajaran dengan judul persis seperti di Pengaturan → Mata Pelajaran. Unduh templat agar judul kolom tepat.') + '</div></div></div>';
      var z = $('#zona');
      ['dragenter', 'dragover'].forEach(function (t) { z.addEventListener(t, function (e) { e.preventDefault(); z.classList.add('seret'); }); });
      ['dragleave', 'drop'].forEach(function (t) { z.addEventListener(t, function (e) { e.preventDefault(); z.classList.remove('seret'); }); });
      z.addEventListener('drop', function (e) { var f = e.dataTransfer.files[0]; if (f) bacaImpor(f); });
      return;
    }
    if (imp.langkah === 2) {
      var bermasalah = imp.baris.filter(function (r) { return imp.galat[r._baris]; }).length, siap = imp.baris.length - bermasalah;
      var kol = imp.mode === 'murid' ? KOLOM_MURID : ['nisn'].concat(imp.mapel);
      var tampil = imp.baris.slice().sort(function (a, b) { return (imp.galat[b._baris] ? 1 : 0) - (imp.galat[a._baris] ? 1 : 0); }).slice(0, 200);
      w.innerHTML = '<div class="kpi" style="grid-template-columns:repeat(3,1fr)"><div class="kartu"><div class="label">Total baris</div><div class="angka">' + imp.baris.length + '</div></div><div class="kartu"><div class="label">Siap diimpor</div><div class="angka" style="color:var(--ok)">' + siap + '</div></div><div class="kartu"><div class="label">Bermasalah</div><div class="angka" style="color:' + (bermasalah ? 'var(--galat)' : 'var(--teks-3)') + '">' + bermasalah + '</div></div></div>' +
        (imp.uji ? '<div class="catatan ' + (imp.uji.galat.length ? 'warn' : 'ok') + '" style="margin-bottom:14px">' + ik('scan-line') + '<div><b>Hasil pemeriksaan server (belum disimpan):</b> ' + imp.uji.ditambah + ' baru, ' + imp.uji.diperbarui + ' diperbarui, ' + imp.uji.dilewati + ' tanpa perubahan' + (imp.uji.rombel_baru ? ', ' + imp.uji.rombel_baru + ' rombel baru' : '') + (imp.uji.tak_dikenal && imp.uji.tak_dikenal.length ? '. Kolom tak dikenal: ' + esc(imp.uji.tak_dikenal.join(', ')) : '') + '.</div></div>' : '') +
        '<div class="kartu"><div class="alat"><b>' + esc(imp.berkas) + '</b><span class="redup kecil">' + (imp.baris.length > 200 ? 'Menampilkan 200 baris pertama (bermasalah di atas)' : '') + '</span><div class="kanan"><button class="tombol kecil sekunder" data-aksi="ulang-impor">' + ik('rotate-ccw', 'k') + 'Ganti berkas</button>' +
        '<button class="tombol kecil" data-aksi="jalankan-impor"' + (siap ? '' : ' disabled') + ' id="tombol-impor">' + ik('check', 'k') + 'Impor ' + siap + ' baris</button></div></div>' +
        '<div id="progres-impor"></div><div class="tabel-wadah" style="max-height:60vh"><table class="tabel"><thead><tr><th>Baris</th>' + kol.map(function (k) { return '<th>' + esc(k) + '</th>'; }).join('') + '<th>Keterangan</th></tr></thead><tbody>' +
        tampil.map(function (r) {
          var g = imp.galat[r._baris];
          return '<tr class="' + (g ? 'bermasalah' : '') + '"><td class="redup">' + r._baris + '</td>' + kol.map(function (k) { var v = imp.mode === 'murid' || k === 'nisn' ? r[k] : (r.nilai || {})[k]; return '<td' + (k === 'nisn' ? ' class="mono"' : '') + '>' + esc(v == null ? '' : v) + '</td>'; }).join('') +
            '<td>' + (g ? '<span style="color:var(--galat)">' + esc(g) + '</span>' : '<span class="pita ok">' + ik('check', 'k') + 'Siap</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div></div>';
      return;
    }
    w.innerHTML = '<div class="kartu pad" style="text-align:center">' + ik('circle-check', 'xl') + '<h2 style="margin-top:10px">Impor selesai</h2><p class="redup" style="margin:8px 0 18px">' + esc(imp.ringkas || '') + '</p>' +
      '<div class="baris" style="justify-content:center"><button class="tombol sekunder" data-aksi="ulang-impor">Impor berkas lain</button><a class="tombol" href="#/' + (imp.mode === 'murid' ? 'murid' : 'hasil') + '">Lihat data</a></div></div>';
  }
  A['mode-impor'] = function (el) { imp = { mode: el.dataset.mode, langkah: 1, baris: [], galat: {} }; P.render(); };
  A['ulang-impor'] = function () { imp = { mode: imp.mode, langkah: 1, baris: [], galat: {} }; P.render(); };
  U['berkas-impor'] = function (el) { if (el.files[0]) bacaImpor(el.files[0]); };
  function bacaImpor(file) {
    $('#galat-berkas').innerHTML = '<div class="baris redup">' + ik('loader-circle', 'putar') + 'Membaca berkas…</div>';
    XLSXMini.bacaBerkas(file).then(function (wb) {
      var sh = wb.sheets.filter(function (s) { return !/petunjuk/i.test(s.nama) && s.baris.length > 1; })[0];
      if (!sh) throw new Error('Tidak ditemukan lembar berisi data.');
      var rows = sh.baris, hIdx = 0;
      for (var i = 0; i < Math.min(rows.length, 10); i++) { if (rows[i].some(function (c) { return normKol(c) === 'nisn'; })) { hIdx = i; break; } }
      var head = rows[hIdx].map(function (c) { return String(c || '').trim(); });
      imp.berkas = file.name; imp.baris = []; imp.galat = {}; imp.uji = null;
      if (imp.mode === 'murid') {
        var peta = head.map(function (c) { return SINONIM[normKol(c)] || null; });
        if (peta.indexOf('nisn') < 0 || peta.indexOf('nama') < 0) throw new Error('Kolom "nisn" dan "nama" tidak ditemukan. Gunakan templat yang disediakan.');
        rows.slice(hIdx + 1).forEach(function (r, j) {
          if (!r.some(function (c) { return String(c).trim() !== ''; })) return;
          var o = { _baris: hIdx + j + 2 };
          peta.forEach(function (k, c) { if (k) o[k] = r[c]; });
          if (typeof o.tanggal_lahir === 'number') o.tanggal_lahir = XLSXMini.seriKeTanggal(o.tanggal_lahir) || o.tanggal_lahir;
          ['nisn', 'nis'].forEach(function (k) { if (o[k] != null) o[k] = String(o[k]).replace(/\.0+$/, '').trim(); });
          ['nama', 'tempat_lahir', 'nama_ortu', 'rombel', 'jk'].forEach(function (k) { if (o[k] != null) o[k] = String(o[k]).trim(); });
          var g = [], dig = String(o.nisn || '').replace(/\D/g, '');
          if (dig.length < 6 || dig.length > 10) g.push('NISN harus 10 digit');
          else if (dig.length < 10) o.nisn = ('0000000000' + dig).slice(-10);
          if (!o.nama) g.push('nama kosong');
          if (!o.tanggal_lahir || !normTglKlien(o.tanggal_lahir)) g.push('tanggal lahir tidak valid');
          else o.tanggal_lahir = normTglKlien(o.tanggal_lahir);
          if (!o.rombel) g.push('rombel kosong');
          if (o.jk && !/^(L|P|LAKI-LAKI|PEREMPUAN|LAKI LAKI)$/i.test(o.jk)) g.push('JK harus L/P');
          if (g.length) imp.galat[o._baris] = g.join('; ');
          imp.baris.push(o);
        });
        var lihat = {};
        imp.baris.forEach(function (o) { if (!imp.galat[o._baris] && lihat[o.nisn]) imp.galat[o._baris] = 'NISN ganda (sama dengan baris ' + lihat[o.nisn] + ')'; lihat[o.nisn] = lihat[o.nisn] || o._baris; });
      } else {
        var iN = head.findIndex(function (c) { return normKol(c) === 'nisn'; });
        if (iN < 0) throw new Error('Kolom "nisn" tidak ditemukan.');
        var abaikan = { nisn: 1, nama: 1, rombel: 1, kelas: 1, no: 1, nis: 1 };
        imp.mapel = head.filter(function (c, i) { return i !== iN && c && !abaikan[normKol(c)]; });
        var kenal = {}; S().mapel.forEach(function (m) { kenal[String(m.nama).trim().toUpperCase()] = 1; });
        var tak = imp.mapel.filter(function (c) { return !kenal[c.toUpperCase()]; });
        var muridNisn = {}; S().murid.forEach(function (m) { muridNisn[m.nisn] = 1; });
        rows.slice(hIdx + 1).forEach(function (r, j) {
          if (!r.some(function (c) { return String(c).trim() !== ''; })) return;
          var dig = String(r[iN] || '').replace(/\.0+$/, '').replace(/\D/g, ''), o = { _baris: hIdx + j + 2, nisn: ('0000000000' + dig).slice(-10), nilai: {} };
          var g = [];
          head.forEach(function (c, i) {
            if (imp.mapel.indexOf(c) < 0) return;
            var v = r[i]; if (v === '' || v == null) return;
            var n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
            if (isNaN(n) || n < 0 || n > 100) g.push(c + ' bukan angka 0–100'); else o.nilai[c] = Math.round(n * 100) / 100;
          });
          if (!dig) g.push('NISN kosong'); else if (!muridNisn[o.nisn]) g.push('NISN tidak ada di data ' + istilah());
          if (g.length) imp.galat[o._baris] = g.join('; ');
          imp.baris.push(o);
        });
        if (tak.length) PK.toast('Kolom tidak dikenali sebagai mapel: ' + tak.join(', ') + '. Kolom ini akan dilewati.', 'warn', 7000);
      }
      if (!imp.baris.length) throw new Error('Berkas tidak berisi baris data.');
      imp.langkah = 2; P.render();
      ujiServer();
    }).catch(function (e) { var g = $('#galat-berkas'); if (g) g.innerHTML = '<div class="catatan galat">' + ik('circle-alert') + '<div>' + esc(e.message) + '</div></div>'; });
  }
  function normTglKlien(v) {
    var s = String(v).trim(), m;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    if ((m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(s))) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    var bln = PK.BULAN.map(function (b) { return b.toLowerCase(); });
    if ((m = /^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/i.exec(s))) { var i = bln.findIndex(function (b) { return b.indexOf(m[2].toLowerCase().slice(0, 3)) === 0; }); if (i > -1) return m[3] + '-' + ('0' + (i + 1)).slice(-2) + '-' + ('0' + m[1]).slice(-2); }
    return '';
  }
  function bersihBaris(r) { return Object.assign({}, r); } // _baris ikut dikirim agar galat server menunjuk baris berkas
  function potong(list, n) { var out = []; for (var i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; }
  function ujiServer() {
    var siap = imp.baris.filter(function (r) { return !imp.galat[r._baris]; }).map(bersihBaris);
    if (!siap.length) return;
    var aksi = imp.mode === 'murid' ? 'murid.impor' : 'nilai.impor', agg = { ditambah: 0, diperbarui: 0, dilewati: 0, galat: [], rombel_baru: 0, tak_dikenal: [] };
    potong(siap, 250).reduce(function (pr, bag) {
      return pr.then(function () { return PK.api(aksi, { rows: bag, dryRun: true }, { idempoten: true }).then(function (d) {
        agg.ditambah += d.ditambah || 0; agg.diperbarui += d.diperbarui || 0; agg.dilewati += d.dilewati || 0; agg.rombel_baru = Math.max(agg.rombel_baru, d.rombel_baru || 0);
        (d.galat || []).forEach(function (g) { imp.galat[g.baris] = g.pesan; agg.galat.push(g); });
        (d.mapel_tak_dikenal || d.tak_dikenal || []).forEach(function (t) { if (agg.tak_dikenal.indexOf(t) < 0) agg.tak_dikenal.push(t); });
      }); });
    }, Promise.resolve()).then(function () { if (imp.langkah === 2) { imp.uji = agg; renderImpor(); } }).catch(function (e) { PK.toast('Pemeriksaan server gagal: ' + e.message, 'galat'); });
  }
  A['jalankan-impor'] = function (b) {
    var siap = imp.baris.filter(function (r) { return !imp.galat[r._baris]; }).map(bersihBaris);
    var bag = potong(siap, 250), aksi = imp.mode === 'murid' ? 'murid.impor' : 'nilai.impor', agg = { ditambah: 0, diperbarui: 0 };
    b.disabled = true;
    var prog = $('#progres-impor');
    bag.reduce(function (pr, x, i) {
      return pr.then(function () {
        prog.innerHTML = '<div style="padding:10px 16px"><div class="baris kecil redup" style="margin-bottom:6px">' + ik('loader-circle', 'putar') + 'Menyimpan bagian ' + (i + 1) + ' dari ' + bag.length + '…</div><div class="progres"><i style="width:' + persen(i, bag.length) + '%"></i></div></div>';
        return P.tulis(aksi, { rows: x }).then(function (d) { agg.ditambah += d.ditambah || 0; agg.diperbarui += d.diperbarui || 0; });
      });
    }, Promise.resolve()).then(function () {
      imp.ringkas = agg.ditambah + ' baris baru dan ' + agg.diperbarui + ' baris diperbarui.';
      imp.langkah = 3; cacheDetail = {};
      return P.muatBoot(true).then(function () { P.render(); P.renderSisi(); });
    }).catch(function () { b.disabled = false; prog.innerHTML = ''; });
  };
  A['unduh-templat'] = function () {
    var ta = (S().periode && S().periode.tahun_ajaran || '').replace('/', '-');
    if (imp.mode === 'murid') {
      P.eksporXlsx('templat-data-' + istilah() + '-' + ta + '.xlsx', [
        { nama: 'Data', kolom: [{ judul: 'nisn', lebar: 14 }, { judul: 'nis', lebar: 10 }, { judul: 'nama', lebar: 32 }, { judul: 'jk', lebar: 5 }, { judul: 'tempat_lahir', lebar: 18 }, { judul: 'tanggal_lahir', lebar: 14 }, { judul: 'nama_ortu', lebar: 26 }, { judul: 'rombel', lebar: 10 }],
          baris: [['0094827163', '23041', 'Contoh Nama Lengkap', 'P', 'Batipuh', '2011-08-14', 'Nama Orang Tua', S().platform.kelas_akhir ? S().platform.kelas_akhir + '-A' : 'IX-A']] },
        { nama: 'Petunjuk', kolom: [{ judul: 'Petunjuk pengisian', lebar: 100 }], baris: [['Hapus baris contoh sebelum mengimpor.'], ['nisn: 10 digit angka (nol di depan tetap ditulis). Kolom berformat teks.'], ['jk: L atau P.'], ['tanggal_lahir: format 2011-08-14 atau 14/08/2011 atau tanggal Excel.'], ['rombel: nama rombongan belajar, mis. IX-A. Rombel baru dibuat otomatis.'], ['Impor aman diulang: NISN yang sama akan diperbarui, bukan digandakan.']] }
      ]);
    } else {
      var mapel = S().mapel.filter(function (m) { return m.aktif; });
      P.eksporXlsx('templat-nilai-' + ta + '.xlsx', [{ nama: 'Nilai', kolom: [{ judul: 'nisn', lebar: 14 }, { judul: 'nama', lebar: 30 }, { judul: 'rombel', lebar: 10 }].concat(mapel.map(function (m) { return { judul: m.nama, lebar: Math.max(12, Math.min(30, m.nama.length)) }; })),
        baris: S().murid.slice().sort(urutMurid).map(function (m) { return [m.nisn, m.nama, m.nama_rombel || '']; }) }]);
    }
  };

  /* =================================================================== VALIDASI */
  var fVal = { tab: 'SEMUA', q: '', rombel: '' };
  H.validasi = {
    judul: 'Validasi', sub: function () { return P.peran() === 'WK' ? 'Wali Kelas ' + S().rombel.map(function (r) { return r.nama_rombel; }).join(', ') : 'Data & Persetujuan'; },
    render: function (el) {
      var s = S(); if (!s.periode) return tanpaPeriode(el);
      var r = hitung(s.murid), p = persen(r.valid, r.total);
      el.innerHTML = bannerKunci() + '<div class="kartu pad" style="margin-bottom:18px"><div class="baris antara wrap"><div><h2 style="font-size:20px">Progres validasi ' + esc(P.peran() === 'WK' ? 'rombel ' + s.rombel.map(function (x) { return x.nama_rombel; }).join(', ') : 'seluruh rombel') + '</h2>' +
        '<p class="redup" style="margin-top:4px">' + r.valid + ' dari ' + r.total + ' ' + istilah() + ' dinyatakan valid. ' + (r.total - r.valid ? 'Tersisa ' + (r.total - r.valid) + ' perlu diperiksa.' : 'Semua sudah valid.') + '</p></div><div style="font-size:34px;font-weight:800;color:var(--navy)">' + p + '%</div></div>' +
        '<div class="progres ok" style="margin-top:14px;height:10px"><i style="width:' + p + '%"></i></div></div>' +
        '<div class="kartu"><div class="tab" style="margin:0;padding:0 12px" role="tablist">' + [['SEMUA', 'Semua', r.total], ['BELUM', 'Belum', r.total - r.valid - r.perbaikan], ['PERLU_PERBAIKAN', 'Perlu Perbaikan', r.perbaikan], ['VALID', 'Valid', r.valid]].map(function (t) {
          return '<button role="tab" aria-selected="' + (fVal.tab === t[0]) + '" data-aksi="tab-val" data-tab="' + t[0] + '">' + t[1] + '<span class="jml">' + t[2] + '</span></button>';
        }).join('') + '</div><div class="alat"><div class="cari">' + ik('search') + '<input class="masukan kecil" type="search" placeholder="Cari nama atau NISN…" data-ubah="f-val" data-f="q" value="' + esc(fVal.q) + '"></div>' +
        (s.rombel.length > 1 ? '<select class="masukan kecil" data-ubah="f-val" data-f="rombel">' + opsiRombel(fVal.rombel, 'Semua rombel') + '</select>' : '') +
        '<div class="kanan">' + (P.draf() ? '<button class="tombol kecil" data-aksi="valid-semua">' + ik('check', 'k') + 'Tandai valid yang tampil</button>' : '') + '</div></div>' +
        '<div class="tabel-wadah"><table class="tabel"><thead><tr><th class="sembunyi-hp">NISN</th><th>Nama</th><th class="sembunyi-hp">Rombel</th><th class="sembunyi-hp">Tempat, Tgl Lahir</th><th class="sembunyi-hp">Orang tua</th><th class="sembunyi-hp">Status</th><th>Tindakan</th></tr></thead><tbody id="tb-val"></tbody></table></div><div id="nav-val"></div></div>';
      P.ui.tabel.val = P.ui.tabel.val || { hal: 1 }; P.ui.tabel.val.render = renderTabelVal; renderTabelVal();
    }
  };
  function saringVal() {
    var q = fVal.q.toLowerCase();
    return S().murid.filter(function (m) {
      var st = m.status_validasi || 'BELUM';
      if (fVal.tab !== 'SEMUA' && st !== fVal.tab) return false;
      if (fVal.rombel && m.id_rombel !== fVal.rombel) return false;
      return cocok(m, q);
    }).sort(urutMurid);
  }
  function renderTabelVal() {
    var tb = $('#tb-val'); if (!tb) return;
    var h = P.halamankan('val', saringVal(), 50), boleh = P.draf();
    tb.innerHTML = h.baris.length ? h.baris.map(function (m) {
      var st = m.status_validasi || 'BELUM';
      return '<tr><td class="mono sembunyi-hp">' + esc(m.nisn) + '</td><td class="nama">' + esc(m.nama) + '<div class="baris-kecil hanya-hp">' + esc(m.nisn) + ' · ' + esc((m.tempat_lahir ? m.tempat_lahir + ', ' : '') + PK.tglLahir(m.tanggal_lahir)) + '<br>Ortu: ' + esc(m.nama_ortu || '—') + '</div>' + (st === 'PERLU_PERBAIKAN' ? '<div class="baris-kecil" style="color:var(--galat)">' + ik('message-square', 'k') + ' ' + esc(m.catatan_validasi || '') + '</div>' : '') + '</td><td class="sembunyi-hp">' + esc(m.nama_rombel || '—') + '</td>' +
        '<td class="sembunyi-hp">' + esc((m.tempat_lahir ? m.tempat_lahir + ', ' : '') + PK.tglLahir(m.tanggal_lahir)) + '</td><td class="sembunyi-hp">' + esc(m.nama_ortu || '—') + '</td><td class="sembunyi-hp">' + P.pita.validasi(st) + '</td>' +
        '<td><div class="segmen" role="group" aria-label="Tindakan validasi"><button class="V" aria-pressed="' + (st === 'VALID') + '" data-aksi="val" data-id="' + esc(m.id_murid) + '" data-st="VALID"' + (boleh ? '' : ' disabled') + '>Valid</button><button class="P" aria-pressed="' + (st === 'PERLU_PERBAIKAN') + '" data-aksi="val" data-id="' + esc(m.id_murid) + '" data-st="PERLU_PERBAIKAN"' + (boleh ? '' : ' disabled') + '>Perlu Perbaikan</button></div></td></tr>';
    }).join('') : '<tr><td colspan="7">' + P.kosong('circle-check', 'Tidak ada data pada tab ini') + '</td></tr>';
    $('#nav-val').innerHTML = h.nav;
  }
  A['tab-val'] = function (el) { fVal.tab = el.dataset.tab; P.ui.tabel.val.hal = 1; P.render(); };
  U['f-val'] = function (el) { fVal[el.dataset.f] = el.value; P.ui.tabel.val.hal = 1; if (el.dataset.f === 'q') valTunda(); else renderTabelVal(); };
  var valTunda = PK.debounce(function () { renderTabelVal(); }, 120);
  function kirimValidasi(items) {
    var cadang = items.map(function (it) { var m = S()._murid[it.id_murid]; return { id: it.id_murid, st: m.status_validasi, cat: m.catatan_validasi }; });
    items.forEach(function (it) { var m = S()._murid[it.id_murid]; m.status_validasi = it.status; m.catatan_validasi = it.catatan || ''; });
    P.render(); P.renderSisi();
    return P.tulis('validasi.tandai', { items: items }).then(function (d) { P.gabungMurid(d.murid); P.renderSisi(); })
      .catch(function () { cadang.forEach(function (c) { var m = S()._murid[c.id]; m.status_validasi = c.st; m.catatan_validasi = c.cat; }); P.render(); P.renderSisi(); });
  }
  A.val = function (el) {
    var id = el.dataset.id, st = el.dataset.st, m = S()._murid[id];
    if (st === 'VALID') { if (m.status_validasi !== 'VALID') kirimValidasi([{ id_murid: id, status: 'VALID' }]); return; }
    PK.konfirmasi({ judul: 'Perlu perbaikan: ' + m.nama, pesan: 'Tuliskan data yang perlu diperbaiki operator.', ya: 'Simpan catatan', input: { label: 'Catatan perbaikan', panjang: true, min: 5, bantu: 'Contoh: ejaan nama tidak sesuai akta; tanggal lahir seharusnya 14/08/2011.' } }).then(function (cat) {
      if (cat) kirimValidasi([{ id_murid: id, status: 'PERLU_PERBAIKAN', catatan: cat }]);
    });
  };
  A['valid-semua'] = function () {
    var list = saringVal().filter(function (m) { return m.status_validasi !== 'VALID'; });
    if (!list.length) { PK.toast('Semua data yang tampil sudah valid.', 'ok'); return; }
    PK.konfirmasi({ judul: 'Tandai ' + list.length + ' data sebagai valid?', pesan: 'Pastikan Anda sudah memeriksa identitas ' + list.length + ' ' + istilah() + ' yang sedang tampil.', ya: 'Tandai valid' }).then(function (y) {
      if (y) kirimValidasi(list.map(function (m) { return { id_murid: m.id_murid, status: 'VALID' }; }));
    });
  };

  /* =================================================================== HASIL KELULUSAN */
  var fHas = { q: '', rombel: '', status: '' }, antre = {}, timerAntre = null, pilihHas = {};
  P.adaAntrean = function () { return Object.keys(antre).length > 0; };
  H.hasil = {
    judul: 'Hasil Kelulusan', sub: 'Penetapan status akhir',
    render: function (el) {
      var s = S(); if (!s.periode) return tanpaPeriode(el);
      var r = hitung(s.murid), ubah = bisaUbahData();
      el.innerHTML = bannerKunci() + '<div class="kepala-isi"><div><h2>Penetapan Status Kelulusan</h2><p>Perubahan tersimpan otomatis. Pesan khusus tampil kepada ' + istilah() + ' di halaman hasil.</p></div><div class="baris wrap" id="ringkas-has">' + ringkasHas() + '</div></div>' +
        '<div class="kartu"><div class="alat"><div class="cari">' + ik('search') + '<input class="masukan kecil" type="search" placeholder="Cari nama atau NISN…" data-ubah="f-has" data-f="q" value="' + esc(fHas.q) + '"></div>' +
        (s.rombel.length > 1 ? '<select class="masukan kecil" data-ubah="f-has" data-f="rombel">' + opsiRombel(fHas.rombel, 'Semua rombel') + '</select>' : '') +
        '<select class="masukan kecil" data-ubah="f-has" data-f="status"><option value="">Semua status</option><option value="LULUS">Lulus</option><option value="TIDAK_LULUS">Tidak lulus</option><option value="DITUNDA">Ditunda</option><option value="-">Belum diisi</option></select>' +
        (ubah ? '<div class="kanan"><button class="tombol kecil sekunder" data-aksi="lulus-semua">' + ik('award', 'k') + 'Luluskan yang belum diisi</button></div>' : '') + '</div>' +
        '<div class="tabel-wadah"><table class="tabel"><thead><tr><th class="sembunyi-hp">NISN</th><th>Nama</th><th class="sembunyi-hp">Rombel</th><th class="kanan sembunyi-hp">Rata-rata</th><th>Status kelulusan</th><th style="min-width:220px">Pesan khusus</th></tr></thead><tbody id="tb-has"></tbody></table></div><div id="nav-has"></div></div>';
      var x = el.querySelector('[data-f="status"]'); if (x) x.value = fHas.status;
      P.ui.tabel.has = P.ui.tabel.has || { hal: 1 }; P.ui.tabel.has.render = renderTabelHas; renderTabelHas();
    }
  };
  function ringkasHas() {
    var r = hitung(S().murid);
    return '<span class="pita ok">Lulus: ' + r.LULUS + '</span><span class="pita netral">Tidak lulus: ' + r.TIDAK_LULUS + '</span><span class="pita warn">Ditunda: ' + r.DITUNDA + '</span><span class="pita galat">Belum diisi: ' + (r.total - r.terisi) + '</span>';
  }
  function saringHas() {
    var q = fHas.q.toLowerCase();
    return S().murid.filter(function (m) {
      if (fHas.rombel && m.id_rombel !== fHas.rombel) return false;
      if (fHas.status && (fHas.status === '-' ? !!m.status_kelulusan : m.status_kelulusan !== fHas.status)) return false;
      return cocok(m, q);
    }).sort(urutMurid);
  }
  function renderTabelHas() {
    var tb = $('#tb-has'); if (!tb) return;
    var ubah = bisaUbahData(), h = P.halamankan('has', saringHas(), 50);
    tb.innerHTML = h.baris.length ? h.baris.map(function (m) {
      var st = m.status_kelulusan, b = function (v, kls, l) { return '<button class="' + kls + '" aria-pressed="' + (st === v) + '" data-aksi="set-status" data-id="' + esc(m.id_murid) + '" data-st="' + v + '"' + (ubah ? '' : ' disabled') + '>' + l + '</button>'; };
      return '<tr><td class="mono sembunyi-hp">' + esc(m.nisn) + '</td><td class="nama">' + esc(m.nama) + '<div class="baris-kecil hanya-hp">' + esc(m.nama_rombel || '') + ' · ' + esc(m.nisn) + '</div></td><td class="sembunyi-hp">' + esc(m.nama_rombel || '—') + '</td><td class="kanan sembunyi-hp">' + (m.rata_rata ? Number(m.rata_rata).toFixed(2).replace('.', ',') : '—') + '</td>' +
        '<td><div class="segmen" role="group" aria-label="Status ' + esc(m.nama) + '">' + b('LULUS', 'L', 'Lulus') + b('TIDAK_LULUS', 'T', 'Tidak Lulus') + b('DITUNDA', 'D', 'Ditunda') + '</div></td>' +
        '<td><input class="input-tabel" maxlength="500" placeholder="' + (st && st !== 'LULUS' ? 'Wajib dianjurkan untuk status ini' : 'Opsional') + '" value="' + esc(m.pesan_khusus || '') + '" data-ubah="pesan" data-id="' + esc(m.id_murid) + '"' + (ubah ? '' : ' disabled') + '></td></tr>';
    }).join('') : '<tr><td colspan="6">' + P.kosong('search-x', 'Tidak ada data') + '</td></tr>';
    $('#nav-has').innerHTML = h.nav;
  }
  U['f-has'] = function (el) { fHas[el.dataset.f] = el.value; P.ui.tabel.has.hal = 1; if (el.dataset.f === 'q') hasTunda(); else renderTabelHas(); };
  var hasTunda = PK.debounce(function () { renderTabelHas(); }, 120);
  function antrekan(id, patch) {
    var m = S()._murid[id];
    antre[id] = Object.assign(antre[id] || { _cadang: { status_kelulusan: m.status_kelulusan, pesan_khusus: m.pesan_khusus } }, patch);
    Object.assign(m, patch);
    if (patch.status_kelulusan !== undefined && $('#ringkas-has')) $('#ringkas-has').innerHTML = ringkasHas();
    P.setSinkron('simpan');
    clearTimeout(timerAntre);
    timerAntre = setTimeout(kirimAntre, 700);
  }
  function kirimAntre() {
    var batch = antre; antre = {};
    var items = Object.keys(batch).map(function (id) { var x = Object.assign({ id_murid: id }, batch[id]); delete x._cadang; return x; });
    if (!items.length) return;
    P.tulis('hasil.simpan', { items: items }).then(function (d) {
      // Jangan timpa nilai yang diubah lagi saat permintaan berjalan.
      P.gabungMurid(d.murid.filter(function (m) { return !antre[m.id_murid]; }));
    }).catch(function () {
      Object.keys(batch).forEach(function (id) { if (!antre[id]) Object.assign(S()._murid[id], batch[id]._cadang); });
      if ($('#tb-has')) renderTabelHas();
    });
  }
  A['set-status'] = function (el) {
    var id = el.dataset.id, st = el.dataset.st;
    antrekan(id, { status_kelulusan: st });
    var grup = el.parentNode; $$('button', grup).forEach(function (b) { b.setAttribute('aria-pressed', String(b === el)); });
  };
  U.pesan = function (el) { antrekan(el.dataset.id, { pesan_khusus: el.value }); };
  A['lulus-semua'] = function () {
    var list = saringHas().filter(function (m) { return !m.status_kelulusan; });
    if (!list.length) { PK.toast('Tidak ada status yang kosong pada daftar ini.', 'ok'); return; }
    PK.konfirmasi({ judul: 'Tetapkan LULUS untuk ' + list.length + ' ' + istilah() + '?', pesan: 'Hanya data yang status kelulusannya masih kosong dan sedang tampil di tabel yang diubah.', ya: 'Tetapkan Lulus' }).then(function (y) {
      if (!y) return;
      list.forEach(function (m) { antrekan(m.id_murid, { status_kelulusan: 'LULUS' }); });
      clearTimeout(timerAntre); kirimAntre(); renderTabelHas();
    });
  };

  /* =================================================================== KODE AKSES */
  H.kode = {
    judul: 'Kode Akses', sub: 'Kartu akses ' + 'portal',
    render: function (el) {
      var s = S(); if (!s.periode) return tanpaPeriode(el);
      var per = {}; s.murid.forEach(function (m) { var k = m.id_rombel || ''; per[k] = per[k] || { n: 0, kode: 0 }; per[k].n++; if (m.ada_kode) per[k].kode++; });
      var total = hitung(s.murid), bolehBuat = bisaTulis(['AS', 'OP']) && s.status_efektif !== 'DITUTUP';
      el.innerHTML = '<div class="kepala-isi"><div><h2>Kode Akses ' + Kapital(istilah()) + '</h2><p>Kode 8 karakter disimpan terpisah dari spreadsheet (Script Properties) dan tidak dapat dilihat dari sheet data.</p></div><div class="aksi">' +
        (bolehBuat ? '<button class="tombol" data-aksi="buat-kode">' + ik('key-round') + 'Buat kode yang belum ada (' + (total.total - total.kode) + ')</button>' : '') +
        '<button class="tombol sekunder" data-aksi="cetak-kartu" data-rombel="">' + ik('printer') + 'Cetak semua kartu</button></div></div>' +
        '<div class="kartu"><div class="tabel-wadah"><table class="tabel"><thead><tr><th>Rombel</th><th>Wali kelas</th><th class="kanan">' + Kapital(istilah()) + '</th><th>Kode dibuat</th><th class="kanan">Aksi</th></tr></thead><tbody>' +
        (s.rombel.length ? s.rombel.map(function (r) {
          var x = per[r.id_rombel] || { n: 0, kode: 0 };
          return '<tr><td class="nama">' + esc(r.nama_rombel) + '</td><td>' + esc(r.nama_wali || '—') + '</td><td class="kanan">' + x.n + '</td><td style="min-width:180px"><div class="baris"><div class="progres ' + (x.kode === x.n && x.n ? 'ok' : '') + '" style="flex:1"><i style="width:' + persen(x.kode, x.n) + '%"></i></div><span class="kecil">' + x.kode + '/' + x.n + '</span></div></td>' +
            '<td class="kanan"><div class="baris" style="justify-content:flex-end"><button class="tombol mini sekunder" data-aksi="cetak-kartu" data-rombel="' + esc(r.id_rombel) + '"' + (x.kode ? '' : ' disabled') + '>' + ik('printer', 'k') + 'Cetak kartu</button>' +
            (bolehBuat ? '<button class="tombol mini hantu" data-aksi="reset-kode-rombel" data-rombel="' + esc(r.id_rombel) + '" title="Buat ulang semua kode rombel ini">' + ik('rotate-ccw', 'k') + 'Reset</button>' : '') + '</div></td></tr>';
        }).join('') : '<tr><td colspan="5">' + P.kosong('key-round', 'Belum ada rombel', 'Impor data ' + istilah() + ' terlebih dahulu.') + '</td></tr>') +
        '</tbody></table></div></div><div class="catatan info" style="margin-top:16px">' + ik('printer') + '<div>Kartu dicetak 8 per lembar A4 dan dapat disimpan sebagai PDF dari dialog cetak. Bagikan kartu langsung kepada ' + istilah() + ' atau orang tua; jangan kirim kode lewat grup percakapan.</div></div>';
    }
  };
  A['buat-kode'] = function (b) {
    b.disabled = true;
    P.tulis('kode.buat', { cakupan: 'KOSONG' }).then(function (d) {
      PK.toast(d.dibuat ? d.dibuat + ' kode baru dibuat.' : (d.pesan || 'Tidak ada kode baru.'), 'ok');
      return P.muatBoot(true);
    }).catch(function () { b.disabled = false; });
  };
  A['reset-kode-rombel'] = function (el) {
    var r = S()._rombel[el.dataset.rombel];
    PK.konfirmasi({ judul: 'Reset semua kode ' + r.nama_rombel + '?', pesan: 'Semua kode lama di rombel ini tidak berlaku lagi dan kartu harus dicetak ulang.', ya: 'Reset kode', bahaya: true, input: { label: 'Ketik RESET untuk melanjutkan', sama: 'RESET' } }).then(function (v) {
      if (!v) return;
      P.tulis('kode.buat', { cakupan: 'ROMBEL', id_rombel: r.id_rombel }).then(function (d) { PK.toast(d.dibuat + ' kode dibuat ulang.', 'ok'); P.muatBoot(true); });
    });
  };
  A['cetak-kartu'] = function (el) {
    el.disabled = true;
    Promise.all([PK.api('kode.daftar', { id_rombel: el.dataset.rombel || '' }, { tanpaBatch: true }), P.logoSrc()]).then(function (r) {
      var d = r[0], s = S(), url = (d.url_portal || s.platform.url_portal || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
      var kartu = d.kartu.filter(function (k) { return k.kode; });
      if (!kartu.length) { PK.toast('Belum ada kode untuk dicetak.', 'warn'); return; }
      var lembar = []; for (var i = 0; i < kartu.length; i += 8) lembar.push(kartu.slice(i, i + 8));
      P.cetak(lembar.map(function (l, j) {
        return '<div class="lembar-kartu' + (j ? ' halaman-baru' : '') + '">' + l.map(function (k) {
          return '<div class="kartu-akses"><div class="k-kepala"><span>' + esc(s.sekolah.nama) + '</span><span>TA ' + esc(s.periode.tahun_ajaran) + '</span></div>' +
            '<div class="k-nama">' + esc(k.nama) + '</div><div>NISN: ' + esc(k.nisn_samar) + ' · Kelas: ' + esc(k.rombel || '-') + '</div>' +
            '<div class="k-kode"><small>Kode akses portal kelulusan</small><b>' + esc(k.kode.slice(0, 4) + '-' + k.kode.slice(4)) + '</b></div>' +
            '<div class="k-kaki">Buka ' + esc(url || 'portal kelulusan sekolah') + (d.waktu_rilis ? ' · mulai ' + esc(PK.tgl(d.waktu_rilis, { jam: true, pendek: true })) : '') + '<br>Rahasiakan kode ini. Masukkan bersama NISN & tanggal lahir.</div></div>';
        }).join('') + '</div>';
      }).join(''), 'Kartu Kode Akses');
    }).catch(function (e) { PK.toast(e.message, 'galat'); }).finally(function () { el.disabled = false; });
  };

  /* =================================================================== PERSETUJUAN */
  H.persetujuan = {
    judul: 'Persetujuan', sub: 'Verifikasi akhir data kelulusan',
    render: function (el) {
      var s = S(), p = s.periode; if (!p) return tanpaPeriode(el);
      var r = hitung(s.murid), st = p.status || 'DRAF', peran = P.peran();
      var per = {}; s.murid.forEach(function (m) { var k = m.nama_rombel || '—'; per[k] = per[k] || []; per[k].push(m); });
      var cek = [
        ['Data ' + istilah() + ' tersedia', r.total > 0, r.total + ' ' + istilah()],
        ['Semua data tervalidasi', r.total > 0 && r.valid === r.total, r.valid + '/' + r.total + ' valid'],
        ['Semua status kelulusan terisi', r.total > 0 && r.terisi === r.total, r.terisi + '/' + r.total + ' terisi'],
        ['Waktu pengumuman ditetapkan', !!p.waktu_rilis, p.waktu_rilis ? PK.tgl(p.waktu_rilis, { hari: true, jam: true }) : 'Atur di menu Jadwal'],
        ['Kode akses lengkap (dianjurkan)', r.total > 0 && r.kode === r.total, r.kode + '/' + r.total]
      ];
      var bolehAjukan = cek.slice(0, 4).every(function (c) { return c[1]; });
      var aksi = '';
      if (P.arsip()) peran = '-';
      if (peran === 'KS' && st === 'DIAJUKAN') aksi = '<button class="tombol sekunder" data-aksi="kembalikan">' + ik('undo-2') + 'Kembalikan untuk perbaikan</button><button class="tombol" data-aksi="setujui">' + ik('badge-check') + 'Setujui & kunci data</button>';
      if (['AS', 'OP'].indexOf(peran) > -1 && st === 'DRAF') aksi = '<button class="tombol" data-aksi="ajukan"' + (bolehAjukan ? '' : ' disabled') + '>' + ik('send') + 'Ajukan ke Kepala Sekolah</button>';
      if (['AS', 'OP'].indexOf(peran) > -1 && st === 'DIAJUKAN') aksi = '<button class="tombol sekunder" data-aksi="tarik">' + ik('undo-2') + 'Tarik pengajuan</button>';
      if (peran === 'AS' && (st === 'DISETUJUI')) aksi = '<button class="tombol sekunder" data-aksi="buka-kunci">' + ik('lock-open') + 'Buka kunci data</button>';
      el.innerHTML = '<div class="kepala-isi"><div><h2>Persetujuan Kepala Sekolah</h2><div style="margin-top:8px">' + P.alurStatus() + '</div></div><div class="aksi">' + aksi + '</div></div>' +
        (st === 'DIAJUKAN' ? '<div class="catatan warn" style="margin-bottom:16px">' + ik('hourglass') + '<div><b>Menunggu persetujuan.</b> Diajukan oleh ' + esc(p.diajukan_oleh || '-') + ' · ' + esc(PK.tgl(p.diajukan_pada, { jam: true })) + '</div></div>' : '') +
        (st === 'DISETUJUI' || st === 'TERBIT' || st === 'DITUTUP' ? '<div class="catatan ok" style="margin-bottom:16px">' + ik('badge-check') + '<div><b>Disetujui</b> oleh ' + esc(p.disetujui_oleh || '-') + ' · ' + esc(PK.tgl(p.disetujui_pada, { jam: true })) + (p.catatan_kepsek ? '<br>Catatan: ' + esc(p.catatan_kepsek) : '') + '</div></div>' : '') +
        (st === 'DRAF' && p.catatan_kepsek ? '<div class="catatan galat" style="margin-bottom:16px">' + ik('message-square') + '<div><b>Dikembalikan Kepala Sekolah:</b> ' + esc(p.catatan_kepsek) + '</div></div>' : '') +
        '<div class="dua-kolom"><div class="tumpuk"><div class="kpi" style="grid-template-columns:repeat(4,1fr);margin:0">' +
        [['Total', r.total, ''], ['Lulus', r.LULUS, 'var(--ok)'], ['Tidak lulus', r.TIDAK_LULUS, 'var(--netral)'], ['Ditunda', r.DITUNDA, 'var(--warn)']].map(function (k) { return '<div class="kartu"><div class="label">' + k[0] + '</div><div class="angka" style="color:' + (k[2] || 'var(--navy)') + '">' + k[1] + '</div></div>'; }).join('') + '</div>' +
        '<div class="kartu"><div class="kartu-kepala"><h3>Rekap per rombel</h3></div><div class="tabel-wadah"><table class="tabel"><thead><tr><th>Rombel</th><th class="kanan">Total</th><th class="kanan">Lulus</th><th class="kanan">Tidak lulus</th><th class="kanan">Ditunda</th><th class="kanan">Valid</th></tr></thead><tbody>' +
        Object.keys(per).sort(function (a, b) { return a.localeCompare(b, 'id', { numeric: true }); }).map(function (k) { var h = hitung(per[k]); return '<tr><td class="nama">' + esc(k) + '</td><td class="kanan">' + h.total + '</td><td class="kanan">' + h.LULUS + '</td><td class="kanan">' + h.TIDAK_LULUS + '</td><td class="kanan">' + h.DITUNDA + '</td><td class="kanan">' + h.valid + '</td></tr>'; }).join('') +
        '</tbody></table></div></div>' +
        (r.TIDAK_LULUS + r.DITUNDA ? '<div class="kartu"><div class="kartu-kepala"><h3>Tidak lulus & ditunda</h3><span class="redup kecil">periksa khusus</span></div><div class="tabel-wadah"><table class="tabel"><tbody>' +
          s.murid.filter(function (m) { return m.status_kelulusan === 'TIDAK_LULUS' || m.status_kelulusan === 'DITUNDA'; }).sort(urutMurid).map(function (m) { return '<tr><td class="nama">' + esc(m.nama) + '<div class="baris-kecil">' + esc(m.nama_rombel) + ' · ' + esc(m.nisn) + '</div></td><td>' + P.pita.kelulusan(m.status_kelulusan) + '</td><td class="kecil redup">' + esc(m.pesan_khusus || '—') + '</td></tr>'; }).join('') + '</tbody></table></div></div>' : '') +
        '</div><div class="tumpuk"><div class="kartu"><div class="kartu-kepala"><h3>Daftar periksa</h3></div><div class="kartu-isi"><ul class="daftar-cek">' + cek.map(function (c) {
          return '<li>' + ik(c[1] ? 'circle-check' : 'circle-x', c[1] ? 'ya' : 'tidak') + '<div><b>' + esc(c[0]) + '</b><small>' + esc(c[2]) + '</small></div></li>';
        }).join('') + '</ul></div></div>' +
        '<div class="kartu pad"><h3>Jadwal rilis</h3><p style="margin:8px 0 4px;font-weight:700;color:var(--navy)">' + esc(p.waktu_rilis ? PK.tgl(p.waktu_rilis, { hari: true, jam: true }) : 'Belum ditetapkan') + '</p><p class="redup kecil">Nomor SK: ' + esc(p.nomor_sk || '—') + '</p>' +
        '<button class="tombol sekunder isi-penuh" style="margin-top:14px" data-aksi="pratinjau-skl">' + ik('file-text') + 'Pratinjau contoh SKL (PDF)</button></div></div></div>';
    }
  };
  function alur(aksi, data, pesanOk) {
    return P.tulis(aksi, data || {}).then(function (d) { if (d && d.periode) P.setPeriode(d.periode); PK.toast(pesanOk, 'ok'); return P.muatBoot(true); });
  }
  A.ajukan = function () { PK.konfirmasi({ judul: 'Ajukan ke Kepala Sekolah?', pesan: 'Setelah diajukan, data dikunci sampai disetujui atau dikembalikan. Kepala Sekolah akan menerima pemberitahuan email.', ya: 'Ajukan' }).then(function (y) { if (y) alur('periode.ajukan', {}, 'Data diajukan ke Kepala Sekolah.'); }); };
  A.tarik = function () { PK.konfirmasi({ judul: 'Tarik pengajuan?', pesan: 'Status kembali menjadi Draf sehingga data dapat diperbaiki.', ya: 'Tarik' }).then(function (y) { if (y) alur('periode.tarik', {}, 'Pengajuan ditarik.'); }); };
  A.setujui = function () { PK.konfirmasi({ judul: 'Setujui data kelulusan?', html: 'Nomor SKL akan diterbitkan dan data dikunci. Hasil tetap <b>rahasia</b> sampai ' + esc(PK.tgl(S().periode.waktu_rilis, { hari: true, jam: true })) + '.', ya: 'Setujui', input: { label: 'Catatan (opsional)', panjang: true } }).then(function (cat) { if (cat !== null) alur('periode.setujui', { catatan: cat }, 'Data disetujui. Nomor SKL telah diterbitkan.'); }); };
  A.kembalikan = function () { PK.konfirmasi({ judul: 'Kembalikan untuk perbaikan', pesan: 'Jelaskan bagian yang perlu diperbaiki operator.', ya: 'Kembalikan', bahaya: true, input: { label: 'Catatan perbaikan', panjang: true, min: 5 } }).then(function (cat) { if (cat) alur('periode.kembalikan', { catatan: cat }, 'Data dikembalikan ke operator.'); }); };
  A['buka-kunci'] = function () { PK.konfirmasi({ judul: 'Buka kunci data?', html: 'Status kembali ke <b>Draf</b>, cache hasil dihapus, dan data harus diajukan serta disetujui ulang. Gunakan hanya untuk koreksi penting.', ya: 'Buka kunci', bahaya: true, input: { label: 'Alasan (min. 10 karakter)', panjang: true, min: 10 } }).then(function (a) { if (a) alur('periode.bukaKunci', { alasan: a }, 'Kunci dibuka. Status kembali Draf.'); }); };
  A['pratinjau-skl'] = function (b) {
    b.disabled = true; var t = b.innerHTML; b.innerHTML = ik('loader-circle', 'putar') + 'Membuat pratinjau…';
    PK.api('dokumen.pratinjau', {}, { tanpaBatch: true, timeout: 60000 }).then(function (d) {
      var bin = atob(d.pdf), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([u], { type: 'application/pdf' }));
      PK.modal({ judul: 'Pratinjau SKL — ' + d.nama, lebar: true, isi: '<iframe src="' + url + '" title="Pratinjau SKL" style="width:100%;height:70vh;border:1px solid var(--garis);border-radius:8px"></iframe><p class="redup kecil" style="margin-top:8px">Kode verifikasi pada pratinjau adalah contoh (CONTOH000000).</p>', onTutup: function () { URL.revokeObjectURL(url); }, tombol: [{ teks: 'Tutup', kelas: 'sekunder' }] });
    }).catch(function (e) { PK.toast(e.message, 'galat'); }).finally(function () { b.disabled = false; b.innerHTML = t; });
  };

  /* =================================================================== JADWAL */
  H.jadwal = {
    judul: 'Jadwal & Pengumuman', sub: 'Waktu rilis & pesan publik',
    render: function (el) {
      var s = S(), p = s.periode; if (!p) return tanpaPeriode(el);
      var draf = P.draf(), as = P.peran() === 'AS' && !P.arsip();
      if (P.arsip()) { el.innerHTML = bannerKunci(); return; }
      var inp = function (k, label, tipe, nilai, kunci, ext) { return '<div class="medan"><label for="j-' + k + '">' + label + '</label><input class="masukan" id="j-' + k + '" data-j="' + k + '" type="' + tipe + '" value="' + esc(nilai || '') + '"' + (kunci ? ' disabled' : '') + (ext || '') + '></div>'; };
      el.innerHTML = (!draf ? '<div class="catatan info" style="margin-bottom:16px">' + ik('lock') + '<div>Jadwal dikunci karena periode sudah ' + (p.status === 'DIAJUKAN' ? 'diajukan' : 'disetujui') + '. Teks pengumuman, informasi pengambilan, dan kontak tetap dapat diubah.' + (as && p.status === 'DISETUJUI' ? ' Waktu tutup dapat diperpanjang di bawah.' : '') + '</div></div>' : '') +
        '<div class="dua-kolom"><div class="kartu pad tumpuk"><h3>Waktu pengumuman (' + PK.zona() + ')</h3><div class="grid-2">' +
        inp('waktu_rilis', 'Dibuka', 'datetime-local', PK.keInputLokal(p.waktu_rilis), !draf) + inp('waktu_tutup', 'Ditutup', 'datetime-local', PK.keInputLokal(p.waktu_tutup), !draf) + '</div>' +
        '<p class="redup kecil">Hitung mundur di beranda memakai jam server, bukan jam perangkat ' + istilah() + '.</p>' +
        '<h3 style="margin-top:8px">Surat keputusan</h3><div class="grid-2">' + inp('nomor_sk', 'Nomor SK kelulusan', 'text', p.nomor_sk, !draf) + inp('tanggal_penetapan', 'Tanggal penetapan', 'date', p.tanggal_penetapan, !draf) + '</div>' +
        inp('tempat_penetapan', 'Tempat penetapan', 'text', p.tempat_penetapan, !draf, ' placeholder="mis. Batipuh"') +
        '<h3 style="margin-top:8px">Pesan publik</h3>' +
        '<div class="medan"><label for="j-teks_pengumuman">Teks pengumuman di beranda</label><textarea class="masukan" id="j-teks_pengumuman" data-j="teks_pengumuman" maxlength="3000">' + esc(p.teks_pengumuman || '') + '</textarea></div>' +
        '<div class="medan"><label for="j-info_pengambilan">Informasi pengambilan dokumen</label><textarea class="masukan" id="j-info_pengambilan" data-j="info_pengambilan" maxlength="3000">' + esc(p.info_pengambilan || '') + '</textarea></div>' +
        '<div class="medan"><label for="j-kontak">Kontak sekolah untuk ' + istilah() + ' & orang tua</label><textarea class="masukan" id="j-kontak" data-j="kontak" maxlength="1000" style="min-height:70px">' + esc(p.kontak || '') + '</textarea></div>' +
        '<div class="baris" style="justify-content:flex-end"><button class="tombol" data-aksi="simpan-jadwal">' + ik('check') + 'Simpan</button></div></div>' +
        '<div class="tumpuk"><div class="kartu pad"><h3>Pratinjau beranda</h3><div style="margin-top:12px;border-radius:12px;overflow:hidden;background:var(--gradien);color:#fff;padding:18px;text-align:center"><div class="kecil" style="color:#C9D7E6">' + esc(s.sekolah.nama) + '</div><div style="font-weight:800;font-size:18px;margin:6px 0">' + esc(p.judul || 'Pengumuman Kelulusan') + '</div><div class="kecil" style="color:var(--emas)">' + esc(p.waktu_rilis ? PK.tgl(p.waktu_rilis, { hari: true, jam: true }) : 'Jadwal belum ditetapkan') + '</div></div>' +
        (s.platform.url_portal ? '<a class="tombol sekunder isi-penuh" style="margin-top:12px" href="' + esc(s.platform.url_portal) + '" target="_blank" rel="noopener">' + ik('external-link') + 'Buka portal publik</a>' : '<p class="redup kecil" style="margin-top:10px">Isi alamat portal di Pengaturan.</p>') + '</div>' +
        (as && p.status === 'DISETUJUI' ? '<div class="kartu pad"><h3>Perpanjang masa cek</h3><p class="redup kecil" style="margin:6px 0 10px">Ubah waktu tutup tanpa membuka kunci data.</p><input class="masukan" type="datetime-local" id="j-perpanjang" value="' + esc(PK.keInputLokal(p.waktu_tutup)) + '"><button class="tombol sekunder isi-penuh" style="margin-top:10px" data-aksi="perpanjang">' + ik('timer') + 'Perpanjang</button></div>' : '') +
        (s.platform.rilis_bertahap ? '<div class="kartu"><div class="kartu-kepala"><h3>Rilis bertahap per rombel</h3></div><div class="kartu-isi tumpuk">' + s.rombel.map(function (r) {
          return '<div class="medan"><label>' + esc(r.nama_rombel) + '</label><input class="masukan kecil" type="datetime-local" data-rombel-rilis="' + esc(r.id_rombel) + '" value="' + esc(PK.keInputLokal(r.waktu_rilis_rombel)) + '"' + (draf ? '' : ' disabled') + '></div>';
        }).join('') + (draf ? '<button class="tombol sekunder kecil" data-aksi="simpan-rilis-rombel">Simpan jadwal rombel</button>' : '') + '<p class="redup kecil">Kosongkan untuk mengikuti waktu rilis utama. Pakai bila server perlu dibagi beban (mis. selang 15 menit).</p></div></div>' : '') +
        '</div></div>';
    }
  };
  A['simpan-jadwal'] = function (b) {
    var x = {}, p = S().periode;
    $$('[data-j]').forEach(function (i) { if (i.disabled) return; var k = i.dataset.j; x[k] = i.type === 'datetime-local' ? PK.dariInputLokal(i.value) : i.value.trim(); });
    if (x.waktu_rilis && x.waktu_tutup && PK.ms(x.waktu_tutup) <= PK.ms(x.waktu_rilis)) { PK.toast('Waktu tutup harus setelah waktu dibuka.', 'warn'); return; }
    if (x.waktu_rilis && PK.ms(x.waktu_rilis) < PK.sekarang() && PK.ms(x.waktu_rilis) !== PK.ms(p.waktu_rilis)) { PK.toast('Waktu dibuka sudah lewat. Periksa kembali tanggalnya.', 'warn'); }
    b.disabled = true;
    P.tulis('periode.simpan', { periode: x }).then(function (d) { P.setPeriode(d.periode); PK.toast('Jadwal & pengumuman disimpan.', 'ok'); }).finally(function () { b.disabled = false; });
  };
  A.perpanjang = function (b) {
    var v = PK.dariInputLokal($('#j-perpanjang').value); b.disabled = true;
    P.tulis('periode.perpanjang', { waktu_tutup: v }).then(function (d) { P.setPeriode(d.periode); PK.toast('Waktu tutup diperpanjang.', 'ok'); }).finally(function () { b.disabled = false; });
  };
  A['simpan-rilis-rombel'] = function (b) {
    var daftar = $$('[data-rombel-rilis]'); b.disabled = true;
    daftar.reduce(function (pr, i) {
      var r = S()._rombel[i.dataset.rombelRilis], v = PK.dariInputLokal(i.value);
      if (PK.ms(v) === PK.ms(r.waktu_rilis_rombel) || (!v && !r.waktu_rilis_rombel)) return pr;
      return pr.then(function () { return P.tulis('rombel.simpan', { rombel: { id_rombel: r.id_rombel, waktu_rilis_rombel: v } }); });
    }, Promise.resolve()).then(function () { PK.toast('Jadwal rombel disimpan.', 'ok'); return P.muatBoot(true); }).finally(function () { b.disabled = false; });
  };

  /* =================================================================== DOKUMEN SKL */
  var skl = { jalan: false, jeda: false, dok: null, fDok: { q: '', status: '' } };
  H.dokumen = {
    judul: 'Dokumen SKL', sub: 'Penerbitan SKL & templat',
    render: function (el) {
      var s = S(), p = s.periode; if (!p) return tanpaPeriode(el);
      var r = hitung(s.murid), bisa = bisaTulis(['AS', 'OP']), st = s.status_efektif, siap = ['DISETUJUI', 'TERBIT'].indexOf(st) > -1;
      var lulus = s.murid.filter(function (m) { return m.status_kelulusan === 'LULUS'; }).length;
      el.innerHTML = '<div class="kepala-isi"><div><h2>Dokumen & SKL</h2><p>SKL PDF dibuat dari templat Google Docs, ' + (s.platform.skl_nilai ? 'memuat daftar nilai, ' : '') + 'dan diberi QR verifikasi.</p></div><div class="aksi">' + (bisa ? '<button class="tombol sekunder" data-aksi="templat-skl">' + ik('pencil') + 'Edit templat</button>' : '') + '<button class="tombol sekunder" data-aksi="pratinjau-skl">' + ik('file-text') + 'Pratinjau</button></div></div>' +
        '<div class="kartu pad" style="margin-bottom:18px"><div class="baris antara wrap"><div><h3>Penerbitan massal SKL PDF</h3><p class="redup kecil" style="margin-top:4px" id="ket-skl">' + (siap ? 'Diproses ' + 10 + ' dokumen per putaran agar tidak melampaui batas waktu server.' : 'Tersedia setelah data disetujui Kepala Sekolah.') + '</p></div>' +
        '<div class="baris"><span class="tebal" style="font-size:22px;color:var(--navy)" id="angka-skl">' + r.skl + ' / ' + lulus + '</span>' +
        (bisa ? '<button class="tombol" data-aksi="proses-skl" id="tombol-skl"' + (siap ? '' : ' disabled') + '>' + ik(skl.jalan ? 'pause' : 'circle-play') + '<span>' + (skl.jalan ? 'Jeda' : r.skl && r.skl < lulus ? 'Lanjutkan' : lulus && r.skl >= lulus ? 'Periksa ulang' : 'Mulai') + '</span></button>' : '') + '</div></div>' +
        '<div class="progres emas" style="margin-top:14px;height:10px"><i id="bar-skl" style="width:' + persen(r.skl, lulus) + '%"></i></div><div id="galat-skl"></div></div>' +
        '<div class="kartu"><div class="alat"><h3 style="margin-right:8px">Daftar SKL</h3><div class="cari">' + ik('search') + '<input class="masukan kecil" type="search" placeholder="Cari nama, NISN, nomor…" data-ubah="f-dok" data-f="q" value="' + esc(skl.fDok.q) + '"></div>' +
        '<select class="masukan kecil" data-ubah="f-dok" data-f="status"><option value="">Semua status</option><option value="AKTIF">Aktif</option><option value="DIGANTI">Diganti</option><option value="DICABUT">Dicabut</option></select><div class="kanan"><button class="tombol mini hantu" data-aksi="muat-dok">' + ik('refresh-cw', 'k') + 'Muat ulang</button></div></div>' +
        '<div class="tabel-wadah"><table class="tabel"><thead><tr><th>Nomor SKL</th><th>Nama</th><th>Versi</th><th>Status</th><th>Tautan</th><th class="kanan">Aksi</th></tr></thead><tbody id="tb-dok"></tbody></table></div><div id="nav-dok"></div></div>';
      var x = el.querySelector('[data-f="status"]'); if (x) x.value = skl.fDok.status;
      P.ui.tabel.dok = P.ui.tabel.dok || { hal: 1 }; P.ui.tabel.dok.render = renderDok;
      if (skl.dok) renderDok(); else muatDok();
    }
  };
  function muatDok() {
    var tb = $('#tb-dok'); if (tb) tb.innerHTML = '<tr><td colspan="6"><div class="kerangka"></div></td></tr>';
    return PK.api('dokumen.list').then(function (d) { skl.dok = d.dokumen; renderDok(); }).catch(function (e) { if ($('#tb-dok')) $('#tb-dok').innerHTML = '<tr><td colspan="6"><div class="catatan galat">' + esc(e.message) + '</div></td></tr>'; });
  }
  A['muat-dok'] = function () { muatDok(); };
  function renderDok() {
    var tb = $('#tb-dok'); if (!tb || !skl.dok) return;
    var q = skl.fDok.q.toLowerCase(), list = skl.dok.filter(function (d) { return (!skl.fDok.status || d.status === skl.fDok.status) && (!q || (d.nama + ' ' + d.nisn + ' ' + d.nomor).toLowerCase().indexOf(q) > -1); });
    var h = P.halamankan('dok', list, 50), bisa = bisaTulis(['AS', 'OP']);
    tb.innerHTML = h.baris.length ? h.baris.map(function (d) {
      var pita = d.status === 'AKTIF' ? 'ok' : d.status === 'DIGANTI' ? 'warn' : 'galat';
      return '<tr><td class="mono">' + esc(d.nomor) + '</td><td class="nama">' + esc(d.nama) + '<div class="baris-kecil">' + esc(d.nisn) + '</div></td><td>v' + esc(d.versi) + '</td><td><span class="pita ' + pita + '">' + esc(d.status) + '</span>' + (d.alasan_cabut ? '<div class="baris-kecil">' + esc(d.alasan_cabut) + '</div>' : '') + '</td>' +
        '<td>' + (d.dibagikan ? '<span class="pita ok">Publik</span>' : '<span class="pita netral">Privat</span>') + '</td><td class="kanan"><div class="baris" style="justify-content:flex-end">' + (d.url ? '<a class="tombol mini sekunder" href="' + esc(d.url) + '" target="_blank" rel="noopener">' + ik('external-link', 'k') + 'Buka</a>' : '') +
        (bisa && d.status === 'AKTIF' ? '<button class="tombol mini hantu" data-aksi="cabut-skl" data-id="' + esc(d.id_dokumen) + '" style="--t-fg:var(--galat)">Cabut</button>' : '') + '</div></td></tr>';
    }).join('') : '<tr><td colspan="6">' + P.kosong('file-badge', 'Belum ada SKL', 'SKL dibuat setelah data disetujui Kepala Sekolah.') + '</td></tr>';
    $('#nav-dok').innerHTML = h.nav;
  }
  U['f-dok'] = function (el) { skl.fDok[el.dataset.f] = el.value; P.ui.tabel.dok.hal = 1; renderDok(); };
  A['proses-skl'] = function () {
    if (skl.jalan) { skl.jeda = true; $('#tombol-skl span').textContent = 'Menghentikan…'; return; }
    skl.jalan = true; skl.jeda = false; P._prosesSkl = true;
    var mulai = Date.now(), putaran = 0;
    var tb = function () { var b = $('#tombol-skl'); if (b) { b.innerHTML = ik(skl.jalan ? 'pause' : 'circle-play') + '<span>' + (skl.jalan ? 'Jeda' : 'Lanjutkan') + '</span>'; } };
    tb();
    var langkah = function () {
      if (skl.jeda) { skl.jalan = false; tb(); P.muatBoot(true).catch(function () {}); return; }
      P.tulis('dokumen.prosesSKL', {}, { diam: true, timeout: 330000 }).then(function (d) {
        putaran++;
        var ratarata = (Date.now() - mulai) / putaran, sisaPutaran = Math.ceil(d.sisa / 10);
        if ($('#angka-skl')) { $('#angka-skl').textContent = d.selesai + ' / ' + d.total; $('#bar-skl').style.width = persen(d.selesai, d.total) + '%'; $('#ket-skl').textContent = d.sisa ? 'Putaran ' + putaran + ' · estimasi selesai ±' + Math.max(1, Math.round(sisaPutaran * ratarata / 60000)) + ' menit lagi. Biarkan tab ini terbuka.' : 'Semua SKL sudah dibuat.'; }
        if (d.galat && d.galat.length && $('#galat-skl')) $('#galat-skl').innerHTML = '<div class="catatan warn" style="margin-top:12px">' + ik('triangle-alert') + '<div>' + d.galat.map(function (g) { return esc(g.nama + ': ' + g.pesan); }).join('<br>') + '</div></div>';
        if (d.sisa > 0) return setTimeout(langkah, 300);
        skl.jalan = false; skl.dok = null; tb(); PK.toast('Pembuatan SKL selesai (' + d.total + ' dokumen).', 'ok');
        return P.muatBoot(true).then(function () { if (location.hash.indexOf('dokumen') > -1) P.render(); });
      }).catch(function (e) {
        if (e.kode === 'SEDANG_BERJALAN') { setTimeout(langkah, 10000); return; }
        skl.jalan = false; tb(); PK.toast('Proses SKL berhenti: ' + e.message, 'galat');
      });
    };
    langkah();
  };
  A['cabut-skl'] = function (el) {
    var d = skl.dok.filter(function (x) { return x.id_dokumen === el.dataset.id; })[0];
    PK.konfirmasi({ judul: 'Cabut SKL ' + d.nomor + '?', pesan: 'Dokumen akan berstatus DICABUT pada verifikasi publik dan tautannya dinonaktifkan. Buat SKL baru setelah data diperbaiki.', ya: 'Cabut SKL', bahaya: true, input: { label: 'Alasan pencabutan', min: 5 } }).then(function (a) {
      if (!a) return;
      P.tulis('dokumen.cabut', { id_dokumen: d.id_dokumen, alasan: a }).then(function () { d.status = 'DICABUT'; d.alasan_cabut = a; d.dibagikan = false; renderDok(); PK.toast('SKL dicabut.', 'ok'); P.muatBoot(true).catch(function () {}); });
    });
  };
  A['templat-skl'] = function () {
    PK.api('dokumen.templat', {}, { tanpaBatch: true }).then(function (d) {
      PK.modal({ judul: 'Templat SKL (Google Docs)', lebar: true, isi: '<p>Templat dapat diedit langsung di Google Docs (kop, tata letak, teks). Pertahankan penanda <span class="mono">{{…}}</span> agar data terisi otomatis.</p>' +
        '<div class="catatan info" style="margin:14px 0">' + ik('info') + '<div>Setelah templat diubah, SKL yang sudah dibuat tidak berubah. Cabut lalu proses ulang bila perlu.</div></div>' +
        '<div class="tabel-wadah" style="max-height:40vh"><table class="tabel"><thead><tr><th>Penanda</th><th>Isi</th></tr></thead><tbody>' + Object.keys(d.placeholder || {}).map(function (k) { return '<tr><td class="mono">' + esc(k) + '</td><td>' + esc(d.placeholder[k]) + '</td></tr>'; }).join('') + '</tbody></table></div>',
        tombol: [{ teks: 'Tutup', kelas: 'sekunder' }, { teks: 'Buka di Google Docs', ikon: 'external-link', aksi: function (m) { window.open(d.url, '_blank', 'noopener'); m.tutup(); } }] });
    }).catch(function (e) { PK.toast(e.message, 'galat'); });
  };

  /* =================================================================== KESIAPAN RILIS */
  var rilis = { data: null };
  H.rilis = {
    judul: 'Kesiapan Rilis', sub: 'Daftar periksa & pemantauan',
    render: function (el) {
      if (!S().periode) return tanpaPeriode(el);
      el.innerHTML = '<div id="isi-rilis">' + (rilis.data ? '' : '<div class="kartu pad"><div class="kerangka" style="width:40%"></div><div class="kerangka" style="margin-top:14px"></div><div class="kerangka" style="margin-top:10px;width:70%"></div></div>') + '</div>';
      if (rilis.data) renderRilis();
      muatRilis();
      var t = setInterval(function () { if (document.visibilityState === 'visible') muatRilis(); }, 30000);
      P._hentikan = function () { clearInterval(t); };
    }
  };
  function muatRilis() { return PK.api('rilis.status').then(function (d) { rilis.data = d; renderRilis(); }).catch(function (e) { var w = $('#isi-rilis'); if (w && !rilis.data) w.innerHTML = '<div class="catatan galat">' + esc(e.message) + '</div>'; }); }
  function renderRilis() {
    var w = $('#isi-rilis'), d = rilis.data; if (!w || !d) return;
    var bisa = bisaTulis(['AS', 'OP']), sisa = PK.ms(d.waktu_rilis) - PK.sekarang(), pa = d.pantau;
    var semua = d.cek.every(function (c) { return c.ok || c.kunci === 'backup'; });
    var seri = function (x) { return x.map(function (b) { return b.n; }); };
    var grafik = function (arr, label) {
      var mx = Math.max.apply(null, arr.map(function (b) { return b.n; }).concat([1]));
      return '<div class="grafik-batang" aria-label="' + esc(label) + '">' + arr.map(function (b) { return '<div style="height:' + Math.max(2, b.n * 100 / mx) + '%" data-t="' + PK.jam(b.t) + ': ' + b.n + '"></div>'; }).join('') + '</div>';
    };
    w.innerHTML = '<div class="kepala-isi"><div><h2>Kesiapan Rilis</h2><p>' + P.pita.periode(d.status) + ' · Dibuka ' + esc(PK.tgl(d.waktu_rilis, { hari: true, jam: true })) + (sisa > 0 ? ' (' + Math.floor(sisa / 3600e3) + ' jam ' + Math.floor(sisa % 3600e3 / 60e3) + ' menit lagi)' : '') + '</p></div><div class="aksi">' +
      (bisa ? '<button class="tombol" data-aksi="siapkan-rilis"' + (['DISETUJUI', 'TERBIT'].indexOf(d.status) > -1 ? '' : ' disabled') + '>' + ik('radio') + 'Siapkan rilis</button>' : '') + '</div></div>' +
      '<div class="dua-kolom"><div class="tumpuk"><div class="kartu"><div class="kartu-kepala"><h3>Daftar periksa</h3>' + (semua ? '<span class="pita ok">Siap</span>' : '<span class="pita warn">Belum lengkap</span>') + '</div><div class="kartu-isi"><ul class="daftar-cek">' +
      d.cek.map(function (c) { return '<li>' + ik(c.ok ? 'circle-check' : 'circle-x', c.ok ? 'ya' : 'tidak') + '<div><b>' + esc(c.label) + '</b><small>' + esc(c.kunci === 'jadwal' && c.ok ? PK.tgl(c.detail, { jam: true }) : c.detail) + '</small></div></li>'; }).join('') + '</ul>' +
      '<div class="catatan info" style="margin-top:12px">' + ik('info') + '<div>"Siapkan rilis" mengaktifkan tautan unduh SKL dan membangun cache hasil (8 potongan) sehingga hari pengumuman tidak membaca spreadsheet. Jalankan 30–60 menit sebelum rilis; aman diulang.</div></div></div></div></div>' +
      '<div class="tumpuk"><div class="kartu pad"><h3>Pemantauan langsung</h3><p class="redup kecil">Per 5 menit, 1 jam terakhir · diperbarui tiap 30 detik</p>' +
      '<div class="grid-2" style="margin-top:12px"><div><div class="label">Cek berhasil</div><div class="tebal" style="font-size:24px;color:var(--ok)">' + seri(pa.ok).reduce(function (a, b) { return a + b; }, 0) + '</div></div><div><div class="label">Cek gagal</div><div class="tebal" style="font-size:24px;color:var(--galat)">' + seri(pa.gagal).reduce(function (a, b) { return a + b; }, 0) + '</div></div></div>' +
      grafik(pa.ok, 'Cek berhasil per 5 menit') +
      '<dl class="daftar-def" style="margin-top:14px"><dt>Sudah cek</dt><dd>' + pa.sudah_cek + ' / ' + pa.total + '</dd><dt>Sudah unduh SKL</dt><dd>' + pa.sudah_unduh + '</dd><dt>Dikunci (5 menit)</dt><dd>' + seri(pa.kunci).reduce(function (a, b) { return a + b; }, 0) + '</dd><dt>Verifikasi</dt><dd>' + seri(pa.verifikasi).reduce(function (a, b) { return a + b; }, 0) + '</dd></dl>' +
      '<p class="redup kecil" style="margin-top:8px">Angka "sudah cek" diperbarui dari kanal catatan setiap ±10 menit.</p></div></div></div>';
  }
  A['siapkan-rilis'] = function (b) {
    b.disabled = true; var asli = b.innerHTML;
    var langkah = function () {
      b.innerHTML = ik('loader-circle', 'putar') + 'Menyiapkan…';
      return P.tulis('rilis.siapkan', {}, { timeout: 330000 }).then(function (d) {
        if (!d.selesai) { b.innerHTML = ik('loader-circle', 'putar') + (d.pesan || 'Melanjutkan…'); return langkah(); }
        PK.toast('Rilis siap: tautan SKL aktif & cache hasil dibangun (' + (d.snapshot ? d.snapshot.jumlah : 0) + ' ' + istilah() + ').', 'ok');
      });
    };
    langkah().then(muatRilis).catch(function () {}).finally(function () { b.disabled = false; b.innerHTML = asli; });
  };

  /* =================================================================== LAPORAN */
  H.laporan = {
    judul: 'Laporan', sub: 'Rekap, daftar, berita acara, akses',
    render: function (el) {
      var s = S(); if (!s.periode) return tanpaPeriode(el);
      var rahasia = P.peran() === 'WK' && !s.platform.wali_lihat_hasil && ['TERBIT', 'DITUTUP'].indexOf(s.status_efektif) < 0;
      var kartu = function (kode, ikon, judul, isi, aksi) { return '<div class="kartu pad"><div class="baris" style="margin-bottom:10px"><span class="pita info">' + kode + '</span>' + ik(ikon) + '<h3>' + esc(judul) + '</h3></div><p class="redup" style="min-height:44px">' + esc(isi) + '</p><div class="baris wrap" style="margin-top:14px">' + aksi + '</div></div>'; };
      el.innerHTML = (rahasia ? '<div class="catatan info" style="margin-bottom:16px">' + ik('lock') + '<div>Status kelulusan masih rahasia hingga waktu pengumuman. Laporan berisi status akan tersedia setelah rilis.</div></div>' : '') +
        '<div class="grid-2">' +
        kartu('A', 'chart-column', 'Rekap Kelulusan per Rombel', 'Jumlah lulus, tidak lulus, dan ditunda per rombel beserta total.', '<button class="tombol kecil" data-aksi="lap" data-l="A"' + (rahasia ? ' disabled' : '') + '>' + ik('printer', 'k') + 'Cetak</button><button class="tombol kecil sekunder" data-aksi="lap-xlsx" data-l="A"' + (rahasia ? ' disabled' : '') + '>' + ik('download', 'k') + 'Excel</button>') +
        kartu('B', 'list-checks', 'Daftar Kelulusan per Rombel', 'Nama, NISN, status, dan nomor SKL per rombel dengan kolom tanda tangan wali kelas.', '<button class="tombol kecil" data-aksi="lap" data-l="B"' + (rahasia ? ' disabled' : '') + '>' + ik('printer', 'k') + 'Cetak</button><button class="tombol kecil sekunder" data-aksi="lap-xlsx" data-l="B"' + (rahasia ? ' disabled' : '') + '>' + ik('download', 'k') + 'Excel</button>') +
        kartu('C', 'file-text', 'Berita Acara Pengumuman', 'Berita acara penetapan & pengumuman kelulusan dengan ringkasan angka dan tanda tangan Kepala Sekolah.', '<button class="tombol kecil" data-aksi="lap" data-l="C"' + (rahasia || P.peran() === 'WK' ? ' disabled' : '') + '>' + ik('printer', 'k') + 'Cetak</button>') +
        kartu('D', 'activity', 'Laporan Akses Pengumuman', 'Siapa yang sudah/belum mengecek hasil dan mengunduh SKL — untuk tindak lanjut wali kelas.', '<button class="tombol kecil" data-aksi="lap" data-l="D">' + ik('printer', 'k') + 'Cetak</button><button class="tombol kecil sekunder" data-aksi="lap-xlsx" data-l="D">' + ik('download', 'k') + 'Excel</button>') +
        '</div>';
    }
  };
  var LBL = { LULUS: 'Lulus', TIDAK_LULUS: 'Tidak Lulus', DITUNDA: 'Ditunda', '': 'Belum diisi', TERSEMBUNYI: 'Rahasia' };
  function perRombel() { var per = {}; S().murid.slice().sort(urutMurid).forEach(function (m) { var k = m.nama_rombel || '—'; (per[k] = per[k] || []).push(m); }); return per; }
  A.lap = function (el) {
    var l = el.dataset.l, s = S(), p = s.periode;
    P.logoSrc().then(function (logo) {
      var kop = P.kop(logo), per = perRombel(), html = '';
      var ttd = function (jabatan, nama, nip) { return '<div class="ttd"><div>' + esc(p.tempat_penetapan || s.sekolah.kabupaten || '') + ', ' + esc(PK.tgl(PK.sekarang())) + '<br>' + esc(jabatan) + '<br><br><br><br><b><u>' + esc(nama || '........................') + '</u></b><br>' + (nip !== undefined ? 'NIP. ' + esc(nip || '-') : '') + '</div></div>'; };
      if (l === 'A') {
        var tot = hitung(s.murid);
        html = '<div class="lembar-cetak">' + kop + '<h3>REKAP KELULUSAN TAHUN AJARAN ' + esc(p.tahun_ajaran) + '</h3><table><thead><tr><th>No</th><th>Rombel</th><th>Jumlah</th><th>Lulus</th><th>Tidak Lulus</th><th>Ditunda</th><th>% Lulus</th></tr></thead><tbody>' +
          Object.keys(per).map(function (k, i) { var h = hitung(per[k]); return '<tr><td>' + (i + 1) + '</td><td>' + esc(k) + '</td><td>' + h.total + '</td><td>' + h.LULUS + '</td><td>' + h.TIDAK_LULUS + '</td><td>' + h.DITUNDA + '</td><td>' + persen(h.LULUS, h.total) + '%</td></tr>'; }).join('') +
          '<tr><th colspan="2">Jumlah</th><th>' + tot.total + '</th><th>' + tot.LULUS + '</th><th>' + tot.TIDAK_LULUS + '</th><th>' + tot.DITUNDA + '</th><th>' + persen(tot.LULUS, tot.total) + '%</th></tr></tbody></table>' + ttd('Kepala Sekolah', s.sekolah.kepsek_nama, s.sekolah.kepsek_nip) + '</div>';
      } else if (l === 'B') {
        html = Object.keys(per).map(function (k, i) {
          var wali = (per[k][0] || {}).wali || '';
          return '<div class="lembar-cetak' + (i ? ' halaman-baru' : '') + '">' + kop + '<h3>DAFTAR KELULUSAN ROMBEL ' + esc(k) + '<br><span style="font-weight:400;font-size:11pt;text-decoration:none">Tahun Ajaran ' + esc(p.tahun_ajaran) + '</span></h3><table><thead><tr><th>No</th><th>NISN</th><th>Nama</th><th>L/P</th><th>Status</th><th>Nomor SKL</th></tr></thead><tbody>' +
            per[k].map(function (m, j) { return '<tr><td>' + (j + 1) + '</td><td>' + esc(m.nisn) + '</td><td>' + esc(m.nama) + '</td><td>' + esc(m.jk) + '</td><td>' + esc(LBL[m.status_kelulusan || '']) + '</td><td>' + esc(m.nomor_skl || '-') + '</td></tr>'; }).join('') +
            '</tbody></table>' + ttd('Wali Kelas ' + k, wali) + '</div>';
        }).join('');
      } else if (l === 'C') {
        var t = hitung(s.murid);
        html = '<div class="lembar-cetak">' + kop + '<h3>BERITA ACARA PENGUMUMAN KELULUSAN<br><span style="font-weight:400;font-size:11pt;text-decoration:none">Tahun Ajaran ' + esc(p.tahun_ajaran) + '</span></h3>' +
          '<p style="text-align:justify">Pada hari ini, ' + esc(PK.tgl(p.waktu_rilis || PK.sekarang(), { hari: true })) + ', bertempat di ' + esc(s.sekolah.nama) + ', telah dilaksanakan pengumuman kelulusan peserta didik kelas ' + esc(s.platform.kelas_akhir || '') + ' Tahun Ajaran ' + esc(p.tahun_ajaran) + ' berdasarkan Surat Keputusan Kepala Sekolah Nomor ' + esc(p.nomor_sk || '..........') + ' tanggal ' + esc(p.tanggal_penetapan ? PK.tglLahir(p.tanggal_penetapan) : '..........') + ', melalui portal kelulusan daring mulai pukul ' + esc(PK.jam(p.waktu_rilis)) + ' ' + PK.zona() + ', dengan rincian:</p>' +
          '<table style="width:70%;margin:12px 0"><tbody><tr><td>Jumlah peserta didik</td><td>' + t.total + ' orang</td></tr><tr><td>Dinyatakan lulus</td><td>' + t.LULUS + ' orang</td></tr><tr><td>Dinyatakan tidak lulus</td><td>' + t.TIDAK_LULUS + ' orang</td></tr><tr><td>Ditunda</td><td>' + t.DITUNDA + ' orang</td></tr><tr><td>Persentase kelulusan</td><td>' + persen(t.LULUS, t.total) + '%</td></tr></tbody></table>' +
          '<p style="text-align:justify">Data kelulusan telah divalidasi wali kelas dan disetujui Kepala Sekolah pada ' + esc(PK.tgl(p.disetujui_pada, { jam: true })) + '. Surat Keterangan Lulus diterbitkan secara elektronik dan dapat diverifikasi keasliannya melalui kode QR. Demikian berita acara ini dibuat untuk dipergunakan sebagaimana mestinya.</p>' +
          ttd('Kepala Sekolah', s.sekolah.kepsek_nama, s.sekolah.kepsek_nip) + '</div>';
      } else {
        html = '<div class="lembar-cetak">' + kop + '<h3>LAPORAN AKSES PENGUMUMAN KELULUSAN</h3><table><thead><tr><th>Rombel</th><th>Jumlah</th><th>Sudah cek</th><th>Belum cek</th><th>Unduh SKL</th></tr></thead><tbody>' +
          Object.keys(per).map(function (k) { var h = hitung(per[k]); return '<tr><td>' + esc(k) + '</td><td>' + h.total + '</td><td>' + h.cek + '</td><td>' + (h.total - h.cek) + '</td><td>' + h.unduh + '</td></tr>'; }).join('') + '</tbody></table>' +
          '<h3 style="margin-top:20px;font-size:12pt">Belum mengecek hasil</h3><table><thead><tr><th>No</th><th>Rombel</th><th>Nama</th><th>NISN</th></tr></thead><tbody>' +
          s.murid.filter(function (m) { return !m.dicek_pertama; }).sort(urutMurid).map(function (m, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(m.nama_rombel) + '</td><td>' + esc(m.nama) + '</td><td>' + esc(m.nisn) + '</td></tr>'; }).join('') + '</tbody></table>' +
          '<p style="font-size:9pt;margin-top:10px">Dicetak ' + esc(PK.tgl(PK.sekarang(), { jam: true })) + '. Data akses diperbarui berkala (±10 menit).</p></div>';
      }
      P.cetak(html, 'Laporan ' + l + ' — ' + s.sekolah.nama);
    });
  };
  A['lap-xlsx'] = function (el) {
    var l = el.dataset.l, s = S(), per = perRombel(), ta = s.periode.tahun_ajaran.replace('/', '-');
    if (l === 'A') P.eksporXlsx('rekap-kelulusan-' + ta + '.xlsx', [{ nama: 'Rekap', kolom: ['Rombel', 'Jumlah', 'Lulus', 'Tidak Lulus', 'Ditunda'].map(function (j) { return { judul: j, lebar: 14 }; }), baris: Object.keys(per).map(function (k) { var h = hitung(per[k]); return [k, h.total, h.LULUS, h.TIDAK_LULUS, h.DITUNDA]; }) }]);
    if (l === 'B') P.eksporXlsx('daftar-kelulusan-' + ta + '.xlsx', Object.keys(per).map(function (k) { return { nama: k.replace(/[\\\/?*\[\]:]/g, '-'), kolom: [{ judul: 'No', lebar: 5 }, { judul: 'NISN', lebar: 14 }, { judul: 'Nama', lebar: 32 }, { judul: 'L/P', lebar: 5 }, { judul: 'Status', lebar: 14 }, { judul: 'Nomor SKL', lebar: 26 }], baris: per[k].map(function (m, i) { return [i + 1, m.nisn, m.nama, m.jk, LBL[m.status_kelulusan || ''], m.nomor_skl || '']; }) }; }));
    if (l === 'D') P.eksporXlsx('laporan-akses-' + ta + '.xlsx', [{ nama: 'Akses', kolom: [{ judul: 'Rombel', lebar: 10 }, { judul: 'NISN', lebar: 14 }, { judul: 'Nama', lebar: 30 }, { judul: 'Cek pertama', lebar: 22 }, { judul: 'Jumlah cek', lebar: 11 }, { judul: 'Unduh pertama', lebar: 22 }], baris: s.murid.slice().sort(urutMurid).map(function (m) { return [m.nama_rombel, m.nisn, m.nama, m.dicek_pertama ? PK.tgl(m.dicek_pertama, { jam: true, pendek: true }) : '', Number(m.jumlah_cek || 0), m.diunduh_pertama ? PK.tgl(m.diunduh_pertama, { jam: true, pendek: true }) : '']; }) }]);
  };

  /* =================================================================== PENGGUNA */
  H.pengguna = {
    judul: 'Pengguna & Wali', sub: 'Akun staf dan penugasan wali kelas',
    render: function (el) {
      var s = S(), aku = s.user.id_user, wk = s.pengguna.filter(function (u) { return u.peran === 'WALI_KELAS' && u.aktif; });
      el.innerHTML = '<div class="kepala-isi"><div><h2>Pengguna</h2><p>Sandi disimpan sebagai hash di Script Properties. Sandi sementara hanya ditampilkan sekali.</p></div><div class="aksi"><button class="tombol" data-aksi="tambah-pengguna">' + ik('user-plus') + 'Tambah pengguna</button></div></div>' +
        '<div class="kartu" style="margin-bottom:18px"><div class="tabel-wadah"><table class="tabel"><thead><tr><th>Nama</th><th>Nama pengguna</th><th>Peran</th><th>Status</th><th>Masuk terakhir</th><th class="kanan">Aksi</th></tr></thead><tbody>' +
        s.pengguna.slice().sort(function (a, b) { return String(a.peran).localeCompare(b.peran) || String(a.nama).localeCompare(b.nama); }).map(function (u) {
          var pitaPeran = { SUPER_ADMIN: 'draf', ADMIN_SEKOLAH: 'info', OPERATOR: 'netral', KEPALA_SEKOLAH: 'emas', WALI_KELAS: 'ok' }[u.peran] || 'netral';
          return '<tr><td class="nama">' + esc(u.nama) + (u.id_user === aku ? ' <span class="pita info">Anda</span>' : '') + '<div class="baris-kecil">' + esc(u.email || '') + '</div></td><td class="mono">' + esc(u.username) + '</td><td><span class="pita ' + pitaPeran + '">' + esc(u.label_peran || u.peran) + '</span></td>' +
            '<td>' + (u.aktif ? (u.wajib_ganti_sandi ? '<span class="pita warn">Belum ganti sandi</span>' : '<span class="pita ok titik">Aktif</span>') : '<span class="pita netral">Nonaktif</span>') + '</td><td class="kecil">' + esc(u.login_terakhir ? PK.relatif(u.login_terakhir) : '—') + '</td>' +
            '<td class="kanan"><div class="baris" style="justify-content:flex-end"><button class="tombol mini sekunder" data-aksi="ubah-pengguna" data-id="' + esc(u.id_user) + '">' + ik('pencil', 'k') + 'Ubah</button>' +
            (u.id_user !== aku ? '<button class="tombol mini hantu" data-aksi="reset-sandi" data-id="' + esc(u.id_user) + '">' + ik('key-round', 'k') + 'Reset sandi</button><button class="tombol mini hantu" data-aksi="akhiri-sesi" data-id="' + esc(u.id_user) + '" title="Keluarkan dari semua perangkat">' + ik('log-out', 'k') + '</button>' : '') + '</div></td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        (s.data_tersedia && s.rombel.length && P.peran() === 'AS' ? '<div class="kartu"><div class="kartu-kepala"><h3>Penugasan wali kelas</h3><span class="redup kecil">Wali kelas hanya melihat & memvalidasi rombelnya</span></div><div class="tabel-wadah"><table class="tabel"><thead><tr><th>Rombel</th><th>Wali kelas</th></tr></thead><tbody>' +
          s.rombel.map(function (r) { return '<tr><td class="nama">' + esc(r.nama_rombel) + '</td><td><select class="masukan kecil" style="max-width:320px" data-ubah="atur-wali" data-rombel="' + esc(r.id_rombel) + '"><option value="">— belum ditetapkan —</option>' + wk.map(function (u) { return '<option value="' + esc(u.id_user) + '"' + (u.id_user === r.id_wali ? ' selected' : '') + '>' + esc(u.nama) + '</option>'; }).join('') + '</select></td></tr>'; }).join('') +
          '</tbody></table></div>' + (!wk.length ? '<div class="kartu-isi"><div class="catatan info">' + ik('info') + '<div>Tambahkan akun berperan Wali Kelas terlebih dahulu.</div></div></div>' : '') + '</div>' : '');
    }
  };
  function formPengguna(u) {
    var sa = P.peran() === 'SA';
    var peran = [['ADMIN_SEKOLAH', 'Admin Sekolah'], ['OPERATOR', 'Operator'], ['KEPALA_SEKOLAH', 'Kepala Sekolah'], ['WALI_KELAS', 'Wali Kelas']].concat(sa ? [['SUPER_ADMIN', 'Super Admin']] : []);
    var aku = u && u.id_user === S().user.id_user;
    PK.modal({
      judul: u ? 'Ubah pengguna' : 'Tambah pengguna',
      isi: '<div class="tumpuk"><div class="medan"><label for="p-nama">Nama lengkap</label><input class="masukan" id="p-nama" value="' + esc(u ? u.nama : '') + '" maxlength="120"></div>' +
        '<div class="grid-2"><div class="medan"><label for="p-user">Nama pengguna</label><input class="masukan mono" id="p-user" value="' + esc(u ? u.username : '') + '" maxlength="30" autocapitalize="none" spellcheck="false"><div class="bantu">huruf kecil, angka, titik, - atau _</div></div>' +
        '<div class="medan"><label for="p-peran">Peran</label><select class="masukan" id="p-peran"' + (aku ? ' disabled' : '') + '>' + peran.map(function (p) { return '<option value="' + p[0] + '"' + (u && u.peran === p[0] ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="medan"><label for="p-email">Email (untuk pemberitahuan, opsional)</label><input class="masukan" type="email" id="p-email" value="' + esc(u ? u.email : '') + '"></div>' +
        (u && !aku ? '<label class="cek"><input type="checkbox" id="p-aktif"' + (u.aktif ? ' checked' : '') + '> Akun aktif</label>' : '') + '</div>',
      tombol: [{ teks: 'Batal', kelas: 'sekunder' }, { teks: u ? 'Simpan' : 'Buat akun', aksi: function (m, b) {
        var data = { id_user: u ? u.id_user : undefined, nama: $('#p-nama', m.el).value.trim(), username: $('#p-user', m.el).value.trim().toLowerCase(), peran: $('#p-peran', m.el).value, email: $('#p-email', m.el).value.trim() };
        if ($('#p-aktif', m.el)) data.aktif = $('#p-aktif', m.el).checked;
        if (!data.nama || !data.username) { PK.toast('Nama dan nama pengguna wajib diisi.', 'warn'); return; }
        b.disabled = true;
        P.tulis('pengguna.simpan', { pengguna: data }).then(function (d) {
          P.S.pengguna = d.pengguna; m.tutup(); P.render();
          if (d.sandi_sementara) tampilSandi(data.username, d.sandi_sementara, true);
          else PK.toast('Data pengguna disimpan.', 'ok');
        }).catch(function () { b.disabled = false; });
      } }]
    });
  }
  function tampilSandi(user, sandi, baru) {
    PK.modal({ judul: baru ? 'Akun dibuat' : 'Sandi direset', esc: false, isi: '<p>Berikan kredensial berikut kepada pemilik akun secara langsung. Sandi <b>hanya ditampilkan sekali</b> dan wajib diganti saat masuk pertama.</p>' +
      '<div class="kartu pad" style="margin-top:14px;background:var(--permukaan-2)"><dl class="daftar-def"><dt>Nama pengguna</dt><dd class="mono">' + esc(user) + '</dd><dt>Sandi sementara</dt><dd class="mono" style="font-size:18px">' + esc(sandi) + '</dd></dl></div>',
      tombol: [{ teks: 'Salin', kelas: 'sekunder', ikon: 'copy', aksi: function () { PK.salin('Nama pengguna: ' + user + '\nSandi sementara: ' + sandi).then(function () { PK.toast('Disalin.', 'ok'); }); } }, { teks: 'Saya sudah mencatatnya' }] });
  }
  A['tambah-pengguna'] = function () { formPengguna(null); };
  A['ubah-pengguna'] = function (el) { formPengguna(S().pengguna.filter(function (u) { return u.id_user === el.dataset.id; })[0]); };
  A['reset-sandi'] = function (el) {
    var u = S().pengguna.filter(function (x) { return x.id_user === el.dataset.id; })[0];
    PK.konfirmasi({ judul: 'Reset sandi ' + u.nama + '?', pesan: 'Sandi lama tidak berlaku dan semua sesi pengguna ini diakhiri.', ya: 'Reset sandi', bahaya: true }).then(function (y) {
      if (y) P.tulis('pengguna.resetSandi', { id_user: u.id_user }).then(function (d) { u.wajib_ganti_sandi = true; P.render(); tampilSandi(u.username, d.sandi_sementara, false); });
    });
  };
  A['akhiri-sesi'] = function (el) {
    var u = S().pengguna.filter(function (x) { return x.id_user === el.dataset.id; })[0];
    PK.konfirmasi({ judul: 'Akhiri semua sesi ' + u.nama + '?', pesan: 'Pengguna akan keluar dari semua perangkat dan perlu masuk kembali.', ya: 'Akhiri sesi' }).then(function (y) {
      if (y) P.tulis('pengguna.akhiriSesi', { id_user: u.id_user }).then(function () { PK.toast('Sesi diakhiri.', 'ok'); });
    });
  };
  U['atur-wali'] = function (el) {
    var r = S()._rombel[el.dataset.rombel], lama = r.id_wali; r.id_wali = el.value;
    P.tulis('rombel.simpan', { rombel: { id_rombel: r.id_rombel, id_wali: el.value } }).then(function (d) {
      P.terimaBoot(d);
      PK.toast('Wali kelas ' + r.nama_rombel + ' diperbarui.', 'ok');
    }).catch(function () { r.id_wali = lama; el.value = lama || ''; });
  };

  /* =================================================================== AUDIT */
  var fAud = { q: '', aksi: '', halaman: 1 };
  var LABEL_PERAN = { SUPER_ADMIN: 'Super Admin', ADMIN_SEKOLAH: 'Admin Sekolah', OPERATOR: 'Operator', KEPALA_SEKOLAH: 'Kepala Sekolah', WALI_KELAS: 'Wali Kelas', '-': 'Publik' };
  H.audit = {
    judul: 'Log Audit', sub: 'Jejak seluruh perubahan',
    render: function (el) {
      el.innerHTML = '<div class="kartu"><div class="alat"><div class="cari">' + ik('search') + '<input class="masukan kecil" type="search" placeholder="Cari aksi, pengguna, catatan…" data-ubah="f-aud" data-f="q" value="' + esc(fAud.q) + '"></div>' +
        '<input class="masukan kecil" type="date" data-ubah="f-aud" data-f="dari" aria-label="Dari tanggal" style="width:auto"><input class="masukan kecil" type="date" data-ubah="f-aud" data-f="sampai" aria-label="Sampai tanggal" style="width:auto"></div>' +
        '<div class="tabel-wadah"><table class="tabel"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Entitas</th><th>Catatan</th></tr></thead><tbody id="tb-aud"><tr><td colspan="5"><div class="kerangka"></div></td></tr></tbody></table></div><div class="halaman-nav" id="nav-aud"></div></div>';
      muatAudit();
    }
  };
  var audTunda = PK.debounce(function () { fAud.halaman = 1; muatAudit(); }, 300);
  U['f-aud'] = function (el) { fAud[el.dataset.f] = el.value; audTunda(); };
  function muatAudit() {
    PK.api('audit.list', { q: fAud.q, dari: fAud.dari, sampai: fAud.sampai, halaman: fAud.halaman }).then(function (d) {
      var tb = $('#tb-aud'); if (!tb) return;
      tb.innerHTML = d.log.length ? d.log.map(function (a) {
        return '<tr><td class="kecil" style="white-space:nowrap">' + esc(PK.tgl(a.waktu, { jam: true, pendek: true })) + '</td><td>' + esc(a.nama) + '<div class="baris-kecil">' + esc(LABEL_PERAN[a.peran] || a.peran || '') + '</div></td><td><span class="pita netral mono">' + esc(a.aksi) + '</span></td><td class="kecil">' + esc(a.entitas) + (a.id_entitas ? '<div class="baris-kecil mono">' + esc(String(a.id_entitas).slice(0, 40)) + '</div>' : '') + '</td><td class="kecil">' + esc(a.catatan || '') + '</td></tr>';
      }).join('') : '<tr><td colspan="5">' + P.kosong('history', 'Tidak ada catatan') + '</td></tr>';
      var jml = Math.max(1, Math.ceil(d.total / 100));
      $('#nav-aud').innerHTML = '<span>' + PK.angka(d.total) + ' catatan</span><div class="baris"><button class="tombol mini sekunder" data-aksi="aud-hal" data-ke="' + (d.halaman - 1) + '"' + (d.halaman <= 1 ? ' disabled' : '') + '>' + ik('chevron-left', 'k') + '</button><span style="padding:0 8px">Hal. ' + d.halaman + ' / ' + jml + '</span><button class="tombol mini sekunder" data-aksi="aud-hal" data-ke="' + (d.halaman + 1) + '"' + (d.halaman >= jml ? ' disabled' : '') + '>' + ik('chevron-right', 'k') + '</button></div>';
    }).catch(function (e) { var tb = $('#tb-aud'); if (tb) tb.innerHTML = '<tr><td colspan="5"><div class="catatan galat">' + esc(e.message) + '</div></td></tr>'; });
  }
  A['aud-hal'] = function (el) { fAud.halaman = Number(el.dataset.ke); muatAudit(); };

  /* =================================================================== PENGATURAN */
  var tabAtur = 'sekolah';
  H.pengaturan = {
    judul: 'Pengaturan', sub: 'Identitas, portal, mapel, periode',
    render: function (el) {
      var tabs = [['sekolah', 'Identitas Sekolah'], ['portal', 'Portal & Keamanan'], ['mapel', 'Mata Pelajaran'], ['periode', 'Periode']].concat(P.peran() === 'AS' ? [['dukungan', 'Akses Dukungan']] : []);
      el.innerHTML = '<div class="tab" role="tablist">' + tabs.map(function (t) { return '<button role="tab" aria-selected="' + (tabAtur === t[0]) + '" data-aksi="tab-atur" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><div id="isi-atur"></div>';
      ({ sekolah: aturSekolah, portal: aturPortal, mapel: aturMapel, periode: aturPeriode, dukungan: aturDukungan })[tabAtur]($('#isi-atur'));
    }
  };
  A['tab-atur'] = function (el) { tabAtur = el.dataset.tab; P.render(); };
  var medan = function (k, label, nilai, ext, bantu, attr) { return '<div class="medan"><label for="a-' + k + '">' + label + '</label><input class="masukan" id="a-' + k + '" data-' + (attr || 'a') + '="' + k + '" value="' + esc(nilai == null ? '' : nilai) + '"' + (ext || '') + '>' + (bantu ? '<div class="bantu">' + bantu + '</div>' : '') + '</div>'; };
  var medanP = function (k, label, nilai, ext, bantu) { return medan(k, label, nilai, ext, bantu, 'p'); };
  function aturSekolah(w) {
    var s = S().sekolah;
    w.innerHTML = '<div class="dua-kolom"><div class="kartu pad tumpuk"><h3>Identitas</h3>' + medan('nama', 'Nama sekolah', s.nama) +
      '<div class="grid-3">' + medan('npsn', 'NPSN', s.npsn) + '<div class="medan"><label for="a-jenjang">Jenjang</label><select class="masukan" id="a-jenjang" data-a="jenjang">' + ['SD', 'MI', 'SMP', 'MTS', 'SMA', 'MA', 'SMK', 'SLB'].map(function (j) { return '<option' + (String(s.jenjang).toUpperCase() === j ? ' selected' : '') + '>' + j + '</option>'; }).join('') + '</select></div>' + medan('kode_sekolah', 'Kode sekolah', s.kode_sekolah, '', 'Dipakai di nomor SKL') + '</div>' +
      medan('alamat', 'Alamat', s.alamat) + '<div class="grid-2">' + medan('desa', 'Desa/Kelurahan', s.desa) + medan('kecamatan', 'Kecamatan', s.kecamatan) + '</div><div class="grid-3">' + medan('kabupaten', 'Kabupaten/Kota', s.kabupaten) + medan('provinsi', 'Provinsi', s.provinsi) + medan('kode_pos', 'Kode pos', s.kode_pos) + '</div>' +
      '<div class="grid-3">' + medan('telepon', 'Telepon', s.telepon) + medan('email', 'Email', s.email) + medan('situs', 'Situs web', s.situs) + '</div>' +
      '<h3 style="margin-top:6px">Kop surat & Kepala Sekolah</h3>' + medan('instansi_induk', 'Kop baris 1 (instansi induk)', s.instansi_induk, ' placeholder="PEMERINTAH KABUPATEN …"') + medan('kop_baris_1', 'Kop baris 2', s.kop_baris_1, ' placeholder="DINAS PENDIDIKAN …"') +
      '<div class="grid-2">' + medan('kepsek_nama', 'Nama Kepala Sekolah', s.kepsek_nama) + medan('kepsek_nip', 'NIP Kepala Sekolah', s.kepsek_nip) + '</div>' +
      '<div class="medan"><label for="a-zona_waktu">Zona waktu</label><select class="masukan" id="a-zona_waktu" data-a="zona_waktu">' + [['Asia/Jakarta', 'WIB'], ['Asia/Makassar', 'WITA'], ['Asia/Jayapura', 'WIT']].map(function (z) { return '<option value="' + z[0] + '"' + (s.zona_waktu === z[0] ? ' selected' : '') + '>' + z[1] + ' (' + z[0] + ')</option>'; }).join('') + '</select></div>' +
      '<div class="baris" style="justify-content:flex-end"><button class="tombol" data-aksi="simpan-sekolah">' + ik('check') + 'Simpan identitas</button></div></div>' +
      '<div class="tumpuk"><div class="kartu pad"><h3>Logo sekolah</h3><div class="baris" style="margin:14px 0"><span class="logo-kotak" style="width:72px;height:72px;border-radius:16px" id="pratinjau-logo">' + PK.LOGO_BAWAAN + '</span><div class="redup kecil">PNG/JPG persegi, maks. ±150 KB. Dipakai di portal, kartu, laporan, dan SKL.</div></div>' +
      '<input type="file" accept="image/png,image/jpeg" id="berkas-logo" data-ubah="logo" class="masukan kecil"></div>' +
      '<div class="kartu pad"><h3>Warna aksen</h3><p class="redup kecil" style="margin:6px 0 12px">Dipakai untuk tombol & tautan. Harus cukup gelap (kontras ≥ 4,5:1 terhadap putih).</p><div class="baris"><input type="color" id="a-warna_aksen" data-a="warna_aksen" data-ubah="warna" value="' + esc(s.warna_aksen || '#2878B8') + '" style="width:56px;height:44px;border:0;background:none;padding:0"><span class="mono" id="hex-warna">' + esc(s.warna_aksen || '#2878B8') + '</span><span id="kontras-warna" class="kecil"></span></div>' +
      '<div class="baris" style="margin-top:12px"><button class="tombol kecil" style="pointer-events:none">Contoh tombol</button><a class="kecil">Contoh tautan</a></div></div></div></div>';
    P.logoSrc().then(function (src) { if (src && $('#pratinjau-logo')) $('#pratinjau-logo').innerHTML = PK.htmlLogo(src); });
    U.warna($('#a-warna_aksen'));
  }
  function kontras(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 0;
    var v = [0, 2, 4].map(function (i) { var c = parseInt(m[1].substr(i, 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
    return 1.05 / (0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] + 0.05);
  }
  U.warna = function (el) { var k = kontras(el.value); $('#hex-warna').textContent = el.value.toUpperCase(); $('#kontras-warna').innerHTML = k >= 4.5 ? '<span class="pita ok">Kontras ' + k.toFixed(1) + ':1</span>' : '<span class="pita galat">Kontras ' + k.toFixed(1) + ':1 — terlalu terang</span>'; if (k >= 4.5) PK.terapkanAksen(el.value); };
  A['simpan-sekolah'] = function (b) {
    var x = {}; $$('#isi-atur [data-a]').forEach(function (i) { x[i.dataset.a] = i.value.trim(); });
    if (kontras(x.warna_aksen) < 4.5) { PK.toast('Pilih warna aksen yang lebih gelap.', 'warn'); return; }
    b.disabled = true;
    P.tulis('pengaturan.simpan', { sekolah: x }).then(function (d) { P.S.sekolah = d.sekolah; PK.tz = d.sekolah.zona_waktu || PK.tz; P.renderSisi(); PK.toast('Identitas sekolah disimpan.', 'ok'); }).finally(function () { b.disabled = false; });
  };
  U.logo = function (el) {
    var f = el.files[0]; if (!f) return;
    if (f.size > 150 * 1024) { PK.toast('Ukuran logo maksimal 150 KB. Kecilkan dulu gambarnya.', 'warn'); el.value = ''; return; }
    var r = new FileReader();
    r.onload = function () {
      var b64 = String(r.result).split(',')[1];
      P.tulis('pengaturan.logo', { b64: b64, mime: f.type }).then(function (d) {
        P.S.platform.logo_versi = d.logo_versi; PK.simpan('logo', { v: d.logo_versi, src: r.result }, true);
        $('#pratinjau-logo').innerHTML = PK.htmlLogo(r.result); P.renderSisi(); PK.toast('Logo diperbarui.', 'ok');
      });
    };
    r.readAsDataURL(f);
  };
  function aturPortal(w) {
    var pf = S().platform, sak = function (k, label, bantu) { return '<div class="baris antara" style="padding:10px 0;border-bottom:1px solid var(--garis-lembut)"><div><b style="color:var(--navy)">' + label + '</b><div class="redup kecil">' + bantu + '</div></div><label class="sakelar"><input type="checkbox" data-p="' + k + '"' + (pf[k] ? ' checked' : '') + '><span></span></label></div>'; };
    w.innerHTML = '<div class="dua-kolom"><div class="kartu pad tumpuk"><h3>Portal publik</h3>' + medanP('url_portal', 'Alamat portal (GitHub Pages)', pf.url_portal, ' placeholder="https://akun.github.io/portal-kelulusan/"', 'Dipakai pada QR SKL dan kartu akses. Wajib https.') +
      '<div class="grid-2">' + medanP('sebutan_murid', 'Sebutan peserta didik', pf.sebutan_murid, '') + medanP('kelas_akhir', 'Kelas akhir', pf.kelas_akhir, '') + '</div>' +
      medanP('pola_nomor_skl', 'Pola nomor SKL', pf.pola_nomor_skl, '', 'Penanda: {urut} {kode_sekolah} {npsn} {tahun}') +
      sak('skl_nilai', 'Tampilkan daftar nilai di SKL', 'Bila nonaktif, SKL hanya memuat status kelulusan.') + sak('wali_lihat_hasil', 'Wali kelas boleh melihat status sebelum rilis', 'Bawaan: tidak (status rahasia sampai pengumuman).') + sak('rilis_bertahap', 'Rilis bertahap per rombel', 'Atur jam per rombel di menu Jadwal untuk membagi beban server.') +
      '</div><div class="kartu pad tumpuk"><h3>Keamanan cek hasil</h3><div class="grid-2">' + medanP('batas_percobaan', 'Batas percobaan gagal', pf.batas_percobaan, ' type="number" min="3" max="10"') + medanP('durasi_kunci_menit', 'Lama kunci (menit)', pf.durasi_kunci_menit, ' type="number" min="5" max="120"') + '</div>' +
      '<div class="catatan info">' + ik('shield-check') + '<div>Percobaan gagal dihitung per NISN terdaftar. Pesan gagal dibuat seragam agar tidak membocorkan NISN mana yang terdaftar.</div></div>' +
      '<div class="baris" style="justify-content:flex-end;margin-top:8px"><button class="tombol" data-aksi="simpan-portal">' + ik('check') + 'Simpan pengaturan</button></div></div></div>';
  }
  A['simpan-portal'] = function (b) {
    var x = {}; $$('#isi-atur [data-p]').forEach(function (i) { x[i.dataset.p] = i.type === 'checkbox' ? i.checked : i.value.trim(); });
    b.disabled = true;
    P.tulis('pengaturan.simpan', { platform: x }).then(function () { return P.muatBoot(true); }).then(function () { PK.toast('Pengaturan portal disimpan.', 'ok'); }).catch(function () {}).finally(function () { b.disabled = false; });
  };
  function aturMapel(w) {
    var m = S().mapel;
    w.innerHTML = '<div class="kartu"><div class="kartu-kepala"><div><h3>Mata pelajaran</h3><p class="redup kecil">Urutan dipakai di SKL & templat nilai. Mapel nonaktif tidak tampil di SKL.</p></div><button class="tombol kecil sekunder" data-aksi="tambah-mapel">' + ik('plus', 'k') + 'Tambah</button></div>' +
      '<div class="tabel-wadah"><table class="tabel"><thead><tr><th style="width:80px">Urutan</th><th>Nama mata pelajaran</th><th style="width:180px">Kelompok</th><th style="width:90px" class="tengah">Aktif</th></tr></thead><tbody id="tb-mapel">' +
      m.map(barisMapel).join('') + '</tbody></table></div><div class="baris" style="justify-content:flex-end;padding:14px 16px"><button class="tombol" data-aksi="simpan-mapel">' + ik('check') + 'Simpan mata pelajaran</button></div></div>';
  }
  function barisMapel(x) { return '<tr data-mapel="' + esc(x.id_mapel || '') + '"><td><input class="input-tabel" style="min-width:60px" type="number" data-m="urutan" value="' + esc(x.urutan) + '"></td><td><input class="input-tabel" data-m="nama" value="' + esc(x.nama) + '"></td><td><input class="input-tabel" style="min-width:120px" data-m="kelompok" value="' + esc(x.kelompok || '') + '"></td><td class="tengah"><input type="checkbox" data-m="aktif"' + (x.aktif ? ' checked' : '') + ' style="width:18px;height:18px"></td></tr>'; }
  A['tambah-mapel'] = function () { $('#tb-mapel').insertAdjacentHTML('beforeend', barisMapel({ urutan: S().mapel.length + 1, nama: '', kelompok: 'Umum', aktif: true })); $('#tb-mapel tr:last-child [data-m="nama"]').focus(); };
  A['simpan-mapel'] = function (b) {
    var list = $$('#tb-mapel tr').map(function (tr) { var o = { id_mapel: tr.dataset.mapel || undefined }; $$('[data-m]', tr).forEach(function (i) { o[i.dataset.m] = i.type === 'checkbox' ? i.checked : i.value.trim(); }); o.urutan = Number(o.urutan) || 0; return o; }).filter(function (x) { return x.nama; });
    b.disabled = true;
    P.tulis('mapel.simpan', { mapel: list }).then(function (d) { P.S.mapel = d.mapel; P.render(); PK.toast('Mata pelajaran disimpan.', 'ok'); }).finally(function () { b.disabled = false; });
  };
  function aturPeriode(w) {
    var s = S();
    w.innerHTML = '<div class="kartu"><div class="kartu-kepala"><h3>Periode kelulusan</h3>' + (P.peran() === 'AS' ? '<button class="tombol kecil" data-aksi="buat-periode">' + ik('plus', 'k') + 'Periode baru</button>' : '') + '</div><div class="tabel-wadah"><table class="tabel"><thead><tr><th>Tahun ajaran</th><th>Judul</th><th>Status</th><th class="kanan">Aksi</th></tr></thead><tbody>' +
      s.semua_periode.slice().reverse().map(function (p) { var aktif = s.periode && p.id_periode === s.periode.id_periode; return '<tr><td class="nama">' + esc(p.tahun_ajaran) + (aktif ? ' <span class="pita info">Aktif</span>' : '') + '</td><td>' + esc(p.judul) + '</td><td>' + P.pita.periode(p.status) + '</td><td class="kanan">' + (!aktif && P.peran() === 'AS' ? '<button class="tombol mini sekunder" data-aksi="aktifkan-periode" data-id="' + esc(p.id_periode) + '">Jadikan aktif</button>' : '') + '</td></tr>'; }).join('') +
      '</tbody></table></div></div><div class="catatan info" style="margin-top:14px">' + ik('info') + '<div>Periode aktif adalah periode yang ditampilkan di portal publik. Data periode lama tetap tersimpan untuk verifikasi SKL.</div></div>';
  }
  A['buat-periode'] = function () {
    var y = new Date().getFullYear(), saran = (new Date().getMonth() >= 6 ? y : y - 1) + '/' + (new Date().getMonth() >= 6 ? y + 1 : y);
    PK.konfirmasi({ judul: 'Periode baru', pesan: 'Masukkan tahun ajaran, mis. ' + saran + '.', ya: 'Buat', input: { label: 'Tahun ajaran', min: 9 } }).then(function (ta) {
      if (!ta) return;
      P.tulis('periode.buat', { tahun_ajaran: ta.trim() }).then(function () { PK.toast('Periode ' + ta + ' dibuat. Aktifkan bila siap dipakai.', 'ok'); return P.muatBoot(true); });
    });
  };
  A['aktifkan-periode'] = function (el) {
    PK.konfirmasi({ judul: 'Aktifkan periode ini?', pesan: 'Portal publik dan panel akan memakai periode ini.', ya: 'Aktifkan' }).then(function (y) {
      if (y) P.tulis('periode.aktifkan', { id_periode: el.dataset.id }).then(function () { P._periodeLihat = null; return P.muatBoot(true); }).then(function () { PK.toast('Periode aktif diganti.', 'ok'); });
    });
  };
  function aturDukungan(w) {
    var pf = S().platform, aktif = PK.ms(pf.akses_dukungan_sampai) > PK.sekarang();
    w.innerHTML = '<div class="kartu pad" style="max-width:640px"><h3>Akses Dukungan Super Admin</h3><p class="redup" style="margin:8px 0 14px">Izinkan Super Admin (mis. pengembang/pendamping) melihat data ' + istilah() + ' untuk membantu memecahkan masalah. Akses berakhir otomatis.</p>' +
      (aktif ? '<div class="catatan ok" style="margin-bottom:14px">' + ik('lock-open') + '<div>Aktif hingga ' + esc(PK.tgl(pf.akses_dukungan_sampai, { jam: true })) + '</div></div><button class="tombol bahaya" data-aksi="dukungan" data-jam="0">Tutup akses sekarang</button>'
        : '<div class="baris wrap"><button class="tombol sekunder" data-aksi="dukungan" data-jam="2">Buka 2 jam</button><button class="tombol sekunder" data-aksi="dukungan" data-jam="24">Buka 24 jam</button></div>') + '</div>';
  }
  A.dukungan = function (el) {
    var jam = Number(el.dataset.jam);
    P.tulis('dukungan.atur', { aktif: jam > 0, jam: jam }).then(function (d) { P.S.platform.akses_dukungan_sampai = d.akses_dukungan_sampai; P.render(); PK.toast(jam ? 'Akses dukungan dibuka ' + jam + ' jam.' : 'Akses dukungan ditutup.', 'ok'); });
  };

  /* =================================================================== BACKUP */
  H.backup = {
    judul: 'Backup', sub: 'Salinan spreadsheet di Google Drive',
    render: function (el) {
      el.innerHTML = '<div class="kepala-isi"><div><h2>Backup & Pemulihan</h2><p>Backup harian otomatis pukul 01.00 (disimpan 14 hari) dan backup sebelum pengajuan, persetujuan, rilis, serta pemulihan.</p></div><div class="aksi"><button class="tombol" data-aksi="backup-sekarang">' + ik('database-backup') + 'Backup sekarang</button></div></div>' +
        '<div class="kartu"><div class="tabel-wadah"><table class="tabel"><thead><tr><th>Nama berkas</th><th>Jenis</th><th>Dibuat</th><th class="kanan">Aksi</th></tr></thead><tbody id="tb-bk"><tr><td colspan="4"><div class="kerangka"></div></td></tr></tbody></table></div></div>' +
        '<div class="catatan warn" style="margin-top:16px">' + ik('triangle-alert') + '<div>Pemulihan menyalin isi backup ke spreadsheet aktif (kecuali Log Audit). Sebelum memulihkan, sistem otomatis membuat backup "Pra-pemulihan".</div></div>';
      PK.api('backup.list').then(function (d) {
        var tb = $('#tb-bk'); if (!tb) return;
        tb.innerHTML = d.backup.length ? d.backup.map(function (b) { return '<tr><td class="mono kecil">' + esc(b.nama) + '</td><td><span class="pita netral">' + esc(b.jenis) + '</span></td><td>' + esc(PK.tgl(b.dibuat, { jam: true, pendek: true })) + '</td><td class="kanan"><button class="tombol mini hantu" data-aksi="pulihkan" data-id="' + esc(b.id) + '" data-nama="' + esc(b.nama) + '">' + ik('rotate-ccw', 'k') + 'Pulihkan</button></td></tr>'; }).join('') : '<tr><td colspan="4">' + P.kosong('database', 'Belum ada backup') + '</td></tr>';
      }).catch(function (e) { var tb = $('#tb-bk'); if (tb) tb.innerHTML = '<tr><td colspan="4"><div class="catatan galat">' + esc(e.message) + '</div></td></tr>'; });
    }
  };
  A['backup-sekarang'] = function (b) { b.disabled = true; P.tulis('backup.sekarang', {}, { timeout: 120000 }).then(function (d) { PK.toast('Backup dibuat: ' + d.nama, 'ok'); P.render(); }).finally(function () { b.disabled = false; }); };
  A.pulihkan = function (el) {
    var nama = S().sekolah.nama;
    PK.konfirmasi({ judul: 'Pulihkan dari ' + el.dataset.nama + '?', html: 'Data saat ini akan <b>ditimpa</b> isi backup. Ketik nama sekolah persis untuk melanjutkan:<br><b>' + esc(nama) + '</b>', ya: 'Pulihkan', bahaya: true, input: { label: 'Nama sekolah', sama: nama } }).then(function (v) {
      if (!v) return;
      P.tulis('backup.pulihkan', { file_id: el.dataset.id, konfirmasi: v }, { timeout: 300000 }).then(function (d) { PK.toast('Pemulihan selesai. Cadangan sebelumnya: ' + d.cadangan_sebelum, 'ok', 8000); return P.muatBoot(true); });
    });
  };

  P.mulai();
})();
