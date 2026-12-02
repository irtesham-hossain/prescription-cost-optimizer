// Checks the Bangla text (lib/strings-bn.ts) against every English phrase in the app.
// Run from the frontend folder:  node scripts/check-bangla.cjs
// Reports: phrases with no Bangla, Bangla entries no longer used, and {placeholders} that do not match.
const ts = require("typescript");
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
// Names that stay the same in both languages
const SAME_IN_BOTH = new Set(["Prescription Cost Optimizer", "Rx Optimizer", "English", "বাংলা"]);

const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
  const p = path.join(d, e.name);
  if (e.isDirectory()) { if (!["node_modules", ".next", "public"].includes(e.name)) walk(p); }
  else if (/\.tsx?$/.test(e.name) && !/strings-bn|\.d\.ts$/.test(e.name)) files.push(p);
} })(ROOT);

const keys = new Map(); // key -> files
const add = (k, f) => { if (!k.trim()) return; if (!keys.has(k)) keys.set(k, new Set()); keys.get(k).add(path.relative(ROOT, f)); };
const INDIRECT_PROPS = new Set(["label", "title", "sub", "role"]);

for (const f of files) {
  const src = ts.createSourceFile(f, fs.readFileSync(f, "utf8"), ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const strings = (node, out = []) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) out.push(node.text);
    else if (ts.isConditionalExpression(node)) { strings(node.whenTrue, out); strings(node.whenFalse, out); }
    else if (ts.isParenthesizedExpression(node)) strings(node.expression, out);
    return out;
  };
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "t" && node.arguments[0])
      strings(node.arguments[0]).forEach((s) => add(s, f));
    // { label: "Home" }, { title: "...", sub: "..." }, team role
    if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name) && INDIRECT_PROPS.has(node.name.text) && ts.isStringLiteral(node.initializer)) {
      const text = node.initializer.text;
      if (!/^(\/|bg-|text-|[a-z_]+$)/.test(text) || node.name.text === "label") add(text, f);
    }
    // TITLES record / MEAL_LABEL values
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && ["TITLES", "MEAL_LABEL", "TIMES"].includes(node.name.text) && node.initializer) {
      const init = node.initializer;
      if (ts.isObjectLiteralExpression(init)) init.properties.forEach((p) => ts.isPropertyAssignment(p) && ts.isStringLiteral(p.initializer) && add(p.initializer.text, f));
      if (ts.isArrayLiteralExpression(init)) init.elements.forEach((e) => ts.isStringLiteral(e) && add(e.text, f));
    }
    // <AdSlot text="..."/>
    if (ts.isJsxAttribute(node) && node.name.getText() === "text" && node.initializer && ts.isStringLiteral(node.initializer)) add(node.initializer.text, f);
    ts.forEachChild(node, visit);
  };
  visit(src);
}

// Load BN from lib/strings-bn.ts
const bnSrc = ts.transpileModule(fs.readFileSync(path.join(ROOT, "lib/strings-bn.ts"), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} };
vm.runInNewContext(bnSrc, { module: mod, exports: mod.exports });
const BN = mod.exports.BN;

const holes = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
let problems = 0;
for (const [k, files] of keys) {
  if (SAME_IN_BOTH.has(k)) continue;
  if (!(k in BN)) { problems++; console.log(`MISSING  "${k}"  (${[...files].join(", ")})`); }
  else if (holes(k) !== holes(BN[k])) { problems++; console.log(`PLACEHOLDERS DIFFER  "${k}"  ->  "${BN[k]}"`); }
}
for (const k of Object.keys(BN)) if (!keys.has(k)) console.log(`not used (can delete)  "${k}"`);
console.log(problems ? `${problems} problem(s)` : `OK: all ${keys.size - SAME_IN_BOTH.size} phrases have Bangla`);
process.exitCode = problems ? 1 : 0;
