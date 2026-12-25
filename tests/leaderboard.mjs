// Exercise the actual request handlers against a separate, disposable SQLite database.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {pilot} from './course.mjs'
import {replay} from '../race.js'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_wonderful_white_queen.sql','utf8'))
const env={DB:{prepare(sql){
 const statement=db.prepare(sql)
 return {bind(...args){return {
  all:()=>({results:statement.all(...args)}),
  run:()=>({meta:statement.run(...args)})
 }}}
}}}
const src=stripTypeScriptTypes(readFileSync('app/api/runs/route.ts','utf8')).replace(/^import .*$/gm,'').replaceAll('export ','')
const {GET,POST}=Function('env','replay',src+'\nreturn {GET,POST}')(env,replay)
const url='https://localhost/api/runs'
const get=async i=> (await GET(new Request(url+'?course='+i))).json()
const post=async data=>POST(new Request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}))
for(let course=0;course<3;course++){
 const attempt={...pilot(course),key:'b'.repeat(32)}
 assert.equal((await get(course)).results.length,0)
 assert.equal((await post({...attempt,total:attempt.total-1})).status,422)
 assert.equal((await post({...attempt,key:'unknown'})).status,400)
 assert.equal((await (await post(attempt)).json()).updated,true)
 assert.equal((await (await post(attempt)).json()).updated,false)
 const board=(await get(course)).results
 assert.equal(board.length,1)
 assert.equal(board[0].ticks,attempt.total)
 assert(board[0].points>0)
 assert(!JSON.stringify(board).includes(attempt.key))
}
console.log('Leaderboard insert, read, duplicate, invalid inputs and course separation passed.')
