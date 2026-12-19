import { spawn } from "node:child_process";
import { createReadStream, existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { PNG } from "pngjs";
import { recolorImageData } from "./src/recolor.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "0.0.0.0";
const SOURCE_VIDEO = path.join(__dirname, "public", "floral-source.mp4");
const SOURCE_AUDIO = path.join(__dirname, "public", "transition-sfx.wav");
const DIST_DIR = path.join(__dirname, "dist");

const app = express();
app.use(express.json({ limit: "1mb" }));

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr || `${command} exited with ${code}`));
    });
  });
}

function isHexColor(value) {
  return typeof value === "string" && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value);
}

async function recolorFrame(filePath, color) {
  const png = PNG.sync.read(await readFile(filePath));
  recolorImageData(
    {
      data: png.data,
      width: png.width,
      height: png.height,
    },
    color,
  );
  await writeFile(filePath, PNG.sync.write(png));
}

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/generate", async (req, res) => {
  const color = req.body?.color;
  if (!isHexColor(color)) {
    res.status(400).json({ error: "Pick a valid hex color." });
    return;
  }

  const workDir = await mkdtemp(path.join(tmpdir(), "floral-"));
  const framesDir = path.join(workDir, "frames");
  const outputPath = path.join(workDir, "floral-transition.mp4");

  try {
    await mkdir(framesDir, { recursive: true });
    await run("ffmpeg", [
      "-y",
      "-i",
      SOURCE_VIDEO,
      "-vf",
      "fps=30",
      path.join(framesDir, "frame_%03d.png"),
    ]);

    const frames = (await readdir(framesDir))
      .filter((name) => name.endsWith(".png"))
      .sort();

    for (const frame of frames) {
      await recolorFrame(path.join(framesDir, frame), color);
    }

    await run("ffmpeg", [
      "-y",
      "-framerate",
      "30",
      "-i",
      path.join(framesDir, "frame_%03d.png"),
      "-i",
      SOURCE_AUDIO,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-shortest",
      "-movflags",
      "+faststart",
      outputPath,
    ]);

    const downloadName = `floral-transition-${color.replace("#", "")}.mp4`;
    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("Content-Disposition", `attachment; filename="${downloadName}"`);
    const stream = createReadStream(outputPath);
    stream.pipe(res);
    stream.on("close", () => {
      rm(workDir, { recursive: true, force: true }).catch(() => {});
    });
  } catch (error) {
    await rm(workDir, { recursive: true, force: true }).catch(() => {});
    console.error(error);
    res.status(500).json({ error: "Could not generate the floral transition." });
  }
});

if (existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.use(express.static(path.join(__dirname, "public")));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api") || req.path === "/health") {
      next();
      return;
    }
    res.sendFile(path.join(DIST_DIR, "index.html"));
  });
}

app.listen(PORT, HOST, () => {
  console.log(`Floral generator running on http://${HOST}:${PORT}`);
});
