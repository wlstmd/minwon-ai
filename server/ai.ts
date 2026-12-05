import { CATEGORIES } from "../shared/categories";
import type { Category } from "../shared/categories";

export { CATEGORIES };
export type { Category };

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
가장 구체적으로 맞는 유형을 고른다. "기타"는 목록의 다른 어떤 유형에도 해당하지 않을 때만 사용하는 최후의 선택지다.

응답은 반드시 다음 키를 가진 JSON 객체 하나로만 한다:
- category: 위 목록 중 하나
- confidence: 0과 1 사이 숫자 (분류 확신도)
- summary: 민원 내용을 한 문장으로 요약 (40자 이내)
- draft: 민원인 본인이 직접 쓴 것처럼 1인칭으로 작성한 민원 접수 내용. 사진을 보고 떠올릴 법한 불편함과 민원 제기 이유를 민원인의 말투로 자연스럽게 써라. "사진을 제출하였다", "~로 보인다", "~로 확인된다", "구체적인 설명은 없었다" 같은 분석 보고체·관찰자 시점 표현은 절대 쓰지 않는다. 확인 사항이나 처리 계획도 적지 않는다 — 그건 담당 공무원의 몫이다. 2~3문장, "~해 주세요" "~부탁드립니다" 같은 민원인의 요청으로 마무리한다.`;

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
