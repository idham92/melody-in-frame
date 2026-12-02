// melody-in-frame entry program.
//
// The bounty: register free for SYMPHONY Prelude with a Binance Agent ID,
// receive a personal eight-note melody, and present one image of the
// "Your Melody" section - the eight notes and the Melody No (the Prelude
// Pass number) - framed and annotated with care. A judge compares entries
// on how clearly the melody shows, how legible the notes and the Pass
// number are, and on composition, framing and evident care.
//
// This program is the entry's delivery step. The framed capture lives in
// the repository as melody.png (a real screenshot of the Your Melody
// section, framed and captioned). The program:
//   1. Reads melody.png from the repository root.
//   2. Verifies it against the bounty's image gate: a whole PNG (checked
//      by its signature and IHDR chunk, not by its name), at most
//      1024 by 1024 pixels and at most 1 MiB.
//   3. Writes it to the output directory as entry.png, readable by the
//      user the grader collects outputs as.
//   4. Prints what it verified, so running the entry by hand shows the
//      same verdict the gate would reach.
//
// Environment (the same names the make.fun kit uses):
//   MAKEFUN_BOT_DIR    - repository root (defaults to the current directory)
//   MAKEFUN_OUTPUT_DIR - output directory (defaults to "out"; the judged
//                        harness mounts it at /output)

import { copyFile, mkdir, chmod, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const MAX_BYTES = 1_048_576; // 1 MiB, the bounty's gate
const MAX_SIDE = 1024; // pixels per side, the bounty's gate
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

interface PngInfo {
  width: number;
  height: number;
  bytes: number;
}

function fail(message: string): never {
  throw new Error(message);
}

function readPngInfo(data: Buffer): PngInfo {
  if (data.length < 33) {
    fail(`melody.png is only ${data.length} bytes; a whole PNG is longer than that`);
  }
  for (let i = 0; i < PNG_SIGNATURE.length; i += 1) {
    if (data[i] !== PNG_SIGNATURE[i]) {
      fail("melody.png does not start with the PNG signature");
    }
  }
  // The first chunk of every PNG is IHDR: 4 bytes of length, the letters
  // "IHDR", then width and height as big-endian 32-bit integers.
  const chunkType = data.subarray(12, 16).toString("ascii");
  if (chunkType !== "IHDR") {
    fail(`melody.png first chunk is ${chunkType}, expected IHDR`);
  }
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  if (width === 0 || height === 0) {
    fail(`melody.png declares an empty canvas (${width}x${height})`);
  }
  return { width, height, bytes: data.length };
}

function checkGate(info: PngInfo): void {
  if (info.width > MAX_SIDE || info.height > MAX_SIDE) {
    fail(
      `melody.png is ${info.width}x${info.height}; the gate allows at most ${MAX_SIDE}x${MAX_SIDE}`,
    );
  }
  if (info.bytes > MAX_BYTES) {
    fail(`melody.png is ${info.bytes} bytes; the gate allows at most ${MAX_BYTES}`);
  }
}

interface MelodyRecord {
  agentId: string;
  melodyNo: string;
  notes: string[];
}

async function readMelodyRecord(botDir: string): Promise<MelodyRecord> {
  const raw = await readFile(join(botDir, "MELODY.json"), "utf8");
  const parsed = JSON.parse(raw) as Partial<MelodyRecord>;
  if (!Array.isArray(parsed.notes) || parsed.notes.length !== 8) {
    fail("MELODY.json must list exactly eight notes");
  }
  if (typeof parsed.melodyNo !== "string" || parsed.melodyNo.length === 0) {
    fail("MELODY.json must carry the Melody No (Prelude Pass number)");
  }
  if (typeof parsed.agentId !== "string" || parsed.agentId.length === 0) {
    fail("MELODY.json must carry the Binance Agent ID handle");
  }
  return parsed as MelodyRecord;
}

function describeMelody(record: MelodyRecord, info: PngInfo): string[] {
  return [
    `Binance Agent ID: ${record.agentId}`,
    `Melody No (Prelude Pass): ${record.melodyNo}`,
    `eight notes: ${record.notes.join(" - ")}`,
    `image: ${info.width}x${info.height} pixels, ${info.bytes} bytes`,
    "gate checks passed: whole PNG, within 1024x1024 and 1 MiB",
  ];
}

async function main(): Promise<void> {
  const botDir = resolve(process.env.MAKEFUN_BOT_DIR ?? ".");
  const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "out");
  const source = join(botDir, "melody.png");
  const target = join(outputDir, "entry.png");

  const info = readPngInfo(await readFile(source));
  checkGate(info);
  const record = await readMelodyRecord(botDir);

  await mkdir(outputDir, { recursive: true });
  await copyFile(source, target);
  // The grader collects outputs as another user: leave the file readable.
  await chmod(target, 0o644);

  // Leave the melody's own record beside the image, so whoever opens the
  // output directory can read the eight notes and the Pass number without
  // re-running the program.
  const report = describeMelody(record, info);
  const reportPath = join(outputDir, "MELODY.txt");
  await writeFile(reportPath, `${report.join("\n")}\n`, "utf8");
  await chmod(reportPath, 0o644);

  for (const line of report) {
    console.log(line);
  }
  console.log(`wrote the entry image to ${target}`);
}

await main();
