import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { useLanguage } from '@/lib/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Eye, EyeOff } from 'lucide-react';

export default function Login() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const returningToPilot = params.get('next') === 'pilot';
  const { login } = useAuth();
  const { t, lang } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await login(email, password);
      navigate(returningToPilot ? '/pilot' : '/');
    } catch (err) {
      setError(t('login_error'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f7f6f0] text-[#23372d] px-4 py-10">
      <div className="max-w-md w-full">
        <div className="mb-5 text-center"><Link to="/" className="text-sm text-[#294d3a] underline underline-offset-4">Vitality Tracker</Link></div>
        <div className="text-center mb-6">
          <h1 className="font-serif text-3xl font-semibold text-[#23372d] mb-2">{t('login_app_name')}</h1>
          <p className="text-[#52655a]">{lang === "en" ? 'Know what you eat. Build your own balance.' : 'Знайте, что едите. Найдите свой баланс.'}</p>
        </div>

        <form onSubmit={handleLogin} className="bg-[#fffefa] border border-[#dce4d9] rounded-2xl p-6 sm:p-8 space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#23372d] mb-2">{t('login_email_label')}</label>
            <Input
                className="min-h-11 border-[#cbd6c9] bg-[#fffefa] text-[#23372d] placeholder:text-[#52655a] focus-visible:ring-[#719378] pr-10"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#23372d] mb-2">{t('login_password_label')}</label>
            <div className="relative">
              <Input
                className="min-h-11 border-[#cbd6c9] bg-[#fffefa] text-[#23372d] placeholder:text-[#52655a] focus-visible:ring-[#719378] pr-10"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#52655a] hover:text-[#23372d] transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-[#fae8e2] border border-[#e7c5b9] rounded-lg text-sm text-[#8b3020]">
              {error}
            </div>
          )}

          <Button type="submit" disabled={loading} className="w-full min-h-11 rounded-full bg-[#294d3a] text-white hover:bg-[#183b2a]">
            {loading ? t('login_logging_in') : t('login_login_btn')}
          </Button>

          <div className="text-center text-xs">
            <Link to="/forgot-password" className="text-[#294d3a] hover:underline font-medium">
              {t('login_forgot_password')}
            </Link>
          </div>

          <div className="space-y-2 text-xs text-[#52655a] text-center mt-4">
            <p>
              {t('login_no_account')}{' '}
              <Link to={returningToPilot ? '/register?next=pilot' : '/register'} className="text-[#294d3a] hover:underline font-medium">
                {t('login_create_account')}
              </Link>
            </p>
          </div>
        </form>

      </div>
    </div>
  );
}
