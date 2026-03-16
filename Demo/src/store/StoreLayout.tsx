import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { Home, Search, ShoppingCart, User, Menu } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function StoreLayout() {
  const { totalItems } = useCart();
  const navigate = useNavigate();

  return (
    <div className="flex justify-center h-[100dvh] bg-gray-50 overflow-hidden">
      <div className="w-full max-w-md bg-white h-full relative shadow-xl flex flex-col font-sans">
        {/* Header */}
        <header className="bg-white text-black p-4 sticky top-0 z-20 flex justify-center items-center border-b border-gray-200">
          <h1 
            className="text-xl font-bold tracking-[0.2em] uppercase cursor-pointer" 
            onClick={() => navigate('/')}
          >
            GolfMiniMall
          </h1>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto pb-20 bg-white">
          <Outlet />
        </main>

        {/* Bottom Navigation */}
        <nav className="absolute bottom-0 w-full bg-white border-t border-gray-200 flex justify-around items-center py-3 pb-safe z-20">
          <NavLink
            to="/"
            className={({ isActive }) =>
              `flex flex-col items-center p-2 text-[10px] uppercase tracking-wider transition-colors ${
                isActive ? 'text-black font-semibold' : 'text-gray-400 hover:text-gray-600'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Home size={22} strokeWidth={isActive ? 2 : 1.5} className="mb-1.5" />
                <span>首页</span>
              </>
            )}
          </NavLink>
          
          <NavLink
            to="/category"
            className={({ isActive }) =>
              `flex flex-col items-center p-2 text-[10px] uppercase tracking-wider transition-colors ${
                isActive ? 'text-black font-semibold' : 'text-gray-400 hover:text-gray-600'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Search size={22} strokeWidth={isActive ? 2 : 1.5} className="mb-1.5" />
                <span>分类</span>
              </>
            )}
          </NavLink>

          <NavLink
            to="/cart"
            className={({ isActive }) =>
              `flex flex-col items-center p-2 text-[10px] uppercase tracking-wider transition-colors relative ${
                isActive ? 'text-black font-semibold' : 'text-gray-400 hover:text-gray-600'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div className="relative">
                  <ShoppingCart size={22} strokeWidth={isActive ? 2 : 1.5} className="mb-1.5" />
                  {totalItems > 0 && (
                    <span className="absolute -top-1.5 -right-2 bg-black text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full min-w-[16px] text-center">
                      {totalItems}
                    </span>
                  )}
                </div>
                <span>购物车</span>
              </>
            )}
          </NavLink>

          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `flex flex-col items-center p-2 text-[10px] uppercase tracking-wider transition-colors ${
                isActive ? 'text-black font-semibold' : 'text-gray-400 hover:text-gray-600'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <User size={22} strokeWidth={isActive ? 2 : 1.5} className="mb-1.5" />
                <span>我的</span>
              </>
            )}
          </NavLink>
        </nav>
      </div>
    </div>
  );
}
