import { useEffect, useRef, useState } from "react";
import { Camera, Check, FileCheck2, Image as ImageIcon, ShieldCheck, Sparkles } from "lucide-react";
import Modal from "./Modal";
import { CATEGORIES } from "../shared/categories";

const ANALYZE_STEPS = ["사진 확인하는 중", "민원 유형 분석하는 중", "접수 내용 정리하는 중"];

function AnalyzingOverlay() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep(s => (s + 1) % ANALYZE_STEPS.length), 1400);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="dropzone-overlay">
      <span className="spinner" />
      <span>{ANALYZE_STEPS[step]}</span>
    </div>
  );
}

const PRIVACY_SECTIONS = [
  {
    heading: "1. 수집하는 정보",
    body: "업로드한 민원 사진은 AI 분류에 사용되며, 접수를 완료하면 담당 부서 확인을 위해 함께 저장됩니다. 접수 시 입력한 연락처는 담당 부서가 처리 결과를 안내하는 목적으로만 사용되며, 사진과 연락처 모두 그 외 용도로 이용하거나 제3자에게 제공하지 않습니다.",
  },
  {
    heading: "2. 제3자 서비스",
    body: "사진·텍스트 분석을 위해 외부 AI 모델 API를 사용하며, 이 과정에서 입력한 내용이 해당 서비스로 전송될 수 있습니다.",
  },
  {
    heading: "3. 문의",
    body: "개인정보 관련 문의는 아래 이메일로 연락해 주세요.\nwlstmd@wlstmd.cloud",
  },
];

const TERMS_SECTIONS = [
  {
    heading: "1. 서비스의 성격",
    body: "이 서비스는 대구광역시 남구 AI 행정혁신 경진대회 제출을 위해 제작되었으며, 남구청의 실제 민원 접수 시스템과는 별도로 운영됩니다.",
  },
  {
    heading: "2. 정보의 정확성",
    body: "AI가 생성한 분류 결과와 접수 내용 정리는 참고용이며, 실제 행정 처리는 담당 부서의 별도 확인을 거쳐야 합니다.",
  },
  {
    heading: "3. 책임의 한계",
    body: "이 서비스의 정보를 이용하여 발생한 불이익에 대해 운영자는 책임을 지지 않습니다.",
  },
  {
    heading: "4. 문의 및 피드백",
    body: "오류 제보, 개선 제안 등은 아래 이메일로 보내주시면 감사하겠습니다.\nwlstmd@wlstmd.cloud",
  },
];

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

// ponytail: resize client-side so uploads stay small (faster AI call, faster admin thumbnails) — no server image pipeline needed.
async function resizeImage(file: File, maxDim = 1280, quality = 0.82): Promise<string> {
  const original = await fileToDataUrl(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = original;
  });
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return original;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

const PHONE_PATTERN = /^0\d{1,2}-\d{3,4}-\d{4}$/;
const isValidPhone = (value: string) => PHONE_PATTERN.test(value.trim());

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
  const [phone, setPhone] = useState("");
  const [openPolicy, setOpenPolicy] = useState<"privacy" | "terms" | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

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
    const dataUrl = await resizeImage(file);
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
    setPhone("");
  };

  const meta = (CATEGORIES as Record<string, { department: string; days: string }>)[category] ?? CATEGORIES["기타"];

  const submit = async () => {
    setSubmitting(true);
    setError(undefined);
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receiptNo, category, department: meta.department, days: meta.days, confidence, summary, draft, phone, imageDataUrl: imagePreview }),
      });
      if (!res.ok) throw new Error("접수 처리 중 오류가 발생했습니다.");
      setPhase("submitted");
    } catch (e) {
      setError(e instanceof Error ? e.message : "접수 처리 중 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="page-shell">
      <div className="home-layout">
        <div className="hero">
          <button className="brand" onClick={reset}>
            <span className="brand-mark"><Sparkles size={18} /></span>
            AI 민원이음
            <span className="brand-divider">/</span>
            대구 남구
          </button>

          <div className="hero-copy">
            <p className="eyebrow">AI 행정혁신</p>
            <h1>사진 한 장으로 끝내는 생활민원 접수</h1>
            <p className="hero-subtitle">AI가 유형을 분류하고 담당 부서·접수 내용까지 자동으로 정리해요.</p>
            <p className="hero-description">사진을 올리면 AI가 바로 분석해서 민원 유형과 접수 내용을 정리합니다. 확인하고 연락처만 남기면 끝이에요.</p>

            <div className="category-chips">
              {Object.keys(CATEGORIES).map(c => (
                <span className="category-chip" key={c}>{c}</span>
              ))}
            </div>

            <div className="hero-note">
              <span className="note-icon"><ShieldCheck size={14} /></span>
              업로드한 사진과 연락처는 민원 처리 목적에만 사용돼요.
            </div>
          </div>
        </div>

        <section className="form-panel">
          {phase === "form" && (
            <>
              <div className="form-heading">
                <div>
                  <p className="eyebrow">STEP 1</p>
                  <h2>민원 사진 업로드</h2>
                </div>
              </div>

              <div className={`dropzone ${aiLoading ? "is-loading" : ""}`}>
                {imagePreview ? (
                  <img src={imagePreview} alt="업로드한 민원 사진" />
                ) : (
                  <div className="dropzone-choices">
                    <button type="button" className="button button-primary" disabled={aiLoading} onClick={() => cameraInput.current?.click()}>
                      <Camera size={16} /> 카메라로 촬영
                    </button>
                    <button type="button" className="button button-secondary" disabled={aiLoading} onClick={() => fileInput.current?.click()}>
                      <ImageIcon size={16} /> 사진 선택
                    </button>
                  </div>
                )}
                {aiLoading && <AnalyzingOverlay />}
                <input
                  ref={cameraInput}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  hidden
                  disabled={aiLoading}
                  onChange={e => onFile(e.target.files?.[0])}
                />
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/*"
                  hidden
                  disabled={aiLoading}
                  onChange={e => onFile(e.target.files?.[0])}
                />
              </div>
              {error && <p className="form-error">{error}</p>}
            </>
          )}

          {phase === "review" && (
            <>
              <div className="form-heading">
                <div>
                  <p className="eyebrow">STEP 2</p>
                  <h2>내용 확인</h2>
                </div>
              </div>
              <p className="step-label">AI가 아래 내용을 작성했어요. 틀린 부분은 직접 고친 뒤 제출해주세요.</p>

              {imagePreview && <img className="review-image" src={imagePreview} alt="업로드한 민원 사진" />}

              <label style={{ display: "block", marginTop: 18 }}>
                <span className="field-label">민원 유형</span>
                <select value={category} onChange={e => setCategory(e.target.value)}>
                  {Object.keys(CATEGORIES).map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>

              <dl className="meta-panel">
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

              <label style={{ display: "block", marginBottom: 14 }}>
                <span className="field-label">요약</span>
                <textarea value={summary} onChange={e => setSummary(e.target.value)} rows={2} />
              </label>

              <label style={{ display: "block", marginBottom: 14 }}>
                <span className="field-label">접수 내용</span>
                <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={5} />
              </label>

              <label style={{ display: "block", marginBottom: 18 }}>
                <span className="field-label">연락처 *</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="010-1234-5678"
                />
                {phone.trim() && !isValidPhone(phone) && (
                  <p className="field-hint" style={{ color: "var(--danger)" }}>010-1234-5678 형식으로 입력해주세요.</p>
                )}
              </label>

              {error && <p className="form-error">{error}</p>}

              <div className="button-row">
                <button className="button button-secondary" disabled={aiLoading || submitting} onClick={reset}>
                  다시 올리기
                </button>
                <button className="button button-primary" disabled={aiLoading || submitting || !isValidPhone(phone)} onClick={submit}>
                  {submitting ? "제출하는 중..." : "최종 확인하고 제출"}
                </button>
              </div>
            </>
          )}

          {phase === "submitted" && (
            <div className="success-panel">
              <span className="success-icon"><FileCheck2 size={23} /></span>
              <h2>접수가 완료됐어요</h2>
              <p className="success-summary">{summary}</p>
              <p className="receipt-chip"><Check size={13} /> 접수번호 <strong>{receiptNo}</strong></p>
              <dl className="meta-panel">
                <dt>담당 부서</dt>
                <dd>{meta.department}</dd>
                <dt>예상 처리기간</dt>
                <dd>{meta.days}</dd>
              </dl>
              <p className="muted">접수 내용</p>
              <pre className="draft-box">{draft}</pre>
              <button className="button button-secondary" style={{ marginTop: 18 }} onClick={reset}>새 민원 접수하기</button>
            </div>
          )}
        </section>
      </div>

      <footer className="site-footer">
        <div className="footer-links">
          <button className="footer-link" onClick={() => setOpenPolicy("privacy")}>개인정보처리방침</button>
          <span>·</span>
          <button className="footer-link" onClick={() => setOpenPolicy("terms")}>이용약관</button>
          <span>·</span>
          <span>문의: <a href="mailto:wlstmd@wlstmd.cloud">wlstmd@wlstmd.cloud</a></span>
        </div>
        <span>© {new Date().getFullYear()} AI 민원이음</span>
      </footer>

      {openPolicy === "privacy" && (
        <Modal title="개인정보처리방침" onClose={() => setOpenPolicy(null)}>
          <p className="modal-intro">AI 민원이음(이하 "이 서비스")는 회원가입이나 로그인 기능이 없습니다.</p>
          {PRIVACY_SECTIONS.map(s => (
            <section key={s.heading}>
              <h3>{s.heading}</h3>
              <p>{s.body}</p>
            </section>
          ))}
        </Modal>
      )}

      {openPolicy === "terms" && (
        <Modal title="이용약관" onClose={() => setOpenPolicy(null)}>
          <p className="modal-intro">이 약관은 AI 민원이음(이하 "이 서비스") 이용과 관련한 안내를 위해 작성되었습니다.</p>
          {TERMS_SECTIONS.map(s => (
            <section key={s.heading}>
              <h3>{s.heading}</h3>
              <p>{s.body}</p>
            </section>
          ))}
        </Modal>
      )}
    </main>
  );
}
