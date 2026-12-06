import { getLang, t } from '../i18n/index.js';
import { gameUrl, shareUrl } from '../game/ranking.js';

const labels = {
  ja: ['結果画像の保存', '画像を保存', 'Xの投稿画面を開く', '保存した画像を投稿に添付してください。', '画像を準備しています。', '画像を作れませんでした。本文とURLは共有できます。'],
  en: ['Result image options', 'Save image', 'Open X composer', 'Save the image and attach it to your post.', 'Preparing the image.', 'Image unavailable. Text and link can still be shared.'],
  de: ['Ergebnisbild', 'Bild speichern', 'X-Beitrag öffnen', 'Bild speichern und anhängen.', 'Bild wird erstellt.', 'Bild nicht verfügbar. Text und Link sind teilbar.'],
  es: ['Imagen del resultado', 'Guardar imagen', 'Abrir publicación en X', 'Guarda la imagen y adjúntala a tu publicación.', 'Preparando la imagen.', 'Imagen no disponible. Puedes compartir el texto y el enlace.'],
  fr: ['Image du résultat', 'Enregistrer l’image', 'Ouvrir la publication sur X', 'Enregistrez puis joignez l’image.', 'Préparation de l’image.', 'Image indisponible. Le texte et le lien restent partageables.'],
  id: ['Gambar hasil', 'Simpan gambar', 'Buka kiriman X', 'Simpan lalu lampirkan gambar.', 'Menyiapkan gambar.', 'Gambar tidak tersedia. Teks dan tautan tetap bisa dibagikan.'],
  it: ['Immagine del risultato', 'Salva immagine', 'Apri pubblicazione su X', 'Salva e allega l’immagine.', 'Preparazione dell’immagine.', 'Immagine non disponibile. Puoi condividere testo e link.'],
  ko: ['결과 이미지', '이미지 저장', 'X 게시 화면 열기', '저장한 이미지를 게시물에 첨부하세요.', '이미지를 준비 중입니다.', '이미지를 만들 수 없습니다. 텍스트와 링크는 공유할 수 있습니다.'],
  'pt-BR': ['Imagem do resultado', 'Salvar imagem', 'Abrir publicação no X', 'Salve e anexe a imagem à publicação.', 'Preparando a imagem.', 'Imagem indisponível. Ainda é possível compartilhar texto e link.'],
  ru: ['Изображение результата', 'Сохранить изображение', 'Открыть редактор X', 'Сохраните и прикрепите изображение.', 'Подготовка изображения.', 'Изображение недоступно. Текст и ссылка доступны.'],
  th: ['ภาพผลลัพธ์', 'บันทึกภาพ', 'เปิดหน้าโพสต์ X', 'บันทึกภาพแล้วแนบในโพสต์', 'กำลังเตรียมภาพ', 'สร้างภาพไม่ได้ แต่ยังแชร์ข้อความและลิงก์ได้'],
  tr: ['Sonuç görseli', 'Görseli kaydet', 'X gönderi ekranını aç', 'Görseli kaydedip gönderiye ekle.', 'Görsel hazırlanıyor.', 'Görsel kullanılamıyor. Metin ve bağlantı paylaşılabilir.'],
  vi: ['Ảnh kết quả', 'Lưu ảnh', 'Mở trình soạn X', 'Lưu ảnh và đính kèm vào bài đăng.', 'Đang chuẩn bị ảnh.', 'Không tạo được ảnh. Vẫn có thể chia sẻ văn bản và liên kết.'],
  'zh-CN': ['结果图片', '保存图片', '打开 X 发帖页面', '请保存图片并添加到帖子。', '正在准备图片。', '无法生成图片，仍可分享文字和链接。'],
  'zh-TW': ['結果圖片', '儲存圖片', '開啟 X 發文頁面', '請儲存圖片並附加到貼文。', '正在準備圖片。', '無法產生圖片，仍可分享文字和連結。']
};

export function resultImageData(ui) {
  const root=ui.ending;
  const value=node=>node?.hidden?'':node?.textContent?.trim()??'';
  const from=selector=>value(root.querySelector(selector));
  const css=root.ownerDocument.defaultView.getComputedStyle(root);
  const colors = Object.fromEntries(['panel','sub','ink','border','accent','accent-ink'].map(k=>[k,css.getPropertyValue('--end-'+k).trim()]));
  const endMoney=value(ui.endAmount), unit=from('.yen-unit');
  return {
    lang:getLang(), game:t('docTitle'), theme:root.dataset.theme, title:value(ui.endHeading),
    rank:value(ui.endRank), titleNo:value(ui.endTitleNo), colors, background:css.backgroundImage,
    story:value(ui.endStory), caption:value(ui.endCaption), amount:endMoney+unit, endMoney, unit,
    delta:value(ui.endDelta), winLabel:from('#lblWinRate'), winRate:value(ui.winRate),
    winParts:[ui.winBarWin,ui.winBarDraw,ui.winBarLoss].map(e=>Number.parseFloat(e.style.width)||0),
    wdl:value(ui.wdlDetail),
    stats:[...root.querySelectorAll('.infogrid > div,.settlement > div')].map(row=>{
      const dd=row.querySelector('dd'), rounds=dd?.querySelector('#totalRounds');
      return [value(row.querySelector('dt')),rounds?value(rounds):value(dd)];
    }),
  };
}
export function drawResultImage(result, doc=document) {
  const canvas=doc.createElement('canvas'), g=canvas.getContext('2d');
  if(!g)throw Error('Canvas unavailable');
  const W=960, outer=34, pad=33, left=outer+pad, right=W-left, span=right-left, mid=W/2;
  const col={panel:'#fffdf5',sub:'#fff6dc',ink:'#1b201e',border:'#1b201e',accent:'#175c4a','accent-ink':'#fffdf5'};
  for(const [k,v] of Object.entries(result.colors))if(v)col[k]=v;
  const font=(n,w)=>w+' '+n+'px system-ui, -apple-system, "Noto Sans CJK JP", sans-serif';
  const seg=typeof Intl.Segmenter==='function'?new Intl.Segmenter(result.lang,{granularity:'grapheme'}):null;
  const wordSeg=seg?new Intl.Segmenter(result.lang,{granularity:'word'}):null;
  const symbols=s=>seg?[...seg.segment(s)].map(x=>x.segment):Array.from(s);
  const natural=(s,limit)=>wordSeg?[...wordSeg.segment(s)].flatMap(({segment})=>g.measureText(segment).width>limit?symbols(segment):[segment]):symbols(s);
  const lines=(s,size,w,max)=>{
    if(!s)return [];
    g.font=font(size,w);
    const out=[];let line='';
    for(const c of natural(s,max)){
      if(line&&g.measureText(line+c).width>max){
        const at=line.lastIndexOf(' ');
        if(at>line.length*.53){out.push(line.slice(0,at));line=line.slice(at+1)+c;}
        else{out.push(line.trimEnd());line=c.trimStart();}
      }else line+=c;
    }
    if(line.trim())out.push(line.trimEnd());
    return out;
  };
  const measure=(s,size,w)=>{g.font=font(size,w);return g.measureText(s).width;};
  const fitted=(s,size,w,max,floor=17)=>{
    while(size>floor&&measure(s,size,w)>max)size--;
    return size;
  };
  const text=[];const frames=[];
  const pop={ink:'#0d0d0d', paper:'#fff8e1', sun:'#ffd60a', red:'#e63946',cyan:'#00b4d8',navy:'#1d3557'};
  const add=(s,y,n,w,ink,x=mid,limit=span,align='center')=>{
    for(const line of lines(s,n,w,limit)){
      text.push({line,y,n,w,ink,x,align});y+=Math.ceil(n*1.37);
    }
    return y;
  };
  let y=77;
  const logoTop=y-13;
  y=add(result.game,y,38,950,pop.sun,mid,span-125);
  const logoEnd=y+12;
  y=logoEnd+23;
  const badgeSize=fitted(result.rank,27,950,span*.5);
  const badgeW=measure(result.rank,badgeSize,950)+38;
  frames.push({x:left,y,w:badgeW,h:47,fill:col.accent,r:5,stroke:pop.ink,offset:4});
  add(result.rank,y+7,badgeSize,950,col['accent-ink'],left+badgeW/2,badgeW-16);
  add(result.titleNo,y+9,25,800,col.ink,right,span*.43,'right');
  y+=77;
  const heroTop=y-15;
  y=add(result.title,y,72,830,col.accent,mid,span-70);
  if(result.story)y=add(result.story,y+5,32,800,col.ink,mid,span-28);
  y=add(result.caption,y+13,33,650,col.ink);
  // Center the number and unit as one typographic group. Only size changes.
  let amountSize=90, unitSize=Math.floor(amountSize*.56);
  while(amountSize>20&&measure(result.endMoney,amountSize,800)+measure(result.unit,unitSize,800)+8>span){
    amountSize--;unitSize=Math.floor(amountSize*.56);
  }
  const numW=measure(result.endMoney,amountSize,800), unitW=measure(result.unit,unitSize,800);
  const x=mid-(numW+unitW+8)/2;
  add(result.endMoney,y,amountSize,800,col.accent,x,span,'left');
  add(result.unit,y+Math.round((amountSize-unitSize)*.9),unitSize,800,col.ink,x+numW+8,span,'left');
  y+=Math.ceil(amountSize*1.32);
  y=add(result.delta,y+1,29,800,col.ink,mid,span-35);
  const heroEnd=y+14;
  y+=44;
  add(result.winLabel,y,27,730,col.ink,left,span*.56,'left');
  add(result.winRate,y,27,800,col.ink,right,span*.44,'right');
  const barY=y+43;
  frames.push({x:left,y:barY,w:span,h:20,fill:col.sub,r:10,stroke:col.border});
  y=barY+35;
  const widths=(n,gap)=>((span-(n-1)*gap)/n);
  const grid=(stats,columns,gap,separate,includeWdl)=>{
    const w=widths(columns,gap), started=y;let bottom=y;
    for(const [i,[label,value]] of stats.entries()){
      let ty=started+16;
      const x=left+i*(w+gap)+w/2, limit=w-25;
      ty=add(label,ty,23,700,col.ink,x,limit);
      const size=fitted(value,separate?36:32,850,limit,17);
      ty=add(value,ty+3,size,850,col.ink,x,limit);
      if(i===0&&includeWdl)ty=add(result.wdl,ty,19,700,col.ink,x,limit);
      bottom=Math.max(bottom,ty+15);
    }
    for(let i=0;i<stats.length;i++){
      frames.push({x:left+i*(w+gap),y:started,w,h:bottom-started,fill:col.sub,stroke:col.border,offset:gap?3:0});
    }
    y=bottom+12;
  };
  grid(result.stats.slice(0,4),4,10,false,true);
  grid(result.stats.slice(4),3,0,true,false);
  canvas.width=W;canvas.height=y+68;

  const C=result.background.match(/(?:rgb[a]?\([^)]*\)|#[0-9a-f]{3,8})/gi)??[];
  if(result.background.startsWith('repeating-conic-gradient')&&C.length>=2){
    const cx=W/2, cy=canvas.height/2, radius=Math.hypot(cx,cy)+1;
    const step=(result.background.match(/0deg\s+([0-9]+)deg/)?.[1]??12)*Math.PI/180;
    const from=(result.background.match(/from\s+(-?[0-9]+)deg/)?.[1]??0)*Math.PI/180-Math.PI/2;
    g.fillStyle=C[0];g.fillRect(0,0,W,canvas.height);
    g.fillStyle=C[1];
    for(let a=from+step;a<from+2*Math.PI;a+=2*step){g.beginPath();g.moveTo(cx,cy);g.arc(cx,cy,radius,a,a+step);g.closePath();g.fill();}
  }else if(C.length>=2){
    const fill=result.background.startsWith('radial')?g.createRadialGradient(mid,canvas.height*.35,0,mid,canvas.height*.35,canvas.height*.72):g.createLinearGradient(0,0,W,canvas.height);
    C.forEach((color,i)=>fill.addColorStop(i/(C.length-1),color));
    g.fillStyle=fill;g.fillRect(0,0,W,canvas.height);
  }else{g.fillStyle=col.panel;g.fillRect(0,0,W,canvas.height);}

  const box=(x,y,w,h,r)=>{g.beginPath();g.roundRect(x,y,w,h,r);};
  const poly=points=>{g.beginPath();for(const [i,[x,y]] of points.entries())i?g.lineTo(x,y):g.moveTo(x,y);g.closePath();};
  const halftone=(x,y,w,h,step,r,fill,alpha)=>{
    g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
    g.fillStyle=fill;g.globalAlpha=alpha;
    for(let yp=y+step/2,i=0;yp<y+h;yp+=step,i++){
      for(let xp=x+step/2+(i%2)*step*.35;xp<x+w;xp+=step){
        g.beginPath();g.arc(xp,yp,r,0,Math.PI*2);g.fill();
      }
    }
    g.restore();
  };
  // Halftone around the panel and strong black offset are shared with the game.
  halftone(0,0,W,canvas.height,18,2.9,pop.ink,.30);
  g.fillStyle=pop.ink;g.fillRect(outer+12,outer+12,W-2*outer,canvas.height-2*outer);
  g.fillStyle=col.panel;g.fillRect(outer,outer,W-2*outer,canvas.height-2*outer);
  g.strokeStyle=pop.ink;g.lineWidth=9;g.strokeRect(outer,outer,W-2*outer,canvas.height-2*outer);
  g.strokeStyle=col.border;g.lineWidth=3;g.strokeRect(outer+9,outer+9,W-2*outer-18,canvas.height-2*outer-18);

  // Inked title strip: off-axis tab shape, screen tones, primary inks taken
  // from styles/comic-theme.css. Result sections keep their outcome colors.
  const plate=(dx,dy)=>poly([[left+22+dx,logoTop+dy],[right+dx,logoTop+dy],[right-22+dx,logoEnd+dy],[left+dx,logoEnd+dy]]);
  plate(7,7);g.fillStyle=pop.ink;g.fill();
  plate(0,0);g.fillStyle=pop.navy;g.fill();g.strokeStyle=pop.ink;g.lineWidth=5;g.stroke();
  g.save();plate(0,0);g.clip();
  halftone(left,logoTop,span,logoEnd-logoTop,17,3,pop.cyan,.40);
  g.fillStyle=pop.red;
  poly([[left+6,logoTop],[left+94,logoTop],[left+48,logoEnd],[left-15,logoEnd]]);g.fill();
  g.fillStyle=pop.cyan;
  poly([[right-39,logoTop],[right+16,logoTop],[right-10,logoEnd],[right-91,logoEnd]]);g.fill();
  g.restore();

  // Speed wedges taper toward the result, leaving the title and money free
  // of graphics. Use a low ink opacity so won/lost amounts never compete.
  const yHero=(heroTop+heroEnd)/2;
  g.save();box(left,heroTop,span,heroEnd-heroTop,0);g.clip();
  for(const side of [-1,1]){
    g.fillStyle=col.accent;g.globalAlpha=.19;
    const edge=side<0?left:right;
    for(const [i,frac] of [.05,.17,.28,.72,.83,.95].entries()){
      const yy=heroTop+(heroEnd-heroTop)*frac;
      const inset=(i%3===0?78:52);
      poly([[edge,yy],[edge,yy+13],[edge-side*inset,yy+(yHero-yy)*.34]]);g.fill();
    }
    halftone(side<0?left:right-70,heroEnd-99,70,99,15,2.35,col.accent,.18);
  }
  g.restore();

  for(const {x,y,w,h,fill,r=0,stroke,offset=0} of frames){
    if(offset){box(x+offset,y+offset,w,h,r);g.fillStyle=pop.ink;g.fill();}
    box(x,y,w,h,r);g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=3.3;g.stroke();}
  }
  g.save();box(left,barY,span,20,10);g.clip();
  let run=left;
  for(const [i,fill] of ['#f59f00','#868e96','#e03131'].entries()){
    const pixels=Math.max(0,Math.min(right-run,span*result.winParts[i]/100));g.fillStyle=fill;g.fillRect(run,barY,pixels,20);run+=pixels;
  }
  g.restore();g.strokeStyle=col.border;g.lineWidth=2;box(left,barY,span,20,10);g.stroke();
  g.textBaseline='top';
  for(const {line,y,n,w,ink,x,align} of text){
    g.font=font(n,w);g.textAlign=align;
    if(y<logoEnd){
      // Comic masthead only: match the slight forward slant and heavy ink
      // outline of the game's h1, without changing any result typography.
      g.save();
      const slant=-.13;
      g.translate(x-slant*n*.46,y);
      g.transform(1,0,slant,1,0,0);
      g.lineJoin='round';g.lineWidth=8;g.strokeStyle=pop.ink;
      g.strokeText(line,2,4);g.strokeText(line,0,0);
      g.fillStyle=ink;g.fillText(line,0,0);g.restore();
      continue;
    }else if(n>=70){
      g.fillStyle=col.border;g.globalAlpha=.6;g.fillText(line,x+2,y+3);g.globalAlpha=1;
    }
    g.fillStyle=ink;g.fillText(line,x,y);
  }
  return canvas;
}
export function bindShareButtons(ui, open = window.open.bind(window)) {
  ui.homeShare.addEventListener('click',()=>open(shareUrl(t('docTitle')),'_blank','noopener,noreferrer'));
  const doc=ui.ending.ownerDocument;
  const box=doc.createElement('details'), label=doc.createElement('summary'), hint=doc.createElement('p');
  const save=doc.createElement('a'), post=doc.createElement('a');
  box.id='resultImageOptions';box.hidden=true;hint.setAttribute('role','status');
  save.id='resultImageSave';save.className='help';save.download='otoshidama-chinchiro-result.png';
  post.id='resultImagePost';post.className='help';post.target='_blank';post.rel='noopener noreferrer';
  box.append(label,hint,save,doc.createTextNode(' '),post);
  ui.ending.querySelector('.end-card').append(box);
  let token=0, ready=null, busy=false, failed=false, text='';
  function clear(){
    token++;if(ready)URL.revokeObjectURL(ready.url);
    ready=null;busy=false;failed=false;box.hidden=true;box.open=false;save.hidden=true;save.removeAttribute('href');post.removeAttribute('href');
  }
  function prepare(){
    clear();
    const stamp=token, data=resultImageData(ui), words=labels[data.lang]??labels.en;
    const settlement=t('netMoney')+' '+ui.netMoney.textContent;
    text=[data.game,data.title,settlement,'#お年玉チンチロ'].join('\n');
    label.textContent=words[0];save.textContent=words[1];post.textContent=words[2];hint.textContent=words[4];
    post.href='https://x.com/intent/tweet?'+new URLSearchParams({text:text+'\n'+gameUrl});box.hidden=false;
    const fail=()=>{if(stamp===token){failed=true;hint.textContent=words[5];}};
    const paint=()=>{
      if(stamp!==token)return;
      try{drawResultImage(data,doc).toBlob(blob=>{
        if(stamp!==token)return;
        if(!blob){fail();return;}
        try{
          const file=typeof File==='function'?new File([blob],save.download,{type:'image/png'}):null;
          ready={file,url:URL.createObjectURL(blob)};
          save.href=ready.url;save.hidden=false;hint.textContent=words[3];
        }catch{fail();}
      },'image/png');}catch{fail();}
    };
    if(doc.fonts?.status==='loading')doc.fonts.ready.then(paint,paint);else paint();
  }
  ui.resultShare.addEventListener('click',()=>{
    if(ui.ending.hidden||busy)return;
    if(!ready){box.open=true;if(failed)open(post.href,'_blank','noopener,noreferrer');return;}
    const stamp=token,payload={files:[ready.file],text,url:gameUrl};
    let native=false;
    try{native=!!ready.file&&typeof navigator.share==='function'&&navigator.canShare?.({files:payload.files})===true&&navigator.canShare(payload)===true;}catch{}
    if(!native){box.open=true;save.click();open(post.href,'_blank','noopener,noreferrer');return;}
    busy=true;
    const done=error=>{if(stamp===token){busy=false;if(error&&error.name!=='AbortError')box.open=true;}};
    try{Promise.resolve(navigator.share(payload)).then(()=>done(),done);}catch(error){done(error);}
  });
  return {prepare,clear};
}
