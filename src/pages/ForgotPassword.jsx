import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { apiClient } from '@/api/apiClient';
import { useLanguage } from '@/lib/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await apiClient.entities.User.forgotPassword(email);
      setSuccess(true);

    } catch (err) {
      setError(t('forgot_error'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f7f6f0] text-[#23372d] px-4 py-10">
      <div className="max-w-md w-full">
        <div className="mb-5 text-center"><Link to="/" className="text-sm text-[#294d3a] underline underline-offset-4">Vitality Tracker</Link></div>
        <div className="text-center mb-6">
          <h1 className="font-serif text-3xl font-semibold text-[#23372d] mb-2">{t('forgot_app_name')}</h1>
          <p className="text-[#52655a]">{t('forgot_title')}</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-[#fffefa] border border-[#dce4d9] rounded-2xl p-6 sm:p-8 space-y-4">
          {!success ? (
            <>
              <p className="text-sm text-[#52655a] text-center mb-4">
                {t('forgot_description')}
              </p>

              <div>
                <label className="block text-sm font-medium text-[#23372d] mb-2">{t('forgot_email_label')}</label>
                <Input
                className="min-h-11 border-[#cbd6c9] bg-[#fffefa] text-[#23372d] placeholder:text-[#52655a] focus-visible:ring-[#719378] pr-10"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                  disabled={loading}
                />
              </div>

              {error && (
                <div className="p-3 bg-[#fae8e2] border border-[#e7c5b9] rounded-lg text-sm text-[#8b3020]">
                  {error}
                </div>
              )}

              <Button type="submit" disabled={loading} className="w-full min-h-11 rounded-full bg-[#294d3a] text-white hover:bg-[#183b2a]">
                {loading ? t('forgot_sending') : t('forgot_button')}
              </Button>
            </>
          ) : (
            <div className="text-center space-y-4">
              <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-lg">
                <p className="text-sm text-green-600 font-medium">{t('forgot_success_heading')}</p>
                <p className="text-xs text-green-600 mt-1">
                  {t('forgot_success_message').replace('{email}', email)}
                </p>
              </div>
              <Button onClick={() => navigate('/login')} className="w-full min-h-11 rounded-full bg-[#294d3a] text-white hover:bg-[#183b2a]">
                {t('forgot_back_to_login')}
              </Button>
            </div>
          )}

          <div className="text-center text-xs text-[#52655a] mt-4">
            <Link to="/login" className="text-[#294d3a] hover:underline font-medium">
              {t('forgot_back_to_login')}
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
