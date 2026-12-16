// Offline contract check for the standard verified psychologist role.
// No HTTP, persistent data, credentials, or changes to the Core checkout.
const { execFileSync } = require("node:child_process");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const assert = require("node:assert/strict");
const core = resolve(process.argv[2] || resolve(__dirname, "../../../serapany-api-release"));
const load = createRequire(resolve(core, "package.json"));
load("reflect-metadata");
const ts = load("typescript");
const git = (...args) => execFileSync("git", args, { cwd: core, encoding: "utf8" }).trim();
const commit = git("rev-parse", "v4.2.1^{}");
assert.equal(commit, "750f67fd635cc62025ee8a9d418a9352e5eabcda");
const source = path => git("show", commit + ":src/modules/" + path + ".ts");
function compile(path, deps = {}) {
  const { outputText } = ts.transpileModule(source(path), { compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, experimentalDecorators: true,
  }});
  const types = {};
  new Function("exports", "require", outputText)(types, key => deps[key] ?? load(key));
  return types;
}
const permissions = compile("iam/domain/value-objects/permission.vo");
const matrix = compile("referral/infrastructure/http/referral-permission.matrix", {
  "@modules/iam/domain/value-objects/permission.vo.js": permissions,
}).default;
const { AbilityFactory } = compile("iam/application/authorization/ability.factory");
const { PoliciesGuard } = compile("iam/infrastructure/guards/policies.guard", {
  "@modules/iam/application/authorization/policy.contants.js": { POLICY_RESOURCE_LOADER: Symbol() },
  "@modules/iam/application/authorization/policy.decorators.js": { ALLOW_UNVERIFIED_PRACTITIONER: Symbol() },
  "@modules/iam/iam.tokens.js": { USER_REPOSITORY: Symbol() },
});
const controller = source("referral/infrastructure/http/controllers/facility.controller");
assert.match(controller, /@CheckPolicies\(\{ action: 'read', subject: 'Referral' \}\)\s+async getNearestFacilities/);
assert.doesNotMatch(controller, /@UseResourceLoader/);
const guard = new PoliciesGuard(
  { getAllAndOverride: key => key === "CHECK_POLICIES" ? [{action: "read", subject: "Referral"}] : undefined },
  new AbilityFactory({ getPermissions: role => matrix[role] }),
  {}, {}, { getOrLoad: async () => [] }, { assertEligible: async () => {} },
);
async function main() {
  for (const includeReasons of [false, true]) {
    const request = {
      user: { sub: "qa-psychologist", role: "PSYCHOLOGIST" },
      method: "GET", route: { path: "/referral/nearest-facilities" }, params: {},
      query: { patientId: "qa-patient", city: "Jakarta", limit: "20", ...(includeReasons ? {includeReasons: "true"} : {}) },
    };
    const context = { getHandler() {}, getClass() {}, switchToHttp: () => ({getRequest: () => request}) };
    await assert.rejects(guard.canActivate(context), error =>
      error.getStatus?.() === 403 && error.message === "Access denied: resource could not be verified");
    console.log("PSYCHOLOGIST", {includeReasons}, "403, resource could not be verified");
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
