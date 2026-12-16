import path from "node:path";
import ts from "typescript";

type Parameter = { name: string; in: string; required?: boolean };
type Operation = {
  parameters?: Parameter[];
  requestBody?: { required?: boolean };
  responses?: Record<string, unknown>;
};
type Contract = Record<string, Record<string, Operation>>;

function property(node: ts.Node | undefined, key: string) {
  if (!node || !ts.isObjectLiteralExpression(node)) return;
  return node.properties.find(p => p.name?.getText().replace(/["']/g, "") === key);
}

function endpoints(checker: ts.TypeChecker, node: ts.Expression, depth = 0): string[] {
  if (depth > 12) return [];
  const resolve = (expr: ts.Expression) => endpoints(checker, expr, depth + 1);
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (ts.isParenthesizedExpression(node)) return resolve(node.expression);
  if (ts.isTemplateExpression(node)) {
    return [node.head.text + node.templateSpans.map(span => "{param}" + span.literal.text).join("")];
  }
  if (ts.isConditionalExpression(node)) {
    const yes = resolve(node.whenTrue);
    const no = resolve(node.whenFalse);
    return yes.length && no.length ? [...yes, ...no] : [];
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const right = resolve(node.right);
    return resolve(node.left).flatMap(left => right.map(suffix => left + suffix));
  }
  if (ts.isIdentifier(node)) {
    const decl = checker.getSymbolAtLocation(node)?.valueDeclaration;
    if (decl && ts.isVariableDeclaration(decl) && decl.initializer) return resolve(decl.initializer);
  }
  if (ts.isCallExpression(node)) {
    if (node.expression.getText() === "withQueryParams") return resolve(node.arguments[0]);
    if (node.expression.getText() === "encodeURIComponent") return ["{param}"];
    const fn = checker.getSymbolAtLocation(node.expression)?.valueDeclaration;
    if (fn && ts.isFunctionDeclaration(fn) && fn.body) {
      return fn.body.statements.flatMap(stmt =>
        ts.isReturnStatement(stmt) && stmt.expression ? resolve(stmt.expression) : []);
    }
  }
  return [];
}

function matchPath(paths: Contract, endpoint: string) {
  const segments = endpoint.split("/");
  return Object.keys(paths).filter(key => {
    const parts = key.split("/");
    return parts.length === segments.length && parts.every((part, index) =>
      part === segments[index] || (/^\{[^}]+\}$/.test(part) && !!segments[index]));
  }).sort((a, b) => a.split("{").length - b.split("{").length)[0];
}

export function auditOperations(root: string, paths: Contract) {
  const files = ts.sys.readDirectory(root, [".ts", ".tsx"], [], ["src/**/*", "app/**/*"]);
  const program = ts.createProgram(files, { noResolve: true, noLib: true, jsx: ts.JsxEmit.ReactJSX });
  const checker = program.getTypeChecker();
  const findings: string[] = [];
  const operations = new Set<string>();
  let calls = 0;
  for (const file of program.getSourceFiles()) {
    const name = path.relative(root, file.fileName);
    function check(call: ts.CallExpression) {
      const [endpoint, options] = call.arguments;
      if (name === "src/api/client.ts" && endpoint.getText() === "endpoint") return;
      calls++;
      const location = name + ":" + (file.getLineAndCharacterOfPosition(call.getStart()).line + 1);
      const urls = endpoints(checker, endpoint);
      const methodNode = property(options, "method");
      const method = methodNode && ts.isPropertyAssignment(methodNode)
        ? methodNode.initializer.getText().replace(/["']/g, "").toLowerCase() : "get";
      if (!urls.length) findings.push(location + " unresolved path: " + endpoint.getText().slice(0, 80));
      for (const url of new Set(urls)) {
        const [pathname, query] = url.split("?");
        const key = matchPath(paths, pathname);
        const op = paths[key]?.[method];
        const label = location + " " + method.toUpperCase() + " " + pathname;
        if (!op) {
          findings.push(label + " not documented");
          continue;
        }
        operations.add(method.toUpperCase() + " " + key);
        if (op.requestBody?.required && !property(options, "body")) {
          findings.push(label + " missing required body");
        }
        if (!Object.keys(op.responses ?? {}).some(status => status.startsWith("2"))) {
          findings.push(label + " missing documented success response");
        }
        for (const param of op.parameters ?? []) {
          if (param.in !== "query" || !param.required) continue;
          if (!new URLSearchParams(query).has(param.name) &&
              !endpoint.getText().includes("withQueryParams") && !ts.isIdentifier(endpoint)) {
            findings.push(label + " missing required query parameter " + param.name);
          }
        }
      }
    }
    function visit(node: ts.Node) {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) &&
          node.expression.text === "apiRequest") check(node);
      ts.forEachChild(node, visit);
    }
    visit(file);
  }
  if (!calls) findings.push("No API calls discovered");
  return { calls, operations, findings };
}
