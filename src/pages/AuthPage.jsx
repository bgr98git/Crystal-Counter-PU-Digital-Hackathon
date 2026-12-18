import { useState } from 'react';
import {
  Sparkles,
  Mail,
  Lock,
  User,
  AtSign,
  AlertCircle,
  AlertTriangle,
  LogIn,
  UserPlus,
} from 'lucide-react';
import { Button, Input, Spinner } from '../components';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import {
  validateLoginForm,
  validateRegistrationForm,
} from '../utils/authValidation';

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.5 7.4l3.2 2.3C7.6 7.9 9.6 6.5 12 6.5c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 8.3 2.4 5.1 4.5 3.5 7.4z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.6c2.5 0 4.6-.8 6.2-2.3l-2.9-2.4c-.8.6-1.9 1-3.3 1-3.8 0-5.1-2.5-5.4-3.7l-3.2 2.5C5 19.6 8.2 21.6 12 21.6z"
      />
      <path
        fill="#4285F4"
        d="M21.2 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.2-1 2.2-2.1 2.9l2.9 2.4c1.7-1.6 3-4 3-7.6z"
      />
    </svg>
  );
}

export function AuthPage() {
  const { signInGoogle, signInCredentials, register, actionLoading, isConfigured } =
    useAuth();
  const { addToast } = useToast();

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const [loginData, setLoginData] = useState({
    identifier: '',
    password: '',
  });

  const [registerData, setRegisterData] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setFormError('');
    setFieldErrors({});
  };

  const handleGoogleSignIn = async () => {
    setFormError('');
    const result = await signInGoogle();
    if (result.ok) {
      addToast({
        variant: 'success',
        title: result.isNewUser ? 'Welcome to Crystal Counter!' : 'Welcome back!',
        message: 'Signed in with Google successfully.',
      });
    } else if (result.error) {
      setFormError(result.error);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const errors = validateLoginForm(loginData);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const result = await signInCredentials(loginData.identifier, loginData.password);
    if (result.ok) {
      addToast({
        variant: 'success',
        title: 'Namaste, Seth Ji!',
        message: 'Signed in to Crystal Counter.',
      });
    } else if (result.error) {
      setFormError(result.error);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const errors = validateRegistrationForm(registerData);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const result = await register(registerData);
    if (result.ok) {
      addToast({
        variant: 'success',
        title: 'Shop Account Created!',
        message: 'Your Munim Ji workspace is ready.',
      });
    } else if (result.error) {
      setFormError(result.error);
    }
  };

  return (
    <div className="cc-auth-page">
      <div className="cc-auth-shell">
        {/* Left Brand & Munim Ji Showcase */}
        <section className="cc-auth-brand-pane">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="cc-sidebar__logo">
              <Sparkles size={20} />
            </div>
            <div>
              <h1 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Crystal Counter</h1>
              <p className="text-gold" style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                Your Shop. Your Business. Your Munim Ji.
              </p>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: '1rem',
            }}
          >
            <div className="cc-munim-showcase" style={{ maxWidth: 280 }}>
              <img src="/assets/munimji.jpg" alt="Munim Ji Digital Employee" />
            </div>
            <div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                Namaste, Seth Ji! 🙏
              </h2>
              <p className="text-muted" style={{ fontSize: '0.88rem', marginTop: '0.35rem' }}>
                Sign in to access your shop&apos;s smart billing, digital Udhar khata, and
                Munim Ji assistant.
              </p>
            </div>
          </div>

          <div className="cc-online-pill" style={{ justifyContent: 'center' }}>
            <span className="cc-online-dot" />
            <span>Multi-Shop Secure Workspace</span>
          </div>
        </section>

        {/* Right Login / Register Form */}
        <section className="cc-auth-form-pane">
          <div className="cc-auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`cc-auth-tab ${mode === 'login' ? 'cc-auth-tab--active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`cc-auth-tab ${mode === 'register' ? 'cc-auth-tab--active' : ''}`}
              onClick={() => switchMode('register')}
            >
              Create Account
            </button>
          </div>

          {!isConfigured && (
            <div className="cc-alert cc-alert--warning" role="status">
              <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Firebase keys are not set yet. Copy <code>.env.example</code> to{' '}
                <code>.env</code> and add your Firebase Web App credentials.
              </span>
            </div>
          )}

          {formError && (
            <div className="cc-alert cc-alert--error" role="alert">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{formError}</span>
            </div>
          )}

          <button
            type="button"
            className="cc-google-btn"
            onClick={handleGoogleSignIn}
            disabled={actionLoading}
          >
            {actionLoading ? <Spinner /> : <GoogleIcon />}
            <span>Continue with Google</span>
          </button>

          <div className="cc-auth-divider">or use credentials</div>

          {mode === 'login' ? (
            <form
              onSubmit={handleLoginSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}
              noValidate
            >
              <Input
                label="Email or Username"
                icon={Mail}
                placeholder="sethji@shop.com or username"
                value={loginData.identifier}
                onChange={(e) =>
                  setLoginData((d) => ({ ...d, identifier: e.target.value }))
                }
                error={fieldErrors.identifier}
                autoComplete="username"
              />
              <Input
                label="Password"
                type="password"
                icon={Lock}
                placeholder="Enter your password"
                value={loginData.password}
                onChange={(e) =>
                  setLoginData((d) => ({ ...d, password: e.target.value }))
                }
                error={fieldErrors.password}
                autoComplete="current-password"
              />
              <Button
                type="submit"
                variant="primary"
                size="lg"
                icon={LogIn}
                disabled={actionLoading}
                style={{ width: '100%', marginTop: '0.25rem' }}
              >
                {actionLoading ? 'Signing In...' : 'Sign In'}
              </Button>
            </form>
          ) : (
            <form
              onSubmit={handleRegisterSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}
              noValidate
            >
              <Input
                label="Full Name"
                icon={User}
                placeholder="e.g., Rameshbhai Patel"
                value={registerData.fullName}
                onChange={(e) =>
                  setRegisterData((d) => ({ ...d, fullName: e.target.value }))
                }
                error={fieldErrors.fullName}
                autoComplete="name"
              />
              <Input
                label="Username"
                icon={AtSign}
                placeholder="e.g., ramesh_kirana"
                value={registerData.username}
                onChange={(e) =>
                  setRegisterData((d) => ({ ...d, username: e.target.value }))
                }
                error={fieldErrors.username}
                autoComplete="username"
              />
              <Input
                label="Email"
                type="email"
                icon={Mail}
                placeholder="sethji@shop.com"
                value={registerData.email}
                onChange={(e) =>
                  setRegisterData((d) => ({ ...d, email: e.target.value }))
                }
                error={fieldErrors.email}
                autoComplete="email"
              />
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '0.75rem',
                }}
              >
                <Input
                  label="Password"
                  type="password"
                  icon={Lock}
                  placeholder="Min 6 chars"
                  value={registerData.password}
                  onChange={(e) =>
                    setRegisterData((d) => ({ ...d, password: e.target.value }))
                  }
                  error={fieldErrors.password}
                  autoComplete="new-password"
                />
                <Input
                  label="Confirm Password"
                  type="password"
                  icon={Lock}
                  placeholder="Repeat password"
                  value={registerData.confirmPassword}
                  onChange={(e) =>
                    setRegisterData((d) => ({ ...d, confirmPassword: e.target.value }))
                  }
                  error={fieldErrors.confirmPassword}
                  autoComplete="new-password"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                icon={UserPlus}
                disabled={actionLoading}
                style={{ width: '100%', marginTop: '0.25rem' }}
              >
                {actionLoading ? 'Creating Account...' : 'Create Account'}
              </Button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
