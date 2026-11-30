/**
 * i18n extractor/transformer for PharmaLead AI.
 *
 * Moves user-visible English UI text out of components into translation keys:
 *   - JSX text nodes
 *   - string / template literals in user-facing JSX attributes (placeholder, title, aria-label, label, ...)
 *   - string / template literals rendered directly in JSX ({cond ? 'A' : 'B'}, {x || 'None'}, {`Score ${n}`})
 *   - user-facing object properties (label/title/description/...) -> converted to getters so they follow language changes
 *   - toast messages (pushToast/showToast)
 * Each string becomes tx('auto.<hash>') (templates keep their values as {{v0}}, {{v1}} ...).
 *
 * Usage:
 *   node scripts/i18n-extract.cjs --dry  <files...>   # report only
 *   node scripts/i18n-extract.cjs --write <files...>  # rewrite files and merge keys into src/locales/en/translation.json
 */
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const args = process.argv.slice(2);
const mode = args[0];
const files = args.slice(1);
if (!['--dry', '--write'].includes(mode) || !files.length) {
  console.error('usage: i18n-extract.cjs --dry|--write <files...>');
  process.exit(1);
}

const ATTRS = new Set(['placeholder', 'title', 'aria-label', 'alt', 'label', 'description', 'subtitle', 'hint', 'helperText', 'emptyText', 'tooltip', 'heading', 'caption', 'message']);
const PROPS = new Set(['label', 'title', 'desc', 'description', 'hint', 'placeholder', 'subtitle', 'heading', 'tooltip', 'helper', 'caption', 'cta', 'ctaText', 'emptyText', 'explanation', 'sub', 'detail']);
const TOAST_FNS = new Set(['pushToast', 'showToast']);

const hash = (s) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
};
const isUserText = (s) => {
  const x = s.trim();
  if (!/[a-z]{3,}/i.test(x)) return false;
  if (/^[A-Z0-9_\-./:#§ ]+$/.test(x)) return false; // codes, IDs, acronyms
  if (/^[a-z0-9_]+$/.test(x)) return false; // identifiers / CSV column names / single lowercase tokens
  if (/_/.test(x) && !/\s/.test(x)) return false;
  if (/^(https?:|\/|#|[a-z]+-[a-z0-9-]+$)/.test(x)) return false; // URLs, paths, kebab tokens
  return true;
};
/** JSX whitespace rules: whitespace runs containing a newline at the edges vanish; inner line breaks become one space. */
const jsxNormalize = (raw) => {
  let s = raw;
  if (/^\s*\n/.test(s)) s = s.replace(/^\s+/, '');
  if (/\n\s*$/.test(s)) s = s.replace(/\s+$/, '');
  return s.replace(/\s*\n\s*/g, ' ');
};
const containsJsx = (n) => {
  let found = false;
  const walk = (x) => {
    if (found) return;
    if (ts.isJsxElement(x) || ts.isJsxSelfClosingElement(x) || ts.isJsxFragment(x)) { found = true; return; }
    ts.forEachChild(x, walk);
  };
  walk(n);
  return found;
};
const containsUserLiteral = (n) => {
  let found = false;
  const walk = (x) => {
    if (found) return;
    if ((ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x)) && isUserText(x.text)) { found = true; return; }
    if (ts.isTemplateExpression(x) && isUserText(x.head.text + x.templateSpans.map((s) => s.literal.text).join(''))) { found = true; return; }
    ts.forEachChild(x, walk);
  };
  walk(n);
  return found;
};
const isValueExpr = (e) =>
  !!e && !containsJsx(e) && !containsUserLiteral(e) &&
  (ts.isIdentifier(e) || ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e) || ts.isCallExpression(e) ||
   ts.isNumericLiteral(e) || ts.isBinaryExpression(e) || ts.isConditionalExpression(e) || ts.isTemplateExpression(e) || ts.isNonNullExpression(e));
const decodeEntities = (s) =>
  s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&rarr;/g, '→').replace(/&mdash;/g, '—');

const extracted = {};
let total = 0;

for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = []; // {start, end, text}
  const used = (en) => {
    const key = 'auto.' + hash(en);
    extracted[key] = en;
    total++;
    return key;
  };
  const comparedLiterals = new Set();
  // literals that participate in comparisons / switch cases / type positions must stay as-is
  const collectCompared = (n) => {
    if (ts.isBinaryExpression(n) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken].includes(n.operatorToken.kind)) {
      [n.left, n.right].forEach((x) => ts.isStringLiteral(x) && comparedLiterals.add(x.text));
    }
    if (ts.isCaseClause(n) && ts.isStringLiteral(n.expression)) comparedLiterals.add(n.expression.text);
    ts.forEachChild(n, collectCompared);
  };
  collectCompared(sf);

  const literalToCall = (node) => {
    // returns replacement code or null
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const en = node.text;
      if (!isUserText(en) || comparedLiterals.has(en)) return null;
      return `tx('${used(en)}')`;
    }
    if (ts.isTemplateExpression(node)) {
      let en = node.head.text;
      const vals = [];
      node.templateSpans.forEach((span, i) => {
        en += `{{v${i}}}` + span.literal.text;
        vals.push(`v${i}: ${src.slice(span.expression.getStart(sf), span.expression.getEnd())}`);
      });
      const textOnly = en.replace(/\{\{v\d+\}\}/g, '');
      if (!isUserText(textOnly)) return null;
      return `tx('${used(en)}', { ${vals.join(', ')} })`;
    }
    return null;
  };

  // Is this literal rendered as UI inside JSX (directly or through ?:, ||, ??, parens)?
  const renderedInJsx = (node) => {
    let p = node.parent;
    let child = node;
    while (p) {
      if (ts.isParenthesizedExpression(p)) { child = p; p = p.parent; continue; }
      if (ts.isConditionalExpression(p) && (p.whenTrue === child || p.whenFalse === child)) { child = p; p = p.parent; continue; }
      if (ts.isBinaryExpression(p) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(p.operatorToken.kind) && p.right === child) { child = p; p = p.parent; continue; }
      break;
    }
    if (!p || !ts.isJsxExpression(p)) return false;
    const holder = p.parent;
    if (ts.isJsxElement(holder) || ts.isJsxFragment(holder)) return true;
    if (ts.isJsxAttribute(holder)) return ATTRS.has(holder.name.getText(sf));
    return false;
  };

  const handledText = new Set();
  // 0. Merge runs of JSX text + simple value expressions into one sentence with placeholders.
  const mergeRuns = (children) => {
    let run = [];
    const flush = () => {
      const hasText = run.some((c) => ts.isJsxText(c) && isUserText(c.getFullText(sf)));
      const hasExpr = run.some((c) => ts.isJsxExpression(c));
      if (hasText && hasExpr) {
        let en = '';
        const vals = [];
        run.forEach((c) => {
          if (ts.isJsxText(c)) en += jsxNormalize(c.getFullText(sf));
          else if (c.expression && ts.isStringLiteral(c.expression)) en += c.expression.text;
          else {
            en += `{{v${vals.length}}}`;
            vals.push(`v${vals.length}: ${src.slice(c.expression.getStart(sf), c.expression.getEnd())}`);
          }
        });
        const lead = /^\s/.test(en) && !/^\s*\n/.test(run[0].getFullText(sf)) ? "{' '}" : '';
        const trail = /\s$/.test(en) && !/\n\s*$/.test(run[run.length - 1].getFullText(sf)) ? "{' '}" : '';
        const core = decodeEntities(en.trim().replace(/\s+/g, ' '));
        if (isUserText(core.replace(/\{\{v\d+\}\}/g, ''))) {
          const start = run[0].getFullStart();
          const end = run[run.length - 1].getEnd();
          // keep surrounding newline/indent so formatting stays tidy
          const leadWs = (run[0].getFullText(sf).match(/^\s*\n\s*/) || [''])[0];
          const trailWs = (run[run.length - 1].getFullText(sf).match(/\n\s*$/) || [''])[0];
          edits.push({ start, end, text: `${leadWs}${lead}{tx('${used(core)}', { ${vals.join(', ')} })}${trail}${trailWs}` });
          run.forEach((c) => handledText.add(c));
        }
      }
      run = [];
    };
    children.forEach((c) => {
      if (ts.isJsxText(c) || (ts.isJsxExpression(c) && c.expression && (ts.isStringLiteral(c.expression) || isValueExpr(c.expression)))) run.push(c);
      else flush();
    });
    flush();
  };

  const visit = (node) => {
    if ((ts.isJsxElement(node) || ts.isJsxFragment(node))) mergeRuns(node.children);
    if (handledText.has(node)) return;
    // 1. JSX text
    if (ts.isJsxText(node)) {
      const raw = node.getFullText(sf);
      const m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
      const core = m[2];
      if (core && isUserText(core)) {
        const en = decodeEntities(core.replace(/\s*\n\s*/g, ' '));
        edits.push({ start: node.getFullStart(), end: node.getEnd(), text: `${m[1]}{tx('${used(en)}')}${m[3]}` });
      }
      return;
    }
    // 2. JSX attributes with plain string values
    if (ts.isJsxAttribute(node) && node.initializer && ts.isStringLiteral(node.initializer) && ATTRS.has(node.name.getText(sf))) {
      const en = node.initializer.text;
      if (isUserText(en)) {
        edits.push({ start: node.initializer.getStart(sf), end: node.initializer.getEnd(), text: `{tx('${used(en)}')}` });
      }
      return;
    }
    // 3. Literals rendered in JSX
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) && renderedInJsx(node)) {
      const rep = literalToCall(node);
      if (rep) {
        edits.push({ start: node.getStart(sf), end: node.getEnd(), text: rep });
        return;
      }
    }
    // 4. User-facing object properties -> getters
    if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name) && PROPS.has(node.name.text) &&
        (ts.isStringLiteral(node.initializer) || ts.isNoSubstitutionTemplateLiteral(node.initializer) || ts.isTemplateExpression(node.initializer)) &&
        ts.isObjectLiteralExpression(node.parent)) {
      const rep = literalToCall(node.initializer);
      if (rep) {
        edits.push({ start: node.getStart(sf), end: node.getEnd(), text: `get ${node.name.text}() { return ${rep}; }` });
        return;
      }
    }
    // 5. Toasts
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && TOAST_FNS.has(node.expression.text)) {
      node.arguments.slice(0, 2).forEach((a) => {
        const rep = literalToCall(a);
        if (rep) edits.push({ start: a.getStart(sf), end: a.getEnd(), text: rep });
      });
      node.arguments.forEach((a) => ts.forEachChild(a, visit));
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);

  console.log(`${path.relative(process.cwd(), file)}: ${edits.length} strings`);
  if (mode === '--write' && edits.length) {
    let out = src;
    edits.sort((a, b) => b.start - a.start).forEach((e) => (out = out.slice(0, e.start) + e.text + out.slice(e.end)));
    if (!/import \{[^}]*\btx\b[^}]*\} from '@\/i18n'/.test(out)) {
      const firstImportEnd = out.indexOf('\n', out.search(/^import .*;$/m)) + 1;
      out = out.slice(0, firstImportEnd) + "import { tx } from '@/i18n';\n" + out.slice(firstImportEnd);
    }
    fs.writeFileSync(file, out);
  }
}

const unique = Object.keys(extracted).length;
console.log(`\n${total} occurrences, ${unique} unique strings`);
fs.writeFileSync(path.join(__dirname, '..', 'i18n-extracted.json'), JSON.stringify(extracted, null, 2) + '\n');

if (mode === '--write') {
  const enPath = path.join(__dirname, '..', 'src', 'locales', 'en', 'translation.json');
  const en = JSON.parse(fs.readFileSync(enPath, 'utf8'));
  en.auto = Object.assign(en.auto || {}, Object.fromEntries(Object.entries(extracted).map(([k, v]) => [k.slice(5), v])));
  fs.writeFileSync(enPath, JSON.stringify(en, null, 2) + '\n');
  console.log('merged into en/translation.json');
}
