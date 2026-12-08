import fs from "fs";
import path from "path";
import * as ts from "typescript";
import { ROUTES } from "../src/constants/routes";

const root = path.resolve(__dirname, "..");

// OPENAPI_PATH may select another contract; default to the current root OpenAPI.
const openapiPath = process.env.OPENAPI_PATH
  ? path.resolve(root, process.env.OPENAPI_PATH)
  : path.resolve(root, "../openapi.json");
const apiDir = path.join(root, "src/api");
const servicesDir = path.join(root, "src/services");
const appDir = path.join(root, "app");

console.log("=================================================");
console.log("🔍 SERAPHANY UNIFIED CONTRACT & ROUTE AUDIT");
console.log("=================================================\n");

// ---------------------------------------------------------------------------
// 1. API Contract Audit (OpenAPI vs Services)
// ---------------------------------------------------------------------------
if (!fs.existsSync(openapiPath)) {
  console.error(`OpenAPI document not found: ${openapiPath}`);
  process.exit(1);
}

const document = JSON.parse(fs.readFileSync(openapiPath, "utf8")) as {
  paths?: Record<string, Record<string, unknown>>;
};
const documentedPaths = Object.keys(document.paths ?? {});
const apiFindings: string[] = [];
let apiOperationsChecked = 0;
const httpMethods = new Set([
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "head",
  "options",
  "trace",
]);

function normalizeEndpoint(endpoint: string): string {
  return endpoint
    .replace(/\?.*$/, "")
    .replace(/\/+/g, "/");
}

function pathMatch(endpoint: string): string | undefined {
  const normalized = normalizeEndpoint(endpoint);
  if (documentedPaths.includes(normalized)) return normalized;
  return documentedPaths.find((documented) => {
    const actualSegments = normalized.split("/");
    const documentedSegments = documented.split("/");
    return (
      actualSegments.length === documentedSegments.length &&
      actualSegments.every(
        (segment, index) =>
          (documentedSegments[index].startsWith("{") &&
            documentedSegments[index].endsWith("}")) ||
          segment === documentedSegments[index],
      )
    );
  });
}

function getEndpointArgument(node: ts.Expression): string | undefined {
  if (ts.isStringLiteralLike(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isTemplateExpression(node)) {
    return (
      node.head.text +
      node.templateSpans
        .map((span) => `{param}${span.literal.text}`)
        .join("")
    );
  }
  return undefined;
}

function getRequestMethod(node: ts.CallExpression): string | undefined {
  const options = node.arguments[1];
  if (!options || !ts.isObjectLiteralExpression(options)) return "get";

  const methodProperty = options.properties.find(
    (property): property is ts.PropertyAssignment =>
      ts.isPropertyAssignment(property) &&
      ((ts.isIdentifier(property.name) && property.name.text === "method") ||
        (ts.isStringLiteralLike(property.name) && property.name.text === "method")),
  );
  if (!methodProperty) return "get";
  return ts.isStringLiteralLike(methodProperty.initializer)
    ? methodProperty.initializer.text.toLowerCase()
    : undefined;
}

for (const fileName of fs.readdirSync(apiDir)) {
  if (!fileName.endsWith(".ts") || fileName === "client.ts") continue;
  const filePath = path.join(apiDir, fileName);
  const source = fs.readFileSync(filePath, "utf8");
  const sourceFile = ts.createSourceFile(
    filePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );

  const inspectNode = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "apiRequest"
    ) {
      const endpoint = node.arguments[0]
        ? getEndpointArgument(node.arguments[0])
        : undefined;
      if (endpoint?.startsWith("/")) {
        const documentedPath = pathMatch(endpoint);
        const line = sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        if (!documentedPath) {
          apiFindings.push(`${fileName}:${line}: undocumented endpoint ${endpoint}`);
        } else {
          const method = getRequestMethod(node);
          if (!method || !httpMethods.has(method)) {
            apiFindings.push(
              `${fileName}:${line}: cannot determine HTTP method for ${endpoint}`,
            );
          } else if (!document.paths?.[documentedPath]?.[method]) {
            apiFindings.push(
              `${fileName}:${line}: undocumented operation ${method.toUpperCase()} ${documentedPath}`,
            );
          } else {
            apiOperationsChecked += 1;
          }
        }
      }
    }
    ts.forEachChild(node, inspectNode);
  };
  inspectNode(sourceFile);
}

if (apiFindings.length > 0) {
  console.error("❌ API Contract audit failed:");
  apiFindings.forEach((finding) => console.error(`  - ${finding}`));
} else {
  console.log(
    `✅ API Contract audit passed: ${apiOperationsChecked} service operations checked across ${documentedPaths.length} documented paths.`,
  );
}

// ---------------------------------------------------------------------------
// 2. AsyncAPI Event Audit (socket clients vs asyncapi.yaml)
// ---------------------------------------------------------------------------
const asyncApiPath = path.resolve(root, "../asyncapi.yaml");
const socketFindings: string[] = [];
let socketEventsChecked = 0;

if (!fs.existsSync(asyncApiPath)) {
  socketFindings.push(`AsyncAPI document not found: ${asyncApiPath}`);
} else {
  const asyncApiSource = fs.readFileSync(asyncApiPath, "utf8");
  const documentedSocketEvents = new Set(
    [...asyncApiSource.matchAll(/^\s{4}address:\s+\/[^:\r\n]+:([a-z0-9_]+)\s*$/gim)].map(
      (match) => match[1],
    ),
  );
  const socketEvents = new Set<string>();
  const socketLifecycleEvents = new Set([
    "connect",
    "connect_error",
    "disconnect",
  ]);

  for (const fileName of fs.readdirSync(servicesDir)) {
    if (!fileName.endsWith("-socket.ts")) continue;
    const source = fs.readFileSync(path.join(servicesDir, fileName), "utf8");
    for (const match of source.matchAll(
      /socket\.(?:on|once|emit|off)\s*\(\s*["'`]([a-z0-9_]+)["'`]/gi,
    )) {
      if (!socketLifecycleEvents.has(match[1])) socketEvents.add(match[1]);
    }

    const eventArrays = [
      ...source.matchAll(
        /const\s+WAR_ROOM_EVENTS[\s\S]*?=\s*\[([\s\S]*?)\]/g,
      ),
      ...source.matchAll(
        /for\s*\(\s*const\s+[A-Za-z_$][\w$]*\s+of\s*\[([\s\S]*?)\]\s*\)/g,
      ),
    ];
    for (const arrayMatch of eventArrays) {
      for (const eventMatch of arrayMatch[1].matchAll(/["']([a-z0-9_]+)["']/gi)) {
        socketEvents.add(eventMatch[1]);
      }
    }
  }

  socketEventsChecked = socketEvents.size;
  for (const eventName of socketEvents) {
    if (!documentedSocketEvents.has(eventName)) {
      socketFindings.push(`Undocumented Socket.IO event: ${eventName}`);
    }
  }
}

if (socketFindings.length > 0) {
  console.error("❌ AsyncAPI socket audit failed:");
  socketFindings.forEach((finding) => console.error(`  - ${finding}`));
} else {
  console.log(
    `✅ AsyncAPI socket audit passed: ${socketEventsChecked} client events checked against asyncapi.yaml.`,
  );
}

// ---------------------------------------------------------------------------
// 3. Route Registry & File Integrity Audit (ROUTES vs app/)
// ---------------------------------------------------------------------------
const allRoutes: string[] = [
  ROUTES.INDEX,
  ...Object.values(ROUTES.AUTH),
  ...Object.values(ROUTES.PATIENT),
  ...Object.values(ROUTES.PRACTITIONER),
];

const routeFindings: string[] = [];

if (new Set(allRoutes).size !== allRoutes.length) {
  routeFindings.push("Route registry contains duplicate paths");
}

function resolveRouteFile(route: string): boolean {
  if (route === "/") {
    return fs.existsSync(path.join(appDir, "index.tsx"));
  }

  const clean = route.replace(/^\//, "");
  // Direct file: app/<route>.tsx
  if (fs.existsSync(path.join(appDir, `${clean}.tsx`))) return true;
  // Route group variants: e.g. /login -> app/(auth)/login.tsx
  const segments = clean.split("/");
  if (segments.length === 1) {
    if (fs.existsSync(path.join(appDir, `(auth)/${segments[0]}.tsx`))) return true;
  } else if (segments.length === 2) {
    // e.g. /patient/dashboard -> app/(patient)/patient/dashboard.tsx
    const group = `(${segments[0]})`;
    if (
      fs.existsSync(path.join(appDir, group, segments[0], `${segments[1]}.tsx`))
    ) {
      return true;
    }
  }

  return false;
}

for (const route of allRoutes) {
  if (!route.startsWith("/")) {
    routeFindings.push(`Non-absolute route path: "${route}"`);
    continue;
  }
  if (!resolveRouteFile(route)) {
    routeFindings.push(`Unresolved route destination: "${route}" has no matching page in app/`);
  }
}

if (routeFindings.length > 0) {
  console.error("\n❌ Route integrity audit failed:");
  routeFindings.forEach((finding) => console.error(`  - ${finding}`));
} else {
  console.log(
    `✅ Route integrity audit passed: ${allRoutes.length} navigation routes verified against app/ directory.`,
  );
}

console.log("\n=================================================");
if (
  apiFindings.length > 0 ||
  socketFindings.length > 0 ||
  routeFindings.length > 0
) {
  console.error("🚨 AUDIT COMPLETED WITH FAILURES");
  process.exit(1);
} else {
  console.log("✨ ALL SYSTEM AUDITS PASSED CLEANLY");
  console.log("=================================================");
}
