#!/usr/bin/env node
/**
 * Local CLI helper for Tripo3D OpenAPI v3 asset generation.
 * Security: reads TRIPO_API_KEY from env or gitignored .env.local and never logs it.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const MODELS_DIR = path.join(REPO_ROOT, 'assets', 'models');
const TASKS_RECORD_PATH = path.join(MODELS_DIR, 'tripo_cat_tasks.json');
const API_BASE = 'https://openapi.tripo3d.ai/v3';

const DEFAULT_CAT_PROMPT =
  'Cute fluffy orange tabby cat with warm ginger fur stripes, white chest and white paws, ' +
  'big expressive emerald-green eyes, pink nose, standing symmetrically on all four paws in ' +
  'neutral pose facing forward, stylized Pixar 3D game character, clean topology, soft fur texture';

async function loadApiKey() {
  const envKey = process.env.TRIPO_API_KEY?.trim();
  if (envKey) return envKey;

  const envLocalPath = path.join(REPO_ROOT, '.env.local');
  let raw = '';
  try {
    raw = await fs.readFile(envLocalPath, 'utf8');
  } catch {
    throw new Error(
      'Missing TRIPO_API_KEY. Set process.env.TRIPO_API_KEY or create .env.local with TRIPO_API_KEY=tsk_...'
    );
  }

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^TRIPO_API_KEY\s*=\s*(.+)$/);
    if (match) {
      const value = match[1].trim().replace(/^["']|["']$/g, '').trim();
      if (value) return value;
    }
  }

  throw new Error('TRIPO_API_KEY not found in .env.local');
}

async function tripoFetch(apiKey, apiPath, options = {}) {
  const url = `${API_BASE}${apiPath}`;
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // Non-JSON error body handled below
  }

  if (!res.ok) {
    throw new Error(`Tripo HTTP ${res.status} on ${apiPath}: ${text.slice(0, 500)}`);
  }
  if (json && typeof json.code === 'number' && json.code !== 0) {
    throw new Error(`Tripo API error code ${json.code} on ${apiPath}: ${JSON.stringify(json)}`);
  }

  return json;
}

function extractUrlField(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && typeof val.url === 'string') return val.url;
  return null;
}

function extractModelUrl(output) {
  if (!output || typeof output !== 'object') return null;
  for (const key of ['model_url', 'pbr_model', 'model', 'base_model']) {
    const url = extractUrlField(output[key]);
    if (url) return url;
  }
  return null;
}

function extractPreviewUrl(output) {
  if (!output || typeof output !== 'object') return null;
  for (const key of ['rendered_image_url', 'rendered_image']) {
    const url = extractUrlField(output[key]);
    if (url) return url;
  }
  return null;
}

async function pollTask(apiKey, taskId) {
  const maxAttempts = 200;
  const intervalMs = 3000;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await tripoFetch(apiKey, `/tasks/${encodeURIComponent(taskId)}`);
    const data = res?.data;
    if (!data) {
      throw new Error(`Unexpected task response for ${taskId}: ${JSON.stringify(res)}`);
    }

    const status = String(data.status || '').toLowerCase();
    const progress = data.progress ?? '?';
    console.log(`[poll ${attempt}/${maxAttempts}] task=${taskId} status=${status} progress=${progress}%`);

    if (status === 'success') {
      return data;
    }
    if (status === 'failed' || status === 'cancelled' || status === 'expired') {
      throw new Error(`Task ${taskId} ended with status=${status}: ${JSON.stringify(data)}`);
    }

    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  throw new Error(`Timed out polling task ${taskId} after ${(maxAttempts * intervalMs) / 1000}s`);
}

async function downloadFile(url, destPath) {
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed downloading asset (${res.status}): ${destPath}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(destPath, buffer);
  const kb = (buffer.byteLength / 1024).toFixed(1);
  console.log(`Saved ${path.relative(REPO_ROOT, destPath)} (${kb} KB)`);
}

function getTasksRecordPath(outPrefix = 'orange_cat') {
  return path.join(
    MODELS_DIR,
    outPrefix === 'orange_cat' ? 'tripo_cat_tasks.json' : `${outPrefix}_tasks.json`
  );
}

async function saveTaskRecord(patch, outPrefix = 'orange_cat') {
  await fs.mkdir(MODELS_DIR, { recursive: true });
  const recordPath = getTasksRecordPath(outPrefix);
  let existing = {};
  try {
    const raw = await fs.readFile(recordPath, 'utf8');
    existing = JSON.parse(raw);
  } catch {
    existing = {};
  }
  const updated = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(recordPath, JSON.stringify(updated, null, 2) + '\n', 'utf8');
}

async function runBalance(apiKey) {
  const res = await tripoFetch(apiKey, '/account/balance');
  console.log(JSON.stringify(res?.data ?? res, null, 2));
}

async function runRigCheck(apiKey, taskId, outPrefix = 'orange_cat') {
  console.log(`Checking riggability for task ${taskId}...`);
  const createRes = await tripoFetch(apiKey, '/animations/rig-check', {
    method: 'POST',
    body: JSON.stringify({ input: taskId }),
  });
  const checkTaskId = createRes?.data?.task_id;
  if (!checkTaskId) {
    throw new Error(`No task_id returned from /animations/rig-check: ${JSON.stringify(createRes)}`);
  }
  const done = await pollTask(apiKey, checkTaskId);
  await saveTaskRecord({ rigCheckTaskId: checkTaskId, rigCheckOutput: done.output || null }, outPrefix);
  console.log(JSON.stringify(done.output ?? done, null, 2));
  return done.output;
}

async function rigTask(apiKey, genTaskId, rigType = 'quadruped', outPrefix = 'orange_cat') {
  console.log(`Submitting ${rigType} auto-rig for task ${genTaskId}...`);
  const createRes = await tripoFetch(apiKey, '/animations/rig', {
    method: 'POST',
    body: JSON.stringify({
      input: genTaskId,
      model: 'v2.5-20260210',
      rig_type: rigType,
      out_format: 'glb',
    }),
  });
  const rigTaskId = createRes?.data?.task_id;
  if (!rigTaskId) {
    throw new Error(`No task_id returned from /animations/rig: ${JSON.stringify(createRes)}`);
  }
  await saveTaskRecord({ rigTaskId, rigType }, outPrefix);

  const done = await pollTask(apiKey, rigTaskId);
  const modelUrl = extractModelUrl(done.output);
  if (!modelUrl) {
    throw new Error(`Rig task ${rigTaskId} succeeded but no model URL found: ${JSON.stringify(done.output)}`);
  }
  await downloadFile(modelUrl, path.join(MODELS_DIR, `${outPrefix}_rigged.glb`));
  return rigTaskId;
}

async function retargetTask(apiKey, rigTaskId, outPrefix = 'orange_cat') {
  console.log(`Submitting quadruped walk retarget for rig task ${rigTaskId}...`);
  const createRes = await tripoFetch(apiKey, '/animations/retarget', {
    method: 'POST',
    body: JSON.stringify({
      input: rigTaskId,
      animation: 'preset:quadruped:walk',
      out_format: 'glb',
      export_with_geometry: true,
      animate_in_place: true,
    }),
  });
  const walkTaskId = createRes?.data?.task_id;
  if (!walkTaskId) {
    throw new Error(`No task_id returned from /animations/retarget: ${JSON.stringify(createRes)}`);
  }
  await saveTaskRecord({ walkTaskId }, outPrefix);

  const done = await pollTask(apiKey, walkTaskId);
  const modelUrl = extractModelUrl(done.output);
  if (!modelUrl) {
    throw new Error(`Retarget task ${walkTaskId} succeeded but no model URL found: ${JSON.stringify(done.output)}`);
  }
  await downloadFile(modelUrl, path.join(MODELS_DIR, `${outPrefix}_walk.glb`));
  return walkTaskId;
}

async function runGenerateCat(apiKey, opts) {
  const outPrefix = opts.outPrefix || 'orange_cat';
  console.log(`Submitting text-to-model (model=${opts.model}, face_limit=${opts.faceLimit}, texture_quality=${opts.textureQuality}, prefix=${outPrefix})...`);
  const payload = {
    prompt: opts.prompt,
    model: opts.model,
    pbr: true,
    texture: true,
    texture_quality: opts.textureQuality,
    face_limit: opts.faceLimit,
  };
  if (opts.negativePrompt) {
    payload.negative_prompt = opts.negativePrompt.slice(0, 255);
  }
  const createRes = await tripoFetch(apiKey, '/generation/text-to-model', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  const genTaskId = createRes?.data?.task_id;
  if (!genTaskId) {
    throw new Error(`No task_id returned from /generation/text-to-model: ${JSON.stringify(createRes)}`);
  }
  await saveTaskRecord({
    genTaskId,
    prompt: opts.prompt,
    negativePrompt: opts.negativePrompt || null,
    model: opts.model,
    faceLimit: opts.faceLimit,
    textureQuality: opts.textureQuality,
  }, outPrefix);

  const done = await pollTask(apiKey, genTaskId);
  const modelUrl = extractModelUrl(done.output);
  if (!modelUrl) {
    throw new Error(`Generation task ${genTaskId} succeeded but no model URL found: ${JSON.stringify(done.output)}`);
  }
  await downloadFile(modelUrl, path.join(MODELS_DIR, `${outPrefix}_raw.glb`));

  const previewUrl = extractPreviewUrl(done.output);
  if (previewUrl) {
    await downloadFile(previewUrl, path.join(MODELS_DIR, `${outPrefix}_preview.png`));
  }

  if (!opts.noRig) {
    const rigTaskId = await rigTask(apiKey, genTaskId, opts.rigType, outPrefix);
    await retargetTask(apiKey, rigTaskId, outPrefix);
  }
}

async function runDownload(apiKey, taskId, outPathArg) {
  const res = await tripoFetch(apiKey, `/tasks/${encodeURIComponent(taskId)}`);
  const data = res?.data;
  if (!data || String(data.status || '').toLowerCase() !== 'success') {
    throw new Error(`Task ${taskId} is not ready (status=${data?.status}): ${JSON.stringify(data)}`);
  }
  const modelUrl = extractModelUrl(data.output);
  if (!modelUrl) {
    throw new Error(`No downloadable model URL in task ${taskId}: ${JSON.stringify(data.output)}`);
  }
  const dest = path.isAbsolute(outPathArg) ? outPathArg : path.join(REPO_ROOT, outPathArg);
  await downloadFile(modelUrl, dest);
}

function parseArgs(argv) {
  const args = argv.slice(2);
  if (args.length === 0) return { mode: 'help' };

  const opts = {
    mode: null,
    noRig: false,
    noWalk: false,
    rigType: 'quadruped',
    outPrefix: 'orange_cat',
    prompt: DEFAULT_CAT_PROMPT,
    negativePrompt: '',
    faceLimit: 12000,
    textureQuality: 'standard',
    model: 'v3.1-20260211',
    taskId: null,
    outPath: null,
  };

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--balance') opts.mode = 'balance';
    else if (a === '--generate-cat') opts.mode = 'generate-cat';
    else if (a === '--rig-check') {
      opts.mode = 'rig-check';
      opts.taskId = args[++i];
    } else if (a === '--rig-from') {
      opts.mode = 'rig-from';
      opts.taskId = args[++i];
    } else if (a === '--retarget-from') {
      opts.mode = 'retarget-from';
      opts.taskId = args[++i];
    } else if (a === '--download') {
      opts.mode = 'download';
      opts.taskId = args[++i];
      opts.outPath = args[++i];
    } else if (a === '--no-rig') opts.noRig = true;
    else if (a === '--no-walk') opts.noWalk = true;
    else if (a === '--rig-type') opts.rigType = args[++i];
    else if (a === '--out-prefix') opts.outPrefix = args[++i];
    else if (a === '--prompt') opts.prompt = args[++i];
    else if (a === '--negative-prompt') opts.negativePrompt = args[++i];
    else if (a === '--face-limit') opts.faceLimit = Number.parseInt(args[++i], 10);
    else if (a === '--texture-quality') opts.textureQuality = args[++i];
    else if (a === '--model') opts.model = args[++i];
    else if (a === '--help' || a === '-h') opts.mode = 'help';
    else throw new Error(`Unknown argument: ${a}`);
  }

  return opts;
}

function printHelp() {
  console.log(`Usage: node scripts/tripo-gen.mjs <command> [options]

Commands:
  --balance                           Check Tripo account credit balance (0 credits)
  --generate-cat [options]            Generate orange cat .glb (+ rig & walk unless --no-rig)
  --rig-from <task_id> [--no-walk]    Auto-rig quadruped + walk retarget from existing task
  --retarget-from <rig_task_id>       Retarget quadruped walk animation from rigged task
  --download <task_id> <out_path>     Download .glb output for a completed task

Options for --generate-cat:
  --no-rig                            Only generate static orange_cat_raw.glb (skip rig/walk)
  --prompt "<text>"                   Custom text prompt
  --face-limit <int>                  Max triangle count (default: 12000)
  --texture-quality <standard|detailed>  Texture quality (default: standard)
  --model <ver>                       Model version (default: v3.1-20260211)`);
}

async function main() {
  const opts = parseArgs(process.argv);
  if (!opts.mode || opts.mode === 'help') {
    printHelp();
    return;
  }

  const apiKey = await loadApiKey();

  if (opts.mode === 'balance') {
    await runBalance(apiKey);
  } else if (opts.mode === 'generate-cat') {
    await runGenerateCat(apiKey, opts);
  } else if (opts.mode === 'rig-check') {
    if (!opts.taskId) throw new Error('--rig-check requires <task_id>');
    await runRigCheck(apiKey, opts.taskId, opts.outPrefix);
  } else if (opts.mode === 'rig-from') {
    if (!opts.taskId) throw new Error('--rig-from requires <task_id>');
    const rigTaskId = await rigTask(apiKey, opts.taskId, opts.rigType, opts.outPrefix);
    if (!opts.noWalk) {
      await retargetTask(apiKey, rigTaskId, opts.outPrefix);
    }
  } else if (opts.mode === 'retarget-from') {
    if (!opts.taskId) throw new Error('--retarget-from requires <rig_task_id>');
    await retargetTask(apiKey, opts.taskId, opts.outPrefix);
  } else if (opts.mode === 'download') {
    if (!opts.taskId || !opts.outPath) {
      throw new Error('--download requires <task_id> <out_path>');
    }
    await runDownload(apiKey, opts.taskId, opts.outPath);
  }
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exitCode = 1;
});
