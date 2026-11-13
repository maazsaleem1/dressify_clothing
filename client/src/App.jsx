import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './contexts/AuthContext';
import { ConfirmProvider } from './components/ConfirmDialog';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Inventory from './pages/Inventory';
import BrandsCategories from './pages/BrandsCategories';
import Customers from './pages/Customers';
import Sales from './pages/Sales';
import Production from './pages/Production';
import Reports from './pages/Reports';
import Expenses from './pages/Expenses';
import Slider from './pages/Slider';
import Orders from './pages/Orders';
import Investors from './pages/Investors';
import Reviews from './pages/Reviews';

function App() {
  return (
    <AuthProvider>
      <ConfirmProvider>
      <Router
        future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true
        }}
      >
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: {
              background: '#363636',
              color: '#fff',
              borderRadius: '8px',
              padding: '16px',
              fontSize: '14px',
            },
            success: {
              duration: 3000,
              iconTheme: {
                primary: '#10b981',
                secondary: '#fff',
              },
              style: {
                background: '#10b981',
                color: '#fff',
              },
            },
            error: {
              duration: 4000,
              iconTheme: {
                primary: '#ef4444',
                secondary: '#fff',
              },
              style: {
                background: '#ef4444',
                color: '#fff',
              },
            },
          }}
        />
        <Routes>
          {/* Public Route */}
          <Route path="/login" element={<Login />} />

          {/* Protected Routes */}
          <Route
            path="/*"
            element={
              <ProtectedRoute>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/brands-categories" element={<BrandsCategories />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/sales" element={<Sales />} />
          <Route path="/production" element={<Production />} />
                    <Route path="/expenses" element={<Expenses />} />
          <Route path="/reports" element={<Reports />} />
                    <Route path="/slider" element={<Slider />} />
                    <Route path="/orders" element={<Orders />} />
                    <Route path="/reviews" element={<Reviews />} />
                    <Route path="/investors" element={<Investors />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
              </ProtectedRoute>
            }
          />
        </Routes>
    </Router>
      </ConfirmProvider>
    </AuthProvider>
  );
}

export default App;

