// Production-only, read-only verification of a finished-only Netlify release.
// Stale GitHub commits, published question banks, and unpublished course files fail.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {PUBLIC_RELEASE_FILES} from "./public-release-manifest.mjs";
import {hasVerifiedBetaContactLink} from "./site-link-check.mjs";
const root="https://coach-nate.netlify.app/";
const expected=process.env.GITHUB_SHA;
assert.match(expected||"",/^[a-f0-9]{40}$/,"Expected GitHub main SHA");
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function request(path){
  const url=new URL(path,root);
  url.searchParams.set("qa",expected.slice(0,9));
  return fetch(url,{headers:{"Cache-Control":"no-cache"},signal:AbortSignal.timeout(15000)});
}
let last;
for(let attempt=1;attempt<=15;attempt++){
  try{
    const releaseResponse=await request("release.json");
    assert.equal(releaseResponse.status,200);
    const release=await releaseResponse.json();
    assert.equal(release.repository,"Cracked-Hacker/NAV");
    assert.equal(release.dirty,false);
    assert.equal(release.commit,expected,"Netlify must serve exact current main release");
    const teaser=await request("classroom/");
    assert.equal(teaser.status,200);
    const html=await teaser.text();
    assert.match(html,/Private testing is in development\./i);
    assert.doesNotMatch(html,/href=["\x27]https:\/\/nav-coach-app-eight\.vercel\.app\/beta/i);
    assert.ok(hasVerifiedBetaContactLink(html), "Private Beta must include a safe working Contact action");
    assert.match(html,/noindex,nofollow/);
    // Fail closed if CI silently supplies shallow history: deleted Classroom paths
    // would otherwise disappear from the historical denylist without an error.
    const shallow=execFileSync("git",["rev-parse","--is-shallow-repository"],{encoding:"utf8"}).trim();
    assert.equal(shallow,"false","Confidentiality inventory requires a non-shallow Git checkout");
    // Discover all tracked, unpublished Classroom paths in this exact release source.
    const approved=new Set(PUBLIC_RELEASE_FILES);
    const tracked=execFileSync("git",["ls-files","-z","--","classroom/"],{encoding:"utf8"})
      .split("\0").filter(Boolean);
    // Current HEAD alone cannot find deleted files that may still be served
    // by a stale deployment. Include every Classroom path visible in local
    // Git history, and keep the known sensitive answer bank as an explicit
    // invariant if the visible Git history is ever rewritten.
    const historical=execFileSync("git",[
      "log","--all","--format=","--name-only","--","classroom/"
    ],{encoding:"utf8",maxBuffer:16*1024*1024})
      .split("\n").map(path=>path.trim()).filter(path=>path.startsWith("classroom/"));
    const withheld=[...new Set([
      ...tracked,
      ...historical,
      "classroom/weekly-question-bank.js"
    ])].filter(path=>!approved.has(path)).sort();
    assert.ok(withheld.length>0,"Unexpected empty withheld Classroom inventory");
    for(const path of withheld){
      assert.ok(!approved.has(path),`Confidentiality denylist conflicts with public manifest: ${path}`);
    }
    const failures=[];
    for(const path of withheld){
      try{
        const result=await request(path);
        if(result.status!==404) failures.push({path,status:result.status});
      }catch(error){failures.push({path,error:error.message});}
    }
    assert.deepEqual(failures,[],`Anonymous Classroom exposure: ${JSON.stringify(failures)}`);
    // Prove the six approved reels and click-to-load script reached production.
    const coachResponse=await request("coach-nate.html");
    assert.equal(coachResponse.status,200,"Coach Nate profile missing in production");
    const coachHtml=await coachResponse.text();
    assert.ok(coachHtml.includes('<section id="my-story"') && coachHtml.includes('<h2 id="story-heading">My story</h2>'),"Coach Nate story section missing from production");
    assert.equal((coachHtml.match(/class="essay-disclosure"/g)||[]).length,4,"All four long-form essays must be on Coach Nate production");
    for(const phrase of ["Coaching and athletics","Patient Care and Rehabilitation Settings","Scientific Research and Publication","Teaching and Community Science","I'm not a drill sergeant. I'm a teacher."]){
      assert.ok(coachHtml.includes(phrase),"Approved essay text missing on live Coach Nate: "+phrase);
    }
    for(const retiredId of ["research","publication","uw-shadowing","soundbio","gallery"]){
      assert.ok(!coachHtml.includes('<section id="'+retiredId+'"'),"Retired Coach Nate research panel still on production: "+retiredId);
    }
    const canonicalResearch=await request("research.html");
    assert.equal(canonicalResearch.status,200,"Research page unavailable on production");
    const researchHtml=await canonicalResearch.text();
    for(const id of ["chem-research","poster-heading","social-work-research","uw-shadowing","soundbio","research-interests"]){
      assert.ok(researchHtml.includes('id="'+id+'"'),"Research page missing original or moved section "+id);
    }
    for(const asset of ["coach-nate-acs-conference.webp","coach-nate-lab-bench.webp"]){
      assert.ok(researchHtml.includes('assets/'+asset),"Research page missing transferred original photograph "+asset);
      assert.ok(!coachHtml.includes('assets/'+asset),"Duplicate research photograph left on Coach Nate "+asset);
    }
    for(const retiredId of ["athletics","links","cv"]){
      assert.ok(!coachHtml.includes('<section id="'+retiredId+'"'),"Retired Coach Nate section still on production: "+retiredId);
    }
    assert.ok(coachHtml.includes('<section id="teaching"'),"Education and patient-care section missing");
    assert.ok(!coachHtml.includes('On the field')&&!coachHtml.includes('Find my work.')&&!coachHtml.includes('Experience &amp; appointments'),"Retired redundant copy still visible");
    assert.ok(coachHtml.includes('<section id="lacrosse" class="lacrosse-showcase"'),"Lacrosse photo section missing from production");
    assert.equal((coachHtml.match(/class="lacrosse-photo lacrosse-photo--/g)||[]).length,6,"Six lacrosse photos must appear on Coach Nate");
    assert.ok(coachHtml.indexOf('id="lacrosse"')>coachHtml.indexOf('id="youtube-lessons"')&&coachHtml.indexOf('id="lacrosse"')<coachHtml.indexOf('id="teaching"'),"Lacrosse gallery must follow videos and precede education");
    const lacrosseResponse=await request("assets/lacrosse-gallery.avif");
    assert.equal(lacrosseResponse.status,200,"Lacrosse gallery asset missing from production");
    assert.equal(Buffer.from(await lacrosseResponse.arrayBuffer()).subarray(4,12).toString(),"ftypavif","Published lacrosse imagery is not valid AVIF");
    const companyResponse=await request("about.html");
    assert.equal(companyResponse.status,200,"About NAV page missing in production");
    const companyHtml=await companyResponse.text();
    assert.ok(companyHtml.includes('href="coach-nate.html#my-story"'),"About NAV Read my story link missing");
    assert.ok(!companyHtml.includes('class="essay-disclosure"'),"Personal essays must not be duplicated on About NAV");
    const resumePdf="assets/pdf/Nathan_Holochwost_Resume_2026-11.pdf";
    assert.ok(coachHtml.includes('href="'+resumePdf+'" target="_blank" rel="noopener noreferrer" type="application/pdf">View Resume</a>'),"Approved Coach Nate résumé button did not reach production");
    const pdfResponse=await request(resumePdf);
    assert.equal(pdfResponse.status,200,"Published résumé PDF unavailable");
    assert.equal(Buffer.from(await pdfResponse.arrayBuffer()).subarray(0,5).toString(),"%PDF-","Published résumé is not a valid PDF");
    const oldResumeUrl=new URL("resume.html",root);
    oldResumeUrl.searchParams.set("qa",expected.slice(0,9));
    const retiredResponse=await fetch(oldResumeUrl,{redirect:"manual",headers:{"Cache-Control":"no-cache"},signal:AbortSignal.timeout(15000)});
    assert.equal(retiredResponse.status,301,"Retired résumé page must redirect");
    assert.equal(new URL(retiredResponse.headers.get("location"),root).pathname,"/"+resumePdf,"Retired résumé redirect points to wrong target");
    for(const code of ["DU67U4xAbgg","DVH2BmojR-X","DVKLlgxkm7e","DVO9SxBEkVh","DVRlBK5EpBz","DVZrxHgAWpp"]){
      assert.ok(coachHtml.includes('data-reel-code="'+code+'"') || coachHtml.includes("data-reel-code='"+code+"'"),"Missing published reel "+code);
    }
    for(const id of ["l6mn8OVIhiM","qKc7Pgy0_I4","WyrwYLIxhvc","50DcRryZoTM","Lt7uXl7eL4o","LFA-6Gnm7wA"]){
      assert.ok(coachHtml.includes('data-youtube-id="'+id+'"'),"Missing published educational video "+id);
    }
    const galleryScript=await request("assets/coach-nate-instagram-gallery.js");
    assert.equal(galleryScript.status,200,"Instagram gallery script missing in production");
    // Verify the actual public download bytes, not merely a GitHub PR, a preview or link text.
    const productResponse=await request("products.html");
    assert.equal(productResponse.status,200,"Public Products page missing");
    const productHtml=await productResponse.text();
    assert.ok(productHtml.includes('id="muscle-card-options"'),"View Options menu not deployed");
    assert.ok(productHtml.includes(">Download</a>"),"Full bundle direct download not advertised");
    assert.ok(productHtml.includes("<code>nate</code>"),"Quizlet password missing from production");
    assert.ok(productHtml.includes('href="https://venmo.com/u/Nate-Holochwost"'),"Venmo link missing");
    assert.ok(!productHtml.includes("Request files by email"),"Superseded email fulfillment is still live");
    // Ground every production digest in the exact checked-out commit, not stale fixed hashes.
    const downloads=[
      "downloads/NAV_Ultimate_Muscle_All_Formats_2026-11.zip",
      "downloads/NAV_Ultimate_Muscle_Card_Set.apkg",
      "downloads/NAV_Muscle_Cards_Print.pdf",
      "downloads/NAV_Muscle_Cards.csv",
      "downloads/NAV_Muscle_Cards_Offline.bin",
      "downloads/Human_Sciences_Atlas_2026.pdf",
      "downloads/NAV_Performance_Nutrition_The_Simple_Guide_v1-1.pdf"
    ];
    assert.match(productHtml,/<h2>Learning Resources<\/h2>/);
    assert.doesNotMatch(productHtml,/position[\s–-]+pattern[\s–-]+power|\bEXOS\b|Pillar Prep/i);
    for(const path of downloads){
      const acceptableLinks=path.endsWith(".html") ? [path,path.slice(0,-5),path.slice(0,-5)+"/"] : [path];
      const foundLink=acceptableLinks.some(link=>
        productHtml.includes('href="'+link+'"') ||
        productHtml.includes("href='"+link+"'") ||
        productHtml.includes('href='+link+' '));
      const actualDownloadLinks=[...productHtml.matchAll(/href=["']?([^"' >]*downloads\/[^"' >]+)/gi)].map(m=>m[1]);
      assert.ok(foundLink,"Missing public download link: "+path+"; observed "+actualDownloadLinks.join(" | "));
      const response=await request(path);
      assert.equal(response.status,200,"Public download unavailable: "+path);
      assert.match(response.headers.get("content-disposition")||"",/attachment/i,"Download not served as attachment: "+path);
      const bytes=Buffer.from(await response.arrayBuffer());
      const original=readFileSync(new URL("../"+path,import.meta.url));
      assert.equal(bytes.length,original.length,"Public download size differs from this GitHub commit: "+path);
      assert.equal(createHash("sha256").update(bytes).digest("hex"),
                   createHash("sha256").update(original).digest("hex"),
                   "Public download differs from the verified GitHub release: "+path);
    }

    console.log(JSON.stringify({site:root,releaseCommit:release.commit,attempt,
      result:"PASS finished-only public release",withheldCount:withheld.length,withheld,publicTeaser:true},null,2));
    process.exit(0);
  }catch(error){
    last=error;
    console.log(`Attempt ${attempt}/15: Netlify release not confirmed: ${error.message}`);
    if(attempt<15)await sleep(12000);
  }
}
throw last;
