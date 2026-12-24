import { NextRequest, NextResponse } from "next/server";
import { spawn } from "node:child_process";
import { writeFile, readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, isAbsolute, resolve } from "node:path";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * Transcription audio via whisper.cpp local (whisper-cli) sur la machine locale.
 *
 * Avant 2026-05-27 : appel HTTP au sidecar Whisper (modèle `small`).
 * Depuis 2026-05-27 (pour une démo client) : whisper-cli local avec
 * `ggml-large-v3.bin` — qualité nettement meilleure sur le vocabulaire
 * médical (salbutamol, budésonide, ipratropium, salmétérol, etc.) que le
 * `small` du sidecar, qui dérive sur les noms de molécules.
 *
 * Configuration via `.env.local` :
 *   WHISPER_BIN          (défaut : /opt/homebrew/bin/whisper-cli)
 *   FFMPEG_BIN           (défaut : /opt/homebrew/bin/ffmpeg)
 *   WHISPER_MODEL_PATH   (défaut : whisper-models/ggml-large-v3.bin, résolu
 *                         depuis le cwd du process Next.js)
 *
 * Performance attendue sur M-series (Metal backend) : 5-10 s pour ~15 s
 * d'audio. Trade-off acceptable pour la qualité.
 */

const WHISPER_BIN = process.env.WHISPER_BIN ?? "/opt/homebrew/bin/whisper-cli";
const FFMPEG_BIN = process.env.FFMPEG_BIN ?? "/opt/homebrew/bin/ffmpeg";
const MODEL_PATH_RAW = process.env.WHISPER_MODEL_PATH ?? "whisper-models/ggml-large-v3.bin";

function runCommand(
  bin: string,
  args: string[],
): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolveCmd, reject) => {
    const proc = spawn(bin, args);
    let stdout = "";
    let stderr = "";
    proc.stdout.on("data", (d) => {
      stdout += d.toString();
    });
    proc.stderr.on("data", (d) => {
      stderr += d.toString();
    });
    proc.on("error", reject);
    proc.on("close", (code) => resolveCmd({ stdout, stderr, code: code ?? -1 }));
  });
}

export async function POST(req: NextRequest) {
  let tempDir: string | null = null;
  try {
    const form = await req.formData();
    const audio = form.get("audio");
    if (!audio || !(audio instanceof File)) {
      return NextResponse.json(
        { error: "Champ 'audio' manquant ou invalide" },
        { status: 400 },
      );
    }

    tempDir = await mkdtemp(join(tmpdir(), "whisper-"));
    const ext = audio.name.split(".").pop() ?? "webm";
    const inputPath = join(tempDir, `input.${ext}`);
    const wavPath = join(tempDir, "audio.wav");
    const outputPrefix = join(tempDir, "out");

    // 1. Save uploaded audio to temp
    const arrayBuffer = await audio.arrayBuffer();
    await writeFile(inputPath, Buffer.from(arrayBuffer));

    // 2. Convert to 16 kHz mono WAV (whisper.cpp requirement)
    const ffmpeg = await runCommand(FFMPEG_BIN, [
      "-y",
      "-i", inputPath,
      "-ar", "16000",
      "-ac", "1",
      "-c:a", "pcm_s16le",
      wavPath,
    ]);
    if (ffmpeg.code !== 0) {
      throw new Error(
        `ffmpeg failed (code ${ffmpeg.code}) : ${ffmpeg.stderr.slice(0, 300)}`,
      );
    }

    // 3. Run whisper-cli with the large-v3 model
    const modelPath = isAbsolute(MODEL_PATH_RAW)
      ? MODEL_PATH_RAW
      : resolve(process.cwd(), MODEL_PATH_RAW);

    const start = Date.now();
    const whisper = await runCommand(WHISPER_BIN, [
      "-m", modelPath,
      "-l", "fr",
      "-f", wavPath,
      "-otxt",
      "-of", outputPrefix,
      "-nt", // no timestamps in output txt
    ]);
    const elapsedMs = Date.now() - start;

    if (whisper.code !== 0) {
      throw new Error(
        `whisper-cli failed (code ${whisper.code}) : ${whisper.stderr.slice(0, 300)}`,
      );
    }

    // 4. Read the transcript output file
    const transcript = (await readFile(`${outputPrefix}.txt`, "utf8")).trim();

    return NextResponse.json({
      transcript,
      elapsedMs,
      model: "whisper.cpp:large-v3@local",
    });
  } catch (e) {
    console.error("[/api/transcribe]", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  } finally {
    // Best-effort cleanup
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}
