'use strict';
importScripts('../../vendor/parser.js','../../vendor/index.browser.js');

// location относится к URL документа даже в sandbox без allow-same-origin.
function checkGameSite() {
  const {hostname, protocol, pathname} = globalThis.location;
  if (protocol === 'https:' && hostname === 'jo13337.github.io' &&
      pathname.startsWith('/igri-onlain/')) return;
  if ((protocol === 'http:' || protocol === 'https:') &&
      ['localhost','127.0.0.1','[::1]'].includes(hostname)) return;
  throw new Error('Откройте игру на https://jo13337.github.io/igri-onlain/');
}

function protect(source, prefix) {
  // Сохраняем директивы, в том числе "use strict", в начале программы.
  const head = /^(?:#![^\n]*\n)?(?:(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*(?:"[\w -]+"|'[\w -]+')[ \t]*(?:;|\r?\n))*/.exec(source)[0];
  source = head+'\n('+checkGameSite.toString()+')();\n'+source.slice(head.length);
  return JavaScriptObfuscator.obfuscate(source,{
    compact:true, renameGlobals:false, identifiersPrefix:prefix,
    controlFlowFlattening:false, simplify:false, ignoreImports:true,
    stringArrayThreshold:1, stringArrayRotate:false, sourceMap:false,
    reservedStrings:['^data:', '^https?:', '^.{4096,}$']
  }).getObfuscatedCode();
}

function page(source, prefix) {
  const changes = [];
  function visit(node) {
    const location = node.sourceCodeLocation;
    if (node.nodeName === 'script') {
      const attrs = Object.fromEntries(node.attrs.map(a=>[a.name,a.value]));
      const type = (attrs.type || '').split(';')[0].trim().toLowerCase();
      if ('src' in attrs || !(type==='' || type==='module' ||
          /^(?:text|application)\/(?:x-)?(?:java|ecma)script(?:1\.[0-5])?$/.test(type) ||
          ['text/jscript','text/livescript'].includes(type))) return;
      if (!location?.endTag) throw Error('Нет закрывающего тега script');
      const start = location.startTag.endOffset, end = location.endTag.startOffset;
      const code = source.slice(start,end);
      if (!code.trim()) return;
      const result = protect(code,prefix+'s'+changes.length);
      if (/<\/script/i.test(result)) throw Error('Небезопасная последовательность в script');
      changes.push({start,end,result});
    }
    for (const child of node.childNodes || []) visit(child);
    if (node.content) visit(node.content);
  }
  visit(parser.parse(source,{sourceCodeLocationInfo:true}));
  for (const {start,end,result} of changes.sort((a,b)=>b.start-a.start)) {
    source = source.slice(0,start)+result+source.slice(end);
  }
  return source;
}

self.onmessage = async ({data:{file,path,index}}) => {
  try {
    const source = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    const prefix = 'ig'+index;
    const code = /\.html?$/i.test(path) ? page(source,prefix) : protect(source,prefix);
    const output = new File([code],file.name,{type:file.type});
    if (output.size>100*1024*1024) throw Error('Результат больше 100 МБ');
    postMessage({output});
  } catch (error) {
    postMessage({error:String(error.message).slice(0,200)});
  }
};
