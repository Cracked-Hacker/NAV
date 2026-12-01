import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";

// Check the public source tree and the artifact produced by Netlify's packager.
test("Netlify public artifact never includes an unapproved Classroom product", () => {
  execFileSync(process.execPath, ["scripts/package-site.mjs"], { cwd: process.cwd(), stdio: "pipe" });
  // A finished-only Netlify bundle does not protect data committed to the public source tree.
  const allFiles = dir => readdirSync(dir,{withFileTypes:true}).flatMap(item => {
    const path = dir + "/" + item.name;
    return item.isDirectory() ? allFiles(path) : [path];
  });
  assert.deepEqual(allFiles("classroom").sort(), ["classroom/index.html"],
    "only the public Classroom information page may remain in public GitHub source");
  const root = ".site-build";
  assert.ok(existsSync(root + "/index.html"), "public marketing remains available");
  assert.ok(existsSync(root + "/account/auth.html"), "NAV sign-in remains available");
  const landing = readFileSync(root + "/classroom/index.html", "utf8");
  assert.match(landing, /Private beta access/i);
  assert.match(landing, /(?:NAV Classroom is still in development|Private testing is not open yet)\./i);
  assert.match(landing, /not open for testing or sale yet/i);
  assert.match(landing, /Ask about future testing/);
  assert.match(landing, /href="\.\.\/contact\.html"/);
  assert.doesNotMatch(landing, /Enter your tester code|nav-coach-app-eight\.vercel\.app\/beta/i);
  const home = readFileSync(root + "/index.html", "utf8");
  assert.match(home, /href="products\.html"/i);
  assert.doesNotMatch(home, /Redeem a private tester code|Invited testers can access approved beta areas with a code/i);
  assert.match(landing, /noindex,nofollow/);
  assert.doesNotMatch(landing, /Hard to Kill|Start Week 1|10 quizzes|Starter Kit|quiz-1/i);
  assert.equal(existsSync(root + "/classroom/public-landing.html"),false,"unapproved parallel landing must not publish");
  for (const path of [
    "classroom/course.html",
    "classroom/syllabus.html",
    "classroom/quizzes.html",
    "classroom/labs.html",
    "classroom/assignments.html",
    "classroom/progress.html",
    "classroom/lms-data.js",
    "classroom/weekly-question-bank.js",
    "classroom/week-data.js",
    "classroom/course/week-1/index.html",
    "classroom/how-training-works/index.html"
  ]) {
    assert.equal(existsSync(root + "/" + path), false, path + " must not be publicly deployable");
  }
});

