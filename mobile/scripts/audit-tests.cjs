// Input from Jest --testLocationInResults --json --outputFile=<path>.
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
const report = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const rows = [["suite", "line", "test", "status", "signals", "assertions", "review"]];
for (const suite of report.testResults.sort((a,b) => a.name.localeCompare(b.name))) {
  const file = path.relative(root, suite.name);
  if (!file.startsWith("__tests__/")) throw new Error(file);
  const source = fs.readFileSync(suite.name, "utf8");
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const cases = [];
  const readBindings = [];
  const line = index => tree.getLineAndCharacterOfPosition(index).line + 1;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) &&
        node.initializer && /readFileSync|existsSync|readdirSync/.test(node.initializer.getText(tree))) {
      const scope = node.parent.parent.parent;
      readBindings.push({ name: node.name.text, start: line(scope.getStart(tree)), end: line(scope.end) });
    }
    if (ts.isCallExpression(node) && /^(it|test)(\.|$)/.test(node.expression.getText(tree))) {
      const fn = node.arguments.find(arg => ts.isArrowFunction(arg) || ts.isFunctionExpression(arg));
      if (fn) cases.push({ start: line(node.getStart(tree)), end: line(node.end), body: fn.body.getText(tree) });
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  for (const result of suite.assertionResults) {
    const n = result.location?.line;
    const hit = cases.find(c => c.start <= n && n <= c.end);
    const body = hit?.body ?? "";
    const signals = [];
    if (/readFileSync|existsSync|readdirSync/.test(body)) signals.push("filesystem");
    else if (body.match(/[a-zA-Z_$][\w$]*/g)?.some(word => readBindings.some(b => b.name === word && b.start <= n && n <= b.end))) {
      signals.push("filesystem via binding");
    }
    if (/\brender(Hook)?\s*\(/.test(body)) signals.push("render");
    if (/fireEvent|userEvent/.test(body)) signals.push("interaction");
    if (/mockResolvedValue|mockRejectedValue|mockImplementation|jest\.fn/.test(body)) signals.push("mock");
    if (/\bawait\b/.test(body)) signals.push("async");
    const assertions = [...body.matchAll(/\.(to[A-Z]\w*)\s*\(/g)].map(m => m[1]);
    rows.push([file, n ?? "", result.fullName, result.status, signals.join(" | "),
      [...new Set(assertions)].join(" | "), !hit ? "inspect location" :
        signals.some(s => s.startsWith("filesystem")) ? "check static purpose" :
        !assertions.length ? "inspect helper" : "check behavior"]);
  }
}
if (rows.length !== report.numTotalTests + 1) throw new Error("Jest totals disagree");
const quote = value => '"' + String(value).replaceAll('"', '""').replace(/\s+/g," ") + '"';
fs.writeFileSync(path.join(root, "../docs/TEST-CASES.csv"),
  rows.map(row => row.map(quote).join(",")).join("\n") + "\n");
console.log(rows.length - 1, "test results");
