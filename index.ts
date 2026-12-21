import { pixelEngine } from './pixels'
import { fileURLToPath } from 'node:url'
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent'
import { Marked, visibleWidth } from '@earendil-works/pi-tui'

import { nativeDiagram } from './programming'

const parser = new Marked()

export default function terminalVisuals(pi: ExtensionAPI) {
  registerVisuals(pi)
}

export function registerVisuals(pi: ExtensionAPI,preference?:URL) {
  pi.on('resources_discover',()=>({skillPaths:[fileURLToPath(new URL('./SKILL.md',import.meta.url))]}))
  const graphics=pixelEngine(pi,preference)
  function format(rows:string[],availableWidth:number,centered:boolean){
    const w=Math.max(...rows.map(s=>visibleWidth(s)))
    if (!w || w>availableWidth) return
    const pad = centered && w+1<availableWidth
      ? '\u00a0'.repeat(Math.floor((availableWidth-w)/2)) : '\u200b'
    return rows.map(s=>pad+'`'+(s.replace(/ /g,'\u00a0') || '\u00a0')+'`').join('  \n')+'\n\n'
  }
  pi.registerMarkdownTransformer((md,{availableWidth,isStreaming})=>{
    if (isStreaming || (!md.includes('```viz') && !md.includes('![[viz-'))) return md
    return parser.lexer(md).map(t=>{
      if(t.type==='paragraph'){
        const file=/^!\[\[(viz-[a-z0-9-]+-\d{13}\.png)(?:\|\d+)?\]\]$/.exec(t.raw.trim())
        if(file){
          const rows=graphics.renderPng(file[1],availableWidth)
          if(rows) return format(rows,availableWidth,true)??t.raw
        }
      }
      if (t.type!=='code' || t.lang?.trim()!=='viz' || !/^ {0,3}```viz[ \t]*\n[\s\S]*\n {0,3}```[ \t]*\n*$/.test(t.raw)) return t.raw
      const indent=/^ */.exec(t.text)![0]
      const source=t.text.split('\n').map(line=>line.startsWith(indent)?line.slice(indent.length):line).join('\n').trim()
      const centered = source.startsWith('center ')
      const body=centered?source.slice(7):source
      if(body.startsWith('native ')){
        const rows=nativeDiagram(body.slice(7),availableWidth)
        if(!rows?.length || rows.length>20) return t.raw
        const theme=graphics.theme()
        const styled=theme?rows.map(row=>row.split(/([─│┌┐└┘┬┴├┤┼╭╮╰╯]+|[↑→←↓])/u)
          .map((s,i)=>!s?'':theme.fg(i%2===0?'text':'↑→←↓'.includes(s)?'accent':'borderMuted',s)).join('')):rows
        return format(styled,availableWidth,centered)??t.raw
      }
      return t.raw
    }).join('')
  },{messageTypes:['assistant','user']})
}
