#!/usr/bin/env node

/**
 * BuggyBooks Allure Report Generator & GitHub Pages History Manager
 *
 * Replaces simple-elf/allure-report-action (which rebuilds a Docker image and
 * fetches Allure from Maven Central on every run, hitting HTTP 429 rate limits).
 * Uses the repository's installed `allure-commandline` package directly.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!key.startsWith('--')) continue;
    const name = key.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      args[name] = next;
      i++;
    } else {
      args[name] = 'true';
    }
  }
  return args;
}

function resolveAllureCommand() {
  const scriptCandidates = [
    path.resolve('playwright-e2e', 'node_modules', 'allure-commandline', 'bin', 'allure'),
    path.resolve('node_modules', 'allure-commandline', 'bin', 'allure'),
    path.resolve('mobile-automation', 'node_modules', 'allure-commandline', 'bin', 'allure'),
  ];

  for (const candidate of scriptCandidates) {
    if (fs.existsSync(candidate)) {
      return { cmd: process.execPath, prefixArgs: [candidate] };
    }
  }

  return { cmd: process.platform === 'win32' ? 'allure.cmd' : 'allure', prefixArgs: [] };
}

function copyDirContents(srcDir, destDir, options = {}) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  fs.cpSync(srcDir, destDir, {
    recursive: true,
    force: true,
    filter: options.filter,
  });
}

function runAllureGenerate(allureTarget, resultsDir, reportDir) {
  execFileSync(
    allureTarget.cmd,
    [...allureTarget.prefixArgs, 'generate', resultsDir, '--clean', '-o', reportDir],
    { stdio: 'inherit' }
  );
}

function writeRedirectIndex(targetSubfolderDir, repoSlug, subfolder, runNumber) {
  const [owner, repoName] = repoSlug.split('/');
  const normalizedSubfolder = subfolder.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  const targetUrl = `https://${owner}.github.io/${repoName}/${normalizedSubfolder}/${runNumber}/index.html`;
  const html = [
    `<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="refresh" content="0; URL=${targetUrl}">`,
    '<meta http-equiv="Pragma" content="no-cache"><meta http-equiv="Expires" content="0">',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(targetSubfolderDir, 'index.html'), html, 'utf8');
}

function pruneOldRuns(targetSubfolderDir, keepReports) {
  if (!fs.existsSync(targetSubfolderDir)) return;
  const numericDirs = fs
    .readdirSync(targetSubfolderDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d+$/.test(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => Number(b) - Number(a));

  for (const dirName of numericDirs.slice(keepReports)) {
    console.log(`Pruning old report run: ${dirName} from ${targetSubfolderDir}`);
    fs.rmSync(path.join(targetSubfolderDir, dirName), { recursive: true, force: true });
  }
}

function generateAllureWithHistory(options) {
  const resultsDir = path.resolve(options.resultsDir);
  const ghPagesDir = path.resolve(options.ghPagesDir);
  const reportDir = path.resolve(options.reportDir);
  const historyDir = path.resolve(options.historyDir);
  const subfolder = options.subfolder;
  const runNumber = String(options.runNumber);
  const keepReports = Number(options.keepReports || 7);
  const repoSlug = options.repo;

  if (!subfolder || !runNumber || !repoSlug || !repoSlug.includes('/')) {
    throw new Error(
      'Missing required options: --subfolder, --run-number, and --repo (<owner>/<repo>)'
    );
  }

  fs.mkdirSync(resultsDir, { recursive: true });

  const previousHistoryDir = path.join(ghPagesDir, subfolder, 'last-history');
  if (fs.existsSync(previousHistoryDir)) {
    console.log(`Restoring Allure history from ${previousHistoryDir}`);
    copyDirContents(previousHistoryDir, path.join(resultsDir, 'history'));
  } else {
    console.log(`No previous Allure history found at ${previousHistoryDir}`);
  }

  const allureTarget = options.allureTarget || resolveAllureCommand();
  console.log(
    `Generating Allure report using ${[allureTarget.cmd, ...allureTarget.prefixArgs].join(' ')}...`
  );
  runAllureGenerate(allureTarget, resultsDir, reportDir);

  fs.rmSync(historyDir, { recursive: true, force: true });
  fs.mkdirSync(historyDir, { recursive: true });

  if (fs.existsSync(ghPagesDir)) {
    copyDirContents(ghPagesDir, historyDir, {
      filter: (src) => path.basename(src) !== '.git',
    });
  }

  if (!fs.existsSync(path.join(historyDir, '.nojekyll'))) {
    fs.writeFileSync(path.join(historyDir, '.nojekyll'), '', 'utf8');
  }

  const targetSubfolderDir = path.join(historyDir, subfolder);
  fs.mkdirSync(targetSubfolderDir, { recursive: true });

  const runReportDir = path.join(targetSubfolderDir, runNumber);
  fs.rmSync(runReportDir, { recursive: true, force: true });
  copyDirContents(reportDir, runReportDir);

  const generatedHistoryDir = path.join(reportDir, 'history');
  if (fs.existsSync(generatedHistoryDir)) {
    const lastHistoryDest = path.join(targetSubfolderDir, 'last-history');
    fs.rmSync(lastHistoryDest, { recursive: true, force: true });
    copyDirContents(generatedHistoryDir, lastHistoryDest);
  }

  writeRedirectIndex(targetSubfolderDir, repoSlug, subfolder, runNumber);
  pruneOldRuns(targetSubfolderDir, keepReports);

  console.log(`Allure report staged at ${runReportDir}`);
}

if (require.main === module) {
  const args = parseArgs(process.argv.slice(2));
  try {
    generateAllureWithHistory({
      resultsDir: args['results-dir'] || 'allure-results',
      ghPagesDir: args['gh-pages-dir'] || 'gh-pages',
      reportDir: args['report-dir'] || 'allure-report',
      historyDir: args['history-dir'] || 'allure-history',
      subfolder: args['subfolder'],
      runNumber: args['run-number'] || process.env.GITHUB_RUN_NUMBER,
      keepReports: args['keep-reports'] || 7,
      repo: args['repo'] || process.env.GITHUB_REPOSITORY,
    });
  } catch (err) {
    console.error('Failed to generate Allure report:', err.message);
    process.exit(1);
  }
}

module.exports = {
  parseArgs,
  resolveAllureCommand,
  writeRedirectIndex,
  pruneOldRuns,
  generateAllureWithHistory,
};
