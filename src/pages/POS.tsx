import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useStore, Product, CartItem, Invoice } from '@/context/StoreContext';
import { Search, Plus, Minus, Trash2, CreditCard, Banknote, User, X, Printer, Scale, ShoppingCart, Camera, XCircle } from 'lucide-react';
import { formatCurrency } from '@/utils/cn';
import { toast } from 'sonner';
import JsBarcode from 'jsbarcode';

// ─── Barcode Scanner Component ───────────────────────────────────────────────
function BarcodeScanner({ onDetected, onClose }: { onDetected: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const [status, setStatus] = useState<'loading' | 'active' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const detectedRef = useRef(false);

  // Try to use BarcodeDetector API (Chrome/Edge) or fallback
  const hasBarcodeDetector = typeof (window as any).BarcodeDetector !== 'undefined';

  useEffect(() => {
    let detector: any = null;

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setStatus('active');
        }

        if (hasBarcodeDetector) {
          detector = new (window as any).BarcodeDetector({
            formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'qr_code', 'upc_a', 'upc_e']
          });

          const scan = async () => {
            if (detectedRef.current) return;
            if (videoRef.current && videoRef.current.readyState === 4) {
              try {
                const barcodes = await detector.detect(videoRef.current);
                if (barcodes.length > 0) {
                  const code = barcodes[0].rawValue;
                  detectedRef.current = true;
                  handleDetected(code);
                  return;
                }
              } catch (_) {}
            }
            animFrameRef.current = requestAnimationFrame(scan);
          };
          animFrameRef.current = requestAnimationFrame(scan);
        } else {
          // Fallback: use ZXing via CDN loaded dynamically
          setErrorMsg('');
          tryZxing(stream);
        }
      } catch (err: any) {
        setStatus('error');
        setErrorMsg('لا يمكن الوصول إلى الكاميرا. تأكد من منح الإذن.');
      }
    };

    const tryZxing = async (stream: MediaStream) => {
      try {
        // Dynamically load ZXing if not present
        if (!(window as any).ZXingBrowser) {
          await new Promise<void>((res, rej) => {
            const s = document.createElement('script');
            s.src = 'https://unpkg.com/@zxing/browser@0.1.4/umd/index.min.js';
            s.onload = () => res();
            s.onerror = () => rej();
            document.head.appendChild(s);
          });
        }
        const ZXing = (window as any).ZXingBrowser;
        const hints = new Map();
        hints.set(2, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
        const reader = new ZXing.BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 300 });
        const canvas = canvasRef.current;

        const scanFrame = () => {
          if (detectedRef.current) return;
          const video = videoRef.current;
          if (video && video.readyState === 4) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(video, 0, 0);
              try {
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const luminanceSource = new ZXing.HTMLCanvasElementLuminanceSource(canvas);
                const binaryBitmap = new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(luminanceSource));
                const result = reader.decodeBitmap(binaryBitmap);
                if (result) {
                  detectedRef.current = true;
                  handleDetected(result.getText());
                  return;
                }
              } catch (_) {}
            }
          }
          animFrameRef.current = requestAnimationFrame(scanFrame);
        };
        animFrameRef.current = requestAnimationFrame(scanFrame);
      } catch (e) {
        setStatus('error');
        setErrorMsg('تعذر تحميل مكتبة قراءة الباركود. تحقق من الاتصال بالإنترنت.');
      }
    };

    startCamera();

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    };
  }, []);

  const handleDetected = (code: string) => {
    // Flash feedback
    if (videoRef.current) {
      videoRef.current.style.filter = 'brightness(2)';
      setTimeout(() => {
        if (videoRef.current) videoRef.current.style.filter = '';
      }, 200);
    }
    toast.success(`تم قراءة الباركود: ${code}`);
    setTimeout(() => {
      onDetected(code);
      onClose();
    }, 300);
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl overflow-hidden shadow-2xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between p-4 bg-gray-900">
          <div className="flex items-center gap-2 text-white">
            <Camera className="w-5 h-5 text-blue-400" />
            <span className="font-bold">مسح الباركود</span>
          </div>
          <button onClick={onClose} className="text-white hover:text-red-400 transition-colors">
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        {/* Camera View */}
        <div className="relative bg-black aspect-video">
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            muted
            playsInline
          />

          {/* Scanning overlay */}
          {status === 'active' && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              {/* Corner guides */}
              <div className="relative w-56 h-32">
                <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-blue-400 rounded-tl-lg" />
                <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-blue-400 rounded-tr-lg" />
                <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-blue-400 rounded-bl-lg" />
                <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-blue-400 rounded-br-lg" />
                {/* Scanning line */}
                <div className="absolute left-2 right-2 h-0.5 bg-blue-400 top-1/2 animate-pulse opacity-80" />
              </div>
            </div>
          )}

          {/* Loading */}
          {status === 'loading' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
              <div className="w-10 h-10 border-4 border-blue-400 border-t-transparent rounded-full animate-spin mb-3" />
              <p className="text-sm">جارٍ تشغيل الكاميرا...</p>
            </div>
          )}

          {/* Error */}
          {status === 'error' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-6 text-center">
              <XCircle className="w-12 h-12 text-red-400 mb-3" />
              <p className="text-sm text-red-300">{errorMsg}</p>
            </div>
          )}
        </div>

        {/* Footer tip */}
        <div className="p-3 bg-gray-50 text-center text-xs text-gray-500">
          وجّه الكاميرا نحو الباركود ليتم المسح تلقائياً
        </div>
      </div>
    </div>
  );
}

// ─── Main POS Component ───────────────────────────────────────────────────────
export default function POS() {
  const { 
    products, cart, addToCart, removeFromCart, updateCartItemQuantity, 
    clearCart, checkout, settings, searchProduct, customers, addCustomer 
  } = useStore();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [weightModalProduct, setWeightModalProduct] = useState<Product | null>(null);
  const [weightInput, setWeightInput] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<string | undefined>(undefined);
  const [customerPhone, setCustomerPhone] = useState('');
  const [lastInvoice, setLastInvoice] = useState<Invoice | null>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Categories
  const categories = ['all', ...Array.from(new Set(products.map(p => p.category)))];
  
  // Filtered Products
  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.barcode.includes(searchQuery);
    const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Cart Totals
  const subtotal = cart.reduce((sum, item) => {
    return sum + (item.price * item.quantity);
  }, 0);
  const tax = subtotal * (settings.taxRate / 100);
  const total = subtotal + tax;

  // Handle barcode detected from scanner
  const handleBarcodeDetected = useCallback((code: string) => {
    const product = products.find(p => p.barcode === code);
    if (product) {
      if (product.type === 'weight') {
        setWeightModalProduct(product);
        setWeightInput('');
      } else {
        addToCart(product);
      }
    } else {
      toast.error(`لم يتم العثور على منتج بالباركود: ${code}`);
      // Put barcode in search field so user can check
      setSearchQuery(code);
      searchInputRef.current?.focus();
    }
  }, [products, addToCart]);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        if (cart.length > 0) setIsPaymentModalOpen(true);
      }
      if (e.key === 'F4') {
        e.preventDefault();
        clearCart();
      }
      // F3 to open scanner
      if (e.key === 'F3') {
        e.preventDefault();
        setIsScannerOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cart]);

  const handleProductClick = (product: Product) => {
    if (product.type === 'weight') {
      setWeightModalProduct(product);
      setWeightInput('');
    } else {
      addToCart(product);
    }
  };

  const confirmWeight = () => {
    if (weightModalProduct && weightInput) {
      const weight = parseFloat(weightInput);
      if (weight > 0) {
        addToCart(weightModalProduct, 1, weight);
        setWeightModalProduct(null);
      }
    }
  };

  const handleCustomerSearch = () => {
    const customer = customers.find(c => c.phone === customerPhone);
    if (customer) {
      setSelectedCustomer(customer.id);
      toast.success(`تم تحديد العميل: ${customer.name}`);
    } else {
      const name = prompt('العميل غير موجود. أدخل اسم العميل لإضافته:');
      if (name) {
        addCustomer({
          id: '',
          name,
          phone: customerPhone,
          points: 0,
          totalSpent: 0
        });
      }
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-[calc(100vh-theme(spacing.32))] lg:h-[calc(100vh-theme(spacing.12))] gap-4">
      {/* Products Section */}
      <div className="flex-1 flex flex-col bg-white rounded-2xl shadow-sm overflow-hidden">
        {/* Header & Search */}
        <div className="p-4 border-b border-gray-100 space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="بحث عن منتج (اسم أو باركود)..."
                className="w-full pr-10 pl-4 py-3 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-blue-500"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
            </div>
            {/* Barcode Scanner Button */}
            <button
              onClick={() => setIsScannerOpen(true)}
              title="مسح باركود (F3)"
              className="flex items-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors shadow-sm active:scale-95"
            >
              <Camera className="w-5 h-5" />
              <span className="hidden sm:inline text-sm font-bold">مسح</span>
            </button>
          </div>
          
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-lg whitespace-nowrap transition-colors ${
                  selectedCategory === cat 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {cat === 'all' ? 'الكل' : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredProducts.map(product => (
              <button
                key={product.id}
                onClick={() => handleProductClick(product)}
                className="flex flex-col items-center p-4 bg-gray-50 rounded-xl hover:bg-blue-50 hover:ring-2 hover:ring-blue-500 transition-all group text-center h-full"
              >
                <div className="w-16 h-16 mb-3 rounded-full bg-white flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform text-2xl">
                  {product.image ? <img src={product.image} className="w-full h-full rounded-full object-cover" /> : '📦'}
                </div>
                <h3 className="font-bold text-gray-800 line-clamp-2">{product.name}</h3>
                <p className="text-blue-600 font-bold mt-auto pt-2">
                  {formatCurrency(product.price, settings.currency)}
                  {product.type === 'weight' && <span className="text-xs text-gray-500"> / كجم</span>}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Cart Section */}
      <div className="w-full lg:w-96 bg-white rounded-2xl shadow-sm flex flex-col h-full">
        {/* Customer Header */}
        <div className="p-4 border-b border-gray-100 bg-gray-50 rounded-t-2xl">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <User className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input 
                type="tel" 
                placeholder="رقم جوال العميل"
                className="w-full pr-9 pl-2 py-2 text-sm border rounded-lg"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
              />
            </div>
            <button 
              onClick={handleCustomerSearch}
              className="px-3 py-2 bg-blue-600 text-white rounded-lg text-sm"
            >
              ربط
            </button>
          </div>
          {selectedCustomer && (
            <div className="mt-2 text-xs text-green-600 font-bold flex items-center gap-1">
              <span>✓ العميل مرتبط</span>
              <button onClick={() => { setSelectedCustomer(undefined); setCustomerPhone(''); }} className="text-red-500 hover:underline">إلغاء</button>
            </div>
          )}
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400">
              <ShoppingCart className="w-12 h-12 mb-2 opacity-20" />
              <p>السلة فارغة</p>
              <p className="text-xs mt-2 opacity-60">اضغط F3 أو زر المسح لقراءة باركود</p>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.cartId} className="flex items-center gap-3 bg-gray-50 p-3 rounded-xl">
                <div className="flex-1">
                  <h4 className="font-bold text-sm">{item.name}</h4>
                  <div className="text-xs text-gray-500">
                    {formatCurrency(item.price, settings.currency)} x {item.quantity} {item.type === 'weight' ? 'كجم' : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {item.type === 'unit' && (
                    <>
                      <button 
                        onClick={() => updateCartItemQuantity(item.cartId, item.quantity - 1)}
                        className="w-6 h-6 rounded-full bg-white shadow flex items-center justify-center hover:bg-red-50 text-red-500"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                      <button 
                        onClick={() => updateCartItemQuantity(item.cartId, item.quantity + 1)}
                        className="w-6 h-6 rounded-full bg-white shadow flex items-center justify-center hover:bg-green-50 text-green-500"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </>
                  )}
                  {item.type === 'weight' && (
                    <span className="text-sm font-bold">{item.quantity} كجم</span>
                  )}
                  <button 
                    onClick={() => removeFromCart(item.cartId)}
                    className="text-gray-400 hover:text-red-500 mr-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-gray-50 border-t border-gray-200 rounded-b-2xl space-y-3">
          <div className="space-y-1 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>المجموع الفرعي</span>
              <span>{formatCurrency(subtotal, settings.currency)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>الضريبة ({settings.taxRate}%)</span>
              <span>{formatCurrency(tax, settings.currency)}</span>
            </div>
            <div className="flex justify-between text-xl font-bold text-gray-900 pt-2 border-t border-gray-200">
              <span>الإجمالي</span>
              <span>{formatCurrency(total, settings.currency)}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button 
              onClick={() => setIsScannerOpen(true)}
              className="py-3 px-2 rounded-xl bg-green-100 text-green-700 font-bold hover:bg-green-200 transition-colors flex items-center justify-center gap-1"
              title="مسح باركود (F3)"
            >
              <Camera className="w-4 h-4" />
              <span className="text-xs">مسح</span>
            </button>
            <button 
              onClick={() => clearCart()}
              className="py-3 px-2 rounded-xl bg-red-100 text-red-600 font-bold hover:bg-red-200 transition-colors flex items-center justify-center gap-1"
            >
              <Trash2 className="w-4 h-4" />
              <span className="text-xs">إلغاء</span>
            </button>
            <button 
              onClick={() => setIsPaymentModalOpen(true)}
              disabled={cart.length === 0}
              className="py-3 px-2 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1"
            >
              <CreditCard className="w-4 h-4" />
              <span className="text-xs">دفع</span>
            </button>
          </div>
        </div>
      </div>

      {/* Barcode Scanner Modal */}
      {isScannerOpen && (
        <BarcodeScanner
          onDetected={handleBarcodeDetected}
          onClose={() => setIsScannerOpen(false)}
        />
      )}

      {/* Weight Modal */}
      {weightModalProduct && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-2xl w-80 shadow-xl">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Scale className="w-5 h-5" />
              وزن {weightModalProduct.name}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="text-sm text-gray-600 block mb-1">الوزن (كجم)</label>
                <input 
                  type="number" 
                  autoFocus
                  step="0.001"
                  className="w-full p-3 border rounded-xl text-xl text-center font-mono"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && confirmWeight()}
                />
              </div>
              <div className="flex gap-2">
                <button onClick={() => setWeightModalProduct(null)} className="flex-1 py-2 bg-gray-100 rounded-lg">إلغاء</button>
                <button onClick={confirmWeight} className="flex-1 py-2 bg-blue-600 text-white rounded-lg">تأكيد</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {isPaymentModalOpen && (
        <PaymentModal 
          total={total} 
          onClose={() => setIsPaymentModalOpen(false)} 
          onConfirm={(method, split) => {
            const invoice = checkout(method, split, selectedCustomer);
            setLastInvoice(invoice);
            setIsPaymentModalOpen(false);
            setTimeout(() => {
              window.print();
            }, 500);
          }}
        />
      )}

      {/* Hidden Receipt for Printing */}
      {lastInvoice && (
        <div id="printable-area" className="hidden">
           <Receipt invoice={lastInvoice} />
        </div>
      )}
    </div>
  );
}

function Receipt({ invoice }: { invoice: Invoice }) {
  const { settings } = useStore();
  const barcodeRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (barcodeRef.current) {
      JsBarcode(barcodeRef.current, invoice.invoiceNumber, {
        format: "CODE128",
        width: 2,
        height: 40,
        displayValue: true
      });
    }
  }, [invoice]);

  return (
    <div className="w-[80mm] p-2 text-center font-mono text-sm leading-tight">
      <div className="font-bold text-lg mb-1">{settings.storeName}</div>
      <div className="text-xs mb-2">{settings.address}</div>
      <div className="text-xs mb-2">الرقم الضريبي: {settings.taxNumber}</div>
      
      <div className="border-b border-black my-2"></div>
      
      <div className="flex justify-between text-xs mb-1">
        <span>التاريخ: {new Date(invoice.date).toLocaleDateString('ar-SA')}</span>
        <span>الوقت: {new Date(invoice.date).toLocaleTimeString('ar-SA')}</span>
      </div>
      <div className="text-xs text-right mb-2">رقم الفاتورة: {invoice.invoiceNumber}</div>
      
      <div className="border-b border-black my-2"></div>
      
      <table className="w-full text-right text-xs">
        <thead>
          <tr>
            <th className="pb-1">الصنف</th>
            <th className="pb-1">الكمية</th>
            <th className="pb-1">السعر</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item, idx) => (
            <tr key={idx}>
              <td className="pb-1">{item.name}</td>
              <td className="pb-1">{item.quantity}</td>
              <td className="pb-1">{formatCurrency(item.price * item.quantity, settings.currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      
      <div className="border-b border-black my-2"></div>
      
      <div className="flex justify-between font-bold">
        <span>المجموع:</span>
        <span>{formatCurrency(invoice.subtotal, settings.currency)}</span>
      </div>
      <div className="flex justify-between">
        <span>الضريبة ({settings.taxRate}%):</span>
        <span>{formatCurrency(invoice.tax, settings.currency)}</span>
      </div>
      <div className="border-b border-black my-2"></div>
      <div className="flex justify-between text-lg font-bold">
        <span>الإجمالي:</span>
        <span>{formatCurrency(invoice.total, settings.currency)}</span>
      </div>
      
      <div className="mt-4 flex justify-center">
        <svg ref={barcodeRef}></svg>
      </div>
      
      <div className="mt-4 text-center text-xs">
        {settings.footerText}
      </div>
    </div>
  );
}

function PaymentModal({ total, onClose, onConfirm }: { total: number, onClose: () => void, onConfirm: (method: 'cash' | 'card' | 'split', split?: {cash: number, card: number}) => void }) {
  const [method, setMethod] = useState<'cash' | 'card' | 'split'>('cash');
  const [cashAmount, setCashAmount] = useState<string>('');
  const { settings } = useStore();

  const handleConfirm = () => {
    if (method === 'split') {
      const cash = parseFloat(cashAmount) || 0;
      const card = total - cash;
      onConfirm('split', { cash, card });
    } else {
      onConfirm(method);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white p-6 rounded-2xl w-96 shadow-xl">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold">إتمام الدفع</h3>
          <button onClick={onClose}><X className="w-5 h-5" /></button>
        </div>

        <div className="text-center mb-8">
          <div className="text-gray-500 text-sm mb-1">المبلغ المستحق</div>
          <div className="text-4xl font-bold text-blue-600">{formatCurrency(total, settings.currency)}</div>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-6">
          <button 
            onClick={() => setMethod('cash')}
            className={`p-3 rounded-xl border flex flex-col items-center gap-2 ${method === 'cash' ? 'border-blue-500 bg-blue-50 text-blue-600' : 'border-gray-200'}`}
          >
            <Banknote className="w-6 h-6" />
            <span className="text-sm font-bold">كاش</span>
          </button>
          <button 
            onClick={() => setMethod('card')}
            className={`p-3 rounded-xl border flex flex-col items-center gap-2 ${method === 'card' ? 'border-blue-500 bg-blue-50 text-blue-600' : 'border-gray-200'}`}
          >
            <CreditCard className="w-6 h-6" />
            <span className="text-sm font-bold">شبكة</span>
          </button>
          <button 
            onClick={() => setMethod('split')}
            className={`p-3 rounded-xl border flex flex-col items-center gap-2 ${method === 'split' ? 'border-blue-500 bg-blue-50 text-blue-600' : 'border-gray-200'}`}
          >
            <div className="flex"><Banknote className="w-4 h-4" /><CreditCard className="w-4 h-4" /></div>
            <span className="text-sm font-bold">مقسم</span>
          </button>
        </div>

        {method === 'split' && (
          <div className="mb-6 space-y-3 bg-gray-50 p-4 rounded-xl">
            <div>
              <label className="text-xs text-gray-500 block mb-1">مبلغ الكاش</label>
              <input 
                type="number" 
                value={cashAmount}
                onChange={(e) => setCashAmount(e.target.value)}
                className="w-full p-2 border rounded-lg"
                placeholder="0.00"
              />
            </div>
            <div className="flex justify-between text-sm">
              <span>المتبقي للشبكة:</span>
              <span className="font-bold">{formatCurrency(Math.max(0, total - (parseFloat(cashAmount) || 0)), settings.currency)}</span>
            </div>
          </div>
        )}

        <button 
          onClick={handleConfirm}
          className="w-full py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-colors"
        >
          تأكيد الدفع
        </button>
      </div>
    </div>
  );
}
