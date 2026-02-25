import { Invoice, Product, Customer } from '@/context/StoreContext';

export async function saveInvoiceToSheets(
  invoice: Invoice,
  products: Product[],
  customers: Customer[]
): Promise<void> {
  try {
    const response = await fetch('/api/save-invoice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invoice, products, customers }),
    });
    if (!response.ok) {
      const err = await response.json();
      console.error('خطأ في حفظ الفاتورة:', err);
    }
  } catch (error) {
    console.error('تعذر الاتصال بالسيرفر:', error);
  }
}
