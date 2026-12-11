import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { ErrorBanner } from '../../components/ui/StateViews';
import { requestPasswordReset } from '../../api/emailAuthApi';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentMessage, setSentMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSentMessage('');

    const trimmed = email.trim();
    if (!trimmed) {
      setFieldError('Email address is required.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setFieldError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await requestPasswordReset(trimmed);
      setSentMessage(
        res?.message || 'If an account matches this email, password reset instructions have been sent.'
      );
    } catch (err) {
      setError(err.message || 'Unable to process password reset request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Reset Your Password</h1>
          <p className="mt-2 text-sm text-slate-600">
            Enter your KnowU account email address to request a password reset link.
          </p>
        </div>

        <Card>
          {sentMessage ? (
            <div className="space-y-4 text-center py-2">
              <div className="mx-auto w-11 h-11 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">Reset Request Confirmed</h2>
                <p className="text-sm text-slate-600">{sentMessage}</p>
              </div>
              <div className="pt-2">
                <Link to="/login">
                  <Button variant="secondary" className="w-full">
                    Return to Sign in
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <ErrorBanner message={error} />

              <div>
                <label
                  htmlFor="forgot-email"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldError) setFieldError('');
                    }}
                    placeholder="you@example.com"
                    aria-invalid={Boolean(fieldError)}
                    className={`w-full pl-9 pr-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 ${
                      fieldError
                        ? 'border-rose-400 focus:ring-rose-500'
                        : 'border-slate-300 focus:ring-blue-600'
                    }`}
                  />
                </div>
                {fieldError && <p className="mt-1 text-xs text-rose-600">{fieldError}</p>}
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? 'Sending request...' : 'Send Reset Instructions'}
              </Button>
            </form>
          )}
        </Card>

        <p className="text-center text-sm text-slate-600">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
