import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import api, { adminAuth } from "./app";

const root = new Hono();
root.route("/", api);
root.use("*", async (c, next) => {
  await next();
  if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-cache");
});
root.use("/assets/*", async (c, next) => {
  await next();
  c.header("Cache-Control", "public, max-age=31536000, immutable");
});
root.use("/*", serveStatic({ root: "./dist" }));
root.get("/admin", (c, next) => adminAuth()(c, next), serveStatic({ path: "./dist/index.html" }));
root.get("*", serveStatic({ path: "./dist/index.html" }));

const port = Number(process.env.PORT ?? 8080);
serve({ fetch: root.fetch, port, hostname: "0.0.0.0" }, info => {
  console.log(`listening on ${info.port}`);
});
