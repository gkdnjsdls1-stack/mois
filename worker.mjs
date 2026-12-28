import html from './shop.html'
const pages='https://gkdnjsdls1-stack.github.io'
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('')
const schema=[
 'CREATE TABLE IF NOT EXISTS products(id TEXT PRIMARY KEY,data TEXT NOT NULL)',
 'CREATE TABLE IF NOT EXISTS images(id TEXT PRIMARY KEY,product TEXT,bytes BLOB)',
 'CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,expires INTEGER)',
 'CREATE TABLE IF NOT EXISTS attempts(ip TEXT PRIMARY KEY,n INTEGER,expires INTEGER)'
]
let ready
export default {async fetch(req,env){
 const {pathname:path,origin}=new URL(req.url)
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'}
 const reply=(data,status=200)=>Response.json(data,{status,headers})
 const error=(msg,status=400)=>reply({error:msg},status)
 if(path==='/')return new Response(html,{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}})
 const db=env.DB,sql=(s,...a)=>a.length?db.prepare(s).bind(...a):db.prepare(s)
 try{
 if(!ready)ready=db.batch(schema.map(s=>sql(s))).catch(e=>{ready=null;throw e})
 await ready
 if(req.method==='GET'){
 headers['Access-Control-Allow-Origin']=pages
 if(path==='/api/products')return reply((await sql('SELECT data FROM products ORDER BY rowid DESC').all()).results.map(x=>JSON.parse(x.data)))
 if(/^\/photo\/[a-f0-9-]{36}$/.test(path)){
 const row=await sql('SELECT bytes FROM images WHERE id=?',path.slice(7)).first()
 if(row)return new Response(new Uint8Array(row.bytes),{headers:{...headers,'Content-Type':'image/jpeg'}})
 }
 return error('찾을 수 없어요.',404)
 }
 if(req.method!=='POST'||req.headers.get('Origin')!==origin||req.headers.get('Content-Type')!=='application/json')return error('접근 불가',403)
 const secret=env.ADMIN_PASSWORD
 if(!secret||secret.length<16)return error('Cloudflare에서 ADMIN_PASSWORD를 16자 이상으로 설정하세요.',503)
 const now=Date.now(),cookie='__Host-mois',sid=req.headers.get('Cookie')?.match(/(?:^|; *)__Host-mois=([a-f0-9-]{36})(?:;|$)/)?.[1]
 const key=token=>hash(secret+'|'+token)
 const set=(value,ttl)=>headers['Set-Cookie']=cookie+'='+value+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age='+ttl
 if(path==='/api/login'){
 const ip=await hash(req.headers.get('CF-Connecting-IP')||'local')
 await db.batch([sql('DELETE FROM attempts WHERE expires<=?',now),sql('DELETE FROM sessions WHERE expires<=?',now)])
 const a=await sql('INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(ip) DO UPDATE SET n=n+1 RETURNING n',ip,now+600000).first()
 if(a.n>6)return error('시도 횟수를 초과했어요. 10분 후 다시 시도하세요.',429)
 const {password}=await req.json()
 if(typeof password!=='string'||await hash(password)!==await hash(secret))return error('비밀번호를 확인해 주세요.',401)
 const token=crypto.randomUUID()
 await db.batch([sql('DELETE FROM attempts WHERE ip=?',ip),sql('INSERT INTO sessions VALUES(?,?)',await key(token),now+28800000)])
 set(token,28800);return reply(true)
 }
 if(!sid||!await sql('SELECT 1 FROM sessions WHERE id=? AND expires>?',await key(sid),now).first())return error('로그인이 필요해요.',401)
 if(path==='/api/logout'){await sql('DELETE FROM sessions WHERE id=?',await key(sid)).run();set('',0);return reply(true)}
 if(path==='/api/session')return reply(true)
 if(!['/api/save','/api/delete'].includes(path))return error('잘못된 요청')
 const x=await req.json(),id=x.id??crypto.randomUUID()
 if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))return error('상품 번호 오류')
 const existing=await sql('SELECT data FROM products WHERE id=?',id).first()
 if(x.id&&!existing)return error('이미 삭제된 상품이에요.',409)
 const old=existing&&JSON.parse(existing.data)
 if(old&&old.rev!==x.rev)return error('다른 기기에서 수정했어요. 새로고침해 주세요.',409)
 const clear=sql('DELETE FROM images WHERE product=?',id)
 if(path==='/api/delete'){await db.batch([clear,sql('DELETE FROM products WHERE id=?',id)]);return reply(true)}
 const p={id,price:x.price,rev:crypto.randomUUID(),pics:old?.pics||[]}
 for(const k of ['name','color','size','cat','status','desc']){
 if(typeof x[k]!=='string'||(!x[k].trim()&&k!=='desc')||x[k].length>(k==='desc'?3000:120))return error('상품 정보와 글자 수를 확인해 주세요.')
 p[k]=x[k].trim()
 }
 if(!Number.isSafeInteger(p.price)||p.price<0||!['아우터','상의','하의','원피스'].includes(p.cat)||!['공구 중','품절','마감'].includes(p.status))return error('가격 또는 분류 오류')
 const ops=[]
 if(x.pics){
 if(!Array.isArray(x.pics)||!x.pics.length||x.pics.length>6)return error('사진은 1~6장이에요.')
 ops.push(clear);p.pics=[]
 for(const src of x.pics){
 if(typeof src!=='string'||src.length>1200000||!src.startsWith('data:image/jpeg;base64,/9j/'))return error('사진 형식이나 크기를 확인해 주세요.')
 const blob=Uint8Array.from(atob(src.slice(23)),c=>c.charCodeAt(0)),pid=crypto.randomUUID()
 ops.push(sql('INSERT INTO images VALUES(?,?,?)',pid,id,blob.buffer));p.pics.push('/photo/'+pid)
 }
 }
 if(!p.pics.length)return error('사진을 추가해 주세요.')
 ops.push(sql('INSERT INTO products VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',id,JSON.stringify(p)))
 await db.batch(ops);return reply(true)
 }catch{return error('저장소 연결 또는 요청을 확인해 주세요.',500)}
}}
