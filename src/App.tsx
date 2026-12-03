import { useEffect, useRef, useState } from 'react';
import { useStore } from './hooks/useStore';
import { Dashboard } from './pages/Dashboard';
import { Subscriptions } from './pages/Subscriptions';
import { Expenses } from './pages/Expenses';
import { Friends } from './pages/Friends';
import { Settings } from './pages/Settings';
import { FxUpdater } from './components/FxUpdater';
import { loadOpenOnLaunch, RESUME_AFTER_MS } from './lib/launch';

export type Tab = 'home' | 'subs' | 'expenses' | 'friends' | 'settings';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'home', label: 'ホーム', icon: '▤' },
  { id: 'subs', label: 'サブスク', icon: '↻' },
  { id: 'expenses', label: '記録', icon: '✎' },
  { id: 'friends', label: '貸し借り', icon: '⇄' },
  { id: 'settings', label: '設定', icon: '⚙' },
];

export default function App() {
  // 記録画面を開く合図 (記録タブが開いたら消す)。設定がオンなら、開いたときに最初から開く
  const [formRequested, setFormRequested] = useState(loadOpenOnLaunch);
  const [tab, setTab] = useState<Tab>(() => (formRequested ? 'expenses' : 'home'));
  const openForm = () => {
    setTab('expenses');
    setFormRequested(true);
  };
  // しばらく使っていなかったあとにアプリへ戻ってきたときも、設定がオンなら記録画面を開く
  const hiddenAt = useRef<number | null>(null);
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') hiddenAt.current = Date.now();
      else if (hiddenAt.current && Date.now() - hiddenAt.current > RESUME_AFTER_MS && loadOpenOnLaunch()) openForm();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const { saveError } = useStore();
  return (
    <div className="app">
      <FxUpdater />
      {saveError && <div className="banner">データを保存できませんでした(プライベートブラウズや容量不足の可能性があります)</div>}
      <main>
        {tab === 'home' && <Dashboard go={setTab} onAdd={openForm} />}
        {tab === 'subs' && <Subscriptions />}
        {tab === 'expenses' && <Expenses formRequested={formRequested} clearFormRequest={() => setFormRequested(false)} goSettings={() => { setTab('settings'); window.scrollTo(0, 0); }} />}
        {tab === 'friends' && <Friends />}
        {tab === 'settings' && <Settings />}
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => { setTab(t.id); window.scrollTo(0, 0); }}>
            <span className="tab-icon" aria-hidden>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
