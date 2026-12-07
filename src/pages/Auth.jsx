import { useState } from 'react';
import { ArrowUpRight, MessageCircle, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';

export default function Auth({ onAuthenticated, notice = '' }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = mode === 'login'
        ? await api.login({ email: form.email, password: form.password })
        : await api.register(form);
      onAuthenticated(data.user);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story">
        <div className="brand brand-light">
          <span className="brand-mark"><MessageCircle size={21} fill="currentColor" /></span>
          <span>TP - CHAT</span>
        </div>
        <div className="story-copy">
          <span className="eyebrow">VOTRE ESPACE, VOS CONVERSATIONS</span>
          <h1>Les bonnes conversations changent tout.</h1>
          <p>Un endroit simple et chaleureux pour rester proche des personnes qui comptent.</p>
        </div>
        <div className="story-bubbles" aria-hidden="true">
          <span className="story-bubble bubble-one">À bientôt !</span>
          <span className="story-bubble bubble-two">😊</span>
          <span className="story-bubble bubble-three">On se parle ?</span>
          <span className="story-sparkle sparkle-one">✦</span>
          <span className="story-sparkle sparkle-two">✳</span>
          <div className="story-orbit"><MessageCircle size={68} strokeWidth={1.2} /></div>
        </div>
        <div className="story-foot"><span>Simple, direct.</span><span>·</span><span>Fait pour échanger.</span></div>
      </section>
      <section className="auth-panel">
        <div className="auth-topline">
          <span>{mode === 'login' ? 'Déjà membre ?' : 'Déjà membre ?'}</span>
          <button className="text-button" type="button" onClick={() => {
            setMode((current) => current === 'login' ? 'register' : 'login');
            setError('');
          }}>
            {mode === 'login' ? 'Créer un compte' : 'Se connecter'}
          </button>
        </div>
        <div className="auth-form-wrap">
          <span className="auth-icon"><MessageCircle size={20} /></span>
          <p className="eyebrow">BIENVENUE CHEZ TP - CHAT</p>
          <h2>{mode === 'login' ? 'Ravi de vous revoir.' : 'Faisons connaissance.'}</h2>
          <p className="form-subtitle">
            {mode === 'login' ? 'Connectez-vous pour retrouver vos conversations.' : 'Créez votre compte et lancez la conversation.'}
          </p>
          {notice && <p className="form-notice" role="status">{notice}</p>}
          <form onSubmit={submit} className="auth-form">
            {mode === 'register' && (
              <label>
                Votre nom
                <input autoComplete="name" name="username" value={form.username} onChange={update} placeholder="Ex. Camille Martin" minLength="2" maxLength="60" required />
              </label>
            )}
            <label>
              Adresse e-mail
              <input autoComplete="email" type="email" name="email" value={form.email} onChange={update} placeholder="vous@exemple.com" required />
            </label>
            <label>
              Mot de passe
              <input autoComplete={mode === 'login' ? 'current-password' : 'new-password'} type="password" name="password" value={form.password} onChange={update} placeholder="8 caractères minimum" minLength={mode === 'register' ? 8 : undefined} maxLength="72" required />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary-button auth-submit" type="submit" disabled={loading}>
              {loading ? 'Un instant…' : mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
              <ArrowUpRight size={17} />
            </button>
          </form>
          <div className="auth-assurance"><ShieldCheck size={16} /> Vos conversations restent privées.</div>
        </div>
        <p className="auth-legal">En continuant, vous acceptez nos conditions d’utilisation et notre politique de confidentialité.</p>
      </section>
    </main>
  );
}
