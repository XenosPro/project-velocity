import { env } from 'cloudflare:workers'
import { replay } from '../../../race.js'

const json=(data: unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
async function runner(key:string){
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))
 return Array.from(new Uint8Array(digest).slice(0,6),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase()
}
export async function GET(req:Request){
 const id=new URL(req.url).searchParams.get('course')
 if(!id||!['0','1','2'].includes(id))return json({},400)
 if(!env.DB)return json({},503)
 const {results}=await env.DB.prepare('SELECT runner,ticks,points FROM runs WHERE course=? ORDER BY ticks ASC,points DESC,posted ASC,runner LIMIT 10').bind(+id).all()
 return json({results})
}
export async function POST(req:Request){
 if(!env.DB)return json({},503)
 if(req.headers.get('sec-fetch-site')==='cross-site'||!req.headers.get('content-type')?.startsWith('application/json'))return json({},403)
 if(Number(req.headers.get('content-length'))>490000)return json({},413)
 const raw=await req.text()
 if(raw.length>490000)return json({},413)
 let data
 try{data=JSON.parse(raw)}catch{return json({},400)}
 if(!data||typeof data.key!=='string'||!/^[0-9a-f]{32}$/.test(data.key))return json({},400)
 const id=await runner(data.key)
 const run=replay(data.course,data.frames,data.total)
 if(!run)return json({},422)
 const result=await env.DB.prepare(`INSERT INTO runs(course,runner,ticks,points,posted) VALUES(?,?,?,?,?)
 ON CONFLICT(course,runner) DO UPDATE SET ticks=excluded.ticks,points=excluded.points,posted=excluded.posted
 WHERE excluded.ticks<runs.ticks OR (excluded.ticks=runs.ticks AND excluded.points>runs.points)`)
 .bind(data.course,id,run.ticks,run.points,Date.now()).run()
 return json({runner:id,updated:!!result.meta.changes})
}
