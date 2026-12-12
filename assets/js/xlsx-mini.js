/*!
 * xlsx-mini — pembaca & penulis XLSX/CSV minimal tanpa pustaka luar.
 * Baca: ZIP + DecompressionStream('deflate-raw') (Chrome 103+, Safari 16.4+, Firefox 113+).
 * Tulis: ZIP tanpa kompresi (STORE) + CRC32; sel teks memakai inlineStr (nol di depan aman).
 */
(function () {
  'use strict';
  var XL = window.XLSXMini = {};
  var td = new TextDecoder('utf-8'), te = new TextEncoder();

  /* ------------------------------------------------------------ ZIP baca */
  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
  function inflate(data) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('Peramban terlalu lama untuk membaca .xlsx. Simpan sebagai .csv atau perbarui peramban.'));
    var ds = new DecompressionStream('deflate-raw');
    var s = new Blob([data]).stream().pipeThrough(ds);
    return new Response(s).arrayBuffer().then(function (ab) { return new Uint8Array(ab); });
  }
  function bukaZip(buf) {
    var b = new Uint8Array(buf), eocd = -1;
    for (var i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(b, i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Berkas bukan .xlsx yang valid.');
    var n = u16(b, eocd + 10), off = u32(b, eocd + 16), ent = {};
    for (var k = 0; k < n; k++) {
      if (u32(b, off) !== 0x02014b50) break;
      var metode = u16(b, off + 10), ukKomp = u32(b, off + 20), pjNama = u16(b, off + 28), pjEkstra = u16(b, off + 30), pjKom = u16(b, off + 32), lokal = u32(b, off + 42);
      var nama = td.decode(b.subarray(off + 46, off + 46 + pjNama));
      ent[nama] = { metode: metode, uk: ukKomp, lokal: lokal };
      off += 46 + pjNama + pjEkstra + pjKom;
    }
    return {
      nama: Object.keys(ent),
      baca: function (nama) {
        var e = ent[nama]; if (!e) return Promise.resolve(null);
        var o = e.lokal, mulai = o + 30 + u16(b, o + 26) + u16(b, o + 28);
        var data = b.subarray(mulai, mulai + e.uk);
        return (e.metode === 0 ? Promise.resolve(data) : inflate(data)).then(function (x) { return td.decode(x); });
      }
    };
  }

  /* ------------------------------------------------------------ XML ringan */
  function unesc(s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, function (m, d) { return String.fromCharCode(+d); }).replace(/&#x([0-9a-f]+);/gi, function (m, h) { return String.fromCharCode(parseInt(h, 16)); }).replace(/&amp;/g, '&'); }
  function teksDalam(xml) { var out = '', re = /<t[^>]*>([\s\S]*?)<\/t>/g, m; while ((m = re.exec(xml))) out += m[1]; return unesc(out); }
  function kolomKeIndeks(ref) { var s = ref.replace(/\d+/g, ''), n = 0; for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64); return n - 1; }

  /** Baca .xlsx → { sheets: [{ nama, baris: [[...]] }] } */
  XL.bacaXlsx = function (buf) {
    var z = bukaZip(buf);
    return Promise.all([z.baca('xl/workbook.xml'), z.baca('xl/_rels/workbook.xml.rels'), z.baca('xl/sharedStrings.xml')]).then(function (r) {
      var wb = r[0] || '', rels = r[1] || '', ss = [];
      if (r[2]) { var re = /<si>([\s\S]*?)<\/si>/g, m; while ((m = re.exec(r[2]))) ss.push(teksDalam(m[1])); }
      var target = {}; (rels.match(/<Relationship [^>]+>/g) || []).forEach(function (x) { var id = /Id="([^"]+)"/.exec(x), t = /Target="([^"]+)"/.exec(x); if (id && t) target[id[1]] = t[1].replace(/^\/?xl\//, '').replace(/^\//, ''); });
      var sheets = (wb.match(/<sheet [^>]+>/g) || []).map(function (x) {
        var nm = /name="([^"]+)"/.exec(x), rid = /r:id="([^"]+)"/.exec(x);
        return { nama: unesc(nm ? nm[1] : 'Sheet'), path: 'xl/' + (target[rid && rid[1]] || 'worksheets/sheet1.xml') };
      });
      return Promise.all(sheets.map(function (s) { return z.baca(s.path); })).then(function (xs) {
        return { sheets: sheets.map(function (s, i) { return { nama: s.nama, baris: parseSheet(xs[i] || '', ss) }; }) };
      });
    });
  };
  function parseSheet(xml, ss) {
    var rows = [], reR = /<row[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g, m;
    while ((m = reR.exec(xml))) {
      var ri = /r="(\d+)"/.exec(m[0]), idx = ri ? +ri[1] - 1 : rows.length, row = [];
      var reC = /<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, c;
      while ((c = reC.exec(m[1] || ''))) {
        var at = c[1], isi = c[2] || '';
        var ref = /r="([A-Z]+)\d+"/.exec(at), t = /t="([^"]+)"/.exec(at);
        var col = ref ? kolomKeIndeks(ref[1]) : row.length, v = /<v>([\s\S]*?)<\/v>/.exec(isi), val = '';
        var tipe = t ? t[1] : 'n';
        if (tipe === 's') val = v ? ss[+v[1]] || '' : '';
        else if (tipe === 'inlineStr') val = teksDalam(isi);
        else if (tipe === 'str') val = v ? unesc(v[1]) : '';
        else if (tipe === 'b') val = v ? v[1] === '1' : '';
        else val = v ? Number(v[1]) : '';
        row[col] = val;
      }
      for (var k = 0; k < row.length; k++) if (row[k] === undefined) row[k] = '';
      rows[idx] = row;
    }
    for (var j = 0; j < rows.length; j++) if (!rows[j]) rows[j] = [];
    return rows;
  }

  /** CSV (deteksi pemisah , atau ;) */
  XL.bacaCsv = function (teks) {
    teks = teks.replace(/^﻿/, '');
    var baris1 = teks.split(/\r?\n/)[0] || '', pemisah = (baris1.split(';').length > baris1.split(',').length) ? ';' : ',';
    var rows = [], row = [], sel = '', kutip = false;
    for (var i = 0; i < teks.length; i++) {
      var ch = teks[i];
      if (kutip) { if (ch === '"') { if (teks[i + 1] === '"') { sel += '"'; i++; } else kutip = false; } else sel += ch; }
      else if (ch === '"') kutip = true;
      else if (ch === pemisah) { row.push(sel); sel = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && teks[i + 1] === '\n') i++; row.push(sel); rows.push(row); row = []; sel = ''; }
      else sel += ch;
    }
    if (sel !== '' || row.length) { row.push(sel); rows.push(row); }
    return { sheets: [{ nama: 'CSV', baris: rows }] };
  };

  XL.bacaBerkas = function (file) {
    if (file.size > 5 * 1024 * 1024) return Promise.reject(new Error('Ukuran berkas melebihi 5 MB.'));
    if (/\.csv$/i.test(file.name)) return file.text().then(XL.bacaCsv);
    if (/\.xlsx$/i.test(file.name)) return file.arrayBuffer().then(XL.bacaXlsx);
    return Promise.reject(new Error('Format berkas tidak didukung. Gunakan .xlsx atau .csv sesuai templat.'));
  };

  /** Nomor seri tanggal Excel (sistem 1900) → 'yyyy-mm-dd' */
  XL.seriKeTanggal = function (n) {
    if (typeof n !== 'number' || n < 1 || n > 80000) return null;
    var d = new Date(Math.round((n - 25569) * 86400e3));
    return d.toISOString().slice(0, 10);
  };

  /* ------------------------------------------------------------ Tulis XLSX */
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var lokal = [], pusat = [], off = 0;
    var w16 = function (a, v) { a.push(v & 255, (v >>> 8) & 255); }, w32 = function (a, v) { a.push(v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255); };
    files.forEach(function (f) {
      var nama = te.encode(f.nama), data = te.encode(f.isi), crc = crc32(data), h = [];
      w32(h, 0x04034b50); w16(h, 20); w16(h, 0x0800); w16(h, 0); w16(h, 0); w16(h, 0x21); w32(h, crc); w32(h, data.length); w32(h, data.length); w16(h, nama.length); w16(h, 0);
      lokal.push(new Uint8Array(h), nama, data);
      var p = []; w32(p, 0x02014b50); w16(p, 20); w16(p, 20); w16(p, 0x0800); w16(p, 0); w16(p, 0); w16(p, 0x21); w32(p, crc); w32(p, data.length); w32(p, data.length); w16(p, nama.length); w16(p, 0); w16(p, 0); w16(p, 0); w16(p, 0); w32(p, 0); w32(p, off);
      pusat.push(new Uint8Array(p), nama);
      off += h.length + nama.length + data.length;
    });
    var ukPusat = pusat.reduce(function (a, x) { return a + x.length; }, 0), e = [];
    w32(e, 0x06054b50); w16(e, 0); w16(e, 0); w16(e, files.length); w16(e, files.length); w32(e, ukPusat); w32(e, off); w16(e, 0);
    return new Blob(lokal.concat(pusat, [new Uint8Array(e)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function x(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function kol(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }

  /**
   * XL.tulis([{ nama, kolom: [{ judul, lebar }], baris: [[...]] }]) → Blob .xlsx
   * Baris pertama (judul kolom) ditebalkan & dibekukan.
   */
  XL.tulis = function (sheets) {
    var files = [];
    files.push({ nama: '[Content_Types].xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' });
    files.push({ nama: '_rels/.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' });
    files.push({ nama: 'xl/workbook.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      sheets.map(function (s, i) { return '<sheet name="' + x(String(s.nama).slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' });
    files.push({ nama: 'xl/_rels/workbook.xml.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
      '<Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' });
    files.push({ nama: 'xl/styles.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF102A43"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="49" applyNumberFormat="1"/></cellXfs></styleSheet>' });
    sheets.forEach(function (s, i) {
      var kolom = s.kolom || [], baris = [kolom.map(function (k) { return k.judul; })].concat(s.baris || []);
      var cols = kolom.length ? '<cols>' + kolom.map(function (k, j) { return '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + (k.lebar || 16) + '" customWidth="1" style="2"/>'; }).join('') + '</cols>' : '';
      var data = baris.map(function (r, ri) {
        return '<row r="' + (ri + 1) + '">' + r.map(function (v, ci) {
          var ref = kol(ci) + (ri + 1), st = ri === 0 && kolom.length ? ' s="1"' : ' s="2"';
          if (v === null || v === undefined || v === '') return '';
          if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"' + (ri === 0 ? ' s="1"' : '') + '><v>' + v + '</v></c>';
          return '<c r="' + ref + '" t="inlineStr"' + st + '><is><t xml:space="preserve">' + x(v) + '</t></is></c>';
        }).join('') + '</row>';
      }).join('');
      files.push({ nama: 'xl/worksheets/sheet' + (i + 1) + '.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0">' + (kolom.length ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : '') + '</sheetView></sheetViews>' + cols + '<sheetData>' + data + '</sheetData></worksheet>' });
    });
    return zip(files);
  };
})();
