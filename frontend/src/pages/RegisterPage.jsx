import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (fullName.trim().length < 2) {
      setError("Введіть ім'я (мінімум 2 символи)");
      return;
    }
    if (!email.trim()) {
      setError('Введіть коректний email');
      return;
    }
    if (password.length < 6) {
      setError('Пароль має містити щонайменше 6 символів');
      return;
    }

    setSubmitting(true);
    try {
      const registeredUser = await register(fullName.trim(), email.trim(), password);
      if (registeredUser?.role === 'ADMIN' || registeredUser?.role === 'MANAGER') {
        navigate('/admin');
      } else {
        navigate('/#equipment-grid');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#111322]/90 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-6">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-fuchsia-500 via-violet-500 to-cyan-400" />

        <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-cyan-300">
          // Новий профіль
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-wide text-white sm:text-4xl">
          Реєстрація
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Створіть акаунт для швидкого бронювання консолей, VR та гаджетів
        </p>

        {error && (
          <div className="mt-3.5 rounded-sm border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200 sm:text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
              Ім&apos;я та прізвище
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Іван Петренко"
              className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.18em] text-slate-300">
              Пароль
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Мінімум 6 символів"
              className="w-full rounded-sm border border-white/15 bg-[#090B14] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition focus:border-[#B8FF29] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 w-full cursor-pointer rounded-sm bg-[#B8FF29] py-3 text-xs font-extrabold uppercase tracking-[0.2em] text-[#080910] shadow-[0_0_24px_rgba(184,255,41,0.3)] transition hover:bg-[#c8ff57] hover:shadow-[0_0_36px_rgba(184,255,41,0.5)] disabled:opacity-60"
          >
            {submitting ? 'Створення...' : 'Зареєструватися'}
          </button>
        </form>

        <p className="mt-4 border-t border-white/10 pt-3.5 text-center text-xs uppercase tracking-[0.14em] text-slate-400">
          Вже є акаунт?{' '}
          <Link to="/login" className="font-bold text-[#B8FF29] transition hover:underline">
            Увійти
          </Link>
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;
