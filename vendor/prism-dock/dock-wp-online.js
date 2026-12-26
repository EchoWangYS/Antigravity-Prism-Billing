// Antigravity-Prism-Billing — Online Wallpaper Discovery Panel (Bing Daily / Bing Search / 360 4K)
(function(root){
'use strict';
const G=root||(typeof globalThis!=='undefined'?globalThis:typeof window!=='undefined'?window:null);
if(!G)return;
const A=Array.isArray,S=String,Fn=(v)=>typeof v==='function';
const td=(s)=>({'data-testid':'prism-wp-'+s});

const CATS=[
  {id:'36',label:'4K 专区'},
  {id:'9',label:'风景大片'},
  {id:'15',label:'小清新'},
  {id:'26',label:'动漫卡通'},
  {id:'14',label:'萌宠动物'},
  {id:'10',label:'炫酷时尚'},
];
const HOT=['春日','樱花','极简浅色','水墨国风','星空极光','森林治愈','雪山海景','动漫风景'];

const st={
  mode:'bing-daily',
  query:'',
  categoryId:'36',
  page:1,
  items:[],
  hasMore:false,
  loading:false,
  applyingId:'',
  appliedId:'',
  error:'',
  loadedOnce:false,
  reqSeq:0,
  host:null,
  c:null,
  br:null,
};

function mk(t,a,ch){return st.br.mk(st.c,t,a,ch);}

async function loadItems({reset=true,force=false}={}){
  const c=st.c;
  if(!c||!Fn(c.callDock))return;
  if(reset){st.page=1;st.items=[];st.hasMore=false;}
  st.loading=true;st.error='';st.loadedOnce=true;
  const seq=++st.reqSeq;
  renderInner();
  try{
    const res=await c.callDock('online-wallpaper-list',{
      mode:st.mode,
      query:st.query,
      categoryId:st.categoryId,
      page:st.page,
      force,
    });
    if(seq!==st.reqSeq)return;
    if(res&&res.ok!==false&&A(res.items)){
      st.items=reset?res.items:[...st.items,...res.items];
      st.hasMore=Boolean(res.hasMore);
      st.error='';
    }else{
      st.error=S(res?.error||'在线图库暂时无法连接，请稍后重试');
    }
  }catch(e){
    if(seq!==st.reqSeq)return;
    st.error=S(e?.message||e||'网络请求失败');
  }finally{
    if(seq===st.reqSeq){
      st.loading=false;
      renderInner();
    }
  }
}

async function applyOnlineItem(it){
  const c=st.c,br=st.br;
  if(!c||!br||st.applyingId)return;
  st.applyingId=S(it.id||'');
  renderInner();
  try{
    c.toast?.(`正在下载「${it.title||'壁纸'}」…`,'info');
    const dl=await c.callDock('online-wallpaper-download',{
      id:it.id,
      title:it.title,
      source:it.source,
      fullUrl:it.fullUrl,
      fallbackUrl:it.fallbackUrl,
      thumbUrl:it.thumbUrl,
      referer:it.referer||'',
    });
    if(!dl||dl.ok===false||!dl.savedPath){
      c.toast?.('下载壁纸失败，请换一张试试（'+S(dl?.error||'network')+'）','err');
      return;
    }
    const eff=Fn(br.resolveSlotKey)?br.resolveSlotKey(c):'dark';
    const preP=Fn(br.prePayload)?br.prePayload(c):{};
    const sv=await br.callWp(c,'save-config',{
      enabled:true,
      ...preP,
      slot:eff,
      slotKey:eff,
      source:{kind:'local',path:dl.savedPath},
    },{skipRefresh:true});
    if(sv&&sv.ok!==false){
      st.appliedId=S(it.id||'');
      br.syncActiveSelection?.(c);
      c.toast?.(`已应用壁纸「${it.title||'在线壁纸'}」`,'ok');
    }else{
      c.toast?.('应用壁纸失败，请重试','err');
    }
  }catch(e){
    c.toast?.('应用壁纸出错：'+S(e?.message||e),'err');
  }finally{
    st.applyingId='';
    renderInner();
  }
}

function buildOnlineCard(it){
  const busy=st.applyingId===it.id,sel=st.appliedId===it.id;
  const cls=['wp-card',sel&&'is-selected',busy&&'is-pending'].filter(Boolean).join(' ');
  const card=mk('div',{
    role:'button',
    tabindex:'0',
    class:cls,
    'aria-pressed':sel?'true':'false',
    'aria-label':it.title||'在线壁纸',
    'data-wp-kind':'online',
    'data-wp-source':'online',
    'data-wp-id':S(it.id||''),
    'data-wp-search':[it.title,it.badge,it.source].filter(Boolean).join(' ').toLowerCase(),
    style:{background:'linear-gradient(135deg,rgba(49,134,255,.14),rgba(139,92,246,.14))'},
  });
  if(it.thumbDataUrl){
    card.appendChild(mk('img',{
      class:'wp-card-canvas',
      alt:it.title||'',
      decoding:'async',
      src:it.thumbDataUrl,
      style:{objectFit:'cover'},
    }));
  }
  const tagText=busy?'下载中…':(sel?'✓ 已应用':(it.badge||'高清'));
  card.appendChild(mk('div',{class:'wp-card-overlay'},[
    mk('span',{class:'wp-card-title',text:it.title||'在线壁纸',title:it.title||''}),
    mk('div',{class:'wp-card-tags'},[mk('span',{class:'wp-card-tag',text:tagText})]),
  ]));
  const go=()=>{if(!st.applyingId)void applyOnlineItem(it);};
  card.addEventListener('click',go);
  card.addEventListener('keydown',(e)=>{if(e&&e.target===card&&(e.key==='Enter'||e.key===' ')){e.preventDefault?.();go();}});
  return card;
}

function renderInner(){
  const host=st.host,c=st.c,br=st.br;
  if(!host||!c||!br)return;
  br.clearNode(host);

  const head=mk('div',{class:'wp-zone-head'},[
    mk('div',{class:'wp-zone-title-wrap'},[
      mk('h3',{class:'wp-zone-title',text:'在线壁纸图库'}),
      mk('p',{class:'wp-zone-sub',text:'必应每日 4K · 全网关键词搜图 · 4K 精选分类（点击自动下载到本地并应用）'}),
    ]),
  ]);
  host.appendChild(head);

  // Source mode switcher
  const modes=[['bing-daily','必应每日'],['search','全网搜图'],['360','4K 精选']];
  const modeBar=mk('div',{class:'seg-group is-compact wp-source-pills',role:'group',style:{marginBottom:'8px'}},modes.map(([id,lbl])=>{
    const on=st.mode===id;
    const b=mk('button',{type:'button',class:on?'seg-btn is-active':'seg-btn',text:lbl,'aria-pressed':on?'true':'false'});
    b.addEventListener('click',()=>{
      if(st.mode===id)return;
      st.mode=id;
      if(id==='search'&&!st.query.trim())st.query='春日';
      void loadItems({reset:true});
    });
    return b;
  }));
  host.appendChild(modeBar);

  // Search box + quick keyword tags when in search mode
  if(st.mode==='search'){
    const inp=mk('input',{
      type:'text',
      class:'prism-input is-full',
      value:st.query,
      placeholder:'输入关键词，如：春、樱花、星空、极简浅色、水墨…',
      autocomplete:'off',
      spellcheck:'false',
      ...td('online-search-input'),
    });
    const doSearch=()=>{
      st.query=S(inp.value||'').trim()||'风景';
      void loadItems({reset:true});
    };
    inp.addEventListener('keydown',(e)=>{if(!e?.isComposing&&e?.keyCode!==229&&e?.key==='Enter'){e.preventDefault?.();doSearch();}});
    const sBtn=mk('button',{type:'button',class:'btn-primary',text:'搜索',style:{flexShrink:'0'}});
    sBtn.addEventListener('click',doSearch);
    host.appendChild(mk('div',{class:'dock-inline-group',style:{display:'flex',gap:'6px',marginBottom:'8px'}},[inp,sBtn]));

    const hotWrap=mk('div',{style:{display:'flex',flexWrap:'wrap',gap:'5px',marginBottom:'10px'}},HOT.map((kw)=>{
      const active=st.query.trim()===kw;
      const chip=mk('button',{
        type:'button',
        class:active?'btn-primary dock-btn-sm':'btn-subtle dock-btn-sm',
        text:kw,
        style:{fontSize:'11px',padding:'2px 8px',height:'24px'},
      });
      chip.addEventListener('click',()=>{st.query=kw;void loadItems({reset:true});});
      return chip;
    }));
    host.appendChild(hotWrap);
  }

  // Category chips when in 360 mode
  if(st.mode==='360'){
    const catWrap=mk('div',{style:{display:'flex',flexWrap:'wrap',gap:'5px',marginBottom:'10px'}},CATS.map((ct)=>{
      const active=st.categoryId===ct.id;
      const chip=mk('button',{
        type:'button',
        class:active?'btn-primary dock-btn-sm':'btn-subtle dock-btn-sm',
        text:ct.label,
        style:{fontSize:'11px',padding:'2px 8px',height:'24px'},
      });
      chip.addEventListener('click',()=>{st.categoryId=ct.id;void loadItems({reset:true});});
      return chip;
    }));
    host.appendChild(catWrap);
  }

  // Error or loading or grid
  if(st.error&&!st.items.length){
    const retry=mk('button',{type:'button',class:'btn-subtle dock-btn-sm',text:'重试'});
    retry.addEventListener('click',()=>void loadItems({reset:true,force:true}));
    host.appendChild(mk('div',{class:'empty-state-muted dock-empty-inline'},[
      mk('span',{text:'加载失败：'+st.error}),
      retry,
    ]));
    return;
  }

  if(st.loading&&!st.items.length){
    host.appendChild(mk('div',{class:'empty-state-muted',text:'正在拉取高清壁纸与缩略图…',style:{padding:'18px 8px',textAlign:'center'}}));
    return;
  }

  if(!st.items.length){
    host.appendChild(mk('div',{class:'empty-state-muted',text:'暂无结果，换个关键词试试吧',style:{padding:'18px 8px',textAlign:'center'}}));
    return;
  }

  const grid=mk('div',{class:'wp-gallery-grid',...td('online-grid')},st.items.map(buildOnlineCard));
  host.appendChild(grid);

  // Footer pagination / refresh
  const footBtns=[];
  if(st.hasMore){
    const more=mk('button',{type:'button',class:'btn-subtle dock-btn-sm',text:st.loading?'加载中…':'加载更多',disabled:st.loading});
    more.addEventListener('click',()=>{if(st.loading)return;st.page+=1;void loadItems({reset:false});});
    footBtns.push(more);
  }
  const ref=mk('button',{type:'button',class:'btn-ghost dock-btn-sm',text:'刷新',disabled:st.loading});
  ref.addEventListener('click',()=>{if(st.loading)return;void loadItems({reset:true,force:true});});
  footBtns.push(ref);
  host.appendChild(mk('div',{class:'dock-btn-row',style:{marginTop:'10px',justifyContent:'center'}},footBtns));
}

function buildOnlineZone(c,br){
  st.c=c;st.br=br;
  const sec=br.mk(c,'section',{class:'dock-group wp-zone wp-zone-online','data-dock-section':'wp-online',...td('zone-online')},[]);
  st.host=sec;
  renderInner();
  return sec;
}

function onVisible(c,br,queryOverride){
  st.c=c;st.br=br;
  const q=S(queryOverride||'').trim();
  if(q){
    st.mode='search';
    if(st.query!==q||!st.items.length){
      st.query=q;
      void loadItems({reset:true});
      return;
    }
  }
  if(!st.loadedOnce&&!st.loading){
    void loadItems({reset:true});
  }else{
    renderInner();
  }
}

const api=Object.freeze({buildOnlineZone,onVisible});
G.__agPrismDockWpOnline=api;
if(typeof window!=='undefined'&&window&&window!==G)window.__agPrismDockWpOnline=api;
if(typeof module==='object'&&module&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:typeof window!=='undefined'?window:this);
