import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { getCellDimensions, type TUI } from '@earendil-works/pi-tui'
import type { ExtensionAPI, Theme } from '@earendil-works/pi-coding-agent'
import { publishedPng } from './png'
const local=createRequire(import.meta.url)

// Quantize once for the whole picture. Reuse the same palette across all
// strips so glyph edges and curves keep their colors when a row scrolls.
function encode(pixels:Buffer,w:number,h:number,ch:number,matte:number[]){
  // resvg supplies premultiplied RGBA. Leave empty pixels unpainted (Sixel
  // P2=1); only partially covered edges need a concrete background color.
  const hist=new Map<number,{n:number,r:number,g:number,b:number}>()
  const indexes=new Uint16Array(w*h)
  for(let i=0;i<indexes.length;i++){
    const k=i*4, a=pixels[k+3]
    if(!a) continue
    const inv=1-a/255
    const r=pixels[k]+Math.round(matte[0]*inv),g=pixels[k+1]+Math.round(matte[1]*inv),b=pixels[k+2]+Math.round(matte[2]*inv)
    // Reserve 0 for transparency. Keep grays distinct; use the mean of
    // each color bin, not its lower corner, as the palette representative.
    const c=r===g && g===b ? 32769+r : 1+((r>>3)*1024+(g>>3)*32+(b>>3))
    let bin=hist.get(c)
    if(!bin){bin={n:0,r:0,g:0,b:0};hist.set(c,bin)}
    bin.n++;bin.r+=r;bin.g+=g;bin.b+=b;indexes[i]=c
  }
  const colors=[...hist.values()].sort((a,b)=>b.n-a.n).slice(0,48).map(v=>[v.r/v.n,v.g/v.n,v.b/v.n])
  const map=new Uint8Array(33025)
  for(const [c,v] of hist){
    const r=v.r/v.n,g=v.g/v.n,b=v.b/v.n
    let best=Infinity
    colors.forEach(([R,G,B],j)=>{
      const d=(R-r)**2+(G-g)**2+(B-b)**2
      if(d<best){best=d;map[c]=j}
    })
  }
  const palette=colors.map((v,i)=>`#${i};2;${v.map(x=>Math.round(100*x/255)).join(';')}`).join('')
  const rows=[]
  for(let y=0;y<h;y+=ch){
    let out=`\x1bP0;1;0q"1;1;${w};${ch}`+palette
    for(let dy=0;dy<ch;dy+=6){
      const bands=new Map<number,Buffer>()
      for(let j=0;j<6 && dy+j<ch;j++){
        const off=(y+dy+j)*w
        for(let x=0;x<w;x++){
          if(!indexes[off+x]) continue
          const c=map[indexes[off+x]]
          let band=bands.get(c)
          if(!band){band=Buffer.alloc(w,63);bands.set(c,band)}
          band[x]+=1<<j
        }
      }
      if(dy) out+='-'
      for(const [c,band] of bands){
        const data=band.toString('ascii').replace(/\?+$/,'').replace(/(.)\1{3,}/g,s=>`!${s.length}${s[0]}`)
        out+=`$#${c}`+data
      }
    }
    rows.push(out+'\x1b\\')
  }
  return rows
}

function paint(src:{w:number,h:number,bytes:Buffer},width:number,cw:number,ch:number,matte:number[]){
  const {w:sw,h:sh,bytes}=src
  const scale=Math.min(1,(width-1)*cw/sw,24*ch/sh,1080/sw,600/sh)
  const {Resvg}=local('@resvg/resvg-js')
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${sw}" height="${sh}"><image width="${sw}" height="${sh}" href="data:image/png;base64,${bytes.toString('base64')}"/></svg>`
  const render=new Resvg(svg,{fitTo:{mode:'zoom',value:scale},font:{loadSystemFonts:false}})
  const img=render.render(), cols=Math.ceil(img.width/cw), count=Math.ceil(img.height/ch)
  if(cols>=width || count>24 || !cols || !count) return
  const w=cols*cw, h=count*ch, pixels=Buffer.alloc(w*h*4)
  const data=img.pixels, left=Math.floor((w-img.width)/2), top=Math.floor((h-img.height)/2)
  // A failed PNG decode may produce an entirely transparent canvas.
  if(!data.some((value:number)=>value!==0)) return
  for(let i=0;i<img.height;i++) data.copy(pixels,4*((top+i)*w+left),i*img.width*4,(i+1)*img.width*4)
  return {bands:encode(pixels,w,h,ch,matte),cols}
}

function startupMode(preference:URL){
  const auto=!!process.env.WT_SESSION && !process.env.SSH_TTY
  if(process.platform!=='win32'||process.env.SSH_TTY||process.env.SSH_CONNECTION||process.env.TERM_PROGRAM==='vscode') return auto && process.env.TERM_PROGRAM!=='vscode'
  try {
    const setting=readFileSync(preference,'utf8').trim()
    if(setting==='on'||setting==='off') return setting==='on'
  } catch { /* Unconfigured installs use terminal detection. */ }
  return auto
}

export function pixelEngine(pi:ExtensionAPI,preference=new URL('./pixels-mode.txt',import.meta.url)){
  // Only authenticated complete markers are expanded. Raw SVG, labels, and
  // user escape sequences never become terminal control instructions.
  const prefix='\x1b_'+randomUUID()+':', end='\x1b\\'
  const regex=new RegExp(prefix+'(\\d+)\\x1b\\\\[^\\r\\n]*?'+prefix+'end\\x1b\\\\','g')
  function clear(){
    cache.clear();replacements.clear();bytes=0
  }
  const replacements=new Map<number,{text:string,pixels:string}>()
  const cache=new Map<string,{rows:string[],keys:number[],bytes:number}>()
  let seq=0, bytes=0, enabled=startupMode(preference), view:TUI|undefined, detach:(()=>void)|undefined
  let terminalTheme:Theme|undefined
  let matte=[12,12,12], lastError=''
  function attach(tui:TUI){
    if(view===tui) return
    detach?.()
    view=tui
    const term=tui.terminal, original=term.write
    const write=(data:string)=>{
      if(data.includes(prefix)) data=data.replace(regex,(text,k)=>{
        const row=replacements.get(+k)
        if(row?.text!==text) return text
        return row.pixels
      })
      original.call(term,data)
    }
    term.write=write
    const release=()=>{
      if(term.write===write) term.write=original
      clear();view=undefined;detach=undefined;terminalTheme=undefined
      matte=[12,12,12]
    }
    detach=release
    if(enabled) term.write('\x1b[16t')
    tui.queryTerminalColors?.({timeoutMs:100}).then(({background})=>{
      if(detach!==release || !background) return
      matte=[background.r,background.g,background.b]
      if(enabled){tui.invalidate();tui.requestRender()}
    }).catch(()=>{})
  }
  pi.on('session_start',(_,ctx)=>{
    if(ctx.mode!=='tui') return
    ctx.ui.setWidget('terminal-visuals-pixels',(tui,theme)=>{
      attach(tui)
      terminalTheme=theme
      return {render:()=>[],invalidate(){}}
    })
  })
  pi.on('session_shutdown',()=>detach?.())
  pi.registerCommand?.('pixels',{
    description:'Inline graphics: /pixels on, off or status',
    handler:async(args,ctx)=>{
      if(!view) return ctx.ui.notify('Pixels: terminal not attached', 'warning')
      const mode=args.trim()
      if(mode==='on'||mode==='off'){
        enabled=mode!=='off'
        if(process.platform==='win32' && !process.env.SSH_CONNECTION){
          try { writeFileSync(preference,mode+'\n') }
          catch { ctx.ui.notify('Pixel mode changed for this session only','warning') }
        }
        if(!enabled) clear()
        if(enabled) view.terminal.write('\x1b[16t')
        view.invalidate();view.requestRender(true)
      }
      ctx.ui.notify(`Inline pixels: ${enabled?'on':'off'} · ${lastError || '/pixels on | off'}`,'info')
    }
  })
  function renderPng(filename:string,width:number){
    if(!view || !enabled || !Number.isInteger(width) || width<14) return
    try {
      const {widthPx:cw,heightPx:ch}=getCellDimensions()
      if(!Number.isInteger(cw) || !Number.isInteger(ch) || cw<4 || cw>32 || ch<6 || ch>64) return
      const file=publishedPng(filename)
      if(!file) return
      const id=[width,cw,ch,...matte,file.key].join(':')
      const existing=cache.get(id)
      if(existing){cache.delete(id);cache.set(id,existing);return existing.rows}
      const src=file.read()
      if(!src) return
      const image=paint(src,width,cw,ch,matte)
      if(!image) return
      const {cols,bands}=image,keys:number[]=[]
      const size=bands.reduce((sum,s)=>sum+s.length,0)
      if(size>2_000_000) return
      const placeholder='\u00a0'.repeat(cols)
      const rows=bands.map(band=>{
        const key=++seq
        const text=prefix+key+end+placeholder+prefix+'end'+end
        // Erase only this span before transparent repaint (not the rest of the chat row).
        const pixels=`\x1b7\x1b[49m\x1b[${cols}X${band}\x1b8\x1b[${cols}C`
        replacements.set(key,{text,pixels});keys.push(key)
        return text
      })
      cache.set(id,{keys,rows,bytes:size});bytes+=size
      while(bytes>12_000_000||cache.size>96){
        const [k,v]=cache.entries().next().value!
        cache.delete(k);bytes-=v.bytes
        for(const key of v.keys) replacements.delete(key)
      }
      return rows
    } catch(error) {
      lastError='Last pixel error: '+String(error).split('\n')[0].replace(/[\x00-\x1f\x7f-\x9f]/g,'').slice(0,130)
      return undefined
    }
  }
  return {theme:()=>terminalTheme,renderPng}
}
