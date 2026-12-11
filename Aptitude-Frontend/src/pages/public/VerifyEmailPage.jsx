import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Mail, XCircle } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { ErrorBanner, LoadingState } from '../../components/ui/StateViews';
import { useAuth } from '../../context/AuthContext';
import {
  confirmEmailVerification,
  requestEmailVerification,
} from '../../api/emailAuthApi';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { user, isAuthenticated } = useAuth();

  const [status, setStatus] = useState(token ? 'verifying' : 'idle'); // idle | verifying | success | error
  const [message, setMessage] = useState('');
  const [resendEmail, setResendEmail] = useState(user?.email || '');
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const [resendError, setResendError] = useState('');

  useEffect(() => {
    if (user?.email && !resendEmail) {
      setResendEmail(user.email);
    }
  }, [user, resendEmail]);

  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    setStatus('verifying');
    setMessage('');

    confirmEmailVerification(token)
      .then((res) => {
        if (!active) return;
        setStatus('success');
        setMessage(res?.message || 'Your email address has been verified.');
      })
      .catch((err) => {
        if (!active) return;
        setStatus('error');
        setMessage(err.message || 'Email verification failed or the link has expired.');
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleResend = async (e) => {
    e.preventDefault();
    setResendError('');
    setResendMessage('');
    const targetEmail = (resendEmail || user?.email || '').trim();
    if (!targetEmail) {
      setResendError('Please enter your registered email address.');
      return;
    }

    setResending(true);
    try {
      const res = await requestEmailVerification(targetEmail);
      setResendMessage(
        res?.message || 'Verification email requested. Please check your inbox.'
      );
    } catch (err) {
      setResendError(err.message || 'Unable to send verification email.');
    } finally {
      setResending(false);
    }
  };

  if (status === 'verifying') {
    return (
      <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <LoadingState label="Verifying your email address with KnowU..." />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Email Verification</h1>
          <p className="mt-2 text-sm text-slate-600">
            Verify your KnowU email identity to secure your account.
          </p>
        </div>

        <Card className="space-y-5">
          {status === 'success' && (
            <div className="space-y-4 text-center py-2">
              <div className="mx-auto w-12 h-12 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900">Email Verified</h2>
                <p className="text-sm text-slate-600">{message}</p>
              </div>
              <Link
                to={isAuthenticated ? (user?.role === 'admin' ? '/admin' : '/student') : '/login'}
                className="block"
              >
                <Button className="w-full">
                  {isAuthenticated ? 'Continue to Dashboard' : 'Sign in to KnowU'}
                </Button>
              </Link>
            </div>
          )}

          {status === 'error' && (
            <div className="space-y-4 text-center py-2">
              <div className="mx-auto w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
                <XCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900">Verification Failed</h2>
                <p className="text-sm text-rose-700">{message}</p>
              </div>
            </div>
          )}

          {status !== 'success' && (
            <form onSubmit={handleResend} className="space-y-4 pt-2 border-t border-slate-100">
              <ErrorBanner message={resendError} />
              {resendMessage && (
                <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
                  {resendMessage}
                </div>
              )}

              <div>
                <label
                  htmlFor="verify-email-input"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Account Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    id="verify-email-input"
                    type="email"
                    required
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={resending}>
                {resending ? 'Sending...' : 'Request Verification Email'}
              </Button>
            </form>
          )}
        </Card>

        <p className="text-center text-sm text-slate-600">
          <Link to="/login" className="font-semibold text-blue-700 hover:underline">
            Back to Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
