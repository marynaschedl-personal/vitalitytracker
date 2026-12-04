import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { useLanguage } from '@/lib/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Eye, EyeOff } from 'lucide-react';

export default function Register() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const returningToPilot = params.get('next') === 'pilot';
  const { register } = useAuth();
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  async function handleRegister(e) {
    e.preventDefault();
    setError('');
    setSuccess(false);

    // Validation
    if (!email || !password || !confirmPassword) {
      setError(t('register_error_all_fields'));
      return;
    }

    if (password !== confirmPassword) {
      setError(t('register_error_passwords_match'));
      return;
    }

    if (password.length < 8) {
      setError(t('register_error_password_length'));
      return;
    }

    if (!email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
      setError(t('register_error_invalid_email'));
      return;
    }

    setLoading(true);

    try {
      await register(email, password);
      if (returningToPilot) {
        navigate('/pilot');
        return;
      }
      setSuccess(true);
      setTimeout(() => navigate('/'), 2500);
    } catch (err) {
      setError(err.message || t('register_error_failed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f7f6f0] text-[#23372d] px-4 py-10">
      <div className="max-w-md w-full">
        <div className="mb-5 text-center"><Link to="/" className="text-sm text-[#294d3a] underline underline-offset-4">Vitality Tracker</Link></div>
        <div className="text-center mb-6">
          <h1 className="font-serif text-3xl font-semibold text-[#23372d] mb-2">{t('register_app_name')}</h1>
          <p className="text-[#52655a]">{t('register_title')}</p>
        </div>

        {success ? (
          <div className="bg-[#fffefa] border border-[#dce4d9] rounded-2xl p-8 flex flex-col items-center justify-center">
            <div className="w-12 h-12 border-4 border-[#dce4d9] border-t-[#294d3a] rounded-full animate-spin mb-6" />
            <h2 className="text-xl font-bold text-[#23372d] mb-2">{t('register_loading_heading')}</h2>
            <p className="text-sm text-[#52655a] text-center">{t('register_loading_message')}</p>
          </div>
        ) : (
          <form onSubmit={handleRegister} className="bg-[#fffefa] border border-[#dce4d9] rounded-2xl p-6 sm:p-8 space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#23372d] mb-2">{t('register_email_label')}</label>
              <Input
                className="min-h-11 border-[#cbd6c9] bg-[#fffefa] text-[#23372d] placeholder:text-[#52655a] focus-visible:ring-[#719378] pr-10"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('register_email_placeholder')}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#23372d] mb-2">{t('register_password_label')}</label>
              <div className="relative">
                <Input
                className="min-h-11 border-[#cbd6c9] bg-[#fffefa] text-[#23372d] placeholder:text-[#52655a] focus-visible:ring-[#719378] pr-10"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('register_password_placeholder')}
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

            <div>
              <label className="block text-sm font-medium text-[#23372d] mb-2">{t('register_confirm_password_label')}</label>
              <div className="relative">
                <Input
                className="min-h-11 border-[#cbd6c9] bg-[#fffefa] text-[#23372d] placeholder:text-[#52655a] focus-visible:ring-[#719378] pr-10"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t('register_confirm_password_placeholder')}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#52655a] hover:text-[#23372d] transition-colors"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-[#fae8e2] border border-[#e7c5b9] rounded-lg text-sm text-[#8b3020]">
                {error}
              </div>
            )}

            <Button type="submit" disabled={loading} className="w-full min-h-11 rounded-full bg-[#294d3a] text-white hover:bg-[#183b2a]">
              {loading ? t('register_creating') : t('register_register_btn')}
            </Button>

            <p className="text-xs text-[#52655a] text-center mt-4">
              {t('register_have_account')}{' '}
              <Link to={returningToPilot ? '/login?next=pilot' : '/login'} className="text-[#294d3a] hover:underline font-medium">
                {t('register_login_link')}
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
