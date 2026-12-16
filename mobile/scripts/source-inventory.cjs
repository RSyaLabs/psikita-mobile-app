const ts = require("typescript");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { resolve, posix } = require("node:path");

process.chdir(resolve(__dirname, "../.."));
const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], {
  encoding: "utf8",
}).split("\0").filter(file => file && fs.existsSync(file)).sort();

const reviews = JSON.parse(fs.readFileSync("docs/MANUAL-REVIEWS.json", "utf8"));
const { createHash } = require("node:crypto");
function category(file) {
  const rules = [
    [/^mobile\/app\/.*_layout\.tsx$/, "router layout"],
    [/^mobile\/app\//, "route"],
    [/^mobile\/__tests__\//, "test"],
    [/^mobile\/src\/([^/]+)\//, "module"],
    [/^mobile\/scripts\//, "script"],
    [/^mobile\/plugins\//, "Expo plugin"],
    [/^mobile\/assets\//, "asset"],
    [/^mobile\/\.maestro\//, "Maestro"],
    [/^\.github\//, "workflow"],
    [/^\.agents\//, "skill reference"],
    [/^docs\/|\.md$/, "documentation"],
    [/(openapi\.json|asyncapi\.yaml)$/, "contract"],
  ];
  for (const [pattern, label] of rules) {
    const matched = file.match(pattern);
    if (matched) return label === "module" ? matched[1] : label;
  }
  return "project configuration";
}

const paths = new Set(files);
const edges = [["source", "specifier", "kind", "local_candidates"]];
const codePattern = /\.[cm]?[jt]sx?$/;

function dependencyRow(file, specifier) {
  const local = specifier.startsWith(".") || specifier.startsWith("@/");
  if (!local) return [file, specifier, "package or runtime", ""];
  const base = specifier.startsWith("@/")
    ? posix.join("mobile/src", specifier.slice(2))
    : posix.join(posix.dirname(file), specifier);
  const candidates = [base];
  for (const path of [base, base + "/index"]) {
    for (const platform of ["", ".android", ".ios", ".native", ".web"]) {
      for (const ext of [".ts", ".tsx", ".js", ".jsx", ".json", ".cjs", ".mjs"]) {
        candidates.push(path + platform + ext);
      }
    }
  }
  const found = candidates.filter(path => paths.has(path));
  return [file, specifier, found.length ? "local" : "unresolved", found.join(" | ")];
}

const rows = [["path", "area", "lines", "symbols", "dependencies", "review", "next", "evidence"]];
for (const file of files) {
  const code = codePattern.test(file);
  let lines = "";
  const names = new Set();
  const dependencies = new Set();
  if (code) {
    const source = fs.readFileSync(file, "utf8");
    lines = source ? source.split(/\r?\n/).length - Number(source.endsWith("\n")) : 0;
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
    if (tree.parseDiagnostics.length) throw new Error("Cannot parse " + file);
    for (const type of tree.typeReferenceDirectives) dependencies.add(type.fileName);
    for (const ref of tree.referencedFiles) dependencies.add(ref.fileName);
    function visit(node) {
      if (ts.isBinaryExpression(node) && node.left.getText(tree) === "module.exports") {
        names.add("module.exports");
      }
      if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name) &&
          (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) {
        names.add(node.name.text);
      }
      if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) ||
          ts.isMethodDeclaration(node) || ts.isInterfaceDeclaration(node) ||
          ts.isTypeAliasDeclaration(node) || ts.isEnumDeclaration(node) ||
          ts.isFunctionExpression(node) || (ts.isVariableDeclaration(node) &&
          node.initializer && (ts.isArrowFunction(node.initializer) ||
          ts.isFunctionExpression(node.initializer) || ts.isSourceFile(node.parent.parent.parent)))) &&
          node.name && ts.isIdentifier(node.name)) {
        names.add(node.name.getText(tree));
      }
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
          node.moduleSpecifier) dependencies.add(node.moduleSpecifier.text);
      if (ts.isCallExpression(node) && ["require", "import"].includes(node.expression.getText(tree)) &&
          node.arguments.length && ts.isStringLiteral(node.arguments[0])) {
        dependencies.add(node.arguments[0].text);
      }
      ts.forEachChild(node, visit);
    }
    visit(tree);
    for (const dep of dependencies) edges.push(dependencyRow(file, dep));
  }
  const entry = reviews[file];
  const verified = entry && entry.sha256 === createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  rows.push([file, category(file), lines, [...names].join(" | "), [...dependencies].join(" | "),
    verified ? "manual" : entry ? "changed since review" : code ? "AST" : "path only",
    verified ? entry.decision : lines >= 500 ? "review for split" : "manual review pending",
    entry?.evidence ?? ""]);
}
const quote = x => '"' + String(x).replaceAll('"', '""') + '"';
function writeCsv(file, data) {
  fs.writeFileSync(file, data.map(row => row.map(quote).join(",")).join("\n") + "\n");
}
writeCsv("docs/FILE-INVENTORY.csv", rows);
writeCsv("docs/DEPENDENCIES.csv", edges);
console.log(files.length, rows.filter(row => /\.[cm]?[jt]sx?$/.test(row[0])).length, "source files");
