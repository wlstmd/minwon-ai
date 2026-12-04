import { Hono } from "hono";
import { classifyComplaint } from "./ai";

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

export default api;
