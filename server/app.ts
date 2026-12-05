import { Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { classifyComplaint } from "./ai";
import { addSubmission, listSubmissions } from "./store";

const api = new Hono();

api.get("/healthz", c => c.text("ok"));

api.post("/api/classify", async c => {
  const body = await c.req.json<{ text?: string; imageDataUrl?: string }>();
  const text = (body.text ?? "").slice(0, 2000);
  const imageDataUrl = body.imageDataUrl?.startsWith("data:image/") ? body.imageDataUrl : undefined;

  if (!text && !imageDataUrl) {
    return c.json({ error: "사진 또는 설명을 입력해주세요." }, 400);
  }

  try {
    const result = await classifyComplaint({ text, imageDataUrl });
    return c.json(result);
  } catch (err) {
    console.error(err);
    return c.json({ error: "AI 분류 중 오류가 발생했습니다." }, 502);
  }
});

api.post("/api/submit", async c => {
  const body = await c.req.json<{
    receiptNo?: string;
    category?: string;
    department?: string;
    days?: string;
    confidence?: number;
    summary?: string;
    draft?: string;
  }>();

  if (!body.receiptNo || !body.category) {
    return c.json({ error: "잘못된 접수 데이터입니다." }, 400);
  }

  addSubmission({
    receiptNo: body.receiptNo,
    category: body.category,
    department: body.department ?? "",
    days: body.days ?? "",
    confidence: body.confidence ?? 0,
    summary: body.summary ?? "",
    draft: body.draft ?? "",
    createdAt: new Date().toISOString(),
  });

  return c.json({ ok: true });
});

const adminAuth = () =>
  basicAuth({
    username: process.env.ADMIN_USER ?? "admin",
    password: process.env.ADMIN_PASSWORD ?? "",
  });

api.use("/api/admin/*", (c, next) => adminAuth()(c, next));

api.get("/api/admin/submissions", c => c.json(listSubmissions()));

export default api;
export { adminAuth };
