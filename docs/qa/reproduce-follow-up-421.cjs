// Offline method-level probes, without loading a Core worktree, DB or network.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { resolve } = require("node:path");
const { createRequire } = require("node:module");
const core = resolve(process.argv[2] || resolve(__dirname, "../../../serapany-api-release"));
const load = createRequire(resolve(core, "package.json"));
load("reflect-metadata");
const ts = load("typescript");
const nest = load("@nestjs/common");
const { MikroORM, EntitySchema } = load("@mikro-orm/postgresql");
const sha = "750f67fd635cc62025ee8a9d418a9352e5eabcda";
const git = (...args) => execFileSync("git", args, {cwd:core, encoding:"utf8"}).trim();
assert.equal(git("rev-parse", "v4.2.1^{}"), sha);
const read = file => git("show", sha + ":src/modules/" + file + ".ts");
const lock = git("show", sha + ":bun.lock");
const version = require("node:fs").readFileSync(resolve(core,"node_modules/@mikro-orm/core/package.json"),"utf8");
assert.ok(lock.includes('"@mikro-orm/core@' + JSON.parse(version).version + '"'));
function compile(code, bindings = {}) {
  const { outputText } = ts.transpileModule(code, { compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
    experimentalDecorators: true, emitDecoratorMetadata: true,
  }});
  const result = {};
  new Function("exports", "require", ...Object.keys(bindings), outputText)(result, load, ...Object.values(bindings));
  return result;
}
function methods(path, names, bindings) {
  const file = ts.createSourceFile("probe.ts", read(path), ts.ScriptTarget.Latest, true);
  const items = file.statements.filter(ts.isClassDeclaration).flatMap(c => c.members.filter(
    m => ts.isMethodDeclaration(m) && names.includes(m.name.getText(file))));
  assert.equal(items.length,names.length);
  return new (compile("export class Probe {"+items.map(m => m.getText(file)).join("\n")+"}", bindings).Probe)();
}
async function followUpList() {
  const model = new EntitySchema({name:"FollowUp",tableName:"consultation_follow_ups",properties:{
    id:{type:"string",primary:true},patientId:{type:"string",fieldName:"patient_id"},status:{type:"string"}}});
  const orm = await MikroORM.init({entities:[model],dbName:"offline",connect:false});
  try {
    const em = orm.em.fork();
    let sql;
    em.getDriver().find = async (entity,where) => {
      sql = em.createQueryBuilder(entity).select("*").where(where).getQuery();
      return [];
    };
    const dao = methods("co-follow-up/infrastructure/persistence/repositories/consultation-follow-up.dao",
      ["listByPatient","list"], {ConsultationFollowUpOrmEntity:"FollowUp"});
    dao.em = em;
    await dao.listByPatient("qa");
    console.log("No status",sql);
    assert.match(sql,/"status" is null/i);
    await dao.listByPatient("qa","ISSUED");
    console.log("Explicit status",sql);
    assert.match(sql,/"status" =/);
    await dao.list({ patientId:"qa" });
    console.log("Omitted key",sql);
    assert.doesNotMatch(sql,/status/);
  } finally { await orm.close(); }
}
async function billing() {
  const booking = read("co-follow-up/application/commands/book-follow-up.handler");
  const dtoSource = booking.match(/const dto: CreateBillingOrderDto = (\{[^}]+\});/)[1];
  const { dto } = compile("export const dto = "+dtoSource, {props:{durationMinutes:30},command:{idempotencyKey:"qa"}});
  assert.equal(dto.orderType,"FOLLOW_UP");
  const service = methods("co-billing/application/services/billing-order.service",
    ["findCurrentInitial","resolveFinancialQuote"], { ...nest, ConsultationOrmEntity:"Session", BillingOrderOrmEntity:"Order" });
  service.financialPolicies = {};
  await assert.rejects(service.resolveFinancialQuote({dto,policy:{}}), e => {
    console.log("Quote",e.getStatus(),e.getResponse().code);
    return e.getStatus() === 400 && e.getResponse().code === "GATEWAY_FEE_NOT_CONFIGURED";
  });
  service.em = {findOne: async () => ({patientId:"qa"}), find: async (_,filter) => {
    console.log("Current order filter",filter.orderType);
    assert.equal(filter.orderType,"INITIAL");
    return [{ orderType:"FOLLOW_UP" }].filter(row => row.orderType === filter.orderType);
  }};
  assert.equal(await service.findCurrentInitial("session","qa","USER"),null);
}
async function registration() {
  const {CreatePatientDto} = compile(read("patient/application/dto/create-patient.dto"));
  const pipe = new nest.ValidationPipe({whitelist:true,transform:true,
    exceptionFactory: errors => Object.assign(new Error("Validation"), {fields:errors.map(x=>x.property).sort()})});
  const payload = {firstName:"QA",lastName:"Test",birthDate:"1990-01-01",gender:"MALE",
    nik:"0".repeat(16),phoneNumber:"080000000000",address:"QA test"};
  await assert.rejects(pipe.transform(payload,{type:"body",metatype:CreatePatientDto}), e => {
    console.log("Missing registration fields",e.fields);
    assert.deepEqual(e.fields,["healthCoverageType","healthInsuranceId","medicalRecordNumber"]);
    return true;
  });
}
(async () => {
  for (const probe of [followUpList,billing,registration]) {
    if (process.argv[3] && process.argv[3] !== probe.name) continue;
    await probe();
  }
})().catch(error => { console.error(error); process.exitCode=1; });
