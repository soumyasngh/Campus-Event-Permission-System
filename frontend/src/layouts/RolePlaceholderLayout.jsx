import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function RolePlaceholderLayout({ roleTitle }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-8">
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
      <section className="flex flex-1 flex-col items-center justify-center text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{roleTitle}</h1>
        <p className="mt-2 text-slate-600">{roleTitle} pages will be added in a later task.</p>
      </section>
    </main>
  );
}

export default RolePlaceholderLayout;
