import { useEffect, useState } from "react";

type Status = "접수" | "처리중" | "완료";

type Submission = {
  receiptNo: string;
  category: string;
  department: string;
  days: string;
  confidence: number;
  summary: string;
  draft: string;
  status: Status;
  createdAt: string;
};

const NEXT_STATUS: Record<Status, Status> = { "접수": "처리중", "처리중": "완료", "완료": "완료" };
const TOKEN_KEY = "minwon_admin_token";

function LoginForm({ onLogin }: { onLogin: (token: string) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(undefined);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "로그인에 실패했습니다.");
      onLogin(data.token);
    } catch (e) {
      setError(e instanceof Error ? e.message : "로그인에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <header className="site-header">
        <a className="site-logo" href="/">AI 민원이음</a>
        <span className="site-tag">관리자</span>
      </header>

      <section className="bento-tile login-card">
        <h2>관리자 로그인</h2>
        <form onSubmit={submit}>
          <label className="field">
            <span>아이디</span>
            <input value={username} onChange={e => setUsername(e.target.value)} autoFocus />
          </label>
          <label className="field">
            <span>비밀번호</span>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} />
          </label>
          {error && <p className="error">{error}</p>}
          <button disabled={loading || !username || !password}>{loading ? "확인하는 중..." : "로그인"}</button>
        </form>
      </section>
    </div>
  );
}

export default function AdminApp() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [items, setItems] = useState<Submission[]>();
  const [error, setError] = useState<string>();

  const authedFetch = (path: string, init?: RequestInit) =>
    fetch(path, { ...init, headers: { ...init?.headers, Authorization: `Bearer ${token}` } });

  const load = () => {
    authedFetch("/api/admin/submissions")
      .then(res => {
        if (res.status === 401) {
          localStorage.removeItem(TOKEN_KEY);
          setToken(null);
          throw new Error("세션이 만료되었습니다. 다시 로그인해 주세요.");
        }
        if (!res.ok) throw new Error("목록을 불러오지 못했습니다.");
        return res.json();
      })
      .then(setItems)
      .catch(e => setError(e.message));
  };

  useEffect(() => {
    if (token) load();
  }, [token]);

  if (!token) {
    return (
      <LoginForm
        onLogin={t => {
          localStorage.setItem(TOKEN_KEY, t);
          setToken(t);
        }}
      />
    );
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setItems(undefined);
  };

  const advanceStatus = async (s: Submission) => {
    const next = NEXT_STATUS[s.status];
    if (next === s.status) return;
    await authedFetch(`/api/admin/submissions/${s.receiptNo}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    load();
  };

  const remove = async (receiptNo: string) => {
    if (!confirm(`접수번호 ${receiptNo} 민원을 삭제할까요? 되돌릴 수 없습니다.`)) return;
    await authedFetch(`/api/admin/submissions/${receiptNo}`, { method: "DELETE" });
    load();
  };

  const byCategory = (items ?? []).reduce<Record<string, number>>((acc, s) => {
    acc[s.category] = (acc[s.category] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="page">
      <header className="site-header">
        <a className="site-logo" href="/">AI 민원이음</a>
        <div className="admin-header-right">
          <span className="site-tag">관리자</span>
          <button className="footer-link" onClick={logout}>로그아웃</button>
        </div>
      </header>

      <section className="hero">
        <h1>접수 현황</h1>
        <p>AI 민원이음을 통해 접수된 민원을 확인하고 처리 상태를 관리하세요.</p>
      </section>

      {error && <p className="error">{error}</p>}

      {items && (
        <>
          <section className="bento admin-stats">
            <div className="bento-tile admin-stat">
              <strong>{items.length}</strong>
              <span>전체 접수 건수</span>
            </div>
            {Object.entries(byCategory).map(([cat, count]) => (
              <div className="bento-tile admin-stat" key={cat}>
                <strong>{count}</strong>
                <span>{cat}</span>
              </div>
            ))}
          </section>

          <section className="bento-tile admin-list">
            {items.length === 0 && <p className="step-label">아직 접수된 민원이 없습니다.</p>}
            {items.map(s => (
              <article className="admin-row" key={s.receiptNo}>
                <div className="admin-row-head">
                  <span className="chip">{s.category}</span>
                  <span className={`status-badge status-${s.status}`}>{s.status}</span>
                  <span className="receipt">{s.receiptNo}</span>
                  <span className="admin-time">{new Date(s.createdAt).toLocaleString("ko-KR")}</span>
                </div>
                <dl className="inline-meta">
                  <dt>담당 부서</dt>
                  <dd>{s.department}</dd>
                  <dt>예상 처리기간</dt>
                  <dd>{s.days}</dd>
                  <dt>요약</dt>
                  <dd>{s.summary}</dd>
                </dl>
                <details>
                  <summary>처리 초안 보기</summary>
                  <pre>{s.draft}</pre>
                </details>
                <div className="admin-row-actions">
                  <button className="secondary" disabled={s.status === "완료"} onClick={() => advanceStatus(s)}>
                    {s.status === "접수" ? "처리중으로 변경" : s.status === "처리중" ? "완료로 변경" : "처리 완료"}
                  </button>
                  <button className="danger" onClick={() => remove(s.receiptNo)}>삭제</button>
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
