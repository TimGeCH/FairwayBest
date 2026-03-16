import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Package, ShoppingCart, Users, Settings, LogOut, PlusSquare } from 'lucide-react';

export default function AdminLayout() {
  const navigate = useNavigate();

  const navItems = [
    { to: '/admin', icon: <LayoutDashboard size={18} strokeWidth={1.5} />, label: '仪表盘', end: true },
    { to: '/admin/products', icon: <Package size={18} strokeWidth={1.5} />, label: '商品管理' },
    { to: '/admin/add-product', icon: <PlusSquare size={18} strokeWidth={1.5} />, label: '上架商品' },
    { to: '/admin/orders', icon: <ShoppingCart size={18} strokeWidth={1.5} />, label: '订单管理' },
    { to: '/admin/users', icon: <Users size={18} strokeWidth={1.5} />, label: '客户管理' },
    { to: '/admin/settings', icon: <Settings size={18} strokeWidth={1.5} />, label: '设置' },
  ];

  return (
    <div className="flex h-screen bg-gray-50 font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-6 flex items-center gap-3 border-b border-gray-200">
          <div className="w-8 h-8 bg-black flex items-center justify-center text-white font-bold uppercase tracking-widest">
            G
          </div>
          <h1 className="text-sm font-bold text-black uppercase tracking-widest">后台管理</h1>
        </div>
        
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 transition-colors text-xs uppercase tracking-widest font-bold ${
                  isActive
                    ? 'bg-black text-white'
                    : 'text-gray-500 hover:bg-gray-100 hover:text-black'
                }`
              }
            >
              {item.icon}
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-200">
          <button 
            onClick={() => navigate('/')}
            className="flex items-center gap-3 px-4 py-3 w-full text-left text-gray-500 hover:bg-gray-100 hover:text-black transition-colors text-xs uppercase tracking-widest font-bold"
          >
            <LogOut size={18} strokeWidth={1.5} />
            返回商城
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-8">
          <h2 className="text-xs font-bold uppercase tracking-widest text-black">控制面板</h2>
          <div className="flex items-center gap-4">
            <div className="w-8 h-8 bg-black flex items-center justify-center text-white text-xs font-bold uppercase tracking-widest">
              AD
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-y-auto p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
