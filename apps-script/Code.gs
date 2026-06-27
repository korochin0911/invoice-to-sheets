const CONFIG = {
  sheetName: '2026',
  headerRow: 11,
  importStartDate: new Date(2026, 4, 1),
  batchSize: 100,
  maxThreadsPerRun: 1000,
  maxDailyThreadsPerRun: 200,
  excludedMerchants: [
    'Amazon.co.jp',
    'Amazonネットスーパー',
    'Findy',
    'Google Store',
    'Mailer Xsolla',
    'Microsoft Store',
    'シラス',
    'ヨドバシ・ドット・コム',
    'お名前com',
    'お名前.com'
  ],
  defaultQuery: 'after:2026/5/1 (領収書 OR 支払い OR 支払 OR 請求 OR 購入 OR 注文 OR receipt OR invoice OR payment OR paid)',
  dailyQuery: 'newer_than:14d (領収書 OR 支払い OR 支払 OR 請求 OR 購入 OR 注文 OR receipt OR invoice OR payment OR paid)',
  queryPropertyKey: 'PAYMENT_MAIL_QUERY',
  headers: [
    'Imported At',
    'Payment Date',
    'Merchant',
    'Amount',
    'Currency',
    'Amount JPY',
    'Exchange Rate',
    'Subject',
    'From',
    'Received At',
    'Message ID',
    'Thread ID',
    'Gmail Link',
    'Matched Text',
    'Notes'
  ]
};

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('Invoice to Sheets')
      .addItem('Gmail から取り込み', 'importPaymentsFromGmail')
      .addItem('初期化', 'setupInvoiceToSheets')
      .addItem('検索クエリを設定', 'configurePaymentMailQuery')
      .addSeparator()
      .addItem('毎日実行トリガーを作成', 'installDailyTrigger')
      .addItem('取り込みトリガーを削除', 'deleteImportTriggers')
      .addToUi();
  } catch (error) {
    Logger.log('Skipped menu creation: ' + error.message);
  }
}

function setupInvoiceToSheets() {
  const sheet = getOrCreatePaymentsSheet_();
  ensureHeaderRow_(sheet);
  sheet.setFrozenRows(CONFIG.headerRow);
  sheet.autoResizeColumns(1, CONFIG.headers.length);
  PropertiesService.getScriptProperties()
    .setProperty(CONFIG.queryPropertyKey, CONFIG.defaultQuery);
}

function importPaymentsFromGmail() {
  return importPaymentsFromGmail_(getPaymentMailQuery_(), CONFIG.maxThreadsPerRun);
}

function importRecentPaymentsFromGmail() {
  return importPaymentsFromGmail_(CONFIG.dailyQuery, CONFIG.maxDailyThreadsPerRun);
}

function importPaymentsFromGmail_(query, maxThreadsPerRun) {
  const sheet = getOrCreatePaymentsSheet_();
  ensureHeaderRow_(sheet);

  const threads = searchGmailThreads_(query, maxThreadsPerRun);
  const knownMessageIds = loadKnownMessageIds_(sheet);
  const now = new Date();
  const rows = [];

  threads.forEach(thread => {
    thread.getMessages().forEach(message => {
      if (message.getDate() < CONFIG.importStartDate) {
        return;
      }

      const messageId = message.getId();
      if (knownMessageIds.has(messageId)) {
        return;
      }

      const parsed = extractPaymentDetails_(message);
      if (!parsed.amount) {
        return;
      }
      if (isExcludedMerchant_(parsed.merchant)) {
        return;
      }

      rows.push([
        now,
        parsed.paymentDate || message.getDate(),
        parsed.merchant,
        parsed.amount,
        parsed.currency,
        '',
        '',
        message.getSubject(),
        message.getFrom(),
        message.getDate(),
        messageId,
        thread.getId(),
        buildGmailMessageUrl_(messageId),
        parsed.matchedText,
        ''
      ]);
      knownMessageIds.add(messageId);
    });
  });

  if (rows.length > 0) {
    const startRow = getNextDataRow_(sheet);
    const rowsWithFormulas = rows.map((row, index) => {
      const sheetRow = startRow + index;
      row[5] = buildAmountJpyFormula_(sheetRow);
      row[6] = buildExchangeRateFormula_(sheetRow);
      return row;
    });

    sheet.getRange(startRow, 1, rowsWithFormulas.length, CONFIG.headers.length)
      .setValues(rowsWithFormulas);
  }

  sortPaymentsSheet_(sheet);
  refreshCurrencyFormulas_(sheet);
  formatPaymentsSheet_(sheet);

  return {
    query: query,
    scannedThreads: threads.length,
    importedRows: rows.length
  };
}

function setPaymentMailQuery(query) {
  if (!query || typeof query !== 'string') {
    throw new Error('Gmail search query is required.');
  }
  PropertiesService.getScriptProperties()
    .setProperty(CONFIG.queryPropertyKey, query);
}

function configurePaymentMailQuery() {
  const ui = SpreadsheetApp.getUi();
  const response = ui.prompt(
    'Gmail 検索クエリ',
    '取り込み対象にする Gmail 検索クエリを入力してください。',
    ui.ButtonSet.OK_CANCEL
  );

  if (response.getSelectedButton() !== ui.Button.OK) {
    return;
  }

  setPaymentMailQuery(response.getResponseText());
}

function installDailyTrigger() {
  deleteImportTriggers();
  ScriptApp.newTrigger('importRecentPaymentsFromGmail')
    .timeBased()
    .everyDays(1)
    .atHour(7)
    .create();
}

function deleteImportTriggers() {
  const handlerNames = ['importPaymentsFromGmail', 'importRecentPaymentsFromGmail'];
  ScriptApp.getProjectTriggers()
    .filter(trigger => handlerNames.includes(trigger.getHandlerFunction()))
    .forEach(trigger => ScriptApp.deleteTrigger(trigger));
}

function searchGmailThreads_(query, maxThreadsPerRun) {
  const threads = [];
  for (let start = 0; start < maxThreadsPerRun; start += CONFIG.batchSize) {
    const batch = GmailApp.search(query, start, CONFIG.batchSize);
    threads.push(...batch);
    if (batch.length < CONFIG.batchSize) {
      break;
    }
  }
  return threads;
}

function getOrCreatePaymentsSheet_() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  return spreadsheet.getSheetByName(CONFIG.sheetName) ||
    spreadsheet.insertSheet(CONFIG.sheetName);
}

function ensureHeaderRow_(sheet) {
  const current = sheet.getRange(CONFIG.headerRow, 1, 1, CONFIG.headers.length).getValues()[0];
  const needsHeader = CONFIG.headers.some((header, index) => current[index] !== header);
  if (needsHeader) {
    sheet.getRange(CONFIG.headerRow, 1, 1, CONFIG.headers.length).setValues([CONFIG.headers]);
    sheet.getRange(CONFIG.headerRow, 1, 1, CONFIG.headers.length).setFontWeight('bold');
  }
}

function formatPaymentsSheet_(sheet) {
  const lastRow = sheet.getLastRow();
  const firstDataRow = CONFIG.headerRow + 1;
  if (lastRow < firstDataRow) {
    return;
  }
  const dataRowCount = lastRow - CONFIG.headerRow;
  sheet.getRange(firstDataRow, 1, dataRowCount, 1).setNumberFormat('yyyy-mm-dd hh:mm');
  sheet.getRange(firstDataRow, 2, dataRowCount, 1).setNumberFormat('yyyy-mm-dd');
  sheet.getRange(firstDataRow, 4, dataRowCount, 1).setNumberFormat('#,##0.00');
  sheet.getRange(firstDataRow, 6, dataRowCount, 1).setNumberFormat('#,##0');
  sheet.getRange(firstDataRow, 7, dataRowCount, 1).setNumberFormat('0.0000');
  sheet.getRange(firstDataRow, 10, dataRowCount, 1).setNumberFormat('yyyy-mm-dd hh:mm');
  sheet.autoResizeColumns(1, CONFIG.headers.length);
}

function sortPaymentsSheet_(sheet) {
  const lastRow = sheet.getLastRow();
  const firstDataRow = CONFIG.headerRow + 1;
  if (lastRow < firstDataRow) {
    return;
  }

  sheet.getRange(firstDataRow, 1, lastRow - CONFIG.headerRow, CONFIG.headers.length)
    .sort([
      { column: 2, ascending: false },
      { column: 10, ascending: false }
    ]);
}

function refreshCurrencyFormulas_(sheet) {
  const lastRow = sheet.getLastRow();
  const firstDataRow = CONFIG.headerRow + 1;
  if (lastRow < firstDataRow) {
    return;
  }

  const dataRowCount = lastRow - CONFIG.headerRow;
  const formulas = [];
  for (let row = firstDataRow; row <= lastRow; row += 1) {
    formulas.push([
      buildAmountJpyFormula_(row),
      buildExchangeRateFormula_(row)
    ]);
  }
  sheet.getRange(firstDataRow, 6, dataRowCount, 2).setFormulas(formulas);
}

function loadKnownMessageIds_(sheet) {
  const messageIdColumn = CONFIG.headers.indexOf('Message ID') + 1;
  const lastRow = sheet.getLastRow();
  const firstDataRow = CONFIG.headerRow + 1;
  if (lastRow < firstDataRow) {
    return new Set();
  }

  return new Set(
    sheet.getRange(firstDataRow, messageIdColumn, lastRow - CONFIG.headerRow, 1)
      .getValues()
      .flat()
      .filter(Boolean)
  );
}

function getNextDataRow_(sheet) {
  return Math.max(sheet.getLastRow() + 1, CONFIG.headerRow + 1);
}

function buildAmountJpyFormula_(rowNumber) {
  return `=IF(E${rowNumber}="USD",D${rowNumber}*GOOGLEFINANCE("CURRENCY:USDJPY"),IF(E${rowNumber}="JPY",D${rowNumber},""))`;
}

function buildExchangeRateFormula_(rowNumber) {
  return `=IF(E${rowNumber}="USD",GOOGLEFINANCE("CURRENCY:USDJPY"),IF(E${rowNumber}="JPY",1,""))`;
}

function getPaymentMailQuery_() {
  return PropertiesService.getScriptProperties()
    .getProperty(CONFIG.queryPropertyKey) || CONFIG.defaultQuery;
}

function isExcludedMerchant_(merchant) {
  const normalizedMerchant = normalizeText_(merchant || '').toLowerCase();
  return CONFIG.excludedMerchants.some(excluded =>
    normalizedMerchant.includes(normalizeText_(excluded).toLowerCase())
  );
}

function extractPaymentDetails_(message) {
  const subject = message.getSubject() || '';
  const from = message.getFrom() || '';
  const plainBody = normalizeText_(message.getPlainBody() || '');
  const text = `${subject}\n${from}\n${plainBody}`;
  const amount = extractAmount_(text);

  return {
    amount: amount ? amount.value : '',
    currency: amount ? amount.currency : '',
    matchedText: amount ? amount.matchedText : '',
    paymentDate: extractPaymentDate_(text),
    merchant: extractMerchant_(from, subject, plainBody)
  };
}

function extractAmount_(text) {
  const patterns = [
    { currency: 'JPY', regex: /(?:JPY\s*|[¥￥]\s*)([0-9][0-9,]*)(?:\s*円)?/gi },
    { currency: 'JPY', regex: /([0-9][0-9,]*)\s*円/g },
    { currency: 'USD', regex: /(?:USD\s*|\$\s*)([0-9][0-9,]*(?:\.[0-9]{1,2})?)/gi },
    { currency: 'EUR', regex: /(?:EUR\s*|€\s*)([0-9][0-9,]*(?:\.[0-9]{1,2})?)/gi }
  ];

  const candidates = [];
  patterns.forEach(pattern => {
    let match;
    while ((match = pattern.regex.exec(text)) !== null) {
      const value = Number(String(match[1]).replace(/,/g, ''));
      if (!isNaN(value) && value > 0) {
        candidates.push({
          value: value,
          currency: pattern.currency,
          matchedText: match[0]
        });
      }
    }
  });

  if (candidates.length === 0) {
    return null;
  }

  candidates.sort((a, b) => b.value - a.value);
  return candidates[0];
}

function extractPaymentDate_(text) {
  const patterns = [
    /(?:支払日|支払い日|決済日|購入日|注文日|請求日|領収日)[:：\s]*([0-9]{4})[\/.-]([0-9]{1,2})[\/.-]([0-9]{1,2})/i,
    /([0-9]{4})年\s*([0-9]{1,2})月\s*([0-9]{1,2})日/,
    /(?:paid on|payment date|order date|invoice date)[:：\s]*([A-Za-z]+)\s+([0-9]{1,2}),?\s+([0-9]{4})/i,
    /(?:paid on|payment date|order date|invoice date)[:：\s]*([0-9]{4})[\/.-]([0-9]{1,2})[\/.-]([0-9]{1,2})/i
  ];

  for (let i = 0; i < patterns.length; i += 1) {
    const match = text.match(patterns[i]);
    if (!match) {
      continue;
    }

    if (i === 2) {
      const parsedEnglishDate = new Date(`${match[1]} ${match[2]}, ${match[3]}`);
      if (!isNaN(parsedEnglishDate.getTime())) {
        return parsedEnglishDate;
      }
      continue;
    }

    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (!isNaN(date.getTime())) {
      return date;
    }
  }

  return null;
}

function extractMerchant_(from, subject, body) {
  const displayNameMatch = from.match(/^"?([^"<]+)"?\s*</);
  if (displayNameMatch && displayNameMatch[1].trim()) {
    return displayNameMatch[1].trim();
  }

  const emailMatch = from.match(/@([^>]+)/);
  if (emailMatch) {
    return emailMatch[1].replace(/^mail\./, '').trim();
  }

  const merchantPatterns = [
    /(?:販売者|加盟店|店舗|請求元|支払先)[:：\s]*([^\n\r]+)/,
    /(?:merchant|seller|vendor|billed by)[:：\s]*([^\n\r]+)/i
  ];

  for (let i = 0; i < merchantPatterns.length; i += 1) {
    const match = body.match(merchantPatterns[i]);
    if (match && match[1].trim()) {
      return match[1].trim();
    }
  }

  return subject || from;
}

function normalizeText_(text) {
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\r\n/g, '\n')
    .trim();
}

function buildGmailMessageUrl_(messageId) {
  return `https://mail.google.com/mail/u/0/#all/${messageId}`;
}
