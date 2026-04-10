import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import AdminLayout from './pages/AdminLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import ProductForm from './pages/ProductForm';
import Categories from './pages/Categories';
import Brands from './pages/Brands';
import Labels from './pages/Labels';
import Announcements from './pages/Announcements';
import Ads from './pages/Ads';
import Orders from './pages/Orders';
import Users from './pages/Users';
import Settings from './pages/Settings';
import Inventory from './pages/Inventory';
import InventoryDetail from './pages/InventoryDetail';
import Shipping from './pages/Shipping';
import HelpConfig from './pages/HelpConfig';

function ProtectedRoutes() {
  const { isAuthenticated, mustChangePassword } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (mustChangePassword) {
    return <Login />;
  }

  return (
    <Routes>
      <Route path="/" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="products" element={<Products />} />
        <Route path="add-product" element={<ProductForm />} />
        <Route path="edit-product/:id" element={<ProductForm />} />
        <Route path="categories" element={<Categories />} />
        <Route path="brands" element={<Brands />} />
        <Route path="labels" element={<Labels />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="inventory/:id" element={<InventoryDetail />} />
        <Route path="ads" element={<Ads />} />
        <Route path="announcements" element={<Announcements />} />
        <Route path="orders" element={<Orders />} />
        <Route path="shipping" element={<Shipping />} />
        <Route path="users" element={<Users />} />
        <Route path="help-config" element={<HelpConfig />} />
        <Route path="settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}

function LoginRoute() {
  const { isAuthenticated, mustChangePassword } = useAuth();

  if (isAuthenticated && !mustChangePassword) {
    return <Navigate to="/" replace />;
  }

  return <Login />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginRoute />} />
          <Route path="/*" element={<ProtectedRoutes />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
