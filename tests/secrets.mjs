// Heuristic working-tree and generated-page credential scan. Never print matched values.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const excludedDirectories=new Set(['.git','node_modules','.wrangler','.vercel','.unlazy','__pycache__']);
const textExtensions=new Set(['.js','.mjs','.cjs','.html','.css','.json','.jsonc','.toml','.yaml','.yml','.md','.txt','.py','.java','.properties','.xml','.sh','.ps1','.bat','.cmd','.env','.ini','.conf','.config']);
const binaryExtensions=new Set(['.png','.jpg','.jpeg','.gif','.webp','.ico','.glb','.gltf','.wasm','.ttf','.woff','.woff2','.mp3','.mp4','.pdf','.zip','.pkl','.pyc','.wpilog','.rlog','.bin']);
const rules=[
  ['private-key',/-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g],
  ['github-token',/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{50,})\b/g],
  ['aws-access-key',/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g],
  ['google-api-key',/\bAIza[A-Za-z0-9_-]{30,}\b/g],
  ['slack-token',/\bxox[baprs]-[A-Za-z0-9-]{20,}\b/g],
  ['stripe-secret',/\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\b/g],
  ['openai-key',/\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}\b/g],
  ['jwt-literal',/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{16,}\b/g],
  ['url-credential',/\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|https?):\/\/[^\s/@:'"`]+:[^\s/@'"`]{8,}@/g],
  ['literal-private-configuration',/\b(?:ADMIN_KEY|BLOB_READ_WRITE_TOKEN|CF_TURN_KEY_API_TOKEN|METERED_API_KEY|TURNIX_API_TOKEN|TURN_CREDENTIAL|(?:[A-Z][A-Z0-9_]*_)?(?:SECRET|PASSWORD|PRIVATE_KEY|API_TOKEN|API_KEY|ACCESS_TOKEN))\b\s*["']?\s*[:=]\s*(["'`])([^"'`\r\n]{8,})\1/gi],
  ['authorization-literal',/\b(?:Bearer|Basic)\s+[A-Za-z0-9+/_=-]{24,}/g]
];
const placeholder=value=>/^(?:your[-_ ].*|replace[-_ ].*|example.*|placeholder.*|test[-_ ].*|dummy.*|fake.*|redacted.*|not[-_ ]a[-_ ].*|[*.<>\s]+)$/i.test(value)||value.includes('${')||value.includes('process.env')||value.includes('env.')||value.includes('E.');
// Exact reviewed local mock credential; no blanket exclusion for tests or arbitrary literals.
const mockFixtureDigest='dd483e4c270e03604d06bdade4a5bfdad4247a6f707e8076ad3da81400a77d5a';
function scanText(text,file){
  const findings=[];
  for(const [category,regex] of rules){
    regex.lastIndex=0;
    for(const match of text.matchAll(regex)){
      const value=category==='literal-private-configuration'?match[2]:match[0];
      if(category==='literal-private-configuration'&&placeholder(value))continue;
      if(file==='tests/cfturn.test.mjs'&&category==='literal-private-configuration'&&createHash('sha256').update(value).digest('hex')===mockFixtureDigest)continue;
      const line=text.slice(0,match.index).split('\n').length;
      findings.push({file,line,category});
    }
  }
  return findings;
}

// Positive controls are assembled at runtime so no realistic token is stored in source.
const sample='ADMIN_'+'KEY = "'+['r9V8','n4Z2','q7W5','b3J1','m6F0'].join('')+'"';
assert.ok(scanText(sample,'fixture').some(x=>x.category==='literal-private-configuration'));
assert.ok(scanText('-----BEGIN '+'PRIVATE KEY-----','fixture').some(x=>x.category==='private-key'));
assert.ok(scanText(['gh','p_'].join('')+'Z'.repeat(36),'fixture').some(x=>x.category==='github-token'));
assert.equal(scanText('const token = process.env.ADMIN_KEY;\nADMIN_KEY="replace-with-private-value";\nconst endpoint="https://example.com/api";','fixture').length,0);

const findings=[],seen=new Set();let scanned=0,generated=0;
function inspect(file){
  const relative=path.relative(root,file).replaceAll('\\','/');
  if(seen.has(relative))return;seen.add(relative);
  const buffer=fs.readFileSync(file);if(buffer.includes(0))return;
  const text=buffer.toString('utf8');scanned++;if(relative.startsWith('dist/'))generated++;
  findings.push(...scanText(text,relative));
}
function walk(directory){
  for(const entry of fs.readdirSync(directory,{withFileTypes:true})){
    const file=path.join(directory,entry.name),relative=path.relative(root,file).replaceAll('\\','/');
    if(entry.isSymbolicLink())continue;
    if(entry.isDirectory()){
      if(excludedDirectories.has(entry.name)||relative==='dist'||relative.startsWith('tests/vendor')||relative.startsWith('tools/vendor')||relative.startsWith('.impeccable/'))continue;
      walk(file);continue;
    }
    const extension=path.extname(entry.name).toLowerCase();
    if(binaryExtensions.has(extension))continue;
    if(textExtensions.has(extension)||entry.name.startsWith('.env')||['.gitignore','Dockerfile','Makefile'].includes(entry.name))inspect(file);
  }
}
walk(root);
// Scan every generated textual delivery target, including copied APIs, but skip embedded binary assets.
function walkBuilt(directory){
  if(!fs.existsSync(directory))return;
  for(const entry of fs.readdirSync(directory,{withFileTypes:true})){
    const file=path.join(directory,entry.name);if(entry.isSymbolicLink())continue;
    if(entry.isDirectory()){if(entry.name!=='ui-review')walkBuilt(file);}
    else if(textExtensions.has(path.extname(entry.name).toLowerCase()))inspect(file);
  }
}
walkBuilt(path.join(root,'dist'));
const unique=[...new Map(findings.map(f=>[[f.file,f.line,f.category].join(':'),f])).values()];
for(const finding of unique)console.error(`${finding.file}:${finding.line}: ${finding.category} [REDACTED]`);
console.log(`Credential scan: ${scanned} text files (${generated} generated), ${unique.length} candidate finding(s).`);
if(unique.length){process.exitCode=1;}
else console.log('SECRETS VERIFIED');
