import { useRef, useState } from "react";

type ClassifyResult = {
  category: string;
  department: string;
  days: string;
  confidence: number;
  summary: string;
  draft: string;
  receiptNo: string;
};

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [text, setText] = useState("");
  const [imagePreview, setImagePreview] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<ClassifyResult>();
  const fileInput = useRef<HTMLInputElement>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setImagePreview(await fileToDataUrl(file));
  };

  const submit = async () => {
    setLoading(true);
    setError(undefined);
    setResult(undefined);
    try {
      const res = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, imageDataUrl: imagePreview }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "오류가 발생했습니다.");
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <header className="hero">
        <span className="badge">대구 남구 AI 행정혁신 경진대회 · 프로토타입</span>
        <h1>AI 민원이음</h1>
        <p>사진 한 장과 짧은 설명이면, AI가 민원 유형을 분류하고 담당 부서까지 바로 배정합니다.</p>
      </header>

      <main className="card">
        <label className="dropzone" onClick={() => fileInput.current?.click()}>
          {imagePreview ? (
            <img src={imagePreview} alt="업로드한 민원 사진" />
          ) : (
            <span>📷 민원 사진 업로드 (선택)</span>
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

        <button disabled={loading || (!text && !imagePreview)} onClick={submit}>
          {loading ? "AI가 분류하는 중..." : "AI로 민원 분류하기"}
        </button>

        {error && <p className="error">{error}</p>}

        {result && (
          <section className="result">
            <div className="result-head">
              <span className="chip">{result.category}</span>
              <span className="receipt">접수번호 {result.receiptNo}</span>
            </div>
            <dl>
              <dt>담당 부서</dt>
              <dd>{result.department}</dd>
              <dt>예상 처리기간</dt>
              <dd>{result.days}</dd>
              <dt>AI 분류 확신도</dt>
              <dd>
                <div className="confidence-bar">
                  <div style={{ width: `${Math.round(result.confidence * 100)}%` }} />
                </div>
              </dd>
              <dt>요약</dt>
              <dd>{result.summary}</dd>
            </dl>
            <h3>AI 작성 처리 초안</h3>
            <pre>{result.draft}</pre>
          </section>
        )}
      </main>

      <footer>AI 민원이음 · 데모 환경 — 실제 민원 접수와 연동되지 않습니다.</footer>
    </div>
  );
}
