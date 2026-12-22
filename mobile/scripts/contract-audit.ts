import { auditOperations } from "./api-operation-audit";
import fs from "fs";
import path from "path";
import { ROUTES } from "../src/constants/routes";

const root = path.resolve(__dirname, "..");

// Core refactor 542b29b7 is the mobile target. Use OPENAPI_PATH=../staging-openapi.json for the staging snapshot.
const openapiPath = process.env.OPENAPI_PATH
  ? path.resolve(root, process.env.OPENAPI_PATH)
  : path.resolve(root, "scripts/mobile-contract.json");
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

const document = JSON.parse(fs.readFileSync(openapiPath, "utf8"));
const { calls, operations, findings: apiFindings } = auditOperations(root, document.paths);
console.log(`Checked ${calls} API calls using ${operations.size} distinct operations.`);

if (apiFindings.length > 0) {
  console.error("❌ API Contract audit failed:");
  apiFindings.forEach((finding) => console.error(`  - ${finding}`));
} else {
  console.log(
    `✅ API Contract audit passed: ${Object.keys(document.paths).length} paths in reference contract.`,
  );
}

// ---------------------------------------------------------------------------
// 2. Route Registry & File Integrity Audit (ROUTES vs app/)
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
if (apiFindings.length > 0 || routeFindings.length > 0) {
  console.error("🚨 AUDIT COMPLETED WITH FAILURES");
  process.exit(1);
} else {
  console.log("✨ ALL SYSTEM AUDITS PASSED CLEANLY");
  console.log("=================================================");
}
