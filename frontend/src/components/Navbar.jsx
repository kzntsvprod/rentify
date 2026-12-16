import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCatalogActive, setIsCatalogActive] = useState(false);

  const isStaff = user && (user.role === 'ADMIN' || user.role === 'MANAGER');
  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    if (location.pathname !== '/') {
      setIsCatalogActive(false);
      return;
    }

    const updateCatalogActive = () => {
      const catalogEl = document.getElementById('equipment-grid');
      if (!catalogEl) {
        setIsCatalogActive(false);
        return;
      }
      const rect = catalogEl.getBoundingClientRect();
      const triggerLine = window.innerHeight * 0.45;
      const isInCatalogBlock = rect.top <= triggerLine && rect.bottom >= 110;
      setIsCatalogActive(isInCatalogBlock);
    };

    updateCatalogActive();
    const timer = window.setTimeout(updateCatalogActive, 120);
    window.addEventListener('scroll', updateCatalogActive, { passive: true });
    window.addEventListener('resize', updateCatalogActive);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', updateCatalogActive);
      window.removeEventListener('resize', updateCatalogActive);
    };
  }, [location.pathname, location.hash]);

  const closeMenu = () => setMobileMenuOpen(false);

  const handleBrandClick = () => {
    closeMenu();
    if (location.pathname === '/') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCatalogClick = () => {
    closeMenu();
    if (location.pathname === '/') {
      document.getElementById('equipment-grid')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleLogout = () => {
    logout();
    closeMenu();
    navigate('/login');
  };

  const navClass = ({ isActive }) =>
    `whitespace-nowrap text-xs font-semibold uppercase tracking-[0.18em] transition ${
      isActive ? 'text-[#B8FF29]' : 'text-slate-400 hover:text-white'
    }`;

  const mobileNavClass = ({ isActive }) =>
    `py-2 text-xs font-bold uppercase tracking-[0.18em] ${
      isActive ? 'text-[#B8FF29]' : 'text-slate-200'
    }`;

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-[#080910]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6 md:gap-10">
          <Link to="/" onClick={handleBrandClick} className="group flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-gradient-to-br from-cyan-400 via-violet-500 to-fuchsia-500 p-[1px] shadow-[0_0_20px_rgba(139,92,246,0.45)] transition duration-300 group-hover:scale-105">
              <span className="flex h-full w-full items-center justify-center rounded-sm bg-[#0B0D18] font-display text-lg font-extrabold tracking-wider text-[#B8FF29]">
                RF
              </span>
            </span>
            <span className="font-display text-2xl font-extrabold uppercase tracking-[0.12em] text-white">
              RENT<span className="text-[#B8FF29]">IFY</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-5 md:flex lg:gap-7">
            <Link
              to="/#equipment-grid"
              onClick={handleCatalogClick}
              className={`whitespace-nowrap text-xs font-semibold uppercase tracking-[0.18em] transition ${
                isCatalogActive ? 'text-[#B8FF29]' : 'text-slate-400 hover:text-white'
              }`}
            >
              Каталог
            </Link>
            {user && (
              <NavLink to="/my-bookings" className={navClass}>
                Мої бронювання
              </NavLink>
            )}
            {isStaff && (
              <NavLink to="/manager" className={navClass}>
                Менеджер
              </NavLink>
            )}
            {isAdmin && (
              <NavLink to="/admin" className={navClass}>
                Управління
              </NavLink>
            )}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <div className="border-r border-white/10 pr-4 text-right">
                <p className="text-xs font-semibold tracking-wide text-white">{user.full_name}</p>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#B8FF29]">
                  {user.role}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex cursor-pointer items-center gap-2 rounded-sm border border-white/15 bg-white/[0.03] px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-200 transition hover:border-fuchsia-400/60 hover:bg-fuchsia-500/10 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Вийти
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-sm border border-white/15 bg-white/[0.03] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-slate-200 transition hover:border-white/40 hover:text-white"
              >
                Увійти
              </Link>
              <Link
                to="/register"
                className="rounded-sm bg-[#B8FF29] px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.16em] text-[#080910] shadow-[0_0_24px_rgba(184,255,41,0.3)] transition hover:bg-[#c8ff57] hover:shadow-[0_0_32px_rgba(184,255,41,0.5)]"
              >
                Реєстрація
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-sm border border-white/15 bg-white/5 text-white md:hidden"
          aria-label="Меню"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-white/10 bg-[#0B0D18] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            <Link
              to="/#equipment-grid"
              onClick={handleCatalogClick}
              className={`py-2 text-xs font-bold uppercase tracking-[0.18em] ${
                isCatalogActive ? 'text-[#B8FF29]' : 'text-slate-200'
              }`}
            >
              Каталог
            </Link>
            {user && (
              <NavLink to="/my-bookings" onClick={closeMenu} className={mobileNavClass}>
                Мої бронювання
              </NavLink>
            )}
            {isStaff && (
              <NavLink to="/manager" onClick={closeMenu} className={mobileNavClass}>
                Менеджер
              </NavLink>
            )}
            {isAdmin && (
              <NavLink to="/admin" onClick={closeMenu} className={mobileNavClass}>
                Управління
              </NavLink>
            )}

            <div className="mt-2 border-t border-white/10 pt-3">
              {user ? (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-white">{user.full_name}</p>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#B8FF29]">
                      {user.role}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex cursor-pointer items-center gap-1.5 rounded-sm border border-white/15 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-slate-200"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Вийти
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Link
                    to="/login"
                    onClick={closeMenu}
                    className="flex-1 rounded-sm border border-white/15 py-2.5 text-center text-xs font-bold uppercase tracking-[0.14em] text-white"
                  >
                    Увійти
                  </Link>
                  <Link
                    to="/register"
                    onClick={closeMenu}
                    className="flex-1 rounded-sm bg-[#B8FF29] py-2.5 text-center text-xs font-extrabold uppercase tracking-[0.14em] text-[#080910]"
                  >
                    Реєстрація
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
