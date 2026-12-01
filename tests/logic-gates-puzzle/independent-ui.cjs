const assert=require('node:assert/strict');
const fixture=require('./portable-browser.cjs');
const path=require('node:path');
const root=process.argv[2]||path.resolve(__dirname,'../../dist/logic-gates-puzzle');
const levels=[
 {answers:['AND'],wrong:['OR'],truth:[0,0,0,1]},
 {answers:['AND','NOT','AND'],wrong:['OR','NOT','AND'],truth:[0,0,1,0]},
 {answers:['OR','AND','NOT','AND'],wrong:['AND','AND','NOT','AND'],truth:[0,1,1,0]},
];
fixture(root,async(page,{width})=>{
 const press=(key)=>page.keyboard.press(key);
 async function tabTo(locator) {
  let reached=false;
  for(let n=0;n<32;n++){
   if(await locator.evaluate(el=>el===document.activeElement)){reached=true;break;}
   await press('Tab');
  }
  assert.ok(reached,'did not reach '+await locator.evaluate(el=>el.outerHTML.slice(0,100)));
 }
 const Check=page.locator('#check'), reset=page.locator('#reset');
 const sets=page.locator('#slots select');
 const feedback=page.getByRole('status');
 const phase=()=>page.locator('#phase').innerText();
 const rows=page.locator('#rows tr');
 const pick=page.getByRole('navigation',{name:'問題を選ぶ'}).getByRole('button');
 assert.equal(await pick.count(),3);
 assert.equal(await page.locator('html').getAttribute('lang'),'ja');
 const styleViolations=[];page.on('console',msg=>{if(msg.type()==='error')styleViolations.push(msg.text());});
 assert.equal(await feedback.getAttribute('aria-live'),'polite');
 const box=async(locator)=>{const {width:w,height:h}=await locator.boundingBox();return [Math.round(w),Math.round(h)];};
 async function controls(values) {
  assert.equal(await sets.count(),values.length);
  for(const [index,target] of values.entries()){
   const s=sets.nth(index);
   await tabTo(s);
   const values=await s.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value));
   const focus=await s.evaluate(e=>e.labels?.[0]?.textContent?.trim());
   assert.ok(focus&&focus.includes('G'+(index+1)));
   assert.ok(values.includes(target),values.join(','));
   await press('Home');
   for(let i=0;i<values.indexOf(target);i++)await press('ArrowDown');
   assert.equal(await s.inputValue(),target,'keyboard select value');
  }
 }
 const receipts=[];
 for(const [i,l] of levels.entries()){
  if(i){await tabTo(pick.nth(i));await press('Enter');}
  assert.equal(await rows.count(),4);
  const initial=await rows.evaluateAll(tr=>tr.map(e=>Array.from(e.cells).map(td=>td.innerText)));
  const sorted=['00','01','10','11'];
  assert.deepEqual(initial.map(row=>row.slice(0,2).join('')),sorted);
  assert.deepEqual(initial.map(row=>Number(row[2])),l.truth);
  const anchors=[await box(Check),await box(reset),await box(page.getByRole('table'))];
  assert.ok(anchors[0][1]>=44 && anchors[1][1]>=44,JSON.stringify(anchors));
  assert.ok(await sets.first().boundingBox().then(x=>x.height>=44));
  await tabTo(Check); await press('Enter');
  assert.match(await feedback.innerText(),/未選択|選んで|設定して/);
  await controls(l.wrong); await tabTo(Check);await press('Enter');
  assert.equal(await feedback.getAttribute('data-phase'),'incorrect');
  const failures=await rows.evaluateAll(tr=>tr.map(e=>e.cells[4].innerText).filter(v=>v==='不一致').length);
  assert.ok(failures>0,await rows.last().innerText());
  assert.deepEqual([await box(Check),await box(reset),await box(page.getByRole('table'))],anchors);
  await tabTo(reset);await press('Enter');
  assert.ok(await sets.evaluateAll(ns=>ns.every(n=>n.value==='')));
  await controls(l.answers);await tabTo(Check);await press('Enter');
  assert.equal(await feedback.getAttribute('data-phase'),'solved');
  assert.match(await phase(),/クリア|正解/);
  const matches=await rows.evaluateAll(tr=>tr.map(e=>e.cells[4].innerText));
  assert.deepEqual(matches,['一致','一致','一致','一致']);
  const finalBits=await rows.evaluateAll(tr=>tr.map(e=>Number(e.cells[3].innerText)));
  assert.deepEqual(finalBits,l.truth);
  assert.deepEqual([await box(Check),await box(reset),await box(page.getByRole('table'))],anchors);
  receipts.push({level:i+1,wrongRows:failures,matchCount:4,stable:true,keyboard:true});
 }
 const help=page.locator('summary');
 await tabTo(help);await press('Enter');
 assert.equal(await page.locator('details').getAttribute('open'),'');
 assert.match(await page.locator('details').innerText(),/NOT.+入力線は1本/s);
 assert.deepEqual(styleViolations,[],JSON.stringify(styleViolations));
 return {keyboard:'Tab/Home/ArrowDown/Enter',levels:receipts};
}).catch(e=>{console.error(e.stack);process.exitCode=1;});
