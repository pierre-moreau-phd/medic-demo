import { NextRequest, NextResponse } from "next/server";
import { spawn } from "node:child_process";
import { writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL_PATH =
  process.env.WHISPER_MODEL_PATH ?? "whisper-models/ggml-large-v3.bin";
const WHISPER_BIN = process.env.WHISPER_BIN ?? "whisper-cli";
const FFMPEG_BIN = process.env.FFMPEG_BIN ?? "ffmpeg";

function execProcess(
  cmd: string,
  args: string[],
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args);
    let stdout = "";
    let stderr = "";
    proc.stdout.on("data", (d) => (stdout += d.toString()));
    proc.stderr.on("data", (d) => (stderr += d.toString()));
    proc.on("close", (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else
        reject(
          new Error(`${cmd} a échoué (code ${code}) : ${stderr.slice(0, 500)}`),
        );
    });
    proc.on("error", (e) => reject(e));
  });
}

export async function POST(req: NextRequest) {
  let dir: string | null = null;
  try {
    const form = await req.formData();
    const audio = form.get("audio");
    if (!audio || !(audio instanceof File)) {
      return NextResponse.json(
        { error: "Champ 'audio' manquant ou invalide" },
        { status: 400 },
      );
    }

    dir = await mkdtemp(join(tmpdir(), "medic-whisper-"));
    const ext = audio.name?.split(".").pop()?.toLowerCase() || "webm";
    const inputPath = join(dir, `input.${ext}`);
    const wavPath = join(dir, "audio.wav");

    const buffer = Buffer.from(await audio.arrayBuffer());
    await writeFile(inputPath, buffer);

    // 1) Convert any input format to 16kHz mono WAV (whisper expects this)
    await execProcess(FFMPEG_BIN, [
      "-y",
      "-loglevel",
      "error",
      "-i",
      inputPath,
      "-ar",
      "16000",
      "-ac",
      "1",
      "-c:a",
      "pcm_s16le",
      wavPath,
    ]);

    // 2) Run whisper-cli, French, no timestamps
    const start = Date.now();
    const { stdout } = await execProcess(WHISPER_BIN, [
      "-m",
      MODEL_PATH,
      "-l",
      "fr",
      "-nt",
      "-np",
      "-f",
      wavPath,
    ]);
    const elapsedMs = Date.now() - start;

    const transcript = stdout
      .split("\n")
      .filter((l) => l.trim() && !l.startsWith("["))
      .join(" ")
      .trim();

    return NextResponse.json({
      transcript,
      elapsedMs,
      model: MODEL_PATH,
    });
  } catch (e) {
    console.error("[/api/transcribe]", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
