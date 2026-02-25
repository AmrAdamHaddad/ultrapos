import React, { useState, useEffect, useRef } from 'react';
import { useStore, Product } from '@/context/StoreContext';
import { Plus, Edit, Trash2, Search, Barcode, X } from 'lucide-react';
import { formatCurrency } from '@/utils/cn';
import JsBarcode from 'jsbarcode';

export default function Products() {
  const { products, addProduct, updateProduct, deleteProduct, settings } = useStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showBarcodeModal, setShowBarcodeModal] = useState<Product | null>(null);

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    p.barcode.includes(searchQuery)
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    const productData: any = {
      name: formData.get('name'),
      price: parseFloat(formData.get('price') as string),
      cost: parseFloat(formData.get('cost') as string),
      barcode: formData.get('barcode'),
      category: formData.get('category'),
      type: formData.get('type'),
      stock: parseInt(formData.get('stock') as string),
    };

    if (editingProduct) {
      updateProduct({ ...editingProduct, ...productData });
    } else {
      addProduct(productData);
    }
    setIsModalOpen(false);
    setEditingProduct(null);
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">إدارة المنتجات</h2>
        <button 
          onClick={() => { setEditingProduct(null); setIsModalOpen(true); }}
          className="px-4 py-2 bg-blue-600 text-white rounded-xl flex items-center gap-2 hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" />
          منتج جديد
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100">
          <div className="relative max-w-md">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="بحث..."
              className="w-full pr-10 pl-4 py-2 border rounded-lg"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead className="bg-gray-50 text-gray-600 text-sm">
              <tr>
                <th className="p-4">الاسم</th>
                <th className="p-4">الباركود</th>
                <th className="p-4">التصنيف</th>
                <th className="p-4">النوع</th>
                <th className="p-4">السعر</th>
                <th className="p-4">المخزون</th>
                <th className="p-4">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredProducts.map(product => (
                <tr key={product.id} className="hover:bg-gray-50">
                  <td className="p-4 font-medium">{product.name}</td>
                  <td className="p-4 font-mono text-sm">{product.barcode}</td>
                  <td className="p-4"><span className="px-2 py-1 bg-gray-100 rounded-lg text-xs">{product.category}</span></td>
                  <td className="p-4 text-sm">{product.type === 'unit' ? 'قطعة' : 'وزن'}</td>
                  <td className="p-4">{formatCurrency(product.price, settings.currency)}</td>
                  <td className="p-4">
                    <span className={`font-bold ${product.stock < 10 ? 'text-red-500' : 'text-green-600'}`}>
                      {product.stock}
                    </span>
                  </td>
                  <td className="p-4 flex gap-2">
                    <button 
                      onClick={() => setShowBarcodeModal(product)}
                      className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg"
                      title="طباعة باركود"
                    >
                      <Barcode className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => { setEditingProduct(product); setIsModalOpen(true); }}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => deleteProduct(product.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-2xl w-full max-w-lg shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold">{editingProduct ? 'تعديل منتج' : 'إضافة منتج جديد'}</h3>
              <button onClick={() => setIsModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-medium mb-1">اسم المنتج</label>
                  <input name="name" defaultValue={editingProduct?.name} required className="w-full p-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">الباركود</label>
                  <input name="barcode" defaultValue={editingProduct?.barcode} required className="w-full p-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">التصنيف</label>
                  <input name="category" defaultValue={editingProduct?.category} required className="w-full p-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">سعر البيع</label>
                  <input name="price" type="number" step="0.01" defaultValue={editingProduct?.price} required className="w-full p-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">سعر التكلفة</label>
                  <input name="cost" type="number" step="0.01" defaultValue={editingProduct?.cost} required className="w-full p-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">المخزون</label>
                  <input name="stock" type="number" defaultValue={editingProduct?.stock} required className="w-full p-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">النوع</label>
                  <select name="type" defaultValue={editingProduct?.type || 'unit'} className="w-full p-2 border rounded-lg">
                    <option value="unit">قطعة (Unit)</option>
                    <option value="weight">وزن (Weight)</option>
                  </select>
                </div>
              </div>
              
              <div className="pt-4 flex gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-2 bg-gray-100 rounded-lg">إلغاء</button>
                <button type="submit" className="flex-1 py-2 bg-blue-600 text-white rounded-lg">حفظ</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Barcode Print Modal */}
      {showBarcodeModal && (
        <BarcodeModal product={showBarcodeModal} onClose={() => setShowBarcodeModal(null)} />
      )}
    </div>
  );
}

function BarcodeModal({ product, onClose }: { product: Product, onClose: () => void }) {
  const canvasRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (canvasRef.current) {
      JsBarcode(canvasRef.current, product.barcode, {
        format: "CODE128",
        width: 2,
        height: 50,
        displayValue: true
      });
    }
  }, [product]);

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Print Barcode</title>
            <style>
              body { display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
              .label { text-align: center; border: 1px dashed #ccc; padding: 10px; width: 300px; }
              .name { font-size: 18px; font-weight: bold; margin-bottom: 5px; font-family: sans-serif; }
              .price { font-size: 24px; font-weight: bold; margin-top: 5px; font-family: sans-serif; }
            </style>
          </head>
          <body>
            <div class="label">
              <div class="name">${product.name}</div>
              ${canvasRef.current?.outerHTML}
              <div class="price">${product.price} SAR</div>
            </div>
            <script>window.print(); window.close();</script>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white p-6 rounded-2xl w-96 shadow-xl text-center">
        <h3 className="text-lg font-bold mb-4">طباعة ملصق</h3>
        <div className="border p-4 rounded-xl mb-6 bg-gray-50 flex flex-col items-center">
          <div className="font-bold text-lg mb-2">{product.name}</div>
          <svg ref={canvasRef} className="w-full"></svg>
          <div className="font-bold text-xl mt-2">{formatCurrency(product.price)}</div>
        </div>
        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 py-2 bg-gray-100 rounded-lg">إغلاق</button>
          <button onClick={handlePrint} className="flex-1 py-2 bg-blue-600 text-white rounded-lg flex items-center justify-center gap-2">
            <Barcode className="w-4 h-4" /> طباعة
          </button>
        </div>
      </div>
    </div>
  );
}
