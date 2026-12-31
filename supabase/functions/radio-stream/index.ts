const root = Deno.env.get('SUPABASE_URL') + '/storage/v1';
const bucket = 'modem-radio';
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default;
function storage(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set('apikey', key);
  if (!key.startsWith('sb_secret_')) headers.set('Authorization', 'Bearer ' + key);
  return fetch(root + path, {...init, headers, redirect:'error'});
}

// Deploy with verify_jwt=false. Listening is public, uploads require repository admin access.
// Origin and fetch metadata discourage hotlinking. They are not authentication.
const portal = 'https://jo1338.github.io';
const cors = {
  'Access-Control-Allow-Origin': portal,
  'Access-Control-Allow-Headers': 'Content-Type, Range, X-Admin-Token',
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
  'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges',
  'Vary': 'Origin',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff'
};
const empty = (status: number) => new Response(null, {status, headers: cors});
const formats = new Map([
  ['audio/mpeg','mp3'], ['audio/ogg','ogg'], ['audio/mp4','m4a'], ['audio/wav','wav']
]);

async function upload(req: Request) {
  const token = req.headers.get('X-Admin-Token');
  if (!token?.startsWith('github_pat_')) return empty(403);
  const mime = req.headers.get('Content-Type') || '';
  const ext = formats.get(mime);
  if (!ext) return empty(415);
  const size = Number(req.headers.get('Content-Length'));
  if (!Number.isInteger(size) || size < 12 || size > 20*1024*1024) return empty(413);
  const auth = await fetch('https://api.github.com/repos/jo1338/igri-onlain', {
    headers: {Authorization: 'Bearer '+token, 'User-Agent':'igri-admin'},
    redirect: 'error', signal: AbortSignal.timeout(10000)
  });
  if (!auth.ok) return empty(auth.status >= 500 ? 502 : 403);
  const rights = (await auth.json()).permissions;
  if (!rights?.admin || !rights?.push) return empty(403);

  const bytes = new Uint8Array(await req.arrayBuffer());
  const start = String.fromCharCode(...bytes.subarray(0,12));
  const valid = ext === 'mp3' ? start.startsWith('ID3') || (bytes[0] === 255 && (bytes[1] & 224) === 224)
    : ext === 'wav' ? start.startsWith('RIFF') && start.endsWith('WAVE')
    : ext === 'm4a' ? start.slice(4,8) === 'ftyp' : start.startsWith('OggS');
  if (!valid || bytes.length !== size) return empty(415);
  const id = crypto.randomUUID()+'.'+ext;
  const result = await storage('/object/'+bucket+'/'+id, {
    method: 'POST', headers: {'Content-Type':mime, 'x-upsert':'false'}, body: bytes
  });
  await result.body?.cancel();
  return result.ok ? Response.json({id}, {headers: cors}) : empty(502);
}

async function stream(req: Request, id: string) {
  const dest = req.headers.get('Sec-Fetch-Dest');
  if (dest && dest !== 'audio') return empty(403);
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:mp3|ogg|m4a|wav)$/.test(id)) return empty(404);
  const range = req.headers.get('Range');
  if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) return empty(416);
  const res = await storage('/object/authenticated/'+bucket+'/'+id, {
    method: req.method, headers: range ? {Range:range} : {}
  });
  if (!res.ok) {
    await res.body?.cancel();
    return empty(res.status === 416 ? 416 : res.status >= 500 ? 502 : 404);
  }
  const headers = new Headers(cors);
  headers.set('Accept-Ranges','bytes');
  headers.set('Content-Disposition','inline');
  for (const name of ['Content-Type','Content-Length','Content-Range']) {
    const value = res.headers.get(name);
    if (value) headers.set(name,value);
  }
  return new Response(res.body, {status:res.status, headers});
}

Deno.serve(async req => {
  if (req.headers.get('Origin') !== portal) return empty(403);
  if (req.method === 'OPTIONS') return empty(204);
  const id = new URL(req.url).pathname.split('/').pop() || '';
  try {
    if (req.method === 'POST' && id === 'upload') return await upload(req);
    if (req.method === 'GET' || req.method === 'HEAD') return await stream(req,id);
    return empty(405);
  } catch {
    return empty(502);
  }
});
