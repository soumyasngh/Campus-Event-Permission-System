import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { getLoginRedirect, getRoleRoute } from '../../utils/roleRoutes.js';
import { validateLoginCredentials } from '../../utils/loginValidation.js';

function LoginPage() {
  const { session, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const existingRoleRoute = getLoginRedirect(session);
  if (existingRoleRoute) return <Navigate to={existingRoleRoute} replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    const validationMessage = validateLoginCredentials(email, password);
    if (validationMessage) {
      setErrorMessage(validationMessage);
      return;
    }

    setIsSubmitting(true);
    try {
      const loggedInUser = await login(email.trim(), password);
      const destination = getRoleRoute(loggedInUser.role);
      if (!destination) {
        setErrorMessage('Your account has an unsupported role. Contact your administrator.');
        return;
      }
      const attempted = location.state?.from;
      const redirectTo = attempted?.pathname === destination
        ? `${attempted.pathname}${attempted.search ?? ''}${attempted.hash ?? ''}`
        : destination;
      navigate(redirectTo, { replace: true });
    } catch (error) {
      const status = error.response?.status;
      const serverMessage = error.response?.data?.message;
      if (status === 401) {
        setErrorMessage('The email or password is incorrect.');
      } else if (status === 400) {
        setErrorMessage(serverMessage || 'Check your email address and password.');
      } else if (!error.response) {
        setErrorMessage('Unable to reach the server. Check your connection and try again.');
      } else {
        setErrorMessage(serverMessage || 'We could not sign you in. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="page-shell bg-slate-50">
      <section className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-blue-700">Campus Events</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">Sign in to your account</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">Use the account provided by your college administrator.</p>

        <form className="mt-8 space-y-5" onSubmit={handleSubmit} noValidate>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="email">Email address</label>
            <input
              autoComplete="username"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 disabled:bg-slate-50"
              disabled={isSubmitting}
              id="email"
              name="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@college.edu"
              type="email"
              value={email}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="password">Password</label>
            <div className="relative">
              <input
                autoComplete="current-password"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-3 pr-20 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 disabled:bg-slate-50"
                disabled={isSubmitting}
                id="password"
                name="password"
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                type={showPassword ? 'text' : 'password'}
                value={password}
              />
              <button
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-3 text-sm font-medium text-slate-600 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                disabled={isSubmitting}
                onClick={() => setShowPassword((visible) => !visible)}
                type="button"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {errorMessage && (
            <p aria-live="polite" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
              {errorMessage}
            </p>
          )}

          <button
            className="flex w-full items-center justify-center rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white transition hover:bg-blue-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-not-allowed disabled:bg-blue-400"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  );
}

export default LoginPage;
