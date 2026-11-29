import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function RoleLayout({ children }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col px-5 py-6 sm:px-8 sm:py-8">
      <header className="flex items-center justify-between border-b border-slate-200 pb-5">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-blue-700">Campus Events</p>
        <button
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"
          onClick={handleLogout}
          type="button"
        >
          Logout
        </button>
      </header>
      <div className="flex-1">{children}</div>
    </main>
  );
}

export default RoleLayout;
