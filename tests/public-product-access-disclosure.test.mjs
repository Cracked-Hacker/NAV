import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
test("account education points to the existing free catalog without claiming account entitlement", () => {
  const account = read("account/index.html");
  assert.match(account, /href="\.\.\/products\.html#study-tools">Free study downloads/);
  assert.match(account, /learning activities actually available to your account/);
  assert.match(account, /Separate sign-in may be required/);
});
test("voluntary contributions cannot be confused with paid access", () => {
  assert.match(read("products.html"), /Optional contributions do not unlock account features or enroll you in courses/);
  assert.match(read("terms.html"), /Voluntary contributions do not buy additional content, enrollment, or account access/);
  assert.match(read("privacy.html"), /the contribution does not unlock a NAV account entitlement/);
});
test("public terms provide an accessible IP reporting path without asserting a legal license", () => {
  const terms = read("terms.html");
  assert.match(terms, /Download availability alone does not establish permission to redistribute/);
  assert.match(terms, /infringes your rights, contact <a href="mailto:NAVfitnessBrand@gmail.com">/);
  assert.match(terms, /professional review before broader commercial launch/);
});
