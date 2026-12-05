import { readFileSync, existsSync } from "node:fs";
import { Hono } from "hono";
import { classifyComplaint } from "./ai";
import { addSubmission, deleteSubmission, getImagePath, listSubmissions, updateStatus, type Status } from "./store";
import { createToken, verifyToken } from "./auth";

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
    phone?: string;
    imageDataUrl?: string;
  }>();

  if (!body.receiptNo || !body.category) {
    return c.json({ error: "잘못된 접수 데이터입니다." }, 400);
  }
  if (!body.phone?.trim()) {
    return c.json({ error: "연락처를 입력해주세요." }, 400);
  }

  addSubmission({
    receiptNo: body.receiptNo,
    category: body.category,
    department: body.department ?? "",
    days: body.days ?? "",
    confidence: body.confidence ?? 0,
    summary: body.summary ?? "",
    draft: body.draft ?? "",
    phone: body.phone.trim(),
    imageDataUrl: body.imageDataUrl?.startsWith("data:image/") ? body.imageDataUrl : undefined,
    createdAt: new Date().toISOString(),
  });

  return c.json({ ok: true });
});

api.post("/api/admin/login", async c => {
  const { username, password } = await c.req.json<{ username?: string; password?: string }>();
  const validUser = process.env.ADMIN_USER ?? "admin";
  const validPass = process.env.ADMIN_PASSWORD ?? "";

  if (!validPass || username !== validUser || password !== validPass) {
    return c.json({ error: "아이디 또는 비밀번호가 올바르지 않습니다." }, 401);
  }
  return c.json({ token: createToken(username) });
});

api.use("/api/admin/*", async (c, next) => {
  if (c.req.path === "/api/admin/login") return next();
  const token = c.req.header("Authorization")?.replace(/^Bearer\s+/i, "") ?? c.req.query("token");
  if (!verifyToken(token)) return c.json({ error: "로그인이 필요합니다." }, 401);
  return next();
});

api.get("/api/admin/submissions", c => c.json(listSubmissions()));

api.patch("/api/admin/submissions/:receiptNo", async c => {
  const { status } = await c.req.json<{ status?: Status }>();
  if (!status || !["접수", "처리중", "완료"].includes(status)) {
    return c.json({ error: "잘못된 상태 값입니다." }, 400);
  }
  const ok = updateStatus(c.req.param("receiptNo"), status);
  return ok ? c.json({ ok: true }) : c.json({ error: "대상을 찾을 수 없습니다." }, 404);
});

api.delete("/api/admin/submissions/:receiptNo", c => {
  const ok = deleteSubmission(c.req.param("receiptNo"));
  return ok ? c.json({ ok: true }) : c.json({ error: "대상을 찾을 수 없습니다." }, 404);
});

api.get("/api/admin/images/:receiptNo/:ext", c => {
  const path = getImagePath(c.req.param("receiptNo"), c.req.param("ext"));
  if (!existsSync(path)) return c.json({ error: "이미지를 찾을 수 없습니다." }, 404);
  return c.body(readFileSync(path), 200, { "Content-Type": `image/${c.req.param("ext")}` });
});

export default api;
