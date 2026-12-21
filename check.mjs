// Run npm ci, then npm test. Windows also tests the Pi recording screens.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createJiti} from 'jiti'
const dir=fileURLToPath(new URL('.',import.meta.url))
const local=createRequire(import.meta.url)
const tui=local.resolve('@earendil-works/pi-tui')
const load=createJiti(import.meta.url)
const {Markdown,visibleWidth}=await load.import(tui)
const manifest=local('./package.json')
assert.deepEqual(manifest.pi.extensions,['./index.ts'])
assert(!manifest.pi.skills, 'the extension already discovers the skill')
const {default:install}=await load.import(resolve(dir,manifest.pi.extensions[0]))
let viz,discover
install({on(k,f){if(k==='resources_discover')discover=f},registerMarkdownTransformer(f){viz=f}})
assert.deepEqual(discover().skillPaths,[resolve(dir,'SKILL.md')])
assert.match(readFileSync(discover().skillPaths[0],'utf8'),/^name: terminal-visuals$/m)
const block=s=>'```viz\n'+s+'\n```'
const render=(s,w=100)=>viz(block(s),{availableWidth:w,isStreaming:false})
const theme=new Proxy({},{get:()=>s=>s})
const lines=s=>new Markdown(s,0,0,theme).render(100).map(x=>x.replaceAll('\u200b','').replaceAll('\u00a0',' ').trimEnd()).filter(Boolean)
const cells='native array 12 45 23 67 89 34\npointers i:4'
const page='native bplus 20|40\n5|10 20|30 40|50'
assert.equal(lines(render(cells))[1],'┌────┬────┬────┬────┬────┬────┐')
for(let w=12;w<=40;w++){
  const out=lines(render(cells,w))
  assert(out.every(s=>visibleWidth(s)<w))
  assert.deepEqual(out.filter(s=>s.startsWith('│')).flatMap(s=>s.match(/\d+/g)),['12','45','23','67','89','34'])
  assert.equal(out.at(-1).indexOf('i'),out.at(-2).indexOf('↑'))
}
for(const cmd of [page,'native bplus 3|40\n1|2 3|32 40|500','native bplus 30\n15 45\n5|10 15|20 30|35 45|50']){
  const out=lines(render(cmd))
  assert(out.at(-2).includes('→'))
  for(const [i,row] of out.entries()) for(const m of row.matchAll(/│/g)){
    assert.match(out[i-1][m.index],/[╭╮┬┼]/)
    assert.match(out[i+1][m.index],/[╰╯┴┼]/)
  }
}
assert(lines(render(page))[2].includes('┼'))
const centeredPages=lines(render('native bplus 30\n15 45\n5|10 15|20 30|35 45|50'))
assert.equal(centeredPages[1].trim(),'│ 30 │')
assert.match(centeredPages[5].trim(),/^│ 15 │ +│ 45 │$/)
assert.equal(centeredPages[9].split('──→')[0],'│  5 │ 10 │')
assert(centeredPages[8].startsWith('╭────┼────╮'))
assert.equal(lines(render('native bplus 1|200|33'))[1],'│  1  │ 200 │  33 │')
for(const cmd of [page,'native array a\npointers p:1','native array a\x1b[0m','native bplus 1|2\n3 4']) assert.equal(render(cmd,12),block(cmd))
const recordCmd='native record ID Name Grade\n42 Mark 9.5'
const memoryCmd='native memory\np 0x1000 42\nq 0x2000 87\nx 15'
const listCmd='native list 10 20 30'
const gridCmd='native grid A B C D\nA 0 [1] 0 1\nB 1 0 1 0\nC 0 1 0 1\nD 1 0 1 0'
const fieldsCmd='native fields S:1 Exponent:8 Fraction:23'
const chainsCmd='native hash\n0 12 24\n1\n2 14\n3 15 27'
const pairCmd="native stack 10 20 30\nqueue 10 20 30 40"
const staticCases=[recordCmd,memoryCmd,listCmd,gridCmd,chainsCmd]
assert.deepEqual(lines(render(recordCmd)),[
  '┌────┬──────┬───────┐','│ ID │ Name │ Grade │','├────┼──────┼───────┤',
  '│ 42 │ Mark │  9.5  │','└────┴──────┴───────┘'])
for(const bad of ['native record A','native record A B\n1','native record A\n1 2','native memory p\nx 1'])
  assert.equal(render(bad),block(bad))
for(const cmd of staticCases){
  const out=lines(render(cmd)), span=Math.max(...out.map(visibleWidth))
  assert.equal(render(cmd,span),block(cmd))
  assert.deepEqual(lines(render(cmd,span+1)),out)
  assert.deepEqual(lines(render('center '+cmd)).map(s=>s.trimStart()),out.map(s=>s.trimStart()))
}
{
  for (const [p,q,a,b] of [['p','q','42','87'],['指针','long_name','7','123456'],['first','短','宽值','9']]) {
    const cmd=`native memory\n${p} 0x1000 ${a}\n${q} 0x2000 ${b}\nx 15`
    const out=lines(render(cmd))
    const edge=visibleWidth(out[0])+3
    assert.deepEqual(out.filter(s=>s.startsWith('├')),[out[2],out[2],out[2]])
    assert.deepEqual(out.map((s,i)=>s.startsWith('├')?i:-1).filter(i=>i>=0),[2,6,10])
    assert.equal(out.filter(s=>s.includes('→')).length,2)
    assert.match(out.find(s=>s.includes('x = 15')),/^│ +x = 15 +│$/)
    for (const [name,address,value] of [[p,'0x1000',a],[q,'0x2000',b]]) {
      const i=out.findIndex(s=>s.includes(`${name} = ${address}`))
      assert.match(out[i],/│──→│/)
      assert.equal(out[i].split('→│')[1].slice(0,-1).trim(),value)
      for (const [line,corner] of [[out[i-1],'┌'],[out[i],'→'],[out[i+1],'└']]) {
        assert.equal(visibleWidth(line.split(corner)[0]),edge-(corner==='→'?1:0))
        assert.equal(visibleWidth(line),visibleWidth(out[i]))
      }
    }
  }
  for (const suffix of ['','\np','\np bad 42','\np 0x1 42 extra','\nx 1\nx 2','\np 0xA 1\nq 0x0a 2']) {
    const cmd='native memory'+suffix
    assert.equal(render(cmd),block(cmd))
  }
}
{
  const cmd = 'native list 10 20 30'
  const out = lines(render(cmd))
  assert.equal(out[1],'head ──→│ 10 │ ●───→│ 20 │ ●───→│ 30 │ ●───→null')
  const [top,row,bottom] = lines(render('native list 界 x'))
  assert.equal(top,'        ┌────┬───┐  ┌───┬───┐')
  assert.equal(visibleWidth(row),visibleWidth(top)+6)
  assert.equal(visibleWidth(bottom),visibleWidth(top))
  for (const bad of ['native list','native list 1\n2','native list \u200b','native list'+' x'.repeat(33)])
    assert.equal(render(bad),block(bad))
  assert.equal(render(cmd,visibleWidth(out[1])),block(cmd))
}
{
  const cmd='native grid A B C D\nA 0 [1] 0 1\nB 1 0 1 0'
  const out=lines(render(cmd))
  assert.equal(out[1],'│   │ A │  B  │ C │ D │')
  assert.equal(out[2],'├───┼───┼─────┼───┼───┤')
  assert.equal(out[3],'│ A │ 0 │ [1] │ 0 │ 1 │')
  assert.equal(out.length,7)
  assert.equal(out[4],out[2])
  const square=lines(render(gridCmd))
  assert.deepEqual([2,4,6,8].map(i=>square[i]),Array(4).fill(out[2]))
  const tall=lines(render('native grid A B'+'\nX 0 [1]'.repeat(9)))
  assert.equal(tall.length,10)
  assert(!/[│─]/.test(tall.join('')))
  assert.equal(tall[0].indexOf('B'),tall[1].indexOf('1'))
  assert(out.every(s=>visibleWidth(s)===visibleWidth(out[0])))
  for(const bad of ['native grid\nA 0','native grid A','native grid A B\nA 0','native grid A\nA 0\nB 1 0'])
    assert.equal(render(bad),block(bad))
}
{
  for(const w of [100,65,48]){
    const [ranges,arrows,top,body,base,counts]=lines(render(fieldsCmd,w))
    const starts=[...body.matchAll(/│/g)].slice(0,-1).map(m=>m.index+1)
    assert.deepEqual([...arrows.matchAll(/↓/g)].map(m=>m.index),starts)
    assert.deepEqual(['31','30–23','22–0'].map(s=>ranges.indexOf(s)),starts)
    assert.deepEqual(counts.match(/\d+/g),['1','8','23'])
    assert.equal(top.length,base.length)
    assert(top.length<w)
    if(w===100) assert.deepEqual(top.match(/─+/g).map(s=>s.length),[2,16,46])
  }
  for(const bad of [fieldsCmd+'\nextra','native fields X:0','native fields X:64 Y:1','native fields X'])
    assert.equal(render(bad),block(bad))
  assert.equal(render(fieldsCmd,30),block(fieldsCmd))
}
{
  const out=lines(render(chainsCmd))
  assert.deepEqual(out.filter(row=>row.includes('→')),[
    '│ 0 │──→│ 12 │──→│ 24 │──→null','│ 1 │──→null',
    '│ 2 │──→│ 14 │──→null','│ 3 │──→│ 15 │──→│ 27 │──→null'])
  for(const [i,row] of out.entries()) for(const m of row.matchAll(/→│/g)){
    assert.equal(out[i-1][m.index+1],'┌')
    assert.equal(out[i+1][m.index+1],'└')
  }
  for(const bad of ['native hash','native hash\n0 a\n0 b','native hash\n0\n1\n2\n3\n4'])
    assert.equal(render(bad),block(bad))
}
{
  const s = 'native stack 10 20 30', q = 'queue 10 20 30 40', cmd = s+'\n'+q
  const stack = lines(render(s)), queue = lines(render('native '+q))
  assert.deepEqual(stack.slice(1,-1),['│ 30 │ ← top','├────┤','│ 20 │','├────┤','│ 10 │ ← bottom'])
  assert.equal(queue[1],'back → │ 40 │ 30 │ 20 │ 10 │ → front')
  const wide = lines(render(cmd)), span = Math.max(...wide.map(visibleWidth))
  assert.equal(wide.length,stack.length)
  assert(wide[1].startsWith(stack[1]) && wide[1].endsWith(queue[1]))
  assert.deepEqual(lines(render(cmd,span)),[...stack,...queue])
  assert.deepEqual(lines(render(cmd,span+1)),wide)
  assert.equal(lines(render('native stack x'))[1],'│ x │ ← top/bottom')
  assert.equal(lines(render('native queue x'))[1],'back → │ x │ → front')
  for (const kind of ['stack','queue']) {
    const eight = 'native '+kind+' x'.repeat(8)
    assert.notEqual(render(eight),block(eight))
    for (const bad of ['native '+kind,eight+' x','native '+kind+' x\nstack y'])
      assert.equal(render(bad),block(bad))
  }
  for (const bad of [s+'\nqueue',s+'\nqueue'+' x'.repeat(9),cmd+'\nqueue x','native queue x\nqueue y'])
    assert.equal(render(bad),block(bad))
}

// Run the on-demand guide as examples, not just hand-maintained fixtures.
const guide=readFileSync(resolve(dir,'programming.md'),'utf8').replaceAll('\r\n','\n')
const examples=[...guide.matchAll(/```viz\n([\s\S]+?)\n```/g)]
assert(examples.length>=10)
for(const [,cmd] of examples) assert.notEqual(render(cmd),block(cmd),cmd)
const wideTree=lines(render('native bplus 界|40\n1|十 界|30 40|500'))
assert(wideTree.at(-2).includes('→'))
for(const [i,row] of wideTree.entries()) for(const m of row.matchAll(/│/g)){
  const column=visibleWidth(row.slice(0,m.index))
  assert.match(wideTree[i-1][column],/[╭╮┬┼]/)
  assert.match(wideTree[i+1][column],/[╰╯┴┼]/)
}
const context={availableWidth:100,isStreaming:false,messageType:'assistant',messageId:'restored'}
const retired=['animate native array 3 1','animate bst 6 8 3 10','frame 1 array 3 1',
               'sketch\nabc','mermaid\ngraph LR\nA-->B','plot 1 2','array a b']
for(const raw of [...retired.map(block),block(cells).slice(0,-3),block('native array x\x1b[31m')])
  assert.equal(viz(raw,context),raw)
assert.equal(viz(block(page),{...context,isStreaming:true}),block(page))
const centered=render('center '+page)
assert.equal(viz(centered,context),centered)
assert.equal(lines(centered).at(-2).search(/\S/),Math.floor((100-visibleWidth(lines(render(page)).at(-2)))/2))
const {createMermaidMarkdownTransformer}=await load.import(resolve(
  fileURLToPath(import.meta.resolve('@earendil-works/pi-coding-agent')),'..','modes/interactive/components/mermaid.js'))
const builtin=createMermaidMarkdownTransformer({getMode:()=> 'on'})
for(const body of ['flowchart LR\nA-->B','sequenceDiagram\nA->>B: Hello']){
  const fence='```mermaid\n'+body+'\n```'
  assert(viz(fence+'\n\n'+block(page),context).startsWith(fence))
  const art=builtin(fence,context)
  assert(!art.includes('```'))
  assert.equal(viz(art,context),art)
}
const loadedRasterizer=()=>Object.keys(local.cache).some(p=>p.includes('resvg-js'))
assert(!loadedRasterizer())
if(process.platform==='win32'){
  const {setCellDimensions}=await load.import(tui)
  setCellDimensions({widthPx:10,heightPx:20})
  const {registerVisuals}=await load.import(resolve(dir,'index.ts'))
  const {mkdtempSync,writeFileSync,rmSync}=await import('node:fs')
  const {tmpdir}=await import('node:os')
  const {pathToFileURL}=await import('node:url')
  const tmp=mkdtempSync(resolve(tmpdir(),'viz-'))
  const pref=pathToFileURL(resolve(tmp,'mode'))
  const cwd=process.cwd()
  const name='viz-check-1234567890123.png',link=`![[${name}|500]]`
  const {mkdirSync}=await import('node:fs')
  const published=process.argv[2] && readFileSync(process.argv[2])
  try {
    process.chdir(tmp)
    mkdirSync('viz')
    for(const mode of ['main','alt']){
      writeFileSync(pref,'on')
      const file=resolve(tui,'..',`tui-${mode}-screen.js`)
      const Screen=(await load.import(file))[mode==='main'?'TuiMainScreen':'TuiAltScreen']
      const events={},writes=[]
      const write=data=>writes.push(data)
      const term={columns:90,rows:35,write,start(){},stop(){},hideCursor(){},showCursor(){},
        setTitle(){},setProgress(){},setScrollRegion(){},clearScrollRegion(){},setMouseTracking(){}}
      const screen=new Screen(term)
      screen.queryTerminalColors=undefined
      let transform,command,widget
      registerVisuals({on:(k,f)=>events[k]=f,registerMarkdownTransformer:f=>transform=f,
        registerShortcut:()=>assert.fail('unexpected shortcut'),
        registerCommand:(k,c)=>{assert.equal(k,'pixels');command=c.handler}},pref)
      assert.deepEqual(Object.keys(events).sort(),['resources_discover','session_shutdown','session_start'])
      const paintTheme={fg:(k,s)=>`\x1b[${k==='accent'?35:k==='borderMuted'?36:37}m${s}\x1b[39m`}
      const ctx={mode:'tui',ui:{theme:paintTheme,notify(){},onTerminalInput:()=>assert.fail('input capture'),
        setWidget:(_,f)=>{if(f){assert(!widget);widget=f(screen,paintTheme);assert.deepEqual(widget.render(90),[])}}}}
      events.session_start({reason:'resume'},ctx)
      const md=new Markdown(block(page),0,0,theme,undefined,{
        transform:(s,w)=>transform(s,{...context,availableWidth:w})})
      screen.addChild(md)
      let input='',extra=0
      screen.addChild({render:()=>[...Array(extra).fill('scroll'),input],invalidate(){}})
      const take=()=>writes.splice(0).join('').match(/\x1bP0;1;0q.*?\x1b\\/g)??[]
      screen.start();screen.renderNow()
      const diagram=()=>md.render(term.columns).map(row=>row.replace(/\x1b_.*?\x1b\\|\x1b\[[\d;]*m|\u200b/g,'').replaceAll('\u00a0',' ').trimEnd())
      assert.equal(take().length,0)
      await command('off',ctx)
      assert.equal(transform(link,context),link)
      for(const cmd of [cells,page,...staticCases,fieldsCmd,pairCmd]){
        md.setText(block(cmd));screen.renderNow();assert.equal(take().length,0)
        assert.deepEqual(diagram().filter(Boolean),lines(render(cmd,term.columns)))
        const color=[recordCmd,gridCmd].includes(cmd) ? 36 : 35
        assert(md.render(term.columns).join('').includes(`\x1b[${color}m`))
      }
      for(const w of [40,65]){
        term.columns=w;screen.renderNow();assert.equal(take().length,0)
        assert.deepEqual(diagram().filter(Boolean),lines(render(pairCmd,w)))
      }
      md.setText(block(cells))
      for(const w of [31,32,17,65]){
        term.columns=w;screen.renderNow();take()
        assert.deepEqual(diagram().filter(Boolean),lines(render(cells,w)))
      }
      for(const old of retired) assert.equal(transform(block(old),context),block(old))
      if(mode==='main') assert(!loadedRasterizer())
      await command('on',ctx)
      const png=published??new (local('@resvg/resvg-js').Resvg)(
        '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="160"><circle cx="80" cy="80" r="70" fill="blue"/></svg>').render().asPng()
      const pngPath=resolve('viz',name)
      rmSync(pngPath,{force:true})
      assert.equal(transform(link,context),link)
      const huge=Buffer.from(png);huge.writeUInt32BE(8193,16)
      for(const bad of [Buffer.from('invalid'),huge,Buffer.alloc(4_000_001)]){
        writeFileSync(pngPath,bad);assert.equal(transform(link,context),link)
      }
      writeFileSync(pngPath,png)
      for(const raw of [link.replace('viz-','viz-../'),link.replace('.png','.svg'),'text '+link])
        assert.equal(transform(raw,context),raw)
      assert.equal(transform(link,{...context,isStreaming:true}),link)
      const mixed='Before\n\n'+block(recordCmd)+'\n\n'+link+'\n\nAfter'
      md.setText(mixed);screen.renderNow()
      const first=take();assert(first.length>0,mode+' missing pixels')
      assert.match(diagram().join('\n'),/Before[\s\S]*Mark[\s\S]*After/)
      input='typing';screen.renderNow();assert.equal(take().length,0)
      term.columns=35;screen.renderNow();assert(take().length>0)
      extra=45;screen.renderNow();take()
      input='editing';screen.renderNow();assert.equal(take().length,0)
      extra=0;term.columns=65;screen.invalidate();screen.renderNow();assert.deepEqual(take(),first)
      // Evict the first marker set, then verify the same link is recreated.
      const cached=transform(link,context)
      assert.notEqual(cached,link)
      assert.equal(transform(link,context),cached)
      for(let w=14;w<115;w++) if(w!==100) transform(link,{...context,availableWidth:w})
      const restored=transform(link,context)
      assert.notEqual(restored,cached)
      assert.notEqual(restored,link)
      await command('off',ctx);screen.renderNow();assert.equal(take().length,0)
      assert.equal(transform(link,context),link)
      events.session_shutdown({reason:'quit'});assert.equal(term.write,write)
      screen.stop();console.log(mode+' screen static checks passed')
    }
  } finally {process.chdir(cwd);rmSync(tmp,{recursive:true,force:true})}
}
console.log('All terminal visual checks passed')
