import { visibleWidth as width } from '@earendil-works/pi-tui'
import { boxedBPlus } from './trees'

const center = (s: string, n: number) => {
  const free = n - width(s)
  return ' '.repeat(Math.floor(free/2)) + s + ' '.repeat(Math.ceil(free/2))
}

function table(rows: string[][], header: boolean | 'grid' = false) {
  const n = rows[0]?.length
  if (!n || n > 32 || rows.length > 18 || rows.some(r => r.length !== n)) return
  const sizes = rows[0].map((_, i) => Math.max(...rows.map(r => width(r[i]))) + 2)
  const border = (l: string, m: string, r: string) => l + sizes.map(w => '─'.repeat(w)).join(m) + r
  const cells = rows.map(row => row.map((s,i) => center(s,sizes[i])))
  // If full rules would exceed the 20-line display, keep both axes open.
  if (header==='grid' && rows.length*2+1>20) return cells.map(row=>row.join(' ').trimEnd())
  const lines = cells.map(row => '│'+row.join('│')+'│')
  if (header) {
    const rule = border('├','┼','┤')
    for (let i=header==='grid' ? lines.length-1 : 1; i>0; i--) lines.splice(i,0,rule)
  }
  return [border('┌','┬','┐'), ...lines, border('└','┴','┘')]
}

function nativeMemory(rows:string[][]) {
  if (!rows.length || rows.length > 17) return
  const names = new Set<string>(), addresses = new Set<string>()
  const stack = [['Stack']], heap: string[] = []
  const size = Math.max(4, ...rows.map(r => width(r[2] ?? '')))
  for (const row of rows) {
    const [name, value, target] = row
    if (row.length < 2 || row.length > 3 || row.some(s => !width(s)) || names.has(name)) return
    names.add(name)
    // Mark boundaries between variables, not the padding inside a pointer slot.
    if (heap.length) heap.push('divider')
    const entry = [`${name} = ${value}`]
    if (target === undefined) {
      stack.push(entry)
      heap.push('')
      continue
    }
    if (!/^0x[\da-f]+$/i.test(value)) return
    const key = value.slice(2).toLowerCase().replace(/^0+/, '')
    if (addresses.has(key)) return
    addresses.add(key)
    // Reserve the same three lines on both sides of each pointer.
    stack.push([''], entry, [''])
    const [top, middle, bottom] = table([[center(target, size)]])!
    heap.push('   '+top, '──→'+middle, '   '+bottom)
  }
  const lines = table(stack, true)
  if (!lines) return
  if (addresses.size) lines[1] += '   '+center('Heap', size+4).trimEnd()
  heap.forEach((s,i) => {
    if (s==='divider') lines.splice(i+3,0,lines[2])
    else lines[i+3] += s
  })
  return lines
}

function nativeItems(kind:string,args:string[],rows:string[][],columns:number) {
  const valid = (items:string[]) => items.length && items.length<=8 && items.every(s=>width(s)>0)
  if (!valid(args) || rows.length>1) return
  const stack:string[] = []
  if (kind==='stack') {
    stack.push(...table(args.slice().reverse().map(v=>[v]),'grid')!)
    stack[1] += ' ← top'
    stack[stack.length-2] += args.length===1 ? '/bottom' : ' ← bottom'
    if (!rows.length) return stack
    const [op,...items] = rows[0]
    if (op!=='queue' || !valid(items)) return
    args = items
  } else if (kind!=='queue' || rows.length) return

  const back = 'back → ', pad = center('',width(back))
  const [top,row,bottom] = table([args.slice().reverse()])!
  const queue = [pad+top,back+row+' → front',pad+bottom]
  if (!stack.length) return queue
  const offset = Math.max(...stack.map(width))+3
  if (offset+width(queue[1])>=columns) return [...stack,...queue]
  queue.forEach((s,i) => stack[i] += center('',offset-width(stack[i]))+s)
  return stack
}

function nativeList(args:string[], bucket=false) {
  if ((!bucket && !args.length) || args.length>32 || args.some(s=>!width(s))) return
  const head = bucket ? '──→' : 'head ──→'
  const pad = center('',width(head))
  const lines = [pad,head,pad]
  for (const value of args) {
    const [top,row,bottom] = table([bucket ? [value] : [value,'●']])!
    const gap = bucket ? '   ' : '  '
    lines[0] += top+gap
    // Replace the trailing space and right border with the outgoing link.
    lines[1] += bucket ? row+'──→' : row.slice(0,-2)+'───→'
    lines[2] += bottom+gap
  }
  lines[1] += 'null'
  return lines.map(s=>s.trimEnd())
}

function nativeHash(rows:string[][]) {
  const keys = rows.map(row=>row[0])
  if (!keys.length || keys.length>4 || keys.some(k=>!width(k)) || new Set(keys).size!==keys.length) return
  const buckets = table(keys.map(key=>[key]),'grid')!
  const blank = '│'+' '.repeat(width(buckets[0])-2)+'│'
  const lines = [buckets[0]]
  for (const [i,[,...values]] of rows.entries()) {
    const chain = nativeList(values,true)
    if (!chain) return
    if (values.length) lines.push(blank+chain[0])
    lines.push(buckets[2*i+1]+chain[1])
    if (values.length) lines.push(blank+chain[2])
    lines.push(buckets[2*i+2])
  }
  return lines
}

function bitFields(args:string[],columns:number) {
  const fields = args.map(s=>/^([^:]+):([1-9]\d?)$/.exec(s))
  if (!fields.length || fields.length>16 || fields.some(m=>!m || !width(m[1]))) return
  const counts = fields.map(m=>Number(m![2]))
  let high = counts.reduce((a,b)=>a+b,0)-1
  if (high>=64) return
  const ranges = counts.map(n=>{
    const start = high
    high -= n
    return n===1 ? String(start) : `${start}–${high+1}`
  })
  // Two columns per bit if possible; keep short fields legible on narrow screens.
  const sizes = (scale:number)=>counts.map((n,i)=>Math.max(n*scale,width(fields[i]![1]),width(ranges[i])))
  let spans = sizes(2)
  if (spans.reduce((sum,n)=>sum+n+1,1)>=columns) spans = sizes(1)
  const rules = spans.map(n=>'─'.repeat(n))
  const above = (labels:string[])=>' '+labels.map((s,i)=>s.padEnd(spans[i])).join(' ').trimEnd()
  const names = fields.map((m,i)=>center(m![1],spans[i]))
  const labels = counts.map((n,i)=>center(n>1 && spans[i]>=String(n).length+5 ? `${n} bits` : String(n),spans[i]))
  return [above(ranges),above(fields.map(()=>'↓')),'┌'+rules.join('┬')+'┐',
    '│'+names.join('│')+'│','└'+rules.join('┴')+'┘',' '+labels.join(' ').trimEnd()]
}

function array(values: string[], options: string[][], limit: number) {
  const n = values.length
  if (!n || n > 64) return
  const labels = Array<string>(n).fill('')
  const cells = values.slice()
  for (const [op, ...args] of options) {
    if (!args.length) return
    if (op === 'pointers') {
      for (const arg of args) {
        const m = /^([^:]+):(\d+)$/.exec(arg)
        if (!m || Number(m[2]) >= n) return
        const i = Number(m[2])
        labels[i] += (labels[i] ? ',' : '') + m[1]
      }
    } else if (op === 'eliminate') {
      if (args.length !== 1 || !/^\d+:\d+$/.test(args[0])) return
      const [lo,hi] = args[0].split(':').map(Number)
      if (lo > hi || hi >= n) return
      cells.fill('░',lo,hi+1)
    } else return
  }
  const indices = values.map((_,i) => String(i))
  const size = Math.max(...[...indices,...values,...labels].map(width)) + 2
  const capacity=Math.min(n,Math.floor((limit-1)/(size+1)))
  if(capacity<1 || Math.ceil(n/capacity)>5) return
  const result:string[]=[]
  for(let start=0;start<n;start+=capacity){
    const end=Math.min(n,start+capacity), tags=labels.slice(start,end)
    const row=(items:string[],sep=' ')=>sep+items.map(s=>center(s,size)).join(sep)+sep
    const rules=Array(end-start).fill('─'.repeat(size))
    result.push(row(indices.slice(start,end)), '┌'+rules.join('┬')+'┐',
      row(cells.slice(start,end),'│'), '└'+rules.join('┴')+'┘')
    if(tags.some(Boolean)) result.push(row(tags.map(v=>v?'↑':'')),row(tags))
  }
  return result.map(s=>s.trimEnd())
}

// Static text only. Keep one column clear of the terminal's wrap boundary.
export function nativeDiagram(body:string,columns:number){
  if(body.length>2048 || /[\x00-\x09\x0b-\x1f\x7f-\x9f`]/.test(body)) return
  const [[kind,...args],...rows]=body.split('\n').map(line=>line.trim().split(/\s+/))
  if(kind==='array') return array(args,rows,columns-1)
  if(kind==='bplus') return boxedBPlus(args,rows,columns-1)
  let lines: string[] | undefined
  if (kind==='record' || kind==='grid') {
    if (!args.length || !rows.length || [args,...rows].some(row=>row.some(s=>!width(s)))) return
    const header = kind==='grid' ? ['',...args] : args
    lines = table([header,...rows],kind==='grid' ? 'grid' : true)
  }
  if (kind==='stack' || kind==='queue') lines = nativeItems(kind,args,rows,columns)
  if (kind==='fields' && !rows.length) lines = bitFields(args,columns)
  if (kind==='hash' && !args.length) lines = nativeHash(rows)
  if (kind==='memory' && !args.length) lines = nativeMemory(rows)
  if (kind==='list' && !rows.length) lines = nativeList(args)
  if (lines?.every(line=>width(line)<columns)) return lines
}
