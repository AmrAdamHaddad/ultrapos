const { google } = require('googleapis');

const SHEET_ID = '1jjK_xfuyDnm64IimLFa7XDp4YF6lcOhhtvGP4wOfgtM';

function getAuth() {
  const credentials = {
    client_email: process.env.GOOGLE_CLIENT_EMAIL,
    private_key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  };
  return new google.auth.JWT(credentials.client_email, null, credentials.private_key, [
    'https://www.googleapis.com/auth/spreadsheets',
  ]);
}

async function ensureSheets(sheets) {
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID });
  const existing = meta.data.sheets.map(s => s.properties.title);

  const required = [
    { title: 'الفواتير', headers: ['رقم الفاتورة','التاريخ','الوقت','العميل','المنتجات','المجموع الفرعي','الضريبة','الإجمالي','طريقة الدفع','كاش','شبكة','الحالة'] },
    { title: 'تفاصيل الفواتير', headers: ['رقم الفاتورة','التاريخ','اسم المنتج','الكمية','السعر','الإجمالي','النوع'] },
    { title: 'المبيعات اليومية', headers: ['التاريخ','عدد الفواتير','إجمالي المبيعات','الضريبة','صافي المبيعات','كاش','شبكة','عدد المنتجات المباعة'] },
    { title: 'المخزون', headers: ['كود المنتج','اسم المنتج','التصنيف','السعر','التكلفة','المخزون الحالي','آخر تحديث'] },
    { title: 'العملاء', headers: ['رقم العميل','الاسم','الجوال','النقاط','إجمالي المشتريات','آخر زيارة'] },
  ];

  const toCreate = required.filter(r => !existing.includes(r.title));
  if (toCreate.length === 0) return;

  // Add missing sheets
  const requests = toCreate.map(s => ({
    addSheet: { properties: { title: s.title } }
  }));
  await sheets.spreadsheets.batchUpdate({ spreadsheetId: SHEET_ID, requestBody: { requests } });

  // Add headers
  const data = toCreate.map(s => ({
    range: `${s.title}!A1`,
    values: [s.headers]
  }));
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: SHEET_ID,
    requestBody: { valueInputOption: 'USER_ENTERED', data }
  });
}

async function updateDailySummary(sheets, invoice) {
  const date = invoice.date.split('T')[0];
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: 'المبيعات اليومية!A:H',
  });
  const rows = res.data.values || [];
  const idx = rows.findIndex(r => r[0] === date);

  const isCash = invoice.paymentMethod === 'cash';
  const isCard = invoice.paymentMethod === 'card';
  const isSplit = invoice.paymentMethod === 'split';
  const cashAmt = isCash ? invoice.total : isSplit ? (invoice.splitDetails?.cash || 0) : 0;
  const cardAmt = isCard ? invoice.total : isSplit ? (invoice.splitDetails?.card || 0) : 0;
  const itemCount = invoice.items.reduce((s, i) => s + i.quantity, 0);

  if (idx <= 0) {
    // New day
    await sheets.spreadsheets.values.append({
      spreadsheetId: SHEET_ID,
      range: 'المبيعات اليومية!A:H',
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [[date, 1, invoice.total, invoice.tax, invoice.subtotal, cashAmt, cardAmt, itemCount]] }
    });
  } else {
    const r = rows[idx];
    const rowNum = idx + 1;
    const updated = [
      date,
      (parseInt(r[1]) || 0) + 1,
      (parseFloat(r[2]) || 0) + invoice.total,
      (parseFloat(r[3]) || 0) + invoice.tax,
      (parseFloat(r[4]) || 0) + invoice.subtotal,
      (parseFloat(r[5]) || 0) + cashAmt,
      (parseFloat(r[6]) || 0) + cardAmt,
      (parseFloat(r[7]) || 0) + itemCount,
    ];
    await sheets.spreadsheets.values.update({
      spreadsheetId: SHEET_ID,
      range: `المبيعات اليومية!A${rowNum}:H${rowNum}`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [updated] }
    });
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { invoice, products, customers } = req.body;
    const auth = getAuth();
    const sheets = google.sheets({ version: 'v4', auth });

    await ensureSheets(sheets);

    const date = new Date(invoice.date);
    const dateStr = date.toLocaleDateString('ar-SA');
    const timeStr = date.toLocaleTimeString('ar-SA');
    const customer = customers?.find(c => c.id === invoice.customerId);
    const itemsSummary = invoice.items.map(i => `${i.name} x${i.quantity}`).join(' | ');

    // 1. Save to الفواتير
    await sheets.spreadsheets.values.append({
      spreadsheetId: SHEET_ID,
      range: 'الفواتير!A:L',
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [[
          invoice.invoiceNumber, dateStr, timeStr,
          customer?.name || 'زائر', itemsSummary,
          invoice.subtotal, invoice.tax, invoice.total,
          invoice.paymentMethod === 'cash' ? 'كاش' : invoice.paymentMethod === 'card' ? 'شبكة' : 'مقسم',
          invoice.splitDetails?.cash || (invoice.paymentMethod === 'cash' ? invoice.total : 0),
          invoice.splitDetails?.card || (invoice.paymentMethod === 'card' ? invoice.total : 0),
          invoice.status === 'paid' ? 'مدفوعة' : 'مردودة',
        ]]
      }
    });

    // 2. Save to تفاصيل الفواتير
    const detailRows = invoice.items.map(item => [
      invoice.invoiceNumber, dateStr, item.name,
      item.quantity, item.price, item.price * item.quantity,
      item.type === 'weight' ? 'وزن (كجم)' : 'قطعة'
    ]);
    await sheets.spreadsheets.values.append({
      spreadsheetId: SHEET_ID,
      range: 'تفاصيل الفواتير!A:G',
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: detailRows }
    });

    // 3. Update daily summary
    await updateDailySummary(sheets, invoice);

    // 4. Update stock sheet
    if (products) {
      const stockRows = products.map(p => [
        p.barcode, p.name, p.category, p.price, p.cost, p.stock,
        new Date().toLocaleDateString('ar-SA')
      ]);
      await sheets.spreadsheets.values.update({
        spreadsheetId: SHEET_ID,
        range: 'المخزون!A2',
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: stockRows }
      });
    }

    // 5. Update customers sheet
    if (customers?.length) {
      const custRows = customers.map(c => [
        c.id, c.name, c.phone, c.points, c.totalSpent,
        new Date().toLocaleDateString('ar-SA')
      ]);
      await sheets.spreadsheets.values.update({
        spreadsheetId: SHEET_ID,
        range: 'العملاء!A2',
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: custRows }
      });
    }

    res.status(200).json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
}
