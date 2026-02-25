const { google } = require('googleapis');
const nodemailer = require('nodemailer');

const SHEET_ID = '1jjK_xfuyDnm64IimLFa7XDp4YF6lcOhhtvGP4wOfgtM';

function getAuth() {
  return new google.auth.JWT(
    process.env.GOOGLE_CLIENT_EMAIL,
    null,
    process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    ['https://www.googleapis.com/auth/spreadsheets']
  );
}

export default async function handler(req, res) {
  // يمكن استدعاؤه يدوياً أو عبر Vercel Cron
  try {
    const auth = getAuth();
    const sheets = google.sheets({ version: 'v4', auth });

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const dateStr = yesterday.toLocaleDateString('ar-SA');

    // جلب بيانات الأمس من الفواتير
    const invRes = await sheets.spreadsheets.values.get({
      spreadsheetId: SHEET_ID,
      range: 'الفواتير!A:L',
    });
    const allRows = invRes.data.values || [];
    const headers = allRows[0] || [];
    const todayRows = allRows.slice(1).filter(r => r[0] && r[1] === dateStr);

    // جلب ملخص اليوم
    const summaryRes = await sheets.spreadsheets.values.get({
      spreadsheetId: SHEET_ID,
      range: 'المبيعات اليومية!A:H',
    });
    const summaryRows = summaryRes.data.values || [];
    const todaySummary = summaryRows.find(r => r[0] === dateStr) || [];

    const totalSales = todaySummary[2] || 0;
    const totalTax = todaySummary[3] || 0;
    const invoiceCount = todaySummary[1] || 0;
    const cashTotal = todaySummary[5] || 0;
    const cardTotal = todaySummary[6] || 0;

    // بناء جدول الفواتير للإيميل
    const invoiceTableRows = todayRows.map(r =>
      `<tr>
        <td style="padding:8px;border:1px solid #ddd">${r[0]}</td>
        <td style="padding:8px;border:1px solid #ddd">${r[2]}</td>
        <td style="padding:8px;border:1px solid #ddd">${r[3]}</td>
        <td style="padding:8px;border:1px solid #ddd">${r[7]} ر.س</td>
        <td style="padding:8px;border:1px solid #ddd">${r[8]}</td>
      </tr>`
    ).join('');

    const html = `
<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head><meta charset="UTF-8"><style>
  body { font-family: Arial, sans-serif; direction: rtl; background: #f5f5f5; }
  .container { max-width: 700px; margin: 20px auto; background: white; border-radius: 12px; overflow: hidden; }
  .header { background: linear-gradient(135deg, #1e40af, #3b82f6); color: white; padding: 30px; text-align: center; }
  .header h1 { margin: 0; font-size: 24px; }
  .header p { margin: 5px 0 0; opacity: 0.9; }
  .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; padding: 20px; }
  .stat { background: #f8fafc; border-radius: 10px; padding: 15px; text-align: center; border: 1px solid #e2e8f0; }
  .stat .num { font-size: 28px; font-weight: bold; color: #1e40af; }
  .stat .lbl { font-size: 13px; color: #64748b; margin-top: 4px; }
  .section { padding: 0 20px 20px; }
  .section h2 { color: #1e293b; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th { background: #1e40af; color: white; padding: 10px 8px; text-align: right; }
  tr:nth-child(even) td { background: #f8fafc; }
  .footer { background: #f8fafc; text-align: center; padding: 15px; font-size: 12px; color: #94a3b8; }
  .payment-row { display: flex; gap: 10px; padding: 0 20px 20px; }
  .pay-card { flex: 1; padding: 15px; border-radius: 8px; text-align: center; }
  .pay-cash { background: #dcfce7; }
  .pay-card-bg { background: #dbeafe; }
</style></head>
<body>
<div class="container">
  <div class="header">
    <h1>📊 تقرير المبيعات اليومي</h1>
    <p>${dateStr}</p>
  </div>

  <div class="stats">
    <div class="stat">
      <div class="num">${parseFloat(totalSales).toFixed(2)}</div>
      <div class="lbl">إجمالي المبيعات (ر.س)</div>
    </div>
    <div class="stat">
      <div class="num">${invoiceCount}</div>
      <div class="lbl">عدد الفواتير</div>
    </div>
    <div class="stat">
      <div class="num">${parseFloat(totalTax).toFixed(2)}</div>
      <div class="lbl">إجمالي الضريبة (ر.س)</div>
    </div>
  </div>

  <div class="payment-row">
    <div class="pay-card pay-cash">
      <div style="font-size:22px;font-weight:bold;color:#16a34a">${parseFloat(cashTotal).toFixed(2)} ر.س</div>
      <div style="color:#15803d;font-size:13px">💵 إجمالي الكاش</div>
    </div>
    <div class="pay-card pay-card-bg">
      <div style="font-size:22px;font-weight:bold;color:#1d4ed8">${parseFloat(cardTotal).toFixed(2)} ر.س</div>
      <div style="color:#1e40af;font-size:13px">💳 إجمالي الشبكة</div>
    </div>
  </div>

  <div class="section">
    <h2>📋 تفاصيل الفواتير (${todayRows.length} فاتورة)</h2>
    ${todayRows.length > 0 ? `
    <table>
      <tr>
        <th>رقم الفاتورة</th>
        <th>الوقت</th>
        <th>العميل</th>
        <th>الإجمالي</th>
        <th>طريقة الدفع</th>
      </tr>
      ${invoiceTableRows}
    </table>` : '<p style="color:#94a3b8;text-align:center">لا توجد فواتير لهذا اليوم</p>'}
  </div>

  <div class="footer">
    UltraPOS - نظام نقاط البيع الذكي • تم الإرسال تلقائياً
  </div>
</div>
</body>
</html>`;

    // إرسال الإيميل عبر Gmail
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    });

    await transporter.sendMail({
      from: `"UltraPOS 📊" <${process.env.GMAIL_USER}>`,
      to: process.env.REPORT_EMAIL,
      subject: `📊 تقرير مبيعات ${dateStr} - إجمالي: ${parseFloat(totalSales).toFixed(2)} ر.س`,
      html,
    });

    res.status(200).json({ success: true, message: `تم إرسال تقرير ${dateStr}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
}
