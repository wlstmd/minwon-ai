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

export default function App() {
  const [phase, setPhase] = useState<Phase>("form");
  const [text, setText] = useState("");
  const [imagePreview, setImagePreview] = useState<string>();
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [confidence, setConfidence] = useState(0);
  const [receiptNo, setReceiptNo] = useState("");

  const [category, setCategory] = useState("기타");
  const [summary, setSummary] = useState("");
  const [draft, setDraft] = useState("");

  const fileInput = useRef<HTMLInputElement>(null);

  const runClassify = async (overrideText?: string, overrideImage?: string) => {
    setAiLoading(true);
    setError(undefined);
    try {
      const res = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: overrideText ?? text, imageDataUrl: overrideImage ?? imagePreview }),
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
    runClassify(text, dataUrl);
  };

  const reset = () => {
    setPhase("form");
    setText("");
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
        <span className="site-logo">🏛️ AI 민원이음</span>
        <span className="site-tag">대구 남구</span>
      </header>

      <section className="hero">
        <span className="badge">AI 행정혁신 경진대회 · 프로토타입</span>
        <h1>AI 민원이음</h1>
        <p>사진 한 장이면 AI가 민원 유형을 분류하고, 담당 부서 배정과 처리 초안까지 자동으로 써드립니다.</p>
      </section>

      <main className="card">
        {phase === "form" && (
          <>
            <label className="dropzone" onClick={() => fileInput.current?.click()}>
              {imagePreview ? (
                <img src={imagePreview} alt="업로드한 민원 사진" />
              ) : (
                <span>📷 사진을 올리면 AI가 바로 분석해요</span>
              )}
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                hidden
                onChange={e => onFile(e.target.files?.[0])}
              />
            </label>

            <textarea
              placeholder="무슨 일인지 짧게 설명해주세요. 예) 대명동 OO빌라 앞 인도에 2주째 쓰레기가 쌓여있어요."
              value={text}
              onChange={e => setText(e.target.value)}
              rows={4}
            />

            <button disabled={aiLoading || (!text && !imagePreview)} onClick={() => runClassify()}>
              {aiLoading ? "AI가 분석하는 중..." : "AI로 분석하기"}
            </button>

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
              <button className="secondary" disabled={aiLoading} onClick={() => setPhase("form")}>
                다시 분석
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
            <dl>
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

      <footer className="site-footer">
        <p>AI 민원이음 · 데모 환경 — 실제 민원 접수와 연동되지 않습니다.</p>
        <p>© {new Date().getFullYear()} Jinseung Yu · <a href="https://github.com/wlstmd/minwon-ai" target="_blank" rel="noreferrer">소스코드</a></p>
      </footer>
    </div>
  );
}
