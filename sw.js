const base=self.registration.scope;
const prefix='dojo-shell:'+base;
const shell=prefix+'v7';
const audioCache='dojo-audio:'+base;
const home=new URL('index.html',base).href;
const assets=[
  'index.html','manifest.webmanifest','src/coins-storage.js','src/coins-economy.js','src/coins-persistence.js',
  'assets/aki.webp',
  'assets/cascada.webp',
  'assets/discipulos.webp',
  'assets/dojo.webp',
  'assets/fuji.webp',
  'assets/icon-180.png',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/kai.webp',
  'assets/kai-arcade.webp',
  'assets/kai-inclinada.webp',
  'assets/lluvia.webp',
  'assets/luna.webp',
  'assets/nevada.webp',
  'assets/ocaso.webp',
  'assets/monasterio.webp',
  'assets/pagoda.webp',
  'assets/patio.webp',
  'assets/ren-gestos.webp',
  'assets/ren.webp',
  'assets/sakura.webp',
  'assets/sendero.webp',
].map(path=>new URL(path,base).href);
// Los retratos extra tampoco deben bloquear la instalación sin conexión.
const covers=['assets/kai.avif','assets/aki.avif','assets/ren-rangos.webp'].map(path=>new URL(path,base).href);

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(shell).then(async cache=>{
    await cache.addAll(assets.map(url=>new Request(url,{cache:'reload'})));
    // Reutilizar la caché HTTP de la portada. Los WebP del paquete básico
    // permiten completar la instalación aunque falle alguna copia AVIF.
    await Promise.all(covers.map(url=>cache.add(url).catch(()=>{})));
  }));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith(prefix)&&key!==shell)await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function openPage(request){
  const cache=await caches.open(shell);
  try{
    const response=await fetch(request);
    if(response.ok&&response.headers.get('content-type')?.includes('text/html')){
      await cache.put(home,response.clone()).catch(()=>{});
    }
    return response;
  }catch(error){
    return await cache.match(home)||Promise.reject(error);
  }
}

// Los reproductores piden fragmentos, incluso al abrir una pista ya descargada.
async function playAudio(request){
  const track=await (await caches.open(audioCache)).match(request.url);
  if(!track)return fetch(request);
  const range=request.headers.get('range');
  if(!range)return track;
  const match=/^bytes=(\d*)-(\d*)$/.exec(range);
  if(!match)return track;
  const blob=await track.blob(),size=blob.size;
  const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
  if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  return new Response(blob.slice(start,end+1),{status:206,headers:{
    'Content-Type':'audio/mpeg','Accept-Ranges':'bytes',
    'Content-Length':String(end-start+1),'Content-Range':'bytes '+start+'-'+end+'/'+size
  }});
}

// Guardar solo ilustraciones solicitadas, sin añadir descargas a la instalación.
const chapters=new Set(Array.from({length:6},(_,i)=>new URL('assets/ren-historia-'+(i+1)+'.webp',base).href));
async function chapterImage(request){
  const cache=await caches.open(shell);
  const saved=await cache.match(request);
  if(saved)return saved;
  const response=await fetch(request);
  if(response.ok&&response.headers.get('content-type')?.startsWith('image/')){
    await cache.put(request,response.clone()).catch(()=>{});
  }
  return response;
}
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(base))return;
  const url=request.url.split(/[?#]/)[0];
  if(request.mode==='navigate'&&(url===base||url===home)){
    event.respondWith(openPage(request));
  }else if(url.startsWith(base+'audio/')){
    event.respondWith(playAudio(request));
  }else if(chapters.has(request.url)){
    event.respondWith(chapterImage(request));
  }else if(assets.includes(request.url)||covers.includes(request.url)){
    event.respondWith(caches.open(shell).then(async cache=>await cache.match(request)||fetch(request)));
  }
});
