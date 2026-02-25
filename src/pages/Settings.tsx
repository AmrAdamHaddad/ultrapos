import React from 'react';
import { useStore } from '@/context/StoreContext';
import { Save, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

export default function Settings() {
  const { settings, updateSettings } = useStore();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    updateSettings({
      storeName: formData.get('storeName') as string,
      taxNumber: formData.get('taxNumber') as string,
      currency: formData.get('currency') as string,
      taxRate: parseFloat(formData.get('taxRate') as string),
      footerText: formData.get('footerText') as string,
      address: formData.get('address') as string,
      phone: formData.get('phone') as string,
    });
  };

  const handleFactoryReset = () => {
    if (confirm('هل أنت متأكد؟ سيتم حذف جميع البيانات (المنتجات، الفواتير، العملاء) ولا يمكن التراجع عن هذا الإجراء.')) {
      localStorage.clear();
      window.location.reload();
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold mb-6">إعدادات النظام</h2>

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-2xl shadow-sm space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">اسم المتجر</label>
            <input 
              name="storeName" 
              defaultValue={settings.storeName} 
              required 
              className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">الرقم الضريبي</label>
            <input 
              name="taxNumber" 
              defaultValue={settings.taxNumber} 
              className="w-full p-3 border border-gray-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">نسبة الضريبة (%)</label>
            <input 
              name="taxRate" 
              type="number" 
              defaultValue={settings.taxRate} 
              required 
              className="w-full p-3 border border-gray-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">العملة</label>
            <select 
              name="currency" 
              defaultValue={settings.currency} 
              className="w-full p-3 border border-gray-200 rounded-xl"
            >
              <option value="SAR">ريال سعودي (SAR)</option>
              <option value="EGP">جنيه مصري (EGP)</option>
              <option value="USD">دولار أمريكي (USD)</option>
              <option value="AED">درهم إماراتي (AED)</option>
              <option value="KWD">دينار كويتي (KWD)</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">رقم الهاتف</label>
            <input 
              name="phone" 
              defaultValue={settings.phone} 
              className="w-full p-3 border border-gray-200 rounded-xl"
            />
          </div>

          <div className="col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">العنوان</label>
            <input 
              name="address" 
              defaultValue={settings.address} 
              className="w-full p-3 border border-gray-200 rounded-xl"
            />
          </div>

          <div className="col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">نص تذييل الفاتورة</label>
            <textarea 
              name="footerText" 
              defaultValue={settings.footerText} 
              rows={3}
              className="w-full p-3 border border-gray-200 rounded-xl"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-gray-100 flex justify-between items-center">
          <button 
            type="button" 
            onClick={handleFactoryReset}
            className="text-red-500 hover:bg-red-50 px-4 py-2 rounded-xl flex items-center gap-2 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            تصفير النظام
          </button>

          <button 
            type="submit" 
            className="bg-blue-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-blue-700 flex items-center gap-2 shadow-lg shadow-blue-200 transition-all"
          >
            <Save className="w-4 h-4" />
            حفظ التغييرات
          </button>
        </div>
      </form>
    </div>
  );
}
