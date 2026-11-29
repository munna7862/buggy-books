import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

/**
 * Enforces contract & architectural hygiene across `mobile-automation/appium/`:
 * - Zero `any` type annotations or casts
 * - Zero literal `/api/...` route strings (must import `API_ROUTES`)
 * - Screen Objects and Specs must extend/use `BaseMobileScreen` (no direct `$()` calls outside `core/`)
 */
const appiumRoot = path.join(path.dirname(__dirname), 'appium');

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry !== 'reports') results.push(...collectTsFiles(full));
    } else if (entry.endsWith('.ts')) {
      results.push(full);
    }
  }
  return results;
}

const problems: string[] = [];
const files = collectTsFiles(appiumRoot);

for (const file of files) {
  const rel = path.relative(appiumRoot, file).replace(/\\/g, '/');
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, index) => {
    const where = `appium/${rel}:${index + 1}`;
    if (/(?::\s*any\b|\bas\s+any\b|<any>)/.test(line)) {
      problems.push(`${where} uses forbidden \`any\` type`);
    }
    if (/['"`]\/api\//.test(line)) {
      problems.push(`${where} contains literal /api/ string; import API_ROUTES from @buggybooks/contracts`);
    }
    if (!rel.startsWith('core/') && /\$\(\s*['"`]/.test(line)) {
      problems.push(`${where} calls raw $() outside BaseMobileScreen; encapsulate selectors in BaseMobileScreen`);
    }
  });
}

if (problems.length > 0) {
  process.stderr.write(`Appium contract check failed:\n  ${problems.join('\n  ')}\n`);
  process.exit(1);
}
process.stdout.write(`Appium contract check passed (${files.length} files).\n`);
