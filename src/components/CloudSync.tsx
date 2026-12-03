import { useState } from 'react';
import { useStore, type SyncStatus } from '../hooks/useStore';
import { supabase } from '../lib/supabase';
import { displayLogin, toAuthEmail } from '../lib/loginId';

const LABEL: Record<SyncStatus, string> = {
  disabled: '未設定',
  signedOut: 'ログインしていません',
  syncing: '同期中…',
  synced: '同期済み',
  offline: 'オフライン(つながったら同期します)',
  error: '同期できませんでした',
};

const time = (d: Date) => d.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });

export function CloudSync() {
  const { cloud } = useStore();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!supabase) {
    return (
      <section className="card">
        <h2>クラウド同期</h2>
        <p className="note">このビルドではクラウド同期が設定されていません(Supabase の URL とキーが必要です)。データはこの端末の中だけに保存されます。</p>
      </section>
    );
  }
  const client = supabase;

  const submit = async (mode: 'signIn' | 'signUp') => {
    setErr(null);
    setInfo(null);
    const key = toAuthEmail(loginId);
    if (key.error !== undefined) {
      setErr(key.error);
      return;
    }
    if (password.length < 6) {
      setErr('パスワードは6文字以上にしてください');
      return;
    }
    setBusy(true);
    const creds = { email: key.email, password };
    if (mode === 'signIn') {
      const { error } = await client.auth.signInWithPassword(creds);
      if (error) setErr(error.message === 'Email not confirmed'
        ? key.kind === 'id'
          ? 'このIDはまだ使えません。Supabase の Authentication → Sign In / Providers → Email で「Confirm email」をオフにしてから、もう一度新規登録してください'
          : 'メールアドレスの確認がまだです。届いたメールのリンクを開いてから、もう一度ログインしてください'
        : key.kind === 'id' ? 'ログインIDかパスワードが正しくありません' : 'メールアドレスかパスワードが正しくありません');
    } else {
      const { data, error } = await client.auth.signUp({
        ...creds,
        options: key.kind === 'email' ? { emailRedirectTo: location.origin + import.meta.env.BASE_URL } : undefined,
      });
      if (error) {
        setErr(/already registered|already exists/i.test(error.message)
          ? key.kind === 'id' ? 'そのログインIDはもう使われています。自分のIDなら「ログイン」を押してください' : 'そのメールアドレスはもう登録されています'
          : key.kind === 'id' && /email/i.test(error.message)
            ? `このIDでは登録できませんでした(${error.message})。Supabase の Authentication → Sign In / Providers → Email で「Confirm email」をオフにしてください`
            : error.message);
      } else if (!data.session) {
        setInfo(key.kind === 'id'
          ? 'Supabase の設定でメール確認がオンになっているため、IDだけでは使えません。Authentication → Sign In / Providers → Email で「Confirm email」をオフにしてから、もう一度新規登録してください'
          : '確認メールを送りました。メールのリンクを開いたあと、ここでログインしてください');
      }
    }
    setBusy(false);
  };

  if (cloud.email) {
    return (
      <section className="card">
        <h2>クラウド同期</h2>
        <p className="row" style={{ margin: 0 }}>
          <span className={`sync-dot ${cloud.status}`} aria-hidden />
          <span className="grow">
            {LABEL[cloud.status]}
            {cloud.status === 'synced' && cloud.lastSyncedAt && <small>({time(cloud.lastSyncedAt)})</small>}
          </span>
        </p>
        {cloud.status === 'error' && cloud.error && <p className="error">{cloud.error}</p>}
        <p className="note">「{displayLogin(cloud.email)}」でログイン中。ほかのスマホや PC でも、同じログインIDとパスワードでログインすると、同じデータが自動で同期されます。</p>
        <div className="actions">
          <button className="btn" onClick={cloud.syncNow} disabled={cloud.status === 'syncing'}>今すぐ同期</button>
          <button className="btn danger" onClick={() => confirm('ログアウトしますか?(この端末のデータは残ります)') && cloud.signOut()}>ログアウト</button>
        </div>
      </section>
    );
  }

  return (
    <section className="card">
      <h2>クラウド同期</h2>
      <p className="note">
        ログインすると、データがクラウドにも保存され、スマホと PC など複数の端末で同じデータを使えます。
        はじめての場合は好きなログインIDとパスワードを決めて「新規登録」し、ほかの端末では同じIDとパスワードで「ログイン」してください。
        メールアドレスで登録済みの場合は、ログインIDの欄にメールアドレスを入れてください。
      </p>
      <form className="form" style={{ marginTop: 12 }} onSubmit={(e) => { e.preventDefault(); void submit('signIn'); }}>
        <label>ログインID(半角英数字3文字以上。メールアドレスでも可)
          <input type="text" required autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={loginId} onChange={(e) => setLoginId(e.target.value)} />
        </label>
        <label>パスワード(6文字以上)
          <input type="password" required minLength={6} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <div className="actions">
          <button type="button" className="btn" disabled={busy} onClick={() => void submit('signUp')}>新規登録</button>
          <button className="btn primary" disabled={busy}>ログイン</button>
        </div>
      </form>
      {info && <p className="note">{info}</p>}
      {err && <p className="error" style={{ marginTop: 8 }}>{err}</p>}
    </section>
  );
}
