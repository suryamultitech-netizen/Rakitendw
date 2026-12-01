/**
 * RakitenDW.id — Google Apps Script Web App (Akun: rakitendw@gmail.com)
 *
 * WAJIB DILAKUKAN 1 KALI DI EDITOR APPS SCRIPT:
 * 1. Pastikan Anda login ke https://script.google.com menggunakan akun rakitendw@gmail.com
 * 2. Tempel seluruh kode ini ke file Code.gs lalu simpan (Ctrl+S).
 * 3. Pilih fungsi "setupAuthorize" pada dropdown toolbar atas, lalu klik "Run" (Jalankan).
 *    - Klik "Review permissions" -> pilih akun rakitendw@gmail.com -> Advanced -> Go to ... -> Allow.
 *    - Langkah ini WAJIB agar izin Drive, Spreadsheet, dan ekspor Excel (.xlsx) aktif.
 * 4. Klik "Deploy" -> "New deployment" (atau "Manage deployments" -> Edit -> "New version"):
 *    - Type: Web app
 *    - Execute as: Me (rakitendw@gmail.com)
 *    - Who has access: Anyone
 * 5. Salin URL yang berakhiran /exec (BUKAN /dev) ke variabel lingkungan:
 *    - Vercel: Settings -> Environment Variables -> GOOGLE_DRIVE_WEBHOOK_URL -> lalu REDEPLOY!
 *    - AI Studio: Settings -> Secrets -> GOOGLE_DRIVE_WEBHOOK_URL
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
  var cleanName = String(folderName || DEFAULT_FOLDER_NAME).trim() || DEFAULT_FOLDER_NAME;
  var folders = DriveApp.getFoldersByName(cleanName);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(cleanName);
}

function getOrCreateAdminSpreadsheet(folder, spreadsheetName) {
  var name = String(spreadsheetName || DEFAULT_SPREADSHEET_NAME).trim() || DEFAULT_SPREADSHEET_NAME;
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
    // Gunakan moveTo (standar resmi Drive modern) agar file langsung masuk ke folder "Web studio"
    ssFile.moveTo(folder);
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
  var targetName =
    String(excelFilename || DEFAULT_EXCEL_FILENAME).trim() || DEFAULT_EXCEL_FILENAME;
  var exportUrl =
    'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx';
  var response = UrlFetchApp.fetch(exportUrl, {
    headers: {
      Authorization: 'Bearer ' + ScriptApp.getOAuthToken(),
    },
    muteHttpExceptions: true,
  });

  if (response.getResponseCode() !== 200) {
    throw new Error('Gagal ekspor .xlsx: HTTP ' + response.getResponseCode());
  }

  var xlsxBlob = response
    .getBlob()
    .setName(targetName)
    .setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  // Hapus versi .xlsx lama agar selalu ada 1 file Excel terbaru dengan data yang terus bertambah
  var existing = folder.getFilesByName(targetName);
  while (existing.hasNext()) {
    existing.next().setTrashed(true);
  }

  return folder.createFile(xlsxBlob);
}

function sanitizeCell(val) {
  if (val === null || val === undefined) return '-';
  var s = String(val).replace(/[\r\n\t]+/g, ' ').trim();
  return s || '-';
}

/**
 * Jalankan fungsi ini 1 kali di editor Apps Script (pilih "setupAuthorize" lalu klik Run)
 * untuk mengaktifkan izin Drive, Google Sheets, dan ekspor Excel (.xlsx).
 */
function setupAuthorize() {
  var folder = getOrCreateFolder(DEFAULT_FOLDER_NAME);
  var bundle = getOrCreateAdminSpreadsheet(folder, DEFAULT_SPREADSHEET_NAME);
  var excelFile = exportEditableExcelToFolder(folder, bundle.ss, DEFAULT_EXCEL_FILENAME);
  Logger.log('Akun aktif   : ' + Session.getEffectiveUser().getEmail());
  Logger.log('Folder Drive : ' + folder.getName() + ' -> ' + folder.getUrl());
  Logger.log('Google Sheet : ' + bundle.ss.getName() + ' -> ' + bundle.ss.getUrl());
  Logger.log('File Excel   : ' + excelFile.getName() + ' -> ' + excelFile.getUrl());
}

function doGet() {
  var effectiveEmail = '';
  try {
    effectiveEmail = Session.getEffectiveUser().getEmail() || '';
  } catch (e) {
    effectiveEmail = '';
  }

  return jsonResponse({
    ok: true,
    service: 'RakitenDW Google Drive & Admin Excel Webhook',
    effectiveUser: effectiveEmail,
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

    // 2. Tambahkan baris baru ke Google Spreadsheet & perbarui file Excel (.xlsx)
    var spreadsheetName = data.spreadsheetName || DEFAULT_SPREADSHEET_NAME;
    var excelFilename = data.excelFilename || DEFAULT_EXCEL_FILENAME;
    var spreadsheetUpdated = false;
    var spreadsheetUrl = '';
    var excelUrl = '';
    var spreadsheetError = '';

    try {
      var sheetBundle = getOrCreateAdminSpreadsheet(folder, spreadsheetName);
      var ss = sheetBundle.ss;
      var sheet = sheetBundle.sheet;
      spreadsheetUrl = ss.getUrl();

      var log = data.adminLog || {};
      var row =
        Array.isArray(data.adminLogRow) && data.adminLogRow.length >= 5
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
      // Paksa format teks (@) agar nomor WA & nomor resi panjang tetap utuh
      targetRange.setNumberFormat('@');
      targetRange.setValues([row]);
      SpreadsheetApp.flush();
      spreadsheetUpdated = true;

      try {
        var savedExcel = exportEditableExcelToFolder(folder, ss, excelFilename);
        excelUrl = savedExcel.getUrl();
      } catch (excelErr) {
        excelUrl = ss.getUrl();
      }
    } catch (sheetErr) {
      spreadsheetError =
        sheetErr && sheetErr.message
          ? sheetErr.message
          : 'Gagal memperbarui catatan Excel/Spreadsheet. Jalankan fungsi setupAuthorize() di editor Apps Script lalu deploy ulang.';
    }

    return jsonResponse({
      ok: true,
      fileId: savedZip.getId(),
      fileUrl: savedZip.getUrl(),
      filename: savedZip.getName(),
      folderName: folder.getName(),
      spreadsheetUpdated: spreadsheetUpdated,
      spreadsheetUrl: spreadsheetUrl,
      excelFilename: excelFilename,
      excelUrl: excelUrl,
      spreadsheetError: spreadsheetError || undefined,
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
