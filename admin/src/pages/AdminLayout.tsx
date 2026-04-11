import { useState, useEffect } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useCmsPreload } from '../hooks/useSharedData';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  Settings,
  ChevronDown,
  List,
  PlusSquare,
  Tag,
  Award,
  Bookmark,
  Megaphone,
  Image,
  Warehouse,
  Truck,
  HelpCircle,
  CheckCircle,
  XCircle,
  LogOut,
} from 'lucide-react';
import { subscribeToast } from '../utils/toast';
import { useAuth } from '../contexts/AuthContext';

interface ToastItem {
  id: number;
  text: string;
  type: 'success' | 'error';
}

const PRODUCT_ROUTES = ['/products', '/add-product', '/edit-product', '/categories', '/brands', '/labels'];

export default function AdminLayout() {
  useCmsPreload();
  const location = useLocation();
  const { logout, username } = useAuth();
  const isOnProductSection = PRODUCT_ROUTES.some(r => location.pathname.startsWith(r));
  const [productMenuOpen, setProductMenuOpen] = useState(isOnProductSection);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    return subscribeToast(({ text, type }) => {
      const id = Date.now();
      setToasts(prev => [...prev, { id, text, type }]);
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4500);
    });
  }, []);

  const subNavLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 pl-11 pr-4 py-2.5 transition-colors text-xs uppercase tracking-widest font-bold ${
      isActive ? 'bg-black text-white' : 'text-gray-500 hover:bg-gray-100 hover:text-black'
    }`;

  const topNavLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-4 py-3 transition-colors text-xs uppercase tracking-widest font-bold ${
      isActive ? 'bg-black text-white' : 'text-gray-500 hover:bg-gray-100 hover:text-black'
    }`;

  return (
    <div className="flex h-screen bg-gray-50 font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
        {/* Logo */}
        <div className="p-6 flex items-center gap-3 border-b border-gray-200">
          <div className="w-8 h-8 bg-black flex items-center justify-center text-white font-bold uppercase tracking-widest">
            G
          </div>
          <h1 className="text-sm font-bold text-black uppercase tracking-widest">后台管理</h1>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {/* 仪表盘 */}
          <NavLink to="/" end className={topNavLinkClass}>
            <LayoutDashboard size={18} strokeWidth={1.5} />
            仪表盘
          </NavLink>

          {/* 商品管理 — 折叠父项 */}
          <div>
            <button
              onClick={() => setProductMenuOpen(prev => !prev)}
              className={`w-full flex items-center gap-3 px-4 py-3 transition-colors text-xs uppercase tracking-widest font-bold ${
                isOnProductSection && !productMenuOpen
                  ? 'bg-black text-white'
                  : 'text-gray-500 hover:bg-gray-100 hover:text-black'
              }`}
            >
              <Package size={18} strokeWidth={1.5} />
              <span className="flex-1 text-left">商品管理</span>
              <ChevronDown
                size={14}
                strokeWidth={2}
                className={`transition-transform duration-200 ${productMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {productMenuOpen && (
              <div className="mt-1 space-y-0.5">
                <NavLink to="/products" end className={subNavLinkClass}>
                  <List size={15} strokeWidth={1.5} />
                  商品列表
                </NavLink>
                <NavLink to="/add-product" className={subNavLinkClass}>
                  <PlusSquare size={15} strokeWidth={1.5} />
                  上架商品
                </NavLink>
                <NavLink to="/categories" className={subNavLinkClass}>
                  <Tag size={15} strokeWidth={1.5} />
                  品类管理
                </NavLink>
                <NavLink to="/brands" className={subNavLinkClass}>
                  <Award size={15} strokeWidth={1.5} />
                  品牌管理
                </NavLink>
                <NavLink to="/labels" className={subNavLinkClass}>
                  <Bookmark size={15} strokeWidth={1.5} />
                  标签管理
                </NavLink>
              </div>
            )}
          </div>

          {/* 库存管理 */}
          <NavLink to="/inventory" className={topNavLinkClass}>
            <Warehouse size={18} strokeWidth={1.5} />
            库存管理
          </NavLink>

          {/* 广告管理 */}
          <NavLink to="/ads" className={topNavLinkClass}>
            <Image size={18} strokeWidth={1.5} />
            广告管理
          </NavLink>

          {/* 公告管理 */}
          <NavLink to="/announcements" className={topNavLinkClass}>
            <Megaphone size={18} strokeWidth={1.5} />
            公告管理
          </NavLink>

          {/* 订单管理 */}
          <NavLink to="/orders" className={topNavLinkClass}>
            <ShoppingCart size={18} strokeWidth={1.5} />
            订单管理
          </NavLink>

          {/* 运费管理 */}
          <NavLink to="/shipping" className={topNavLinkClass}>
            <Truck size={18} strokeWidth={1.5} />
            运费管理
          </NavLink>

          {/* 客户管理 */}
          <NavLink to="/users" className={topNavLinkClass}>
            <Users size={18} strokeWidth={1.5} />
            客户管理
          </NavLink>

          {/* 帮助与客服 */}
          <NavLink to="/help-config" className={topNavLinkClass}>
            <HelpCircle size={18} strokeWidth={1.5} />
            帮助与客服
          </NavLink>

          {/* 设置 */}
          <NavLink to="/settings" className={topNavLinkClass}>
            <Settings size={18} strokeWidth={1.5} />
            设置
          </NavLink>
        </nav>

        <div className="p-4 border-t border-gray-200">
          <div className="px-4 py-3 text-gray-400 text-[10px] uppercase tracking-widest font-bold">
            Fairway Beast Admin v1.0
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-8">
          <h2 className="text-xs font-bold uppercase tracking-widest text-black">控制面板</h2>
          <div className="flex items-center gap-4">
            <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
              {username}
            </span>
            <button
              onClick={logout}
              className="flex items-center gap-2 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-gray-500 hover:text-black hover:bg-gray-100 transition-colors"
              title="Sign out"
            >
              <LogOut size={14} strokeWidth={1.5} />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8">
          <Outlet />
        </div>
      </main>

      {/* Toast notifications — fixed bottom-right */}
      <div className="fixed bottom-6 right-6 flex flex-col gap-3 z-50 pointer-events-none">
        {toasts.map(t => (
          <div
            key={t.id}
            className={`flex items-center gap-3 px-5 py-3.5 border text-xs font-bold uppercase tracking-widest shadow-lg pointer-events-auto
              animate-[slideIn_0.25s_ease-out]
              ${t.type === 'success'
                ? 'bg-white border-black text-black'
                : 'bg-black border-black text-white'
              }`}
          >
            {t.type === 'success'
              ? <CheckCircle size={16} strokeWidth={2} className="shrink-0" />
              : <XCircle size={16} strokeWidth={2} className="shrink-0" />
            }
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
