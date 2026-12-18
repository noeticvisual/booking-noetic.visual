// Kode Google Apps Script untuk noetic.visual
// Salin seluruh kode ini ke Extensions -> Apps Script pada Google Sheet "booking",
// lalu Deploy -> Manage deployments -> Edit -> New version -> Deploy.

var SPREADSHEET_ID = '16yU7xR-fW9n66dJ-7fG6a8jB9x_DEFAULT_OR_AUTO'; // Opsional jika script terikat langsung pada Spreadsheet
var SHEET_NAME = 'Sheet1';
var PROOF_FOLDER_NAME = 'Bukti Transfer DP - noetic.visual';

function getTargetSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss && SPREADSHEET_ID && SPREADSHEET_ID.indexOf('DEFAULT') === -1) {
    ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  }
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  ensureHeaders_(sheet);
  return sheet;
}

function ensureHeaders_(sheet) {
  var expectedAtoT = [
    'Stempel waktu',
    'Kode Pemesana',
    'Tanggal Acara',
    'Jam Sesi',
    'Paket',
    'Nama Klien',
    'Pasangan / Merek',
    'ada apa',
    'Surel',
    'Intagram',
    'Lokasi Acara',
    'Catatan Klien',
    'Status',
    'Harga Paket (Rp)',
    'Skema Pembayaran',
    'Nominal DP / Tagihan (Rp)',
    'Sisa Pembayaran (Rp)',
    'Status Pembayaran',
    'Nama Pengirim TF',
    'Bukti Transfer (Google Drive)'
  ];

  var lastCol = sheet.getLastColumn();
  if (sheet.getLastRow() === 0 || lastCol < 13) {
    sheet.getRange(1, 1, 1, expectedAtoT.length).setValues([expectedAtoT]);
    return;
  }

  // Tambahkan header kolom N s.d. T tanpa mengubah kolom A s.d. M yang sudah ada
  if (lastCol < expectedAtoT.length) {
    var missingHeaders = expectedAtoT.slice(13);
    sheet.getRange(1, 14, 1, missingHeaders.length).setValues([missingHeaders]);
  }
}

function getOrCreateProofFolder_(optionalFolderId) {
  if (optionalFolderId) {
    try {
      return DriveApp.getFolderById(optionalFolderId);
    } catch (e) {
      // Lanjut ke pencarian/pembuatan folder otomatis
    }
  }
  var folders = DriveApp.getFoldersByName(PROOF_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(PROOF_FOLDER_NAME);
}

function findRowByBookingCode_(sheet, bookingCode) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2 || !bookingCode) return -1;
  var values = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
  var target = String(bookingCode).trim().toUpperCase();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0] || '').trim().toUpperCase() === target) {
      return i + 2;
    }
  }
  return -1;
}

function upsertBookingRow_(sheet, data) {
  var rowIndex = findRowByBookingCode_(sheet, data.booking_code);
  var nowWib = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd/MM/yyyy HH:mm:ss');

  if (rowIndex > 0) {
    var existingTimestamp = sheet.getRange(rowIndex, 1).getValue() || nowWib;
    var existingProofUrl = sheet.getRange(rowIndex, 20).getValue() || '';
    var existingSender = sheet.getRange(rowIndex, 19).getValue() || '';
    var updatedRow = [
      existingTimestamp,
      data.booking_code || '',
      data.booking_date || '',
      data.session_time || '',
      data.package_name || '',
      data.client_name || '',
      data.partner_or_brand || '',
      data.client_whatsapp || '',
      data.client_email || '',
      data.client_instagram || '',
      data.event_location || '',
      data.notes || '',
      data.status || 'pending',
      Number(data.package_price_idr || 0),
      data.payment_option_label || 'DP 30%',
      Number(data.dp_amount_idr || 0),
      Number(data.remaining_amount_idr || 0),
      data.payment_status_label || 'Belum Upload Bukti',
      data.payment_sender_name || existingSender,
      data.payment_proof_url || existingProofUrl
    ];
    sheet.getRange(rowIndex, 1, 1, updatedRow.length).setValues([updatedRow]);
    return;
  }

  sheet.appendRow([
    nowWib,
    data.booking_code || '',
    data.booking_date || '',
    data.session_time || '',
    data.package_name || '',
    data.client_name || '',
    data.partner_or_brand || '',
    data.client_whatsapp || '',
    data.client_email || '',
    data.client_instagram || '',
    data.event_location || '',
    data.notes || '',
    data.status || 'pending',
    Number(data.package_price_idr || 0),
    data.payment_option_label || 'DP 30%',
    Number(data.dp_amount_idr || 0),
    Number(data.remaining_amount_idr || 0),
    data.payment_status_label || 'Belum Upload Bukti',
    data.payment_sender_name || '',
    data.payment_proof_url || ''
  ]);
}

function handleUploadPaymentProof_(sheet, data) {
  var folder = getOrCreateProofFolder_(data.drive_folder_id);
  var mimeType = data.mime_type || 'image/jpeg';
  var bytes = Utilities.base64Decode(data.file_base64);
  var safeClient = String(data.client_name || 'klien').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
  var safeCode = String(data.booking_code || 'NV').replace(/[^a-zA-Z0-9_-]+/g, '_');
  var ext = mimeType === 'image/png' ? 'png' : (mimeType === 'image/webp' ? 'webp' : 'jpg');
  var fileName = safeCode + '_' + safeClient + '_' + (data.payment_option || 'dp') + '.' + ext;

  var blob = Utilities.newBlob(bytes, mimeType, fileName);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  var fileUrl = file.getUrl();
  var fileId = file.getId();

  var rowIndex = findRowByBookingCode_(sheet, data.booking_code);
  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 18).setValue('Menunggu Verifikasi DP');
    sheet.getRange(rowIndex, 19).setValue(data.sender_name || data.client_name || '');
    sheet.getRange(rowIndex, 20).setValue(fileUrl);
  }

  return {
    ok: true,
    fileId: fileId,
    fileUrl: fileUrl,
    fileName: fileName
  };
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var data = JSON.parse(raw);
    if (!data || !data.booking_code) {
      return ContentService
        .createTextOutput(JSON.stringify({ ok: false, error: 'Invalid booking_code' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    var sheet = getTargetSheet_();
    if (data.action === 'upload_payment_proof') {
      var uploadRes = handleUploadPaymentProof_(sheet, data);
      return ContentService
        .createTextOutput(JSON.stringify(uploadRes))
        .setMimeType(ContentService.MimeType.JSON);
    }

    upsertBookingRow_(sheet, data);
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
