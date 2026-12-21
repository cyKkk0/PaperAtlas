const state={mode:'bar'};
const fields='data ylabel xlabel legend caption split mean event low high step precision type style grid marker weight'.split(' ');
const scheme=(name,str)=>({name,kind:'palette',colors:str.split(' ').map(c=>'#'+c)});
const palettes=[
 scheme('海岸 · Coast','4893ab fac472 da5946 569777 8874b3'),
 scheme('松林 · Grove','20594e 63a398 e7b964 c4644d 435875'),
 scheme('暮色 · Dusk','544d86 978acf e59899 f1bf84 628793'),
 scheme('陶土 · Clay','ac513f e0885f e2bc85 849073 40564f'),
 scheme('湖蓝 · Lake','173f64 3276a8 58a6bf 80c4bf b7d8cb'),
 scheme('印刷 · Ink','222222 565656 868686 b2b2b2 dadada')
];
const defaults={style:'classic',grid:'both',marker:'on',weight:'5',legend:'outside',caption:'',xlabel:'',split:'',mean:'Mean',event:'Start'};
function chart(name,type,p,options){
 return {kind:'chart',name,colors:palettes[p].colors,options:{...defaults,type,...options}};
}
const templates=[
 chart('归一化码率对比','bar',0,examples.bar),
 chart('上线前后观看时长','line',0,examples.line),
 chart('带宽与画质','line',1,{data:'Mbps,Base,Ours,Oracle\n1,31,37,42\n2,47,59,65\n3,58,73,79\n4,68,81,86\n5,74,85,89\n6,78,87,91',xlabel:'Bandwidth (Mbps)',ylabel:'Quality',style:'fine',grid:'y'}),
 chart('不同设备的首帧延迟','bar',2,{data:'Device,A,B,C,D\nLow,540,412,360,300\nMid,410,335,285,250\nHigh,310,240,203,180',ylabel:'Startup (ms)',grid:'y',style:'light'}),
 chart('码率切换轨迹','step',3,{data:'Time,Base,Ours\n0,1,1\n1,2,3\n2,2,4\n3,1,3\n4,3,4\n5,2,4\n6,3,5\n7,4,5',xlabel:'Time (s)',ylabel:'Bitrate (Mbps)',style:'fine',marker:'off'}),
 chart('模块消融实验','bar',4,{data:'Metric,Base,+A,+B,Full\nAP50,58,68,72,81\nAP70,40,48,57,65\nF1,50,61,65,72',ylabel:'Score (%)',grid:'none',style:'fine'})
];
let items=[],tab='all',draft,activeName='';
const strip=colors=>'<div class="strip">'+colors.map(c=>'<i style="background:'+c+'"></i>').join('')+'</div>';
const valid=c=>/^#[a-f0-9]{6}$/i.test(c);
function readColors(text){
 const colors=text.trim().split(/[\s,，]+/).map(c=>c.startsWith('#')?c:'#'+c);
 check(colors.length<=16&&colors.every(valid),'请输入 1–16 个六位 HEX 色号。');
 return colors;
}
const types={bar:'分组柱状图',line:'折线图',step:'阶梯图'};
const kinds={all:'全部',template:'样式',palette:'色卡',chart:'作品',dataset:'数据集'};
const styles=()=>items.filter(v=>['template','chart'].includes(v.kind));
const schemes=()=>items.filter(v=>v.kind==='palette');
const venueKey=v=>(v.venue||'').trim().toLowerCase();
function syncFilters(){
 const venues=new Map(styles().filter(venueKey).map(i=>[venueKey(i),i.venue]));
 $('filterVenue').replaceChildren(new Option('全部发表刊物',''),new Option('未标注刊物','-'));
 for(const [value,name] of venues)$('filterVenue').add(new Option(name,value));
}
function gallery(){
 $('tabs').replaceChildren();
 for(const [key,label] of Object.entries(kinds)){
  const b=document.createElement('button');
  b.textContent=label+' '+items.filter(i=>key==='all'||i.kind===key).length;
  b.className=tab===key?'active':'';
  b.onclick=()=>{tab=key;gallery()};$('tabs').append(b);
 }
 const filtering=['template','chart','all'].includes(tab);
 $('filterType').hidden=$('filterVenue').hidden=!filtering;
 $('cards').replaceChildren();
 const query=$('query').value.toLowerCase().trim();
 for(const item of items){
  const {name,kind,colors,options,source,paper,venue}=item;
  if(tab!=='all'&&kind!==tab)continue;
  const type=options?.type;
  if(filtering&&$('filterType').value&&type!==$('filterType').value)continue;
  if(filtering&&$('filterVenue').value&&(!type||(venueKey(item)||'-')!==$('filterVenue').value))continue;
  const detail=[types[type],venue,paper,source].filter(Boolean).join(' · ');
  if(![name,detail,...colors].join(' ').toLowerCase().includes(query))continue;
  const card=document.createElement('article');card.tabIndex=0;
  let art=strip(colors);
  if(options){
   try{art=draw({...defaults,type:'line',...options,colors},type==='bar')[0]}catch(e){art=esc(e.message)}
  }
  card.innerHTML='<div class="frame">'+art+'</div><div class="desc"><div class="row"><small>'+kinds[kind]+'　/　'+(item.builtin?'馆藏':'我的')+'</small>'+strip(colors)+'</div><h3>'+esc(name)+' ↗</h3><p>'+esc(detail||colors.join(' '))+'</p></div>';
  card.onclick=()=>{
   if(kind==='dataset'){applyData(options);show('play')}
   else if(options)loadChart(item);
   else inspect(item);
  };
  card.onkeydown=e=>{if(e.key==='Enter')card.click()};
  $('cards').append(card);
 }
 if(!$('cards').children.length)$('cards').textContent='没有匹配的藏品，试试其他筛选条件。';
}
function show(page){
 for(const [button,view] of Object.entries({home:'gallery',play:'lab',studio:'work'})){
  $(view).hidden=page!==button;$(button).classList.toggle('active',page===button);
 }
 if(page==='home')gallery();
 if(page==='play')refreshLab();
 window.scrollTo(0,0);
}
function fillPalettes(){
 $('pal').replaceChildren(new Option('自定义配色',''));
 items.forEach((v,i)=>{if(v.kind==='palette')$('pal').add(new Option(v.name,i))});
}
function setColors(colors){
 $('hex').value=colors.join(' ');
 const idx=items.findIndex(v=>v.kind==='palette'&&v.colors.join(' ')===colors.join(' '));
 $('pal').value=idx<0?'':String(idx);
 $('swatches').replaceChildren();
 colors.forEach((c,i)=>{
  const el=document.createElement('input');el.type='color';el.value=c;el.title='颜色 '+(i+1);
  el.oninput=()=>{colors[i]=el.value;$('hex').value=colors.join(' ');$('pal').value='';render()};
  $('swatches').append(el);
 });
 render();
}
let current=null, saving=false;
function paperFields(){
 return {paper:$('paper').value.trim(),venue:$('venue').value.trim()};
}
function changed(){
 const fields=paperFields();
 return current&&Object.keys(fields).some(k=>fields[k]!== (current[k]||''));
}
function metaStatus(message){
 $('editing').textContent=activeName;
 $('saveMeta').hidden=!current;
 $('saveMeta').disabled=saving||!changed();
 $('metaStatus').textContent=message||(!current?'新导入的图表需先收藏样式或保存作品':changed()?'切换页面时自动保存':'论文信息已同步');
}
async function saveMetadata(){
 if(saving)return false;
 if(!changed())return true;
 const target=current;
 saving=true;
 for(const id of ['paper','venue','add','reset','save','saveTemplate','keep'])$(id).disabled=true;
 metaStatus('正在保存…');
 let message;
 try{
  const response=await fetch('/metadata',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({id:target.id,...paperFields()})});
  check(response.ok,'保存失败，请检查本地服务是否已更新，字段限 1000 字。');
  const fields=await response.json();
  Object.assign(target,fields);
  $('paper').value=fields.paper;$('venue').value=fields.venue;
  syncFilters();$('query').value='';
  if(tab!=='all')tab=target.kind;
  if($('filterType').value!==target.options.type)$('filterType').value='';
  message='已保存到展览馆';
  return true;
 }catch(e){
  message='未保存，请重试。'+e.message;
  return false;
 }finally{
  saving=false;
  for(const id of ['paper','venue','add','reset','keep'])$(id).disabled=false;
  render();metaStatus(message);
 }
}
$('saveMeta').onclick=saveMetadata;
function loadChart(item){
 current=item.id?items.find(v=>v.id===item.id):null;
 activeName=item.name;
 $('paper').value=(current||item).paper||'';$('venue').value=(current||item).venue||'';
 metaStatus();
 for(const k of fields)$(k).value=item.options[k]??'';
 setColors([...item.colors]);show('studio');
}
function render(){
 const o=Object.fromEntries(fields.map(k=>[k,$(k).value]));
 const bar=o.type==='bar';
 state.mode=o.type;
 $('thickness').textContent=bar?'柱组宽度':'线条粗细';
 $('mk').hidden=bar;
 $('help').textContent='粘贴含表头的 Excel 数据。首列为等距标签，其余列各为一个系列。单系列折线可分段统计。';
 try{
  $('segment').hidden=bar||parse(o.data)[0]?.length!==2;
  const colors=readColors($('hex').value);
  const [svg,note]=draw({...o,colors},bar);
  draft={paper:$('paper').value,venue:$('venue').value,name:activeName,kind:'chart',options:o,colors};
  $('preview').innerHTML=svg;$('status').textContent=note;
 }catch(e){draft=null;$('preview').innerHTML='';$('status').textContent=e.message}
 $('status').className=draft?'':'bad';
 for(const k of ['png','svg','print','save','saveTemplate'])$(k).disabled=!draft;
}
function modal(title,body){
 $('title').textContent=title;$('body').innerHTML=body;
 if(!$('modal').open)$('modal').showModal();
}
function prepare(v){
 if(v.kind==='dataset')return {...v,colors:palettes[0].colors};
 if(v.kind!=='template')return v;
 const o=v.options;
 const sample=o.segmented?examples.line:templates[2].options;
 return {...v,colors:v.colors||palettes[0].colors,options:{...defaults,data:sample.data,ylabel:'Value',xlabel:'',split:o.segmented?'5':'',...o}};
}
async function store(item){
 const res=await fetch('/items',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(item)});
 check(res.ok,'保存失败，请检查文件大小、名称和色号。');
 const stored=prepare(await res.json());
 items.unshift(stored);fillPalettes();syncFilters();
 if(['chart','template'].includes(stored.kind)){
  current=stored;activeName=stored.name;metaStatus();
 }
 $('modal').close();$('query').value='';$('filterType').value='';tab=item.kind;show('home');
}
function saveAs(kind,colors){
 const chart=['template','chart'].includes(kind);
 const data=kind==='dataset';
 const item=chart?{...draft,kind,options:{...draft.options,segmented:Boolean(draft.options.split)&&draft.options.type!=='bar'&&parse(draft.options.data)[0].length===2}}:data?{kind,options:sharedData()}:{kind,colors};
 modal('收藏'+kinds[kind],'<label>名称<input id="name"></label><label>备注或链接<input id="source"></label>'+
 (kind==='template'?'<p>仅保存样式和论文信息，预览用模拟数据。配色可单独收藏。</p>':data?'':strip(colors))+'<button id="confirm" class="primary">保存到仓库</button>');
 $('name').value=chart?activeName+(kind==='template'?' · 样式':' · 副本'):'新'+kinds[kind];
 $('name').select();
 $('confirm').onclick=async()=>{
  $('confirm').disabled=true;
  try{await store({...item,name:$('name').value.trim(),source:$('source').value.trim()})}
  catch(e){$('confirm').disabled=false;alert(e.message)}
 };
}
function inspect(item){
 const colors=[...item.colors];
 modal(item.name,'<p>'+esc(item.source||'')+'</p>'+strip(colors)+'<div id="picks"></div><button id="use" class="primary">套用到工作台</button><button id="try">试图区对比</button><button id="collect">另存色卡</button>');
 for(const c of colors){
  const b=document.createElement('button');b.textContent=c;
  b.onclick=()=>navigator.clipboard.writeText(c).then(()=>b.textContent='已复制');$('picks').append(b);
 }
 $('use').onclick=()=>{setColors(colors);$('modal').close();show('studio')};
 $('try').onclick=()=>{mode='styles';$('order').value=colors.join(' ');$('modal').close();show('play')};
 $('collect').onclick=()=>saveAs('palette',colors);
}
function importAI(){
 modal('AI 导入图表',`<p class="notice">仅在点击解析后把原图发送至下方 API。请确认服务商的数据留存规则。Paper Atlas 不保存原图和密钥，结果使用模拟数据，进入工作台后可修改。</p>
 <label>图表截图<input id="upload" type="file" accept="image/png,image/jpeg,image/webp"></label>
 <label>API Base URL<input id="base" placeholder="https://api.example.com/v1" autocomplete="off"></label>
 <div class="grid"><label>视觉模型<input id="model" placeholder="模型 ID"></label><label>API Key<input type="password" autocomplete="off" id="key"></label></div>
 <p>支持 OpenAI 兼容的 Chat Completions 接口。论文与刊物仅在图中明确标出时自动填写。</p>
 <button id="analyze" class="primary">发送并解析</button><p role="status" id="feedback"></p>`);
 const controller=new AbortController();
 const dialog=$('modal');
 dialog.addEventListener('close',()=>{controller.abort();$('body').replaceChildren()},{once:true});
 $('analyze').onclick=async()=>{
  const btn=$('analyze'),msg=$('feedback');
  try{
   const file=$('upload').files[0];
   check(file&&file.size<=10000000,'请选择 10 MB 以内的图表图片。');
   const params={base:$('base').value.trim(),model:$('model').value.trim(),key:$('key').value};
   check(params.base&&params.model,'请填写 API 地址和视觉模型。');
   btn.disabled=true;msg.textContent='正在解析，请稍候…';
   const image=await new Promise((resolve,reject)=>{
    const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('无法读取图片'));r.readAsDataURL(file);
   });
   const res=await fetch('/analyze',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({...params,image})});
   check(res.ok,'解析失败，请检查 API 配置。');
   const item=await res.json();check(!item.error,item.error);
   if(controller.signal.aborted)return;
   dialog.close();loadChart(prepare(item));$('status').textContent='AI 重绘 · 使用模拟数据，请核对样式和论文信息，再分别收藏样式与色卡。';
  }catch(e){msg.textContent=e.message;btn.disabled=false}
 };
}
let mode='styles',selected=templates[0],pairs=[];
const sharedData=()=>({data:$('shared').value,xlabel:$('labX').value,ylabel:$('labY').value});
function applyData(o){
 $('shared').value=o.data;$('labX').value=o.xlabel||'';$('labY').value=o.ylabel||'';$('boundary').value=o.split||'';
}
function refreshLab(){
 $('template').replaceChildren(...styles().map((v,i)=>new Option(v.name,i,false,v===selected)));
 $('chips').replaceChildren();
 for(const p of schemes()){
  const b=document.createElement('button');b.textContent=p.name;b.innerHTML+=strip(p.colors);
  b.onclick=()=>{$('order').value=p.colors.join(' ');compare()};
  $('chips').append(b);
 }
 compare();
}
function combination(item,colors){
 const {type,style,weight,grid,marker,legend,split,segmented}=item.options;
 const options={...defaults,type,style,weight,grid,marker,legend,...sharedData()};
 if((segmented||split)&&type!=='bar'&&parse(options.data)[0]?.length===2)options.split=$('boundary').value;
 return {...item,options,colors};
}
function compare(){
 document.querySelectorAll('#modes button').forEach(b=>b.classList.toggle('active',mode===b.dataset.mode));
 $('pickStyle').hidden=mode==='styles';$('pickColor').hidden=mode==='colors';$('pair').hidden=mode!=='free';
 $('results').replaceChildren();$('count').textContent='';
 const status=$('labStatus');status.className='bad';$('saveData').disabled=true;
 try{
  const o=sharedData();
  draw({...defaults,...o,type:'line',colors:palettes[0].colors},false);
  $('saveData').disabled=false;
  const colors=mode==='colors'?[]:readColors($('order').value);
  const matches=p=>p.colors.join(' ').toLowerCase()===colors.join(' ').toLowerCase();
  [...$('chips').children].forEach((b,i)=>b.classList.toggle('active',matches(schemes()[i])));
  const name=schemes().find(matches)?.name||'自定义';
  const list=mode==='styles'?styles().map(item=>({item,colors,name})):
   mode==='colors'?schemes().map(p=>({item:selected,colors:p.colors,name:p.name})):pairs;
  status.className='';status.textContent='纵轴自动缩放。分段模板仅在单系列且填写分界时显示均值。';
  $('count').textContent=list.length?list.length+' 个组合 · 点击图表进入工作台微调或导出':'选择样式和色卡，点击「加入对比」保留多个组合。';
  list.forEach(({item,colors,name},i)=>{
   const chart=combination(item,colors);
   const card=document.createElement('article');
   try{
    const [svg,note]=draw({...chart.options,colors},chart.options.type==='bar');
    card.innerHTML='<div class="frame" tabindex="0" role="button">'+svg+'</div><div class="desc"><small>'+esc(name)+'</small><h3>'+esc(item.name)+'</h3><p>'+esc(note)+'</p></div>';
    const frame=card.firstElementChild;
    frame.style.cursor='pointer';frame.onclick=()=>loadChart(chart);
    frame.onkeydown=e=>{if(e.key==='Enter')frame.click()};
    const zoom=document.createElement('button');zoom.textContent='放大预览';
    zoom.onclick=()=>{modal(item.name+' · '+name,svg+'<button id="labPrint">打印 / PDF</button>');$('labPrint').onclick=()=>window.print()};card.lastElementChild.append(zoom);
    const saveSVG=document.createElement('button');saveSVG.textContent='SVG';
    saveSVG.onclick=()=>download(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}),item.name+'-'+name+'.svg');
    const savePNG=document.createElement('button');savePNG.textContent='PNG';
    savePNG.onclick=()=>exportPNG(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}),item.name+'-'+name);
    card.lastElementChild.append(saveSVG,savePNG);
    const pin=document.createElement('button');pin.textContent=mode==='free'?'移除':'加入自由对比';
    pin.onclick=()=>{if(mode==='free')pairs.splice(i,1);else{pairs.push({item,colors,name});pin.textContent='已加入';pin.disabled=true}if(mode==='free')compare()};
    card.lastElementChild.append(pin);
   }catch(e){
    card.innerHTML='<div class="desc bad">'+esc(item.name+' · '+e.message)+'</div>';
    if(mode==='free'){const remove=document.createElement('button');remove.textContent='移除';remove.onclick=()=>{pairs.splice(i,1);compare()};card.append(remove)}
   }
   $('results').append(card);
  });
 }catch(e){status.textContent=e.message}
}
$('pair').onclick=()=>{
 try{const colors=readColors($('order').value);pairs.push({item:selected,colors,name:schemes().find(p=>p.colors.join(' ')===colors.join(' '))?.name||'自定义'});compare()}
 catch(e){alert(e.message)}
};
$('template').onchange=e=>{selected=styles()[e.target.value];compare()};
$('modes').onclick=e=>{if(e.target.dataset.mode){mode=e.target.dataset.mode;compare()}};
$('fromWork').onclick=()=>{if(draft){applyData(draft.options);compare()}else alert('请先修正工作台数据。')};
$('importData').onchange=async e=>{const file=e.target.files[0];if(file){$('shared').value=await file.text();e.target.value='';compare()}};
$('transpose').onclick=()=>{
 try{
  const rows=parse($('shared').value);
  check(rows.length&&rows.every(r=>r.length===rows[0].length),'请先检查数据列数。');
  $('shared').value=rows[0].map((_,i)=>rows.map(r=>'"'+r[i].replaceAll('"','""')+'"').join(',')).join('\n');
  compare();
 }catch(e){alert(e.message)}
};
for(const id of ['reverse','shuffle'])$(id).onclick=()=>{
 try{
  const c=readColors($('order').value);
  if(id==='reverse')c.reverse();
  else for(let i=c.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[c[i],c[j]]=[c[j],c[i]]}
  $('order').value=c.join(' ');compare();
 }catch(e){alert(e.message)}
};
let timer;
for(const id of ['shared','labX','labY','order','boundary'])$(id).oninput=()=>{clearTimeout(timer);timer=setTimeout(compare,150)};
$('saveData').onclick=()=>saveAs('dataset');
$('saveTemplate').onclick=()=>saveAs('template');
for(const id of ['home','studio','play'])$(id).onclick=async()=>{
 if(id!=='studio'&&!$('work').hidden&&!(await saveMetadata()))return;
 show(id);
};
$('add').onclick=importAI;$('query').oninput=gallery;
for(const [k,v] of Object.entries(types))$('filterType').add(new Option(v,k));
$('filterType').onchange=$('filterVenue').onchange=gallery;
$('save').onclick=()=>saveAs('chart',draft.colors);
$('keep').onclick=()=>{try{saveAs('palette',readColors($('hex').value))}catch(e){alert(e.message)}};
$('pal').onchange=e=>{if(e.target.value)setColors([...items[e.target.value].colors])};
$('hex').oninput=()=>{try{setColorsWithoutTyping()}catch{render()}};
function setColorsWithoutTyping(){
 const el=$('hex'),value=el.value,pos=el.selectionStart;
 setColors(readColors(value));el.value=value;el.setSelectionRange(pos,pos);
}
for(const k of fields)$(k).oninput=render;
for(const k of ['paper','venue'])$(k).oninput=()=>{metaStatus();render()};
$('reset').onclick=()=>{if(confirm('恢复当前类型的示例数据与样式？'))loadChart(items.find(v=>v.builtin&&v.options?.type===state.mode))};
$('art').innerHTML=[26,38,52,44,68,86,63,51,65,83,98,77,56,39,50,32].map((h,i)=>'<i style="height:'+h+'%;background:'+palettes[1].colors[Math.floor(i/4)]+'"></i>').join('');
async function init(){
 const saved=await (await fetch('/items')).json();
 const keys=['bitrate','watch','quality','latency','switch','ablation'];
 templates.forEach((v,i)=>{
  v.kind='template';v.id='builtin-'+keys[i];
  const record=saved.find(r=>r.kind==='metadata'&&r.id===v.id);
  if(record){v.paper=record.paper;v.venue=record.venue}
 });
 items=[...saved.filter(v=>v.kind!=='metadata').map(prepare),...[...templates,...palettes].map(v=>({...v,builtin:true}))];
 selected=styles()[0];
 applyData({data:templates[2].options.data});$('order').value=palettes[0].colors.join(' ');
 fillPalettes();syncFilters();loadChart(items.find(v=>v.id===templates[0].id));show('home');
}
init().catch(e=>{$('cards').textContent='加载失败 · '+e.message;console.error(e)});
