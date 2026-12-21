const $=id=>document.getElementById(id);
const examples={
bar:{data:'Day,Alg_1,Alg_2,Alg_3\nDay1,0.9956,0.9982,1\nDay2,0.9952,0.9984,1\nDay3,0.9952,0.9983,1\nDay4,0.9957,0.9979,1\nDay5,0.9954,0.9983,1',ylabel:'Norm. Bitrate',xlabel:'',legend:'top',caption:''},
line:{data:'Day,Relative Improve\n1,-0.048\n2,0.050\n3,-0.031\n4,0.094\n5,0.060\n6,0.277\n7,0.206\n8,0.122\n9,0.080\n10,0.172',ylabel:'Relative Improve (%)',xlabel:'Day',legend:'right',caption:'(a) Overall Watch time',split:'5',mean:'Mean',event:'LingXi Starts'}};
function check(ok,msg){if(!ok)throw Error(msg)}
function parse(s){
 s=s.replace(/^\uFEFF/,'').trimEnd().replace(/\r\n?/g,'\n');
 const delim=s.split('\n')[0].includes('\t')?'\t':',';
 let out=[],row=[],v='',quoted=false;
 for(let i=0;i<=s.length;i++){
  const c=s[i]??'\n';
  if(c==='"'){if(quoted&&s[i+1]==='"'){v+='"';i++}else quoted=!quoted}
  else if(!quoted&&(c===delim||c==='\n')){
   row.push(v.trim());v='';
   if(c==='\n'){if(row.length>1||row[0])out.push(row);row=[]}
  }else v+=c;
 }
 check(!quoted,'请检查引号是否成对。');return out;
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const original=['#4893ab','#fac472','#da5946','#569777','#8874b3','#bc7993','#927450','#5272ab'];
const measure=document.createElement('canvas').getContext('2d');
function width(s,f){measure.font=f+'px Arial, sans-serif';return measure.measureText(s).width}
function draw(o,bar){
 const colors=o.colors;
 const ink=o.style==='classic'?6:o.style==='light'?0:2;
 const [head,...rows]=parse(o.data);
 check(rows.length&&head.length>=2,'请填写表头和至少一行数据。');

 const names=head.slice(1),n=rows.length,m=names.length;
 check(names.every(Boolean),'请填写每个系列的名称。');
 const values=rows.map((r,i)=>{
 check(r.length===m+1&&r[0],'第 '+(i+2)+' 行的列数或横轴标签有误。');
 return r.slice(1).map((x,j)=>{check(x!==''&&Number.isFinite(+x),'第 '+(i+2)+' 行的 '+names[j]+' 需要填写数字。');return +x})});
 const split=bar||m>1?0:+o.split;
 check(bar||m>1||!o.split||(Number.isInteger(split)&&split>0&&split<n),'前段最后一行序号应在 1 到 '+(n-1)+' 之间，留空可取消分段。');
 const a=Math.min(...values.flat()),b=Math.max(...values.flat()),span=b-a||Math.abs(a)*.1||1;
 const base=bar?Math.min(0,a):a-span*.05;
 const near=bar&&a>0&&span/a<.02;
 const rough=(bar?(near?4*span:Math.max(0,b)-base||1):span*1.05)/(bar?4:3.5);
 const scale=10**Math.floor(Math.log10(rough));
 const nice=[1,2,2.5,5,10].find(v=>v*scale>=rough*.93)*scale;
 const step=o.step?+o.step:nice;
 const lo=o.low?+o.low:bar?(near?b-4*step:Math.floor(base/step)*step):base;
 const hi=o.high?+o.high:bar?Math.ceil(Math.max(0,b)/step+0.15)*step:b+span*.05;
 check([lo,hi,step].every(Number.isFinite)&&step>0&&hi>lo,'请检查纵轴范围和刻度间隔。');
 check(lo<=a&&hi>=b,'纵轴范围未覆盖全部数据，请调整或清空上下限。');
 const digits=o.precision?+o.precision:Math.max(0,-Math.floor(Math.log10(step)))+(Math.abs(step/10**Math.floor(Math.log10(step))-2.5)<1e-6?1:0);
 check(Number.isInteger(digits)&&digits>=0&&digits<=12,'小数位数应为 0 到 12 的整数。');
 const first=Math.ceil(lo/step-1e-8),last=Math.floor(hi/step+1e-8);
 check(last-first>=1&&last-first<=30&&Number.isSafeInteger(first)&&Number.isSafeInteger(last),'请调整间隔，使纵轴有 2 至 31 个刻度。');
 const ticks=Array.from({length:last-first+1},(_,i)=>(first+i)*step);
 const fmt=x=>x.toFixed(digits);
 check(new Set(ticks.map(fmt)).size===ticks.length,'请增加小数位数或留空自动设置。');
 const f=bar?38:30,W=bar?1238:930,L=Math.max(bar?215:167,Math.max(...ticks.map(v=>width(fmt(v),f)))+90),R=W-(bar?76:35);
 check(R-L>W*.43,'纵轴刻度过长，请换算单位或减少小数位。');
 const labels=split?[names[0],o.mean,o.event]:names;
 const horizontal=(o.legend==='right'&&labels.length>6)||o.legend==='top'||o.legend==='outside';
 let lf=bar?38:27;
 const item=w=>width(w,lf)+(bar?160:100);
 const total=()=>labels.reduce((s,v)=>s+item(v),0);
 while(lf>16&&(horizontal?total():Math.max(...labels.map(item)))>R-L)lf--;
 const groups=[[]];let used=0;
 labels.forEach((v,i)=>{if(used&&used+item(v)>R-L){groups.push([]);used=0}groups.at(-1).push(i);used+=item(v)});
 const extra=((o.legend==='right'&&labels.length>6)||o.legend==='outside'||(o.legend==='top'&&(groups.length>1||(hi-b)/(hi-lo)<0.17)))?groups.length*(lf+15):0;
 const T=(bar?86:73)+extra,B=T+(bar?446:316),H=B+(o.xlabel?103:74)+(o.caption?94:0);
 const dx=(R-L)/(bar?n:Math.max(1,n-1)+.9),x=i=>n===1?(L+R)/2:L+dx*(i+(bar?.5:.45)),y=v=>B-(v-lo)/(hi-lo)*(B-T);
 let g='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" font-family="Arial, sans-serif"><rect width="100%" height="100%" fill="white"/>';
 function line(x1,y1,x2,y2,c='#111',w=2,d=''){g+='<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+(d||'none')+'"/>'}
 function rect(x,y,w,h,c,stroke='none',sw=0){g+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>'}
 function label(x,y,s,size=f,anchor='middle',attrs='',limit=Infinity){
 size=Math.min(size,size*limit/Math.max(1,width(s,size)));
 g+='<text x="'+x+'" y="'+y+'" font-size="'+size+'" text-anchor="'+anchor+'" '+attrs+'>'+esc(s)+'</text>'}
 function dot(x,y,i=0){if(o.marker==="off")return;g+='<circle cx="'+x+'" cy="'+y+'" r="5.2" fill="'+colors[i%colors.length]+'"/>'}
 const grid=o.grid==='none'?'none':bar?'#bcbcbc':'#ccc',dash=bar?'8 4':'4 3';
 for(const t of ticks){line(L,y(t),R,y(t),grid,bar?2:1,dash);label(L-13,y(t)+f*.34,fmt(t),f,'end')}
 const stride=Math.max(1,Math.ceil(Math.max(...rows.map(r=>width(r[0],f)+10))/dx));
 rows.forEach((r,i)=>{if(i%stride)return;if(o.grid==="both")line(x(i),T,x(i),B,grid,bar?2:1,dash);line(x(i),B,x(i),B+6);label(x(i),B+f+3,r[0],f,'middle','',Math.min(dx*stride-6,2*(W-x(i)-4)))});
 let note=n+' 组数据';
 if(bar){
 const w=dx*(+o.weight/25+.42)/m,zero=y(Math.min(hi,Math.max(lo,0)));
 if(lo<0&&hi>0)line(L,zero,R,zero);
 values.forEach((row,i)=>row.forEach((v,j)=>{const h=Math.abs(y(v)-zero);if(h)rect(x(i)+(j-m/2)*w,Math.min(y(v),zero),w,h,colors[j%colors.length],'black',Math.min(ink,w*.18,h))}));
 line(L,T,L,B);line(L,B,R,B);note+=' · '+m+' 个系列'+(lo>0||hi<0?' · 纵轴已截断，未包含零点':'');
 }else{
 names.forEach((_,j)=>values.forEach((row,i)=>{
 const c=colors[j%colors.length],v=row[j];
 if(i){
 const prev=y(values[i-1][j]);
 if(o.type==='step'){line(x(i-1),prev,x(i),prev,c,+o.weight);line(x(i),prev,x(i),y(v),c,+o.weight)}
 else line(x(i-1),prev,x(i),y(v),c,+o.weight);
 }
 dot(x(i),y(v),j)
 }));
 if(split){
 const avg=arr=>arr.reduce((s,[v])=>s+v,0)/arr.length,p=avg(values.slice(0,split)),q=avg(values.slice(split)),u=x(split-1),v=x(split);
 line(x(0),y(p),u,y(p),colors[1%colors.length],6);line(u,y(p),v,y(q),colors[1%colors.length],6,'22 10');line(v,y(q),x(n-1),y(q),colors[1%colors.length],6);
 line((u+v)/2,T,(u+v)/2,B,colors[2%colors.length],9,'33 14');
 note+=' · 前段均值 '+Number(p.toPrecision(6))+' · 后段均值 '+Number(q.toPrecision(6))}
 if(ink===6)rect(L,T,R-L,B-T,'none','black',5);else{line(L,T,L,B);line(L,B,R,B)}}
 label(0,0,o.ylabel,38,'middle','transform="translate(38 '+((B+T)/2)+') rotate(-90)"',B-T+44);
 label((L+R)/2,B+f+43,o.xlabel,38,'middle','',R-L);
 label(W/2,H-40,o.caption,38,'middle','style="font-family:Times New Roman,serif"',W-40);
 if(o.legend!=='none'){
 function key(i,X,Y){
 if(bar)rect(X,Y-13,74,26,colors[i%colors.length],'black',ink);
 else{line(X,Y,X+58,Y,colors[i%colors.length],split&&i===2?9:+o.weight,split&&i===2?'33 14':'');if(!split||!i)dot(X+29,Y,i)}
 const sub=labels[i].match(/^(.+)_(\d+)$/);
 label(X+(bar?98:77),Y+lf*.34,sub?sub[1]+sub[2].replace(/\d/g,v=>'₀₁₂₃₄₅₆₇₈₉'[v]):labels[i],lf,'start',sub?'font-style="italic"':'',R-X-85)}
 if(horizontal)groups.forEach((ids,j)=>{
 const w=ids.reduce((s,i)=>s+item(labels[i]),0);
 let X=R-w-6,Y=(extra?T-extra-3:T+48)+j*(lf+15);
 rect(X-10,Y-lf*.7,w+14,lf+13,'#ffffffed');ids.forEach(i=>{key(i,X,Y);X+=item(labels[i])})});
 else{const w=Math.min(R-L-20,Math.max(...labels.map(item))),h=labels.length*(lf+13)+6;
 rect(R-w-13,B-h-14,w,h,'#ffffffe6','#ccc',1);
 labels.forEach((_,i)=>key(i,R-w-3,B-h+8+i*(lf+13)))}
 }
 if((split?3:m)>colors.length)note+=' · 颜色不足，已循环使用';
 return [g+'</svg>',note];
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
$('file').onchange=async e=>{const file=e.target.files[0];if(file){$('data').value=await file.text();e.target.value='';render()}};
$('csv').onclick=()=>{try{download(new Blob(['\uFEFF',parse($('data').value).map(r=>r.map(s=>'"'+s.replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'}),state.mode+'.csv')}catch(e){alert(e.message)}};
const vector=()=>new Blob([$('preview').firstElementChild.outerHTML],{type:'image/svg+xml;charset=utf-8'});
$('svg').onclick=()=>download(vector(),state.mode+'.svg');
$('print').onclick=()=>window.print();
$('png').onclick=()=>exportPNG(vector(),state.mode);
function exportPNG(blob,name){
 const img=new Image(),url=URL.createObjectURL(blob);
 img.onload=()=>{const canvas=document.createElement('canvas');canvas.width=img.naturalWidth*3;canvas.height=img.naturalHeight*3;canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);canvas.toBlob(b=>download(b,name+'.png'))};
 img.onerror=()=>{URL.revokeObjectURL(url);alert('PNG 转换失败，请尝试导出 SVG。')};img.src=url};
