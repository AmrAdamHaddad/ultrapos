import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { StoreProvider } from '@/context/StoreContext';
import { Toaster } from 'sonner';
import Layout from '@/components/Layout';
import POS from '@/pages/POS';
import Dashboard from '@/pages/Dashboard';
import Products from '@/pages/Products';
import Settings from '@/pages/Settings';
import Reports from '@/pages/Reports';

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <Toaster position="top-center" richColors />
        <Layout>
          <Routes>
            <Route path="/" element={<POS />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/products" element={<Products />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </StoreProvider>
  );
}
