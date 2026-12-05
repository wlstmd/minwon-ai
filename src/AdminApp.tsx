import { useEffect, useState } from "react";

type Submission = {
  receiptNo: string;
  category: string;
  department: string;
  days: string;
  confidence: number;
  summary: string;
  draft: string;
  createdAt: string;
};

export default function AdminApp() {
  const [items, setItems] = useState<Submission[]>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    fetch("/api/admin/submissions")
      .then(res => {
        if (!res.ok) throw new Error("목록을 불러오지 못했습니다.");
        return res.json();
      })
      .then(setItems)
      .catch(e => setError(e.message));
  }, []);

  const byCategory = (items ?? []).reduce<Record<string, number>>((acc, s) => {
    acc[s.category] = (acc[s.category] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="page">
      <header className="site-header">
        <a className="site-logo" href="/">AI 민원이음</a>
        <span className="site-tag">관리자</span>
      </header>

      <section className="hero">
        <h1>접수 현황</h1>
        <p>AI 민원이음을 통해 접수된 민원 목록입니다.</p>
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
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
