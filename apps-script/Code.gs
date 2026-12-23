const KOLOM = {
  Barang: ['id', 'nama', 'kode', 'ruang', 'jumlah', 'kondisi', 'dana'],
  Laporan: ['id', 'tanggal', 'pelapor', 'barang', 'ruang', 'tingkat', 'ket', 'status'],
  Pengguna: ['id', 'username', 'peran', 'salt', 'hash']
};

function doGet() {
  return ContentService.createTextOutput('API Sarpras aktif.');
}

// Pintu masuk untuk halaman di GitHub Pages: hanya login dan api yang boleh dipanggil
function doPost(e) {
  let hasil;
  try {
    const p = JSON.parse(e.postData.contents);
    const fn = { login: login, api: api }[p.fn];
    if (fn !== login && fn !== api) throw new Error('Permintaan tidak dikenal.');
    hasil = { data: fn.apply(null, p.args) };
  } catch (err) {
    hasil = { error: err.message };
  }
  return ContentService.createTextOutput(JSON.stringify(hasil)).setMimeType(ContentService.MimeType.JSON);
}

// Jalankan sekali dari editor. Kata sandi admin muncul di Log eksekusi.
function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(KOLOM).forEach(function (n) {
    if (ss.getSheetByName(n)) return;
    const s = ss.insertSheet(n);
    s.getRange(1, 1, s.getMaxRows(), KOLOM[n].length).setNumberFormat('@');
    s.appendRow(KOLOM[n]);
  });
  if (baca_('Pengguna').some(function (u) { return u.peran === 'admin'; })) return;
  const sandi = Utilities.getUuid().slice(0, 13);
  buatAkun_('admin', sandi, 'admin');
  Logger.log('Username: admin | Kata sandi: ' + sandi);
}

function sheet_(n) { return SpreadsheetApp.getActive().getSheetByName(n); }
function baca_(n) {
  return sheet_(n).getDataRange().getDisplayValues().slice(1).map(function (r, i) {
    const o = { baris: i + 2 };
    KOLOM[n].forEach(function (k, j) { o[k] = r[j]; });
    return o;
  });
}
// Mencegah isian dibaca sebagai rumus oleh Sheets
function aman_(v) {
  const s = String(v == null ? '' : v).slice(0, 200);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function tulis_(n, o) {
  const s = sheet_(n);
  const nilai = [KOLOM[n].map(function (k) { return aman_(o[k]); })];
  const lama = baca_(n).filter(function (x) { return x.id === o.id; })[0];
  const baris = lama ? lama.baris : s.getLastRow() + 1;
  s.getRange(baris, 1, 1, nilai[0].length).setNumberFormat('@').setValues(nilai);
}
function hapus_(n, id) {
  const x = baca_(n).filter(function (r) { return r.id === id; })[0];
  if (x) sheet_(n).deleteRow(x.baris);
}
function hash_(sandi, salt) {
  let h = salt + sandi;
  for (let i = 0; i < 500; i++) {
    h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt, Utilities.Charset.UTF_8));
  }
  return h;
}
function buatAkun_(username, sandi, peran, id) {
  if (String(sandi).length < 8) throw new Error('Kata sandi minimal 8 karakter.');
  const salt = Utilities.getUuid();
  tulis_('Pengguna', { id: id || Utilities.getUuid(), username: username, peran: peran, salt: salt, hash: hash_(sandi, salt) });
}

function login(username, sandi) {
  const nama = String(username).trim().toLowerCase();
  const cache = CacheService.getScriptCache();
  const gagal = Number(cache.get('gagal:' + nama) || 0);
  if (gagal >= 5) throw new Error('Terlalu banyak percobaan. Coba lagi 15 menit lagi.');
  const u = baca_('Pengguna').filter(function (x) { return x.username === nama; })[0];
  if (!u || hash_(sandi, u.salt) !== u.hash) {
    cache.put('gagal:' + nama, String(gagal + 1), 900);
    throw new Error('Username atau kata sandi salah.');
  }
  const token = Utilities.getUuid();
  cache.put('sesi:' + token, u.id, 21600); // 6 jam
  return token;
}

function api(token, aksi, d) {
  const cache = CacheService.getScriptCache();
  const uid = cache.get('sesi:' + token);
  const u = uid && baca_('Pengguna').filter(function (x) { return x.id === uid; })[0];
  if (!u) throw new Error('Sesi berakhir. Silakan masuk lagi.');
  const admin = u.peran === 'admin';
  d = d || {};
  const kunci = LockService.getScriptLock();
  kunci.waitLock(10000);
  try {
    if (aksi === 'keluar') { cache.remove('sesi:' + token); return null; }
    if (aksi === 'lapor') {
      tulis_('Laporan', { id: Utilities.getUuid(), tanggal: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd/MM/yyyy'),
        pelapor: u.username, barang: d.barang, ruang: d.ruang, tingkat: d.tingkat, ket: d.ket, status: 'Baru' });
    } else if (aksi === 'sandi') {
      if (hash_(d.lama, u.salt) !== u.hash) throw new Error('Kata sandi lama salah.');
      buatAkun_(u.username, d.baru, u.peran, u.id);
    } else if (aksi !== 'muat') {
      if (!admin) throw new Error('Khusus admin.');
      if (aksi === 'barang') {
        d.id = d.id || Utilities.getUuid();
        tulis_('Barang', d);
      } else if (aksi === 'hapusBarang') {
        hapus_('Barang', d.id);
      } else if (aksi === 'status') {
        const l = baca_('Laporan').filter(function (x) { return x.id === d.id; })[0];
        if (l) { l.status = d.status; tulis_('Laporan', l); }
      } else if (aksi === 'akun') {
        const nama = String(d.username).trim().toLowerCase();
        if (!/^[a-z0-9._]{3,30}$/.test(nama)) throw new Error('Username 3-30 karakter: huruf, angka, titik, garis bawah.');
        if (baca_('Pengguna').some(function (x) { return x.username === nama; })) throw new Error('Username sudah dipakai.');
        buatAkun_(nama, d.sandi, 'guru');
      } else if (aksi === 'hapusAkun') {
        if (d.id === u.id) throw new Error('Tidak bisa menghapus akun sendiri.');
        hapus_('Pengguna', d.id);
      }
    }
    return {
      nama: u.username, admin: admin, barang: baca_('Barang'), laporan: baca_('Laporan'),
      akun: admin ? baca_('Pengguna').map(function (x) { return { id: x.id, username: x.username, peran: x.peran }; }) : []
    };
  } finally {
    kunci.releaseLock();
  }
}
