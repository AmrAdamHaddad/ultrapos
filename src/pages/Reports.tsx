import React, { useState } from 'react';
import { useStore, Invoice } from '@/context/StoreContext';
import { formatCurrency } from '@/utils/cn';
import { Printer, RotateCcw, FileText, Calendar } from 'lucide-react';

export default function Reports() {
  const { invoices, getDailyStats, settings, refundInvoice } = useStore();
  const [activeTab, setActiveTab] = useState<'z-report' | 'invoices'>('z-report');
  const stats = getDailyStats();

  const handlePrintZReport = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">التقارير والورديات</h2>
        <div className="flex bg-gray-100 p-1 rounded-xl">
          <button 
            onClick={() => setActiveTab('z-report')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'z-report' ? 'bg-white shadow text-blue-600' : 'text-gray-500'}`}
          >
            تقرير اليوم (Z-Report)
          </button>
          <button 
            onClick={() => setActiveTab('invoices')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'invoices' ? 'bg-white shadow text-blue-600' : 'text-gray-500'}`}
          >
            سجل الفواتير
          </button>
        </div>
      </div>

      {activeTab === 'z-report' && (
        <div className="max-w-2xl mx-auto bg-white p-8 rounded-2xl shadow-sm" id="printable-area">
          <div className="text-center mb-8 border-b border-gray-100 pb-6">
            <h1 className="text-2xl font-bold mb-2">{settings.storeName}</h1>
            <p className="text-gray-500">تقرير إغلاق اليوم (Z-Report)</p>
            <p className="text-sm text-gray-400 mt-1">{new Date().toLocaleDateString('ar-SA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
          </div>

          <div className="space-y-4 mb-8">
            <div className="flex justify-between items-center p-4 bg-gray-50 rounded-xl">
              <span className="text-gray-600">إجمالي المبيعات</span>
              <span className="text-xl font-bold">{formatCurrency(stats.sales, settings.currency)}</span>
            </div>
            <div className="flex justify-between items-center p-4 bg-gray-50 rounded-xl">
              <span className="text-gray-600">عدد الطلبات</span>
              <span className="text-xl font-bold">{stats.orders}</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
                <div className="text-sm text-blue-600 mb-1">مبيعات الكاش</div>
                <div className="text-lg font-bold text-blue-900">{formatCurrency(stats.cash, settings.currency)}</div>
              </div>
              <div className="p-4 bg-purple-50 rounded-xl border border-purple-100">
                <div className="text-sm text-purple-600 mb-1">مبيعات الشبكة</div>
                <div className="text-lg font-bold text-purple-900">{formatCurrency(stats.card, settings.currency)}</div>
              </div>
            </div>
          </div>

          <div className="text-center no-print">
            <button 
              onClick={handlePrintZReport}
              className="bg-gray-900 text-white px-6 py-3 rounded-xl font-bold hover:bg-gray-800 flex items-center justify-center gap-2 w-full"
            >
              <Printer className="w-4 h-4" />
              طباعة التقرير وإغلاق الوردية
            </button>
          </div>
        </div>
      )}

      {activeTab === 'invoices' && (
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead className="bg-gray-50 text-gray-600 text-sm">
                <tr>
                  <th className="p-4">رقم الفاتورة</th>
                  <th className="p-4">التاريخ</th>
                  <th className="p-4">الإجمالي</th>
                  <th className="p-4">طريقة الدفع</th>
                  <th className="p-4">الحالة</th>
                  <th className="p-4">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {invoices.map(invoice => (
                  <tr key={invoice.id} className="hover:bg-gray-50">
                    <td className="p-4 font-mono text-sm">{invoice.invoiceNumber}</td>
                    <td className="p-4 text-sm text-gray-500">
                      {new Date(invoice.date).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="p-4 font-bold">{formatCurrency(invoice.total, settings.currency)}</td>
                    <td className="p-4">
                      <span className="px-2 py-1 bg-gray-100 rounded text-xs">
                        {invoice.paymentMethod === 'cash' ? 'كاش' : invoice.paymentMethod === 'card' ? 'شبكة' : 'مقسم'}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded text-xs font-bold ${
                        invoice.status === 'paid' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {invoice.status === 'paid' ? 'مدفوع' : 'مسترجع'}
                      </span>
                    </td>
                    <td className="p-4">
                      {invoice.status === 'paid' && (
                        <button 
                          onClick={() => {
                            if(confirm('هل أنت متأكد من استرجاع هذه الفاتورة؟')) {
                              refundInvoice(invoice.id);
                            }
                          }}
                          className="text-red-600 hover:bg-red-50 p-2 rounded-lg flex items-center gap-1 text-sm"
                        >
                          <RotateCcw className="w-4 h-4" />
                          استرجاع
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
