import { useRef, useState } from "react";

const CATEGORIES: Record<string, { department: string; days: string }> = {
  "불법주정차": { department: "교통행정과", days: "3~5일" },
  "쓰레기 무단투기": { department: "청소행정과", days: "2~3일" },
  "도로 파손": { department: "도로관리과", days: "5~7일" },
  "가로등 고장": { department: "안전총괄과", days: "3~5일" },
  "소음": { department: "환경위생과", days: "3~5일" },
  "기타": { department: "민원봉사과", days: "7일 이내" },
};

type ClassifyResult = {
  category: string;
  department: string;
  days: string;
  confidence: number;
  summary: string;
  draft: string;
  receiptNo: string;
};

type Phase = "form" | "review" | "submitted";

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function IconCamera() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13" r="3.2" />
    </svg>
  );
}
function IconSparkle() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" />
    </svg>
  );
}
function IconCheck() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 7 10 18l-5-5" />
    </svg>
  );
}

const STEPS = [
  { icon: <IconCamera />, title: "사진 업로드", desc: "민원 현장 사진 한 장이면 충분해요" },
  { icon: <IconSparkle />, title: "AI 자동 분석", desc: "유형 분류부터 처리 초안까지 자동 작성" },
  { icon: <IconCheck />, title: "검토 후 제출", desc: "AI가 쓴 내용을 확인하고 제출만 하면 끝" },
];

export default function App() {
  const [phase, setPhase] = useState<Phase>("form");
  const [imagePreview, setImagePreview] = useState<string>();
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [confidence, setConfidence] = useState(0);
  const [receiptNo, setReceiptNo] = useState("");

  const [category, setCategory] = useState("기타");
  const [summary, setSummary] = useState("");
  const [draft, setDraft] = useState("");

  const fileInput = useRef<HTMLInputElement>(null);

  const runClassify = async (imageDataUrl: string) => {
    setAiLoading(true);
    setError(undefined);
    try {
      const res = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "", imageDataUrl }),
      });
      const data: ClassifyResult & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error ?? "오류가 발생했습니다.");
      setCategory(data.category);
      setSummary(data.summary);
      setDraft(data.draft);
      setConfidence(data.confidence);
      setReceiptNo(data.receiptNo);
      setPhase("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : "오류가 발생했습니다.");
    } finally {
      setAiLoading(false);
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    setImagePreview(dataUrl);
    runClassify(dataUrl);
  };

  const reset = () => {
    setPhase("form");
    setImagePreview(undefined);
    setError(undefined);
    setCategory("기타");
    setSummary("");
    setDraft("");
  };

  const meta = CATEGORIES[category] ?? CATEGORIES["기타"];

  return (
    <div className="page">
      <header className="site-header">
        <button className="site-logo" onClick={reset}>AI 민원이음</button>
        <span className="site-tag">대구 남구</span>
      </header>

      <section className="hero">
        <span className="eyebrow">AI 행정혁신 경진대회 · 프로토타입</span>
        <h1>사진 한 장으로 끝내는 생활민원 접수</h1>
        <p>AI가 민원 유형을 분류하고, 담당 부서 배정과 처리 초안 작성까지 자동으로 처리합니다.</p>
      </section>

      <section className="bento steps-row">
        {STEPS.map(s => (
          <div className="bento-tile step-tile" key={s.title}>
            <span className="step-icon">{s.icon}</span>
            <strong>{s.title}</strong>
            <p>{s.desc}</p>
          </div>
        ))}
      </section>

      <section className="bento main-row">
        <main className="bento-tile main-tile">
          {phase === "form" && (
            <>
              <label className={`dropzone ${aiLoading ? "is-loading" : ""}`} onClick={() => !aiLoading && fileInput.current?.click()}>
                {imagePreview ? (
                  <img src={imagePreview} alt="업로드한 민원 사진" />
                ) : (
                  <span className="dropzone-label">
                    <IconCamera />
                    민원 사진을 올려주세요
                  </span>
                )}
                {aiLoading && <span className="dropzone-overlay">AI가 분석하는 중...</span>}
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/*"
                  hidden
                  disabled={aiLoading}
                  onChange={e => onFile(e.target.files?.[0])}
                />
              </label>
              {error && <p className="error">{error}</p>}
            </>
          )}

          {phase === "review" && (
            <>
              <p className="step-label">AI가 아래 내용을 작성했어요. 틀린 부분은 직접 고친 뒤 제출해주세요.</p>

              {imagePreview && <img className="review-image" src={imagePreview} alt="업로드한 민원 사진" />}

              <label className="field">
                <span>민원 유형</span>
                <select value={category} onChange={e => setCategory(e.target.value)}>
                  {Object.keys(CATEGORIES).map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>

              <dl className="inline-meta">
                <dt>담당 부서</dt>
                <dd>{meta.department}</dd>
                <dt>예상 처리기간</dt>
                <dd>{meta.days}</dd>
                <dt>AI 분류 확신도</dt>
                <dd>
                  <div className="confidence-bar">
                    <div style={{ width: `${Math.round(confidence * 100)}%` }} />
                  </div>
                </dd>
              </dl>

              <label className="field">
                <span>요약</span>
                <textarea value={summary} onChange={e => setSummary(e.target.value)} rows={2} />
              </label>

              <label className="field">
                <span>민원 처리 초안</span>
                <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={7} />
              </label>

              {error && <p className="error">{error}</p>}

              <div className="button-row">
                <button className="secondary" disabled={aiLoading} onClick={reset}>
                  다시 올리기
                </button>
                <button disabled={aiLoading} onClick={() => setPhase("submitted")}>
                  최종 확인하고 제출
                </button>
              </div>
            </>
          )}

          {phase === "submitted" && (
            <section className="result">
              <div className="result-head">
                <span className="chip">{category}</span>
                <span className="receipt">접수번호 {receiptNo}</span>
              </div>
              <dl className="inline-meta">
                <dt>담당 부서</dt>
                <dd>{meta.department}</dd>
                <dt>예상 처리기간</dt>
                <dd>{meta.days}</dd>
                <dt>요약</dt>
                <dd>{summary}</dd>
              </dl>
              <h3>접수된 처리 초안</h3>
              <pre>{draft}</pre>
              <button className="secondary" onClick={reset}>새 민원 접수하기</button>
            </section>
          )}
        </main>

        <aside className="bento-tile side-tile">
          <strong>지원하는 민원 유형</strong>
          <ul className="category-list">
            {Object.entries(CATEGORIES).map(([name, c]) => (
              <li key={name}>
                <span className="category-name">{name}</span>
                <span className="category-dept">{c.department}</span>
              </li>
            ))}
          </ul>
        </aside>
      </section>

      <footer className="site-footer">
        <p className="footer-links">
          <span>개인정보처리방침</span>
          <span className="dot">·</span>
          <span>이용약관</span>
          <span className="dot">·</span>
          <span>문의 및 피드백: <a href="mailto:wlstmd@wlstmd.cloud">wlstmd@wlstmd.cloud</a></span>
        </p>
        <p>© {new Date().getFullYear()} AI 민원이음. All rights reserved.</p>
      </footer>
    </div>
  );
}
