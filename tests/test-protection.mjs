import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../docs/',import.meta.url)));
const read = path=>fs.readFileSync(path,'utf8');
const worker = vm.createContext({console,TextEncoder,TextDecoder,URL,File});
worker.self = worker;
const workerFile = path=>read('js/admin/'+path);
worker.importScripts = (...paths)=>paths.forEach(path=>vm.runInContext(workerFile(path),worker));
vm.runInContext(workerFile('game-worker.js'),worker);

const official = 'https://jo1338.github.io/igri-onlain/games/demo/';
function check(code) {
  for (const url of [official,'http://localhost:8000/']) {
    vm.runInNewContext(code,{location:new URL(url)});
  }
  for (const url of [official.replace('jo1338','jo13337'),'file:///game.html','https://copy.example/',official.replace('onlain','onlain2')]) {
    assert.throws(()=>vm.runInNewContext(code,{location:new URL(url)}),/jo1338/);
  }
}

const strict = worker.protect('/* demo */ "use strict"; if ((function(){return this})() !== undefined) throw Error("strict");','test');
check(strict);
const html = worker.page('<script type="importmap">{"imports":{}}</script><script>globalThis.demo=1</script>','game');
assert.ok(html.includes('{"imports":{}}'));
check(html.split('<script>')[1].split('</script>')[0]);
assert.match(worker.protect('import x from "./lib.js"; export default x','mod'),/import /);


const files = fs.globSync('games/**/bundle-*.js');
let count = 0;
for (const path of files) {
  const code = read(path);
  // Новые загрузки обрабатываются целиком. Здесь проверяем старые сборки с отдельной проверкой адреса.
  if (!code.startsWith('/* ig-site-v1 */')) continue;
  check(code.split('\n',1)[0]);
  count++;
}
assert.ok(count);
console.log(count,'bundles OK');
