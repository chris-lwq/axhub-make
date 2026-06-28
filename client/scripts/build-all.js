import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { scanProjectEntries, writeEntriesManifestAtomic } from '../vite-plugins/utils/entriesManifestCore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const workspaceRoot = path.resolve(__dirname, '..');
const entriesPath = path.resolve(workspaceRoot, '.axhub/make/entries.json');

// Always rescan before build to keep entries manifest fresh and deterministic.
const scanned = scanProjectEntries(workspaceRoot, ['prototypes', 'themes']);
const entries = writeEntriesManifestAtomic(workspaceRoot, scanned);
if (!fs.existsSync(entriesPath)) {
  console.error('.axhub/make/entries.json 写入失败，无法继续构建。');
  process.exit(1);
}

const jsEntries = entries.js || {};
const entryKeys = Object.keys(jsEntries);

if (entryKeys.length === 0) {
  console.log('未发现 JS 入口，跳过构建。');
  process.exit(0);
}

const distDir = path.resolve(workspaceRoot, 'dist');
if (fs.existsSync(distDir)) {
  fs.rmSync(distDir, { recursive: true, force: true });
}

// 并发数：按 CPU 核心数控制，上限 8，下限 2
const concurrency = Math.min(8, Math.max(2, os.cpus().length));

/**
 * 构建单个入口（异步）。任一入口失败时记录错误，等所有进行中的任务完成后退出。
 * 返回 { key, ok, durationMs, status, output }
 */
function buildEntry(key) {
  const start = Date.now();
  return new Promise((resolve) => {
    // shell: true 确保 Windows 下能解析到 npx
    const child = spawn('npx', ['vite', 'build'], {
      cwd: workspaceRoot,
      env: { ...process.env, ENTRY_KEY: key },
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: true,
    });

    const chunks = [];
    child.stdout.on('data', (d) => chunks.push(d));
    child.stderr.on('data', (d) => chunks.push(d));

    child.on('close', (status) => {
      resolve({
        key,
        ok: status === 0,
        durationMs: Date.now() - start,
        status,
        output: Buffer.concat(chunks).toString(),
      });
    });

    child.on('error', (err) => {
      console.error(`构建 ${key} 启动失败: ${err.message}`);
      resolve({
        key,
        ok: false,
        durationMs: Date.now() - start,
        status: 1,
        output: err.message,
      });
    });
  });
}

async function runParallel() {
  console.log(`\n共 ${entryKeys.length} 个入口，并发数 ${concurrency}，开始并行构建...\n`);

  const results = [];
  let cursor = 0;
  let hasError = false;

  // 每个 worker 从共享队列拉取入口构建；任一入口失败后停止派发新任务，
  // 但进行中的任务会继续完成，随后退出并返回错误码。
  async function worker() {
    while (cursor < entryKeys.length && !hasError) {
      const key = entryKeys[cursor++];
      console.log(`▶ 开始构建: ${key}`);
      const result = await buildEntry(key);
      results.push(result);
      const sec = (result.durationMs / 1000).toFixed(2);
      if (result.ok) {
        console.log(`✔ 构建成功: ${key} (${sec}s)`);
      } else {
        hasError = true;
        console.error(`✖ 构建失败: ${key}，退出码 ${result.status} (${sec}s)`);
        if (result.output) {
          console.error(`--- ${key} 输出 ---\n${result.output}\n--- end ---`);
        }
      }
    }
  }

  const workers = [];
  for (let i = 0; i < concurrency; i++) {
    workers.push(worker());
  }
  await Promise.all(workers);

  // 构建结果汇总
  console.log('\n==== 构建结果汇总 ====');
  for (const r of results) {
    const tag = r.ok ? '✔ 成功' : '✖ 失败';
    const sec = (r.durationMs / 1000).toFixed(2);
    console.log(`${tag}  ${r.key}  (${sec}s)`);
  }
  const successCount = results.filter((r) => r.ok).length;
  const failCount = results.length - successCount;
  console.log(`\n成功 ${successCount} 个，失败 ${failCount} 个。`);

  if (hasError) {
    console.error('\n存在构建失败的入口，整体构建失败。');
    process.exit(1);
  }

  console.log('\n所有入口构建完成 ✅');
}

runParallel();
