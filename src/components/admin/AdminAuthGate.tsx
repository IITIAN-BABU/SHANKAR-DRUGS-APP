import { signInWithEmailAndPassword } from 'firebase/auth';
import { AlertCircle, ExternalLink, KeyRound, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { auth, firebaseProjectId } from '../../lib/firebase';

interface AdminAuthGateProps {
  authReady: boolean;
  businessName: string;
}

export function AdminAuthGate({ authReady, businessName }: AdminAuthGateProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const firebaseAuthConsoleUrl = `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/users`;

  const handleEmailSignIn = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg('Please enter both your admin email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Email/Password sign-in is not enabled yet in Firebase Console. Enable it under Authentication → Sign-in method.',
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-email'
      ) {
        setErrorMsg(
          'Invalid email or password. Please verify your admin credentials in Firebase Authentication.',
        );
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg('Too many failed attempts. Please wait a few minutes and try again.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in right now.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-md mx-auto my-12 bg-white border border-slate-200/80 rounded-xl p-8 text-center">
        <div className="w-8 h-8 border-2 border-teal-700 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm text-slate-600">Checking administrator session...</p>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto my-8 sm:my-12 bg-white border border-slate-200/80 rounded-xl p-6 sm:p-8">
      <div className="mb-6">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-800 mb-2">
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Protected Owner Access</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {businessName} Admin Panel
        </h1>
        <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
          Sign in with your admin email and password to manage medicines, homepage banners, and
          store or owner details.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-2 leading-relaxed"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleEmailSignIn} className="space-y-4">
        <div>
          <label htmlFor="admin-email" className="block text-xs font-medium text-slate-700 mb-1.5">
            Admin Email
          </label>
          <input
            id="admin-email"
            type="email"
            autoComplete="email"
            maxLength={254}
            disabled={submitting}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@shankardrugs.com"
            className="w-full h-11 px-3.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="admin-password"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Password
          </label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            maxLength={128}
            disabled={submitting}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            className="w-full h-11 px-3.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 disabled:opacity-60"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
        >
          <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
          {submitting ? 'Signing In...' : 'Sign In with Email & Password'}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
        Admin accounts are managed in{' '}
        <a
          href={firebaseAuthConsoleUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-teal-800 hover:underline inline-flex items-center gap-0.5"
        >
          Firebase Authentication
          <ExternalLink className="w-3 h-3 inline" aria-hidden="true" />
        </a>{' '}
        (Email/Password provider).
      </div>
    </div>
  );
}
