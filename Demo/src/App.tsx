import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { CartProvider } from './context/CartContext';

// Storefront
import StoreLayout from './store/StoreLayout';
import Home from './store/Home';
import Category from './store/Category';
import Cart from './store/Cart';
import Checkout from './store/Checkout';
import Profile from './store/Profile';
import ProductDetail from './store/ProductDetail';
import OrdersList from './store/OrdersList';
import Favorites from './store/Favorites';
import Addresses from './store/Addresses';
import AddressForm from './store/AddressForm';
import Help from './store/Help';
import Logistics from './store/Logistics';
import ConfirmReceipt from './store/ConfirmReceipt';
import ReviewForm from './store/ReviewForm';
import ReturnForm from './store/ReturnForm';
import Payment from './store/Payment';
import CancelOrder from './store/CancelOrder';

// Admin
import AdminLayout from './admin/AdminLayout';
import Dashboard from './admin/Dashboard';
import Products from './admin/Products';
import AddProduct from './admin/AddProduct';
import Orders from './admin/Orders';
import Users from './admin/Users';
import Settings from './admin/Settings';

export default function App() {
  return (
    <CartProvider>
      <BrowserRouter>
        <Routes>
          {/* Storefront Routes */}
          <Route path="/" element={<StoreLayout />}>
            <Route index element={<Home />} />
            <Route path="category" element={<Category />} />
            <Route path="cart" element={<Cart />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="profile" element={<Profile />} />
          </Route>
          
          {/* Full Screen Storefront Routes */}
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/orders" element={<OrdersList />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/addresses" element={<Addresses />} />
          <Route path="/address-form" element={<AddressForm />} />
          <Route path="/help" element={<Help />} />
          <Route path="/logistics" element={<Logistics />} />
          <Route path="/confirm-receipt" element={<ConfirmReceipt />} />
          <Route path="/review-form" element={<ReviewForm />} />
          <Route path="/return-form" element={<ReturnForm />} />
          <Route path="/payment" element={<Payment />} />
          <Route path="/cancel-order" element={<CancelOrder />} />

          {/* Admin Routes */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="add-product" element={<AddProduct />} />
            <Route path="orders" element={<Orders />} />
            <Route path="users" element={<Users />} />
            <Route path="settings" element={<Settings />} />
            {/* Fallback for unimplemented admin routes */}
            <Route path="*" element={<div className="p-8 text-gray-500 text-xs uppercase tracking-widest font-bold">功能开发中...</div>} />
          </Route>

          {/* Catch all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </CartProvider>
  );
}
