import fs from "fs";
import path from "path";

it("keeps fixtures, payment simulators and guest overrides outside production modules", () => {
  const violations: string[] = [];
  const forbidden = /(?:from\s*|(?:require|import)\s*\()\s*["'][^"']*(?:__tests__|__mocks__|\/fixtures\/|payment-simulation)|\b(?:isGuestPaymentPreview|isPaymentSimulationEnabled|buildSimulationPaymentResult|buildSandboxQrisEmvString)\b|\bguest\s*===\s*["']true["']/;
  for (const directory of ["app", "src"]) {
    const base = path.resolve(__dirname, "../..", directory);
    for (const file of fs.readdirSync(base, { recursive: true, encoding: "utf8" })) {
      if (!/\.[jt]sx?$/.test(file)) continue;
      const source = fs.readFileSync(path.join(base, file), "utf8");
      if (forbidden.test(source)) violations.push(path.join(directory, file));
    }
  }
  expect(violations).toEqual([]);
});
