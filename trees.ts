import { visibleWidth as width } from '@earendil-works/pi-tui'

type Node = { text:string, keyCount:number, children:Node[], half:number, span:number, x:number }

function node(label:string): Node {
  // Size keys per page. Put a spare column before the shorter key.
  const keys=label.split('|'), size=Math.max(...keys.map(width))
  const text=keys.map(key=>{
    const gap=size-width(key)
    return ' '.repeat(Math.ceil(gap/2))+key+' '.repeat(Math.floor(gap/2))
  }).join(' │ ')
  // Even-width pages anchor a branch at the right of the two middle columns.
  const half=Math.ceil((width(text)+3)/2)
  return {text, keyCount:keys.length, children:[], half, span:0, x:0}
}

// Measure bottom-up. x is the root column relative to the subtree's left edge.
function measure(n:Node) {
  const kids=n.children
  let end=0
  for (const child of kids) {
    measure(child)
    child.x+=end
    end+=child.span+3
  }
  const x=kids.length ? Math.floor((kids[0].x+kids[kids.length-1].x)/2) : 0
  const shift=Math.max(0,n.half-x)
  n.x=x+shift
  n.span=Math.max(n.x-n.half+width(n.text)+4,end-3+shift)
  // Store child columns relative to their parent for the top-down pass.
  for (const child of kids) child.x-=x
}

function row(level:Node[], draw:(n:Node)=>string, link=false) {
  let line=''
  for(const n of level) {
    const gap=n.x-n.half-width(line)
    line+=link && line ? '─'.repeat(gap-1)+'→' : ' '.repeat(gap)
    line+=draw(n)
  }
  return line
}

function branches(level:Node[]) {
  const line:string[]=[]
  for(const {x,children} of level) {
    if (!children.length) continue
    const targets=children.map(c=>c.x)
    const lo=Math.min(x,...targets), hi=Math.max(x,...targets)
    while (line.length<lo) line.push(' ')
    for(let i=lo;i<=hi;i++) {
      const down=targets.includes(i)
      if(i===x) line.push(down ? (lo===hi?'│':'┼') : i===lo?'└':i===hi?'┘':'┴')
      else line.push(i===lo?'┌':i===hi?'┐':down?'┬':'─')
    }
  }
  return line.join('')
}

export function boxedBPlus(args:string[], rows:string[][], availableWidth:number) {
  if(args.length!==1 || rows.length>4) return
  const all=[...args,...rows.flat()]
  if(all.length>127 || all.some(v=>v==='.' || v.split('|').some(s=>!width(s)))) return
  const root=node(args[0])
  let parents=[root]
  for(const children of rows) {
    const next=children.map(node)
    let start=0
    for(const parent of parents) {
      const end=start+parent.keyCount+1
      parent.children=next.slice(start,end)
      start=end
    }
    if(start!==next.length) return
    parents=next
  }
  measure(root)
  if(root.span>availableWidth) return
  const result:string[]=[]
  let level=[root]
  while(level.length) {
    const next=level.flatMap(n=>n.children.map(child=>{child.x+=n.x;return child}))
    const edge=(n:Node,top:boolean)=>{
      const mid=n.half-1, rule=Array(width(n.text)+2).fill('─')
      for(const m of n.text.matchAll(/│/g)) rule[1+width(n.text.slice(0,m.index))]=top?'┬':'┴'
      if(top?n!==root:n.children.length) rule[mid]=rule[mid]!=='─'?'┼':top?'┴':'┬'
      return rule.join('')
    }
    result.push(row(level,n=>'╭'+edge(n,true)+'╮'))
    result.push(row(level,n=>'│ '+n.text+' │',!next.length))
    result.push(row(level,n=>'╰'+edge(n,false)+'╯'))
    if(next.length) result.push(branches(level))
    level=next
  }
  return result
}
