#!/usr/bin/env python3
"""Generate layered SVG poses and a prop card; standard library only."""
import argparse, html, json, re, shutil, subprocess
from pathlib import Path
from xml.etree import ElementTree as ET

PALETTES=json.loads((Path(__file__).resolve().parent.parent/'references/palettes.json').read_text(encoding='utf-8'))
TYPES={
 'recessed-tray':dict(name='浅盘',keywords=('浅盘','托盘','验收盘','分拣盘'),materials=('搪瓷',),palette='enamel-red',label='TRAY',states=('空盘','载物'),action='亮口沿、凹腔、内暗边和内容各自独立；内容不覆盖口沿。',refs=(('TRUkQ1wbV2E',29,'盆外缘与凹底'),('PL-Yro2meY4',9,'浅碟口沿'))),
 'stand-board':dict(name='立式导览牌',keywords=('导览牌','展签','展板','立牌'),materials=('涂漆木材',),palette='counter-teal',label='GALLERY',states=('原指向','更新指向'),action='木框有厚度，面板、指示和支腿分开；换信息不换框。',refs=(('QlDPMzGmYac',8,'板面和支架'),('jpFJ8Z_F-qU',8,'厚框和信息面'),('fRiuArwaa5E',36,'显示层独立'))),

 'slot-box':dict(name='投递箱',keywords=('归还箱','投递箱','信箱','回收箱','意见箱'),materials=('烤漆金属','塑料'),palette='station-blue',label='RETURN',states=('空槽','投入'),action='投入口、卡片和遮挡独立；落入不是凭空消失。',refs=(('7dGWuCeZ8Ic',54.15,'壳体与浅色识别块'),('t3OXkhlI6NQ',31.30,'深开口与独立可读前面'))),
 'display-panel':dict(name='显示牌',keywords=('叫号牌','显示牌','指示牌','显示屏','候诊牌'),materials=('塑料','烤漆金属'),palette='counter-teal',label='NOW SERVING',states=('初始读数','更新读数'),action='主体不变，仅切换数字与状态灯。',refs=(('t3OXkhlI6NQ',31.30,'深窗与读数分层',),('t3OXkhlI6NQ',29.25,'同一件道具的前态'))),
 'lid-box':dict(name='翻盖收纳盒',keywords=('零件盒','收纳盒','保鲜盒','工具盒','饭盒'),materials=('烤漆金属','塑料'),palette='enamel-red',label='PARTS',states=('闭合','开盖'),action='换状态保留同一底壳；后缘铰接，盖与内容独立。',refs=(('7dGWuCeZ8Ic',54.15,'手提盒外缘和识别块'),('TRUkQ1wbV2E',29.50,'口沿、内壁、内容物分离'))),
 'tap-vessel':dict(name='出液容器',keywords=('茶水桶','饮料桶','糖浆罐','果汁桶','龙头瓶'),materials=('玻璃加黄铜','透明塑料加金属'),palette='brass-glass',label='TEA',states=('静置','出液'),action='玻璃、内部液面、开关、流线和接杯独立。',refs=(('t3OXkhlI6NQ',31.30,'金属外缘和局部高光'),('HxqtHI62otM',6.60,'出口、流线和落点'))),
}
HEX=re.compile(r'^#[0-9a-fA-F]{6}$')
def esc(v): return html.escape(str(v),quote=True)
def resolve(s):
 s=dict(s)
 if not str(s.get('name','')).strip(): raise ValueError('需要道具名称')
 if not s.get('kind'):
  hits=[k for k,t in TYPES.items() if any(w in s['name'] for w in t['keywords'])]
  if len(hits)!=1: raise ValueError('没有匹配的原生形状或有多个匹配：请指定类别或先做新模板，不会拿近似物糊弄。')
  s['kind']=hits[0]
 if s['kind'] not in TYPES: raise ValueError('未支持的类别')
 t=TYPES[s['kind']]
 s.setdefault('material',t['materials'][0]); s.setdefault('palette',t['palette'])
 if s['material'] not in t['materials']: raise ValueError('这类模型未验证这种材质：'+str(s['material']))
 if s['palette'] not in PALETTES: raise ValueError('未知色卡')
 s.setdefault('purpose','剧情道具');s.setdefault('label',t['label']);s.setdefault('values',['07','08'])
 s.setdefault('accent',PALETTES[s['palette']]['signal'])
 if not HEX.fullmatch(s['accent']):raise ValueError('强调色必须是 #RRGGBB')
 for k,n in [('name',48),('label',22),('purpose',140),('scene',140)]:
  if k in s and (not isinstance(s[k],str) or len(s[k])>n):raise ValueError(k+' 超出长度或不是文字')
 if not isinstance(s['values'],list) or len(s['values'])!=2 or any(not isinstance(v,str) or not re.fullmatch(r'[A-Z0-9.:-]{1,6}',v) for v in s['values']):raise ValueError('读数要给两项，每项一至六个英文、数字或分隔符')
 if s.get('view','front-three-quarter')!='front-three-quarter':raise ValueError('当前只验证了固定正面偏侧，请勿用平面硬转作为新视角')
 return s,t
def svg(s,state):
 kind=s['kind']; p=PALETTES[s['palette']]
 m,l,q,panel,ink,accent=p['main'],p['light'],p['shadow'],p['panel'],p['ink'],s['accent']
 tag=esc(s['label']);v=esc(s['values'][state])
 def root(g):
  return f'''<svg xmlns="http://www.w3.org/2000/svg" width="600" height="500" viewBox="0 0 600 500" role="img"><title>{esc(s['name'])}</title><defs>
  <linearGradient id="shellColor" x2=".7" y2="1"><stop stop-color="{l}"/><stop offset=".36" stop-color="{m}"/><stop offset="1" stop-color="{q}"/></linearGradient>
  <linearGradient id="edgeMetal" x2="1" y2=".1"><stop stop-color="#657985"/><stop offset=".25" stop-color="#DAE0E9"/><stop offset=".62" stop-color="#95ADB5"/><stop offset="1" stop-color="#515867"/></linearGradient>{g}</defs>'''
 if kind=='slot-box':
  return root('')+f'''<g id="frame" stroke="{ink}" stroke-width="6" stroke-linejoin="round">
   <path d="M111 143 L190 94 Q202 85 219 86 L463 103 Q477 104 488 118 L492 374 Q491 391 478 402 L419 445 L110 417Z" fill="{q}"/>
   <path d="M111 143 L188 96 Q202 86 219 86 L462 104 Q477 105 486 117 L416 167Z" fill="{l}"/>
   <path d="M111 143 Q119 138 132 141 L397 157 Q417 159 420 178 L420 425 Q419 446 401 445 L131 426 Q110 425 108 406 L106 163 Q105 152 111 143Z" fill="url(#shellColor)"/>
   <path d="M123 153 L393 171 Q402 172 407 182" fill="none" stroke="{l}" stroke-width="3"/>
   <path d="M124 395 L402 413 M437 371 L476 340" fill="none" stroke="{q}" stroke-width="3"/>
  </g><g id="nameplate">
   <path d="M151 191 L370 204 L370 269 L151 255Z" fill="{panel}" stroke="{ink}" stroke-width="5" stroke-linejoin="round"/>
   <text x="259" y="235" transform="rotate(3 259 235)" font-family="DejaVu Sans" font-weight="bold" font-size="22" text-anchor="middle" fill="{q}">{tag}</text>
  </g><g id="slot-back">
   <path d="M155 285 L373 299 L373 338 L155 325Z" fill="#233044" stroke="{ink}" stroke-width="6" stroke-linejoin="round"/>
   <path d="M161 286 L363 299 L363 305 L161 292Z" fill="#547081"/>
  </g><g id="insert" opacity="{1 if state else 0}">
   <path d="M185 259 L336 268 L336 312 L185 303Z" fill="{accent}" stroke="#70513A" stroke-width="3.8" stroke-linejoin="round"/>
   <path d="M197 268 L323 276 L323 282 L197 274Z" fill="{panel}"/>
   <path d="M200 284 L295 290" stroke="#9A693E" stroke-width="2" stroke-dasharray="3 2"/>
  </g><g id="slot-lip">
   <path d="M155 316 L373 329 L373 338 L155 325Z" fill="{ink}"/>
   <path d="M157 328 L371 341" stroke="{l}" stroke-width="2.6"/>
  </g><g id="status"><circle cx="384" cy="366" r="7" fill="{accent if state else q}" stroke="{ink}" stroke-width="3"/></g></svg>'''
 if kind=='display-panel':
  return root('''<linearGradient id="screen" x2=".2" y2="1"><stop stop-color="#1B3437"/><stop offset="1" stop-color="#101F27"/></linearGradient>''')+f'''<g id="mount" fill="{q}" stroke="{ink}" stroke-width="5" stroke-linejoin="round"><path d="M189 145 V72 Q190 65 201 65 H225 V147Z M366 149 V64 H389 Q398 64 398 73 V149Z"/><circle cx="209" cy="83" r="5" fill="url(#edgeMetal)"/><circle cx="382" cy="82" r="5" fill="url(#edgeMetal)"/></g>
  <g id="frame" stroke="{ink}" stroke-width="6" stroke-linejoin="round">
   <path d="M105 166 L147 125 Q153 120 168 120 L475 130 Q494 131 494 147 L495 303 Q493 319 483 324 L449 356 L109 340Z" fill="{q}"/>
   <path d="M106 165 L149 124 Q155 120 169 120 L475 130 Q488 130 492 139 L449 182Z" fill="{l}"/>
   <path d="M109 153 Q108 148 124 148 L433 159 Q453 161 453 181 L452 341 Q452 355 434 358 L125 348 Q106 347 106 332Z" fill="url(#shellColor)"/>
   <path d="M121 159 L431 170 Q443 171 445 182" fill="none" stroke="{l}" stroke-width="2.7"/>
  </g><g id="header">
   <path d="M134 180 L421 188 L421 216 L134 207Z" fill="{panel}" stroke="{q}" stroke-width="2.7" stroke-linejoin="round"/>
   <text x="276" y="202" transform="rotate(1.8 276 202)" font-family="DejaVu Sans" font-weight="bold" letter-spacing="1.2" font-size="17" text-anchor="middle" fill="{ink}">{tag}</text>
  </g><g id="display-window">
   <path d="M136 224 L423 233 L423 322 L136 314Z" fill="url(#screen)" stroke="{ink}" stroke-width="6" stroke-linejoin="round"/>
   <path d="M145 233 L414 241" stroke="#6B8B80" stroke-width="2" opacity=".66"/>
   <path d="M333 237 L309 318 L376 319 L405 240Z" fill="#84AC9D" opacity=".10"/>
  </g><g id="digits"><text x="264" y="297" transform="rotate(1.6 264 297)" font-family="DejaVu Sans Mono" font-weight="bold" font-size="{min(74,int(290/len(v)))}" fill="{accent}" text-anchor="middle">{v}</text></g>
  <g id="status" stroke="#354C4A" stroke-width="3"><circle cx="398" cy="287" r="9" fill="{accent if state else '#47615F'}"/></g></svg>'''
 if kind=='lid-box':
  lid=f'''<path d="M180 245 L139 116 Q135 108 149 108 L416 121 Q433 123 439 139 L469 257Z" fill="{m}"/><path d="M179 225 L152 118 L427 131 L454 238Z" fill="{q}"/><path d="M161 121 L421 135" stroke="{l}" stroke-width="4"/><path d="M202 236h47m135 9h53" stroke="url(#edgeMetal)" stroke-width="8"/>''' if state else f'''<path d="M124 298 L183 235 L472 248 L472 273 L417 327 L124 312Z" fill="{q}"/><path d="M125 296 L184 236 L472 248 L415 312Z" fill="{m}"/><path d="M131 291 L184 242 L461 253" stroke="{l}" stroke-width="3" fill="none"/>'''
  return root('')+f'''<g id="shell" stroke="{ink}" stroke-width="6" stroke-linejoin="round"><path d="M122 303 L183 242 L473 257 L473 353 L417 409 L122 386Z" fill="{q}"/><path d="M124 299 L416 313 L416 403 Q415 414 401 413 L136 398 Q123 395 122 382Z" fill="url(#shellColor)"/></g>
  <g id="lid" stroke="{ink}" stroke-width="5" stroke-linejoin="round">{lid}</g>
  <g id="contents" opacity="{1 if state else 0}" stroke="{ink}" stroke-width="4" stroke-linejoin="round">
   <path d="M122 300 L183 242 L471 257 L418 316Z" fill="{l}"/><path d="M142 294 L189 250 L451 263 L412 306Z" fill="{q}"/>
   <path d="M269 254 L232 300 M354 259 L314 304" stroke="{l}" stroke-width="6"/> 
   <ellipse cx="203" cy="275" rx="22" ry="9" fill="url(#edgeMetal)"/><ellipse cx="203" cy="275" rx="8" ry="4" fill="#566571"/>
   <path d="M275 270 L313 275 L303 286 L264 279Z M362 279 L399 283 L388 293 L351 290Z" fill="{accent}"/>
  </g><g id="latch" stroke="{ink}" stroke-width="3.5"><rect x="241" y="314" width="36" height="30" rx="5" fill="url(#edgeMetal)"/><rect x="249" y="{330 if state else 308}" width="20" height="23" rx="3" fill="#AABCC4"/></g>
  <g id="nameplate"><rect x="297" y="349" width="89" height="22" rx="4" fill="{panel}"/><text x="341" y="365" fill="{ink}" font-family="DejaVu Sans" text-anchor="middle" font-size="12" font-weight="bold">{tag}</text></g></svg>'''
 if kind=='recessed-tray':
  return root('')+f'''<g id="shell" stroke="{ink}" stroke-width="6"><path d="M105 238 Q93 246 99 271 L117 338 Q127 373 289 382 Q440 379 473 338 L501 262 Q509 244 493 231Z" fill="{m}"/><path d="M110 316 Q162 367 351 354 Q432 349 477 322 L470 342 Q439 379 290 382 Q132 373 118 338Z" fill="{q}"/></g>
  <g id="cavity"><path d="M94 239 Q110 197 297 190 Q483 191 503 229 Q523 273 360 300 Q189 318 109 274 Q88 264 94 239Z" fill="{q}" stroke="{ink}" stroke-width="6"/><path d="M120 253 Q188 219 379 220 Q474 220 484 243 Q465 274 356 289 Q204 305 120 266Z" fill="{panel}"/><path d="M119 246 Q194 213 379 214 Q463 215 482 236" stroke="{ink}" stroke-width="7" fill="none" opacity=".55"/></g>
  <g id="contents" opacity="{1 if state else 0}" stroke="{ink}" stroke-width="3.5"><path d="M218 257Q222 241 253 238L288 238Q307 244 302 254Q290 270 254 272Q229 272 218 257Z" fill="{accent}"/><path d="M302 259Q313 237 343 238Q382 239 379 254Q375 271 337 275Q313 275 302 259Z" fill="{accent}"/><path d="M232 255l37 -5m52 7 35 -9" stroke="{q}" opacity=".55"/></g>
  <g id="rim"><path d="M100 238 Q128 197 298 194 Q478 193 500 232 Q515 271 363 295 Q179 312 102 268 Q91 257 100 238Z" fill="none" stroke="{l}" stroke-width="10"/><path d="M114 264Q213 303 361 286" fill="none" stroke="{panel}" stroke-width="3"/></g></svg>'''
 if kind=='stand-board':
  return root('')+f'''<g id="support" stroke="{ink}" stroke-width="6" stroke-linejoin="round"><path d="M365 244l27 -10 66 164 -24 15Z" fill="{q}"/><path d="M177 276l27 -3 -25 138 -34 -3Z M404 277l22 -1 4 143 -34 7Z" fill="{m}"/><path d="M178 346l251 9v20l-254 -12z" fill="{q}"/></g>
  <g id="frame" stroke="{ink}" stroke-width="6" stroke-linejoin="round"><path d="M128 128l28 -31 308 9 18 15 -3 171 -42 24 -309 -13Z" fill="{q}"/><path d="M128 128l28 -31 308 9 18 15 -43 24Z" fill="{l}"/><path d="M128 123l311 13 -2 180 -310 -13Z" fill="{m}"/></g>
  <g id="inset"><path d="M145 142l278 11 -2 145 -277 -13z" fill="{panel}" stroke="{q}" stroke-width="5"/></g>
  <g id="message"><text x="282" y="201" text-anchor="middle" font-family="DejaVu Sans" font-size="{min(28,430//max(1,len(tag)))}" font-weight="bold" fill="{ink}">{tag}</text><path d="M226 243h99m-20 -18 20 18 -20 18" transform="{'' if state else 'translate(557 0) scale(-1 1)'}" stroke="{q}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="365" cy="246" r="9" fill="{accent}" stroke="{ink}" stroke-width="2"/></g></svg>'''
 y=220+12*state
 return root('''<clipPath id="cupClip"><path d="M300 363 L369 363 L362 416 Q333 429 306 416Z"/></clipPath>''')+f'''<g id="body" stroke="{ink}" stroke-width="6" stroke-linejoin="round">
  <path d="M143 322 Q151 308 178 304 H379 Q406 305 418 326 L427 430 Q418 452 282 450 Q170 447 143 433Z" fill="#515867"/><path d="M147 411 Q265 440 424 412 L427 430 Q409 454 281 451 Q173 451 143 433Z" fill="#3C4551"/>
  <path d="M156 124 Q157 99 282 97 Q398 98 403 121 L392 317 Q389 346 282 349 Q176 347 167 321Z" fill="#D5ECE0" fill-opacity=".37"/>
 </g><g id="liquid">
  <path d="M162 {y} Q285 {y-31} 397 {y} L387 312 Q379 336 281 338 Q180 334 172 312Z" fill="{q}" opacity=".82"/><ellipse cx="280" cy="{y}" rx="117" ry="21" fill="{m}"/>
 </g><g id="glass-rim" stroke="{ink}" stroke-width="5.5">
  <path d="M152 118 Q155 90 280 87 Q389 87 407 113 L406 136 Q394 161 281 162 Q160 160 152 135Z" fill="url(#shellColor)"/><ellipse cx="279" cy="116" rx="125" ry="38" fill="url(#shellColor)"/>
  <path d="M234 88 L243 71 Q261 57 296 64 Q313 67 318 84 L318 94 Q266 109 234 88Z" fill="#515867"/>
  <path d="M168 154 L178 304 M184 165 L189 286 M378 167 L369 296" fill="none" stroke="#F8F3D2" stroke-width="4" opacity=".68"/>
 </g><g id="nameplate"><rect x="223" y="177" width="111" height="26" rx="5" fill="{panel}" fill-opacity=".92"/><text x="279" y="195" text-anchor="middle" fill="{ink}" font-family="DejaVu Sans" font-weight="bold" font-size="15">{tag}</text></g>
 <g id="tap" stroke="{ink}" stroke-width="5" stroke-linejoin="round"><path d="M276 280 H301 L301 301 L330 304 Q343 305 345 316 V334 H326 V321 L282 317Z" fill="url(#shellColor)"/><rect x="269" y="{264 if state else 258}" width="47" height="17" rx="8" fill="#515867"/></g>
 <g id="catch-cup" stroke="#8299A0" stroke-width="3"><path d="M300 363 L369 363 L362 416 Q333 429 306 416Z" fill="#DFEBE3" fill-opacity=".34"/><ellipse cx="335" cy="363" rx="35" ry="9" fill="none" stroke="#C8DED2"/></g>
 <g id="pour" opacity="{1 if state else 0}"><path d="M335 332 Q331 355 334 395" fill="none" stroke="{accent}" stroke-width="5" stroke-linecap="round"/><path d="M300 395 Q334 386 370 395 L370 422 H300Z" fill="{m}" clip-path="url(#cupClip)"/><ellipse cx="334" cy="394" rx="12" ry="3" fill="{accent}"/></g></svg>'''

def main():
 p=argparse.ArgumentParser(description=__doc__);m=p.add_mutually_exclusive_group(required=True)
 m.add_argument('--text');m.add_argument('--spec',type=Path);m.add_argument('--list',action='store_true')
 p.add_argument('--out',type=Path);p.add_argument('--preview',action='store_true',help='Render transparent PNGs with Inkscape if available')
 a=p.parse_args()
 if a.list:
  print(json.dumps({k:{'中文':v['name'],'匹配词':v['keywords'],'材质':v['materials']} for k,v in TYPES.items()},ensure_ascii=False,indent=2));return
 if not a.out:p.error('需要 --out')
 if a.out.exists() and (not a.out.is_dir() or any(a.out.iterdir())):p.error('为保护旧道具，请使用新的输出目录')
 try:
  data=json.loads(a.spec.read_text(encoding='utf-8')) if a.spec else {'name':a.text.replace('，',',').split(',',1)[0].strip(),'purpose':a.text}
  s,t=resolve(data)
 except (ValueError,TypeError,KeyError,AttributeError,OSError) as e:p.error(str(e))
 a.out.mkdir(parents=True,exist_ok=True)
 outputs=[];layers=[];render_errors=[]
 for i,stem in enumerate(('before','after')):
  art=svg(s,i);root=ET.fromstring(art)
  assert not any(n.tag.endswith(('}image','}foreignObject','}script')) for n in root.iter())
  f=a.out/(stem+'.svg');f.write_text(art,encoding='utf-8')
  layers.append([n.get('id') for n in root if n.get('id')]);outputs.append({'name':t['states'][i],'svg':f.name})
  if a.preview and shutil.which('inkscape'):
   image=a.out/(stem+'.png')
   run=subprocess.run(['inkscape',str(f),'--export-filename='+str(image)],capture_output=True)
   if run.returncode or not image.exists():render_errors.append(stem)
   else:outputs[-1]['preview']=image.name
  elif a.preview:render_errors.append('no_inkscape')
 if set(layers[0])!=set(layers[1]):raise ValueError('状态间的顶层组件键必须一致')
 card={**s,'states':outputs,'layer_ids':layers[0],'status':'two_static_states','review':'preview_error' if render_errors else 'rendered_awaiting_visual_review' if a.preview else 'svg_only_awaiting_render','reference_card':{'transferred':t['action'],'source':list(t['refs']),'palette':PALETTES[s['palette']],'material_note':'成片取色参考不等于固有色；其他值在原创资产中调整。'}}
 (a.out/'prop.json').write_text(json.dumps(card,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 print(json.dumps({'files':outputs,'card':'prop.json','render_errors':render_errors},ensure_ascii=False))
if __name__=='__main__':main()
