import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { apiClient } from '@/api/apiClient';
import { useLanguage } from '@/lib/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Eye, EyeOff } from 'lucide-react';

export default function ResetPassword() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!token) {
      setError(t('reset_invalid_heading'));
    }
  }, [token, t]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError(t('reset_error_passwords_match'));
      return;
    }

    if (password.length < 8) {
      setError(t('reset_error_password_length'));
      return;
    }

    setLoading(true);

    try {
      await apiClient.entities.User.resetPassword(token, password);
      setSuccess(true);
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      setError(err.message || t('reset_error_failed'));
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f6f0] text-[#23372d] px-4 py-10">
        <div className="max-w-md w-full">
          <div className="mb-5 text-center"><Link to="/" className="text-sm text-[#294d3a] underline underline-offset-4">Vitality Tracker</Link></div>
        <div className="text-center mb-6">
            <h1 className="font-serif text-3xl font-semibold text-[#23372d] mb-2">{t('reset_app_name')}</h1>
            <p className="text-[#52655a]">{t('reset_title')}</p>
          </div>

          <div className="bg-card border border-border rounded-lg p-6 text-center">
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
              <p className="text-sm text-destructive font-medium">{t('reset_invalid_heading')}</p>
              <p className="text-xs text-destructive mt-1">
                {t('reset_invalid_message')}
              </p>
            </div>
            <Link to="/forgot-password">
              <Button className="w-full mt-4">{t('reset_new_link')}</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f7f6f0] text-[#23372d] px-4 py-10">
      <div className="max-w-md w-full">
        <div className="text-center mb-6">
          <h1 className="font-serif text-3xl font-semibold text-[#23372d] mb-2">{t('reset_app_name')}</h1>
          <p className="text-[#52655a]">{t('reset_create_title')}</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-[#fffefa] border border-[#dce4d9] rounded-2xl p-6 sm:p-8 space-y-4">
          {!success ? (
            <>
              <div>
                <label className="block text-sm font-medium text-[#23372d] mb-2">{t('reset_new_password_label')}</label>
                <div className="relative">
                  <Input
                className="min-h-11 border-[#cbd6c9] bg-[#fffefa] text-[#23372d] placeholder:text-[#52655a] focus-visible:ring-[#719378] pr-10"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('reset_password_placeholder')}
                    required
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#52655a] hover:text-[#23372d] transition-colors disabled:opacity-50"
                    disabled={loading}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#23372d] mb-2">{t('reset_confirm_password_label')}</label>
                <div className="relative">
                  <Input
                className="min-h-11 border-[#cbd6c9] bg-[#fffefa] text-[#23372d] placeholder:text-[#52655a] focus-visible:ring-[#719378] pr-10"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t('reset_confirm_placeholder')}
                    required
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#52655a] hover:text-[#23372d] transition-colors disabled:opacity-50"
                    disabled={loading}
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
                {loading ? t('reset_resetting') : t('reset_button')}
              </Button>
            </>
          ) : (
            <div className="text-center space-y-4">
              <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-lg">
                <p className="text-sm text-green-600 font-medium">{t('reset_success_heading')}</p>
                <p className="text-xs text-green-600 mt-1">
                  {t('reset_success_message')}
                </p>
              </div>
            </div>
          )}

          {!success && (
            <div className="text-center text-xs text-[#52655a] mt-4">
              <Link to="/login" className="text-[#294d3a] hover:underline font-medium">
                {t('reset_back_to_login')}
              </Link>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
