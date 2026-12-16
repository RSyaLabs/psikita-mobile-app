const ts = require("typescript");
const fs = require("node:fs");
const path = require("node:path");
process.chdir(path.resolve(__dirname, ".."));
const files = fs.readdirSync("app", { recursive: true })
  .filter(file => file.endsWith(".tsx")).sort();
const rows = [["screen", "line", "operation", "destination_expression", "parameters"]];
const lines = (node, tree) => tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1;
for (const file of files) {
  const source = fs.readFileSync(path.join("app", file), "utf8");
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const before = rows.length;
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const call = node.expression.getText(tree);
      if (/^(router\.(push|navigate|replace|back|dismiss|dismissAll|dismissTo)|safeNavigateBack|Linking\.openURL)$/.test(call)) {
        let target = node.arguments[call === "safeNavigateBack" ? 1 : 0];
        while (target && (ts.isAsExpression(target) || ts.isParenthesizedExpression(target))) {
          target = target.expression;
        }
        let params = "";
        if (target && ts.isObjectLiteralExpression(target)) {
          const field = name => target.properties.find(prop => prop.name?.getText(tree) === name)?.initializer;
          const value = field("params");
          if (value && ts.isObjectLiteralExpression(value)) {
            params = value.properties.map(p => p.name?.getText(tree) ?? "…").join(", ");
          }
          target = field("pathname") ?? target;
        }
        rows.push([file, lines(node, tree), call, target?.getText(tree) ?? "history", params]);
      }
    }
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tag = node.tagName.getText(tree);
      if (["Redirect", "Link", "Stack.Screen"].includes(tag)) {
        const attr = node.attributes.properties.find(a => ["href", "name"].includes(a.name?.getText(tree)));
        rows.push([file, lines(node, tree), tag, attr?.initializer?.getText(tree) ?? "dynamic", ""]);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  if (rows.length === before) rows.push([file, "", "no direct call found", "", ""]);
}
const quote = value => '"' + String(value).replace(/\s+/g, " ").replaceAll('"', '""') + '"';
fs.writeFileSync("../docs/NAVIGATION.csv", rows.map(row => row.map(quote).join(",")).join("\n") + "\n");
console.log(files.length, "files", rows.length - 1, "rows");
