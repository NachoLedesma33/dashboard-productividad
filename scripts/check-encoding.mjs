import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const extensions = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.json', '.md', '.html', '.css', '.yml', '.yaml',
  '.svg', '.webmanifest', '.txt',
]);
const skipDirs = new Set([
  '.git', '.serena', 'node_modules', 'dist', 'coverage',
  'playwright-report', 'test-results', '.tmp',
]);
const findings = [];
let scanned = 0;

function isSuspiciousCodePoint(cp) {
  // Español no usa Latin Extended-A/B. Si aparece, suele ser mojibake.
  return (
    (cp >= 0x0100 && cp <= 0x024f) ||
    (cp >= 0x1e00 && cp <= 0x1eff) ||
    cp === 0x00ad // soft hyphen invisible
  );
}

function addFinding(file, line, code, detail) {
  findings.push(`${file}:${line} ${code} ${detail}`);
}

function scanFile(file) {
  const bytes = fs.readFileSync(file);
  scanned += 1;

  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    addFinding(file, 1, 'BOM', 'archivo empieza con UTF-8 BOM');
  }

  const text = bytes.toString('utf8');
  const lines = text.split(/\r?\n/);

  lines.forEach((line, index) => {
    const lineNo = index + 1;

    if (line.includes('\uFFFD')) {
      addFinding(file, lineNo, 'U+FFFD', 'byte inválido decodificado como replacement char');
    }

    const seen = new Set();
    for (const ch of line) {
      const cp = ch.codePointAt(0);
      if (isSuspiciousCodePoint(cp) && !seen.has(cp)) {
        seen.add(cp);
        addFinding(file, lineNo, `U+${cp.toString(16).toUpperCase()}`, `carácter latino extendido sospechoso: ${JSON.stringify(ch)}`);
      }
      if (cp < 0x20 && cp !== 0x09 && !seen.has(cp)) {
        seen.add(cp);
        addFinding(file, lineNo, `U+${cp.toString(16).toUpperCase()}`, 'carácter de control');
      }
    }

    const mojibakePatterns = [
      String.fromCharCode(0x00c3, 0x00a9), // C3 A9
      String.fromCharCode(0x00c3, 0x00a1), // C3 A1
      String.fromCharCode(0x00c3, 0x00ad), // C3 AD
      String.fromCharCode(0x00c3, 0x00b3), // C3 B3
      String.fromCharCode(0x00c3, 0x00ba), // C3 BA
      String.fromCharCode(0x00c2), // C2
      String.fromCharCode(0x00e2, 0x20ac), // E2 80 AC
      String.fromCharCode(0x00ef, 0x00bb, 0x00bf), // EF BB BF
    ];
    if (mojibakePatterns.some((pattern) => line.includes(pattern))) {
      addFinding(file, lineNo, 'MOJIBAKE', 'secuencia típica de doble codificación');
    }
  });
}

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!extensions.has(path.extname(entry.name))) continue;
    scanFile(path.relative(root, full).replaceAll(path.sep, '/'));
  }
}

walk(root);

if (findings.length > 0) {
  console.error(`Encoding check: ${findings.length} hallazgo(s) en ${scanned} archivos.`);
  for (const finding of findings.slice(0, 100)) console.error(`  ${finding}`);
  if (findings.length > 100) console.error(`  ... y ${findings.length - 100} más`);
  process.exit(1);
}

console.log(`Encoding check OK: ${scanned} archivos, UTF-8 sin BOM, sin U+FFFD, sin mojibake.`);
