/**
 * RakitenDW.id — Google Apps Script Web App (rakitendw@gmail.com)
 *
 * Fungsi:
 * 1. Menyimpan file ZIP website / revisi user ke folder Google Drive "Web studio".
 * 2. Menambahkan baris baru otomatis setiap pembayaran ke Google Spreadsheet
 *    "Catatan Admin Pembayaran RakitenDW" (bisa diedit langsung oleh Admin).
 * 3. Memperbarui file Excel (.xlsx) "Catatan-Admin-Pembayaran-RakitenDW.xlsx"
 *    di dalam folder "Web studio" agar selalu sinkron & siap diunduh/diedit.
 *
 * Kolom Catatan Admin:
 * [Nama User] [No WA User] [Nama Website] [Nomor Resi Pembayaran] [Paket / Revisi] [Waktu Pembayaran] [File ZIP]
 *
 * Cara Deploy di akun rakitendw@gmail.com:
 * 1. Buka https://script.google.com menggunakan akun rakitendw@gmail.com
 * 2. Tempel seluruh kode ini ke file Code.gs lalu simpan (Ctrl+S).
 * 3. (Opsional) Jika menggunakan GOOGLE_DRIVE_WEBHOOK_SECRET, tambahkan Script Property
 *    bernama WEBHOOK_SECRET dengan nilai yang sama.
 * 4. Klik Deploy > New deployment > Web app:
 *    - Execute as: Me (rakitendw@gmail.com)
 *    - Who has access: Anyone
 * 5. Salin URL /exec hasil deploy ke env GOOGLE_DRIVE_WEBHOOK_URL di Vercel & redeploy.
 */

var DEFAULT_FOLDER_NAME = 'Web studio';
var DEFAULT_SPREADSHEET_NAME = 'Catatan Admin Pembayaran RakitenDW';
var DEFAULT_EXCEL_FILENAME = 'Catatan-Admin-Pembayaran-RakitenDW.xlsx';
var ADMIN_HEADERS = [
  'Nama User',
  'No WA User',
  'Nama Website',
  'Nomor Resi Pembayaran',
  'Paket / Revisi',
  'Waktu Pembayaran',
  'File ZIP',
];

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getOrCreateFolder(folderName) {
  var cleanName = (folderName || DEFAULT_FOLDER_NAME).trim() || DEFAULT_FOLDER_NAME;
  var folders = DriveApp.getFoldersByName(cleanName);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(cleanName);
}

function getOrCreateAdminSpreadsheet(folder, spreadsheetName) {
  var name = (spreadsheetName || DEFAULT_SPREADSHEET_NAME).trim() || DEFAULT_SPREADSHEET_NAME;
  var files = folder.getFilesByName(name);
  var ss = null;

  while (files.hasNext()) {
    var candidate = files.next();
    if (candidate.getMimeType() === MimeType.GOOGLE_SHEETS) {
      ss = SpreadsheetApp.openById(candidate.getId());
      break;
    }
  }

  if (!ss) {
    ss = SpreadsheetApp.create(name);
    var ssFile = DriveApp.getFileById(ss.getId());
    folder.addFile(ssFile);
    try {
      DriveApp.getRootFolder().removeFile(ssFile);
    } catch (e) {
      // Ignore if root removal is restricted
    }
  }

  var sheet = ss.getSheets()[0];
  if (sheet.getName() !== 'Catatan Pembayaran') {
    sheet.setName('Catatan Pembayaran');
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(ADMIN_HEADERS);
    var headerRange = sheet.getRange(1, 1, 1, ADMIN_HEADERS.length);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#0B1220');
    headerRange.setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
  }

  return { ss: ss, sheet: sheet };
}

function exportEditableExcelToFolder(folder, ss, excelFilename) {
  var targetName = (excelFilename || DEFAULT_EXCEL_FILENAME).trim() || DEFAULT_EXCEL_FILENAME;
  var exportUrl =
    'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx';
  var response = UrlFetchApp.fetch(exportUrl, {
    headers: {
      Authorization: 'Bearer ' + ScriptApp.getOAuthToken(),
    },
    muteHttpExceptions: true,
  });

  if (response.getResponseCode() !== 200) {
    throw new Error('Gagal mengekspor file Excel (.xlsx): HTTP ' + response.getResponseCode());
  }

  var xlsxBlob = response
    .getBlob()
    .setName(targetName)
    .setContentType(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );

  // Hapus file .xlsx lama di folder agar selalu ada 1 file Excel terbaru yang terus bertambah
  var existing = folder.getFilesByName(targetName);
  while (existing.hasNext()) {
    existing.next().setTrashed(true);
  }

  var savedExcel = folder.createFile(xlsxBlob);
  return savedExcel;
}

function sanitizeCell(val) {
  if (val === null || val === undefined) return '-';
  var s = String(val).replace(/[\r\n\t]+/g, ' ').trim();
  return s || '-';
}

function doGet() {
  return jsonResponse({
    ok: true,
    service: 'RakitenDW Google Drive & Admin Excel Webhook',
    folderName: DEFAULT_FOLDER_NAME,
    spreadsheetName: DEFAULT_SPREADSHEET_NAME,
    excelFilename: DEFAULT_EXCEL_FILENAME,
  });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);

    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '';
    if (!rawBody) {
      return jsonResponse({ ok: false, error: 'Body permintaan kosong.' });
    }

    var data = JSON.parse(rawBody);

    // Validasi opsional secret jika WEBHOOK_SECRET dipasang di Script Properties
    var expectedSecret =
      PropertiesService.getScriptProperties().getProperty('WEBHOOK_SECRET') || '';
    if (expectedSecret && data.secret !== expectedSecret) {
      return jsonResponse({ ok: false, error: 'Secret webhook tidak sesuai.' });
    }

    if (!data.base64Data || !data.filename) {
      return jsonResponse({ ok: false, error: 'Data base64 ZIP atau nama file tidak ditemukan.' });
    }

    var folderName = data.folderName || DEFAULT_FOLDER_NAME;
    var folder = getOrCreateFolder(folderName);

    // 1. Simpan file ZIP ke folder Web studio
    var bytes = Utilities.base64Decode(data.base64Data);
    var mimeType = data.mimeType || 'application/zip';
    var zipBlob = Utilities.newBlob(bytes, mimeType, data.filename);
    var savedZip = folder.createFile(zipBlob);

    // 2. Tambahkan baris baru ke Google Spreadsheet yang bisa diedit
    var spreadsheetName = data.spreadsheetName || DEFAULT_SPREADSHEET_NAME;
    var excelFilename = data.excelFilename || DEFAULT_EXCEL_FILENAME;
    var sheetBundle = getOrCreateAdminSpreadsheet(folder, spreadsheetName);
    var ss = sheetBundle.ss;
    var sheet = sheetBundle.sheet;

    var log = data.adminLog || {};
    var row = Array.isArray(data.adminLogRow) && data.adminLogRow.length >= 5
      ? [
          sanitizeCell(data.adminLogRow[0]),
          sanitizeCell(data.adminLogRow[1]),
          sanitizeCell(data.adminLogRow[2]),
          sanitizeCell(data.adminLogRow[3]),
          sanitizeCell(data.adminLogRow[4]),
          sanitizeCell(data.adminLogRow[5] || new Date().toLocaleString('id-ID')),
          sanitizeCell(data.adminLogRow[6] || data.filename),
        ]
      : [
          sanitizeCell(log.namaUser),
          sanitizeCell(log.noWaUser),
          sanitizeCell(log.namaWebsite),
          sanitizeCell(log.nomorResiPembayaran),
          sanitizeCell(log.paketAtauRevisi),
          sanitizeCell(log.waktuPembayaran || new Date().toLocaleString('id-ID')),
          sanitizeCell(data.filename),
        ];

    var nextRow = sheet.getLastRow() + 1;
    var targetRange = sheet.getRange(nextRow, 1, 1, ADMIN_HEADERS.length);
    // Paksa format teks (@) agar nomor WA & nomor resi panjang tidak berubah jadi notasi ilmiah
    targetRange.setNumberFormat('@');
    targetRange.setValues([row]);
    SpreadsheetApp.flush();

    // 3. Perbarui file Excel (.xlsx) di folder Web studio agar selalu sinkron & bertambah datanya
    var excelUrl = '';
    try {
      var savedExcel = exportEditableExcelToFolder(folder, ss, excelFilename);
      excelUrl = savedExcel.getUrl();
    } catch (excelErr) {
      // Tetap sukses meski ekspor .xlsx sekunder terkendala; Google Sheet sudah tersimpan
      excelUrl = ss.getUrl();
    }

    return jsonResponse({
      ok: true,
      fileId: savedZip.getId(),
      fileUrl: savedZip.getUrl(),
      filename: savedZip.getName(),
      folderName: folder.getName(),
      spreadsheetUpdated: true,
      spreadsheetUrl: ss.getUrl(),
      excelFilename: excelFilename,
      excelUrl: excelUrl,
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : 'Terjadi kesalahan saat menyimpan ke Google Drive.',
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (e) {
      // Ignore lock release error
    }
  }
}
