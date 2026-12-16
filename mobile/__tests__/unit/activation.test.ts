import { activationToken } from "@/features/auth/registration/activation";

const base = "https://staging.seraphany.id";
const token = "ab".repeat(32);
const valid = base + "/activate?token=" + token;

it("extracts only the activation token from a copied staging link", () => {
  expect(activationToken(" " + valid + "\n", base)).toBe(token);
});

it.each([
  valid.replace("staging.", ""),
  valid.replace(".id/", ".id.example.org/"),
  valid.replace("activate", "reset"),
  valid + "&extra=1",
  valid.slice(0, -1),
  valid.slice(0, -1) + "z",
])("rejects an unexpected activation link %#", link => {
  expect(activationToken(link, base)).toBeUndefined();
});
