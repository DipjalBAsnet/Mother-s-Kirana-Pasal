import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();

  if (!user) return null;

  const isActive = (path) => location.pathname === path;

  return (
    <header className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-700 text-white shadow-md">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link to="/products" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-amber-400 text-emerald-950 font-extrabold flex items-center justify-center text-lg shadow-sm">
              K
            </span>
            <div>
              <span className="font-bold text-lg tracking-tight block leading-tight">
                {user.shopName}
              </span>
              <span className="text-[11px] text-emerald-100/90 block leading-none">
                Kirana Inventory &amp; POS
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-1.5 ml-2">
            <Link
              to="/sell"
              className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                isActive('/sell')
                  ? 'bg-amber-400 text-emerald-950 shadow-sm'
                  : 'text-emerald-100 hover:bg-white/10'
              }`}
            >
              Sell (POS)
            </Link>
            <Link
              to="/products"
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                isActive('/products')
                  ? 'bg-white/20 text-white shadow-sm'
                  : 'text-emerald-100 hover:bg-white/10'
              }`}
            >
              Inventory
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 bg-emerald-900/40 px-3 py-1.5 rounded-full border border-emerald-500/30">
            <span className="w-2 h-2 rounded-full bg-amber-400"></span>
            <span className="text-xs font-medium text-emerald-50">{user.name}</span>
          </div>
          <button
            onClick={logout}
            className="text-sm font-medium bg-white/10 hover:bg-rose-500 text-white px-3.5 py-1.5 rounded-lg border border-white/20 hover:border-rose-400 transition-colors cursor-pointer"
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
