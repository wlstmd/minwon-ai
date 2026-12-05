import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, FileText, Inbox, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import Modal from "./Modal";

type Status = "접수" | "처리중" | "완료";

type Submission = {
  receiptNo: string;
  category: string;
  department: string;
  days: string;
  confidence: number;
  summary: string;
  draft: string;
  phone: string;
  status: Status;
  createdAt: string;
  imageExt?: string;
};

const NEXT_STATUS: Record<Status, Status> = { "접수": "처리중", "처리중": "완료", "완료": "완료" };
const NEXT_LABEL: Record<Status, string> = { "접수": "처리중으로", "처리중": "완료로", "완료": "처리 완료" };
const TOKEN_KEY = "minwon_admin_token";

function LoginForm({ onLogin }: { onLogin: (token: string) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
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
    <main className="page-shell admin-login-shell">
      <form className="login-panel" onSubmit={submit}>
        <a className="back-link" href="/"><ArrowLeft size={16} /> 접수 페이지</a>
        <div className="login-mark"><ShieldCheck size={21} /></div>
        <p className="eyebrow">AI 민원이음</p>
        <h1>관리자 로그인</h1>
        <p className="muted">접수된 민원을 확인하고 처리 상태를 관리하세요.</p>

        <span className="field-label">아이디</span>
        <input value={username} onChange={e => setUsername(e.target.value)} autoFocus style={{ marginBottom: 14 }} />
        <span className="field-label">비밀번호</span>
        <input type="password" value={password} onChange={e => setPassword(e.target.value)} />

        {error && <p className="form-error">{error}</p>}
        <button className="button button-primary full-button" disabled={loading || !username || !password}>
          {loading ? "확인하는 중..." : "로그인"} <ArrowRight size={17} />
        </button>
      </form>
    </main>
  );
}

export default function AdminApp() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [items, setItems] = useState<Submission[]>();
  const [error, setError] = useState<string>();
  const [view, setView] = useState<Status | "all">("all");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [draftView, setDraftView] = useState<Submission | null>(null);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const byStatus = useMemo(() => {
    const map: Record<Status, Submission[]> = { "접수": [], "처리중": [], "완료": [] };
    for (const s of items ?? []) map[s.status].push(s);
    return map;
  }, [items]);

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
    await authedFetch(`/api/admin/submissions/${receiptNo}`, { method: "DELETE" });
    setConfirmId(null);
    load();
  };

  const shown = view === "all" ? items ?? [] : byStatus[view];

  const byCategory = (items ?? []).reduce<Record<string, number>>((acc, s) => {
    acc[s.category] = (acc[s.category] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <main className="page-shell admin-shell">
      <div className="admin-content">
        <header className="admin-header">
          <div>
            <a className="back-link" href="/"><ArrowLeft size={16} /> 접수 페이지</a>
            <p className="eyebrow">AI 민원이음 · 관리자</p>
            <h1>접수 현황</h1>
            <p className="muted">AI 민원이음을 통해 접수된 민원을 확인하고 처리 상태를 관리하세요.</p>
          </div>
          <button className="button button-secondary logout-button" onClick={logout}>
            <LogOut size={15} /> 로그아웃
          </button>
        </header>

        {error && <p className="form-error">{error}</p>}

        <section className="stats-grid">
          <article className="stat-card stat-card-accent"><span>전체 접수</span><strong>{items?.length ?? 0}</strong></article>
          {Object.entries(byCategory).map(([cat, count]) => (
            <article className="stat-card" key={cat}><span>{cat}</span><strong>{count}</strong></article>
          ))}
        </section>

        <section className="admin-list-panel">
          <div className="list-heading">
            <h2>민원 목록 <span>{shown.length}건</span></h2>
          </div>
          <nav className="status-tabs">
            {(["all", "접수", "처리중", "완료"] as const).map(s => (
              <button key={s} onClick={() => setView(s)} aria-pressed={view === s}>
                {s === "all" ? "전체" : s}
                <span>{s === "all" ? items?.length ?? 0 : byStatus[s].length}</span>
              </button>
            ))}
          </nav>

          {items === undefined ? (
            <p className="empty-state">불러오는 중입니다...</p>
          ) : !shown.length ? (
            <div className="empty-state">
              <span className="empty-icon"><Inbox size={22} /></span>
              <h3>접수된 민원이 없어요</h3>
              <p>민원이 접수되면 이 목록에 표시됩니다.</p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="submission-table">
                <thead>
                  <tr><th>사진</th><th>접수번호</th><th>유형</th><th>요약</th><th>연락처</th><th>상태</th><th>접수일시</th><th>관리</th></tr>
                </thead>
                <tbody>
                  {shown.map(s => (
                    <tr key={s.receiptNo}>
                      <td>
                        {s.imageExt ? (
                          <img
                            className="row-thumb"
                            src={`/api/admin/images/${s.receiptNo}/${s.imageExt}?token=${token}`}
                            alt="민원 사진"
                            onClick={() => setDraftView(s)}
                          />
                        ) : (
                          <span className="row-thumb row-thumb-empty" />
                        )}
                      </td>
                      <td className="receipt-cell">{s.receiptNo}</td>
                      <td><span className="category-badge">{s.category}</span></td>
                      <td className="summary-cell">{s.summary}</td>
                      <td className="time-cell">{s.phone}</td>
                      <td><span className={`status-chip is-${s.status}`}>{s.status}</span></td>
                      <td className="time-cell">{new Date(s.createdAt).toLocaleString("ko-KR")}</td>
                      <td>
                        {confirmId === s.receiptNo ? (
                          <span className="delete-confirm">
                            <button onClick={() => remove(s.receiptNo)}>삭제 확인</button>
                            <button onClick={() => setConfirmId(null)}>취소</button>
                          </span>
                        ) : (
                          <div className="row-actions">
                            <button onClick={() => setDraftView(s)}><FileText size={13} /> 접수내용</button>
                            <button disabled={s.status === "완료"} onClick={() => advanceStatus(s)}>{NEXT_LABEL[s.status]}</button>
                            <button onClick={() => setConfirmId(s.receiptNo)}><Trash2 size={13} /> 삭제</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {draftView && (
        <Modal title={`${draftView.receiptNo} 접수 내용`} onClose={() => setDraftView(null)}>
          {draftView.imageExt && (
            <img
              className="modal-image"
              src={`/api/admin/images/${draftView.receiptNo}/${draftView.imageExt}?token=${token}`}
              alt="민원 사진"
            />
          )}
          <p className="modal-intro">{draftView.department} · 예상 처리기간 {draftView.days} · 연락처 {draftView.phone}</p>
          <pre className="draft-box">{draftView.draft}</pre>
        </Modal>
      )}
    </main>
  );
}
