import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { crc32 } from 'node:zlib'

// Check the root and file even on cache hits. Never follow a published link
// through a symlink or reuse a still from a different working directory.
export function publishedPng(name:string){
  if(!/^viz-[a-z0-9-]+-\d{13}\.png$/.test(name)) return
  const dir=join(process.cwd(),'viz'), file=join(dir,name)
  if(!lstatSync(dir,{throwIfNoEntry:false})?.isDirectory()) return
  const stat=lstatSync(file,{throwIfNoEntry:false})
  if(!stat?.isFile() || stat.size<57 || stat.size>4_000_000) return
  return {
    key:JSON.stringify([file,stat.ino,stat.size,stat.mtimeMs,stat.ctimeMs]),
    read:()=>readPng(file,stat.size)
  }
}

function readPng(file:string,size:number){
  const bytes=readFileSync(file)
  if(bytes.length!==size || bytes.toString('hex',0,8)!=='89504e470d0a1a0a') return
  if(bytes.readUInt32BE(8)!==13 || bytes.toString('latin1',12,16)!=='IHDR') return
  const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20)
  if(!w || !h || w*h>12_000_000 || Math.max(w,h)>8192) return

  // Resvg can silently drop a corrupt embedded image. Require complete,
  // checksummed chunks and a single still before asking it to scale one.
  let data=false
  for(let pos=8;pos+12<=size;){
    const length=bytes.readUInt32BE(pos), end=pos+8+length
    if(end+4>size || crc32(bytes.subarray(pos+4,end))!==bytes.readUInt32BE(end)) return
    const type=bytes.toString('latin1',pos+4,pos+8)
    if(type==='acTL' || (type==='IHDR' && pos!==8)) return
    if(type==='IDAT' && length) data=true
    if(type==='IEND'){
      if(data && !length && end+4===size) return {w,h,bytes}
      return
    }
    pos=end+4
  }
}
