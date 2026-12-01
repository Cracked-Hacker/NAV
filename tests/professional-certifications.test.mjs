import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PUBLIC_RELEASE_FILES} from '../scripts/public-release-manifest.mjs';
const badges={'assets/nasm-cpt-badge.png':'4e22f66a959a11a9af94f5bf0b3738a36c318c4d0cc62c4c2e99a2203575d57d','assets/exos-xps-badge.png':'de0425a42f47cf785d45147a547b73e7a7b80d67f7778048c0a3675c18806228'};
test('original certification artwork is included unchanged in the public release',()=>{const page=readFileSync('coach-nate.html','utf8');for(const [path,hash] of Object.entries(badges)){assert.ok(PUBLIC_RELEASE_FILES.includes(path));assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),hash);assert.ok(page.includes('src="'+path+'"'));}assert.ok(page.includes('id="certifications"'));assert.ok(page.includes('https://credentials.nasm.org/e63ac655-9d7f-4b5b-bbea-05e981fe03f6#acc.Ydx5Vgkw'));assert.ok(page.includes('Expires May 29, 2027'));assert.ok(page.includes('Completed December 1, 2026'));for(const path of ['coaching.html','about.html'])assert.ok(readFileSync(path,'utf8').includes('coach-nate.html#certifications'));});
