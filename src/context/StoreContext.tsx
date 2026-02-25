import React, { createContext, useContext, useEffect, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { toast } from 'sonner';
import { saveInvoiceToSheets } from '@/services/sheets';

// Types
export type ProductType = 'unit' | 'weight';

export interface Product {
  id: string;
  name: string;
  price: number;
  cost: number;
  barcode: string;
  category: string;
  type: ProductType;
  stock: number;
  image?: string;
}

export interface CartItem extends Product {
  cartId: string;
  quantity: number;
  discount: number; // Percentage
  note?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  points: number;
  totalSpent: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  date: string;
  items: CartItem[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  paymentMethod: 'cash' | 'card' | 'split';
  splitDetails?: { cash: number; card: number };
  customerId?: string;
  status: 'paid' | 'refunded' | 'partial_refund';
}

export interface Settings {
  storeName: string;
  taxNumber: string;
  currency: string;
  taxRate: number; // Percentage (e.g., 15)
  logo?: string;
  address?: string;
  phone?: string;
  footerText?: string;
}

interface StoreContextType {
  products: Product[];
  cart: CartItem[];
  customers: Customer[];
  invoices: Invoice[];
  settings: Settings;
  addProduct: (product: Product) => void;
  updateProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;
  addToCart: (product: Product, quantity?: number, weight?: number) => void;
  removeFromCart: (cartId: string) => void;
  updateCartItemQuantity: (cartId: string, quantity: number) => void;
  clearCart: () => void;
  checkout: (paymentMethod: 'cash' | 'card' | 'split', splitDetails?: { cash: number; card: number }, customerId?: string) => Invoice;
  updateSettings: (settings: Settings) => void;
  addCustomer: (customer: Customer) => void;
  refundInvoice: (invoiceId: string, items?: CartItem[]) => void;
  searchProduct: (query: string) => Product[];
  getDailyStats: () => { sales: number; orders: number; cash: number; card: number };
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

const DEFAULT_SETTINGS: Settings = {
  storeName: 'متجري الذكي',
  taxNumber: '300000000000003',
  currency: 'SAR',
  taxRate: 15,
  footerText: 'شكراً لزيارتكم',
};

const MOCK_PRODUCTS: Product[] = [
  { id: '1', name: 'برجر دجاج', price: 25, cost: 15, barcode: '1001', category: 'وجبات', type: 'unit', stock: 100 },
  { id: '2', name: 'برجر لحم', price: 30, cost: 18, barcode: '1002', category: 'وجبات', type: 'unit', stock: 80 },
  { id: '3', name: 'بطاطس مقلية', price: 10, cost: 4, barcode: '1003', category: 'مقبلات', type: 'unit', stock: 200 },
  { id: '4', name: 'بيبسي', price: 5, cost: 2, barcode: '1004', category: 'مشروبات', type: 'unit', stock: 150 },
  { id: '5', name: 'تفاح أحمر', price: 8, cost: 5, barcode: '2001', category: 'فواكه', type: 'weight', stock: 50 },
  { id: '6', name: 'موز', price: 6, cost: 3, barcode: '2002', category: 'فواكه', type: 'weight', stock: 60 },
];

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Initialize state from localStorage or defaults
  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem('products');
    return saved ? JSON.parse(saved) : MOCK_PRODUCTS;
  });

  const [cart, setCart] = useState<CartItem[]>([]);
  
  const [customers, setCustomers] = useState<Customer[]>(() => {
    const saved = localStorage.getItem('customers');
    return saved ? JSON.parse(saved) : [];
  });

  const [invoices, setInvoices] = useState<Invoice[]>(() => {
    const saved = localStorage.getItem('invoices');
    return saved ? JSON.parse(saved) : [];
  });

  const [settings, setSettings] = useState<Settings>(() => {
    const saved = localStorage.getItem('settings');
    return saved ? JSON.parse(saved) : DEFAULT_SETTINGS;
  });

  // Persist to localStorage
  useEffect(() => localStorage.setItem('products', JSON.stringify(products)), [products]);
  useEffect(() => localStorage.setItem('customers', JSON.stringify(customers)), [customers]);
  useEffect(() => localStorage.setItem('invoices', JSON.stringify(invoices)), [invoices]);
  useEffect(() => localStorage.setItem('settings', JSON.stringify(settings)), [settings]);

  const addProduct = (product: Product) => {
    setProducts([...products, { ...product, id: uuidv4() }]);
    toast.success('تم إضافة المنتج بنجاح');
  };

  const updateProduct = (updatedProduct: Product) => {
    setProducts(products.map(p => p.id === updatedProduct.id ? updatedProduct : p));
    toast.success('تم تحديث المنتج');
  };

  const deleteProduct = (id: string) => {
    setProducts(products.filter(p => p.id !== id));
    toast.success('تم حذف المنتج');
  };

  const addToCart = (product: Product, quantity = 1, weight?: number) => {
    const existingItem = cart.find(item => item.id === product.id && !item.note); // Simple check, can be improved
    
    if (product.type === 'weight' && weight) {
      // For weight products, we usually treat them as separate line items or update weight
      // Here we'll treat quantity as 1 and price as calculated price for simplicity in cart logic,
      // OR we treat quantity as weight. Let's treat quantity as weight for weight products.
      // Wait, standard POS: Quantity is 1, Price is (PricePerKg * Weight).
      // Let's go with: Quantity = 1, but we store the weight.
      
      const priceForWeight = product.price * weight;
      
      setCart([...cart, { 
        ...product, 
        cartId: uuidv4(), 
        quantity: weight, // Storing weight in quantity for weight items
        price: product.price, // Keep original price per unit/kg
        discount: 0 
      }]);
    } else {
      if (existingItem && product.type === 'unit') {
        setCart(cart.map(item => 
          item.cartId === existingItem.cartId 
            ? { ...item, quantity: item.quantity + quantity } 
            : item
        ));
      } else {
        setCart([...cart, { 
          ...product, 
          cartId: uuidv4(), 
          quantity: quantity, 
          discount: 0 
        }]);
      }
    }
    toast.success('تمت الإضافة للسلة');
  };

  const removeFromCart = (cartId: string) => {
    setCart(cart.filter(item => item.cartId !== cartId));
  };

  const updateCartItemQuantity = (cartId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(cartId);
      return;
    }
    setCart(cart.map(item => item.cartId === cartId ? { ...item, quantity } : item));
  };

  const clearCart = () => setCart([]);

  const checkout = (paymentMethod: 'cash' | 'card' | 'split', splitDetails?: { cash: number; card: number }, customerId?: string) => {
    const subtotal = cart.reduce((sum, item) => {
      const itemTotal = item.type === 'weight' 
        ? item.price * item.quantity // quantity is weight
        : item.price * item.quantity;
      return sum + itemTotal;
    }, 0);
    
    const tax = subtotal * (settings.taxRate / 100);
    const total = subtotal + tax;

    const newInvoice: Invoice = {
      id: uuidv4(),
      invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
      date: new Date().toISOString(),
      items: [...cart],
      subtotal,
      tax,
      discount: 0,
      total,
      paymentMethod,
      splitDetails,
      customerId,
      status: 'paid'
    };

    setInvoices([newInvoice, ...invoices]);
    
    // Update stock
    const newProducts = [...products];
    cart.forEach(item => {
      const productIndex = newProducts.findIndex(p => p.id === item.id);
      if (productIndex > -1) {
        newProducts[productIndex].stock -= item.quantity;
      }
    });
    setProducts(newProducts);

    // Update customer points
    if (customerId) {
      const customerIndex = customers.findIndex(c => c.id === customerId);
      if (customerIndex > -1) {
        const newCustomers = [...customers];
        newCustomers[customerIndex].points += Math.floor(total); // 1 point per currency unit
        newCustomers[customerIndex].totalSpent += total;
        setCustomers(newCustomers);
      }
    }

    clearCart();
    toast.success('تمت عملية الدفع بنجاح');

    // حفظ تلقائي في Google Sheets
    saveInvoiceToSheets(newInvoice, newProducts, customers);

    return newInvoice;
  };

  const updateSettings = (newSettings: Settings) => {
    setSettings(newSettings);
    toast.success('تم حفظ الإعدادات');
  };

  const addCustomer = (customer: Customer) => {
    setCustomers([...customers, { ...customer, id: uuidv4() }]);
    toast.success('تم إضافة العميل');
  };

  const refundInvoice = (invoiceId: string, itemsToRefund?: CartItem[]) => {
    // Simplified refund logic: Full refund for now
    setInvoices(invoices.map(inv => 
      inv.id === invoiceId ? { ...inv, status: 'refunded' } : inv
    ));
    
    // Restore stock logic would go here
    toast.success('تم استرجاع الفاتورة');
  };

  const searchProduct = (query: string) => {
    const lowerQuery = query.toLowerCase();
    return products.filter(p => 
      p.name.toLowerCase().includes(lowerQuery) || 
      p.barcode.includes(lowerQuery)
    );
  };

  const getDailyStats = () => {
    const today = new Date().toISOString().split('T')[0];
    const dailyInvoices = invoices.filter(inv => inv.date.startsWith(today) && inv.status === 'paid');
    
    return {
      sales: dailyInvoices.reduce((sum, inv) => sum + inv.total, 0),
      orders: dailyInvoices.length,
      cash: dailyInvoices.filter(inv => inv.paymentMethod === 'cash').reduce((sum, inv) => sum + inv.total, 0) + 
            dailyInvoices.filter(inv => inv.paymentMethod === 'split').reduce((sum, inv) => sum + (inv.splitDetails?.cash || 0), 0),
      card: dailyInvoices.filter(inv => inv.paymentMethod === 'card').reduce((sum, inv) => sum + inv.total, 0) + 
            dailyInvoices.filter(inv => inv.paymentMethod === 'split').reduce((sum, inv) => sum + (inv.splitDetails?.card || 0), 0),
    };
  };

  return (
    <StoreContext.Provider value={{
      products, cart, customers, invoices, settings,
      addProduct, updateProduct, deleteProduct,
      addToCart, removeFromCart, updateCartItemQuantity, clearCart,
      checkout, updateSettings, addCustomer, refundInvoice,
      searchProduct, getDailyStats
    }}>
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used within a StoreProvider');
  return context;
};
