export const CATEGORIES = {
  "불법주정차": { department: "교통행정과", days: "3~5일" },
  "쓰레기 무단투기": { department: "청소행정과", days: "2~3일" },
  "도로 파손": { department: "도로관리과", days: "5~7일" },
  "가로등 고장": { department: "안전총괄과", days: "3~5일" },
  "소음": { department: "환경위생과", days: "3~5일" },
  "기타": { department: "민원봉사과", days: "7일 이내" },
} as const;

export type Category = keyof typeof CATEGORIES;

export type ClassifyResult = {
  category: Category;
  department: string;
  days: string;
  confidence: number;
  summary: string;
  draft: string;
  receiptNo: string;
};

const SYSTEM_PROMPT = `너는 대구광역시 남구청의 생활민원 자동분류 AI다. 시민이 보낸 사진과 설명을 보고 아래 규칙에 따라 JSON으로만 답한다.

분류 가능한 category 값은 다음 중 하나뿐이다: ${Object.keys(CATEGORIES).join(", ")}.
분류가 애매하면 "기타"를 사용한다.

응답은 반드시 다음 키를 가진 JSON 객체 하나로만 한다:
- category: 위 목록 중 하나
- confidence: 0과 1 사이 숫자 (분류 확신도)
- summary: 민원 내용을 한 문장으로 요약 (40자 이내)
- draft: 담당 공무원이 바로 검토할 수 있는 민원 처리 공문 초안. "민원 접수 내용", "확인 사항", "처리 계획" 소제목을 포함해 3~5문장으로 작성.`;

const GATEWAY_URL = "https://factchat.mindlogic-kr-api.com/v1/gateway/chat/completions/";
const MODEL = "claude-sonnet-5";

const RESPONSE_SCHEMA = {
  type: "json_schema",
  json_schema: {
    name: "complaint_classification",
    schema: {
      type: "object",
      properties: {
        category: { type: "string", enum: Object.keys(CATEGORIES) },
        confidence: { type: "number" },
        summary: { type: "string" },
        draft: { type: "string" },
      },
      required: ["category", "confidence", "summary", "draft"],
      additionalProperties: false,
    },
  },
} as const;

export async function classifyComplaint(input: { text: string; imageDataUrl?: string }): Promise<ClassifyResult> {
  const apiKey = process.env.GATEWAY_API_KEY;
  if (!apiKey) throw new Error("GATEWAY_API_KEY is not configured");

  const userContent: Array<Record<string, unknown>> = [
    { type: "text", text: input.text || "(설명 없음, 사진만 참고해 분류)" },
  ];
  if (input.imageDataUrl) {
    userContent.push({ type: "image_url", image_url: { url: input.imageDataUrl } });
  }

  const res = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      response_format: RESPONSE_SCHEMA,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    }),
  });

  if (!res.ok) throw new Error(`gateway error ${res.status}: ${await res.text()}`);

  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = data.choices?.[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(raw);

  const category: Category = parsed.category in CATEGORIES ? parsed.category : "기타";
  const meta = CATEGORIES[category];

  return {
    category,
    department: meta.department,
    days: meta.days,
    confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.6,
    summary: parsed.summary ?? "",
    draft: parsed.draft ?? "",
    receiptNo: `NG-${Date.now().toString(36).toUpperCase()}`,
  };
}
