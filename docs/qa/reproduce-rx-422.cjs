// Run only the prescription DTO from the pinned local Core release. No HTTP or DB.
const { execFileSync } = require("node:child_process");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const assert = require("node:assert/strict");
const core = resolve(process.argv[2] || resolve(__dirname, "../../../serapany-api-release"));
const load = createRequire(resolve(core, "package.json"));
load("reflect-metadata");
const ts = load("typescript");
const { ValidationPipe } = load("@nestjs/common");
const git = (...args) => execFileSync("git", args, { cwd: core, encoding: "utf8" }).trim();
const commit = git("rev-parse", "v4.2.1^{}");
assert.ok(commit.startsWith("750f67fd"));
const dto = "src/modules/prescription/application/dto/create-prescription.dto.ts";
const source = git("show", commit + ":" + dto);
const { outputText } = ts.transpileModule(source, { compilerOptions: {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  experimentalDecorators: true, emitDecoratorMetadata: true,
}});
const types = {};
new Function("exports", "require", outputText)(types, load);
function paths(errors, prefix = "") {
  return errors.flatMap(error => {
    const name = prefix + error.property;
    return [...(error.constraints ? [name] : []), ...paths(error.children || [], name + ".")];
  });
}
const pipe = new ValidationPipe({
  whitelist: true, transform: true,
  exceptionFactory: errors => Object.assign(new Error("Validation"), { fields: paths(errors) }),
});
async function main() {
  console.log("Core", commit);
  const ids = { UUID: "6a59bd6a-fcaf-4f9f-8b26-0932c51f12bf", ULID: "01ARZ3NDEKTSV4RRFFQ69G5FAV" };
  for (const [session, consultationId] of Object.entries(ids)) {
    for (const [drug, medicationId] of Object.entries(ids)) {
      const payload = { consultationId, items: [
        { medicationId, dosage: "QA", frequency: "QA", duration: "QA", refill: 0 },
      ] };
      let fields = [];
      try {
        await pipe.transform(payload, { type: "body", metatype: types.CreatePrescriptionDto });
      } catch (error) {
        if (!error.fields) throw error;
        fields = error.fields.sort();
      }
      console.log(session, drug, fields.length, fields.join(", "));
      assert.deepEqual(fields, [
        ...(session === "ULID" ? ["consultationId"] : []),
        ...(drug === "ULID" ? ["items.0.medicationId"] : []),
      ]);
    }
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
