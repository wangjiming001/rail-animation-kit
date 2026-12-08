#!/usr/bin/env python3
"""Render reusable layered SVG character assets from an explicit brief."""
import argparse, html, json, re
from pathlib import Path
from xml.etree import ElementTree as ET

HEADS={
 'flat-cap': ('M114 143 Q114 101 170 96 Q248 78 291 111 L308 137 Q289 153 244 146 Q188 151 124 153 Q100 153 103 146Z', 'M121 132 Q193 110 282 126 L298 137 Q257 131 215 138 L122 148Z'),
 'asym-quiff': ('M127 190 Q110 147 132 114 Q153 91 181 99 Q220 79 233 55 Q247 67 240 92 Q259 83 282 66 Q280 98 264 112 Q295 126 278 155 L263 169 Q254 145 222 132 Q199 154 151 151 L142 188Z', 'M130 138 Q147 112 180 113 Q158 135 144 155Z'),
 'low-bun': ('M130 192 Q111 182 113 164 Q87 158 94 137 Q99 120 123 124 Q135 91 188 91 Q257 90 274 139 L273 166 Q244 149 229 126 Q207 157 146 152 L144 199Z', 'M126 139 Q160 106 213 109 Q191 126 148 140Z'),
}
FACES={
 'round':'M127 146 Q138 105 198 103 Q258 105 275 147 Q293 194 264 232 Q239 262 197 260 Q148 260 125 223 Q106 188 127 146Z',
 'long':'M140 151 Q148 106 199 102 Q248 102 265 149 Q282 192 257 235 Q238 267 197 265 Q157 263 140 235 Q114 196 140 151Z',
 'broad':'M122 151 Q137 112 192 110 Q253 105 270 145 Q294 185 276 223 Q263 251 201 255 Q147 255 124 228 Q103 196 122 151Z',
}
UNIFORMS={
 'reflective-vest':('M163 261 L181 263 L199 284 L216 263 L235 258 L265 285 L248 317 L253 373 Q205 391 150 371 L154 311 L134 290Z','M145 284 L163 269 L171 270 L165 301 L156 311 L155 320 L144 302Z M232 267 L243 266 L254 275 L261 288 L248 311 L243 299Z M196 287l5 0 1 94 -6 0z','M166 291 L175 279 L179 285 L178 331 L227 331 L225 282 L234 272 L240 319 L239 342 L165 345Z M166 353 L239 350 L239 358 L164 362Z'),

 'short-vest':('M164 264 Q180 260 199 267 Q216 263 237 263 L265 289 L247 315 L246 368 Q200 386 154 371 L153 316 L136 296Z','M161 273 L198 296 L232 272 L217 287 L198 317 L178 290Z','M221 319h23v23l-12 6 -12 -6z'),
 'work-apron':('M165 259 Q197 268 225 259 Q249 263 259 288 L242 309 L249 378 Q194 398 149 378 L157 311 L137 290Z','M166 270h12l-4 33h46l-1 -33h11l8 107q-36 14 -77 0z','M181 332h40v24q-19 12 -40 0z'),
 'long-coat':('M161 262 Q194 274 231 260 L254 286 L238 311 L263 394 L212 404 L193 392 L174 404 L135 394 L156 308 L137 288Z','M166 266 L195 307 L226 266 L215 309 L197 331 L178 309Z','M219 334l25 3 -2 19 -24 -2z'),
}
REFS={
 'reflective-vest':('fRiuArwaa5E',24,'帽和反光马甲建立职业剪影；条带为衣料的一部分'),
 'flat-cap':('7xS87iActkU',55,'横向头饰形成头部主形'),
 'asym-quiff':('t3OXkhlI6NQ',38,'额发外轮廓建立辨识度'),
 'low-bun':('GM9UKnZ6JFw',16,'改变头侧和头后轮廓，不止换内线'),
 'short-vest':('fRiuArwaa5E',24,'职业马甲是独立裁片，反光细节次于主面'),
 'work-apron':('QlDPMzGmYac',6,'背带与衣身分色，同一件衣服保留自己的轮廓'),
 'long-coat':('LC8hYwUZ-kU',32,'长外衣与短衣形成可见下摆差异'),
}
PAT=re.compile(r'^#[a-fA-F0-9]{6}$')
EXP={
 'neutral':'<path d="M158 176l22 -2m38 0 22 2"/><path d="M162 193q7 -9 16 0m44 0q8 -9 16 0"/><path d="M190 224q10 3 20 0"/>',
 'focused':'<path d="M157 177l22 6m42 -2 20 -5"/><path d="M160 195h19m43 0h18"/><path d="M194 225l16 -3"/>',
 'pleased':'<path d="M157 175q13 -7 23 -1m40 0q10 -6 21 0"/><path d="M161 193q8 -10 17 0m45 0q8 -10 16 0"/><path d="M187 221q14 14 28 -2"/>',
}
def load(s):
 for k,choices in [('headwear',HEADS),('face',FACES),('uniform',UNIFORMS)]:
  if s.get(k) not in choices: raise ValueError('请选择 '+k+': '+', '.join(choices))
 if not isinstance(s.get('name'),str) or not s['name'].strip():raise ValueError('需要角色名称')
 if s.get('accessory','none') not in ('none','glasses'):raise ValueError('accessory 仅支持 none 或 glasses')
 for k in ('hair','hair_light','head','main','shadow','accent'):
  if not PAT.fullmatch(s.get('palette',{}).get(k,'')):raise ValueError('缺少明确色卡：'+k)
 if not isinstance(s.get('expressions'),list) or len(s['expressions'])!=2 or len(set(s['expressions']))!=2 or any(e not in EXP for e in s['expressions']):raise ValueError('指定两个不同表情: '+', '.join(EXP))
 return s
def draw(s,e):
 p=s['palette']; hair,hl,skin,main,shade,accent=(p[k] for k in ('hair','hair_light','head','main','shadow','accent'))
 h,b=HEADS[s['headwear']];u,trim,pocket=UNIFORMS[s['uniform']]
 name=html.escape(s['name'])
 glasses='<circle cx="171" cy="194" r="18"/><circle cx="229" cy="194" r="18"/><path d="M189 192q11 -7 22 0" />' if s.get('accessory')=='glasses' else ''
 return f'''<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500" role="img"><title>{name}</title>
 <g id="legs" fill="none" stroke="#322B32" stroke-width="8" stroke-linecap="round"><path d="M179 363l-7 60 -18 12m65 -72 8 61 21 5"/></g>
 <g id="arms" fill="none" stroke="#322B32" stroke-width="7" stroke-linecap="round"><path d="M151 293l-24 40 10 29m113 -69 21 40 -7 27"/><circle cx="137" cy="364" r="7" fill="{skin}"/><circle cx="264" cy="363" r="7" fill="{skin}"/></g>
 <g id="outfit" stroke="#322B32" stroke-width="5" stroke-linejoin="round"><path d="{u}" fill="{main}"/><path d="{trim}" fill="{shade}" stroke-width="2.5"/><path d="{pocket}" fill="{accent}" stroke-width="2.5"/></g>
 <g id="face"><path d="{FACES[s['face']]}" fill="{skin}" stroke="#322B32" stroke-width="6"/><path d="M263 166 Q281 214 249 239 Q231 254 206 255 Q248 233 255 202 Q261 184 263 166Z" fill="#645368" opacity=".13"/></g>
 <g id="hair-or-hat"><path d="{h}" fill="{hair}" stroke="#322B32" stroke-width="5.5" stroke-linejoin="round"/><path d="{b}" fill="{hl}"/></g>
 <g id="expression" fill="none" stroke="#352C33" stroke-width="5.2" stroke-linecap="round">{EXP[e]}<circle cx="172" cy="198" r="4.1" fill="#352C33" stroke="none"/><circle cx="229" cy="198" r="4.1" fill="#352C33" stroke="none"/></g>
 <g id="accessory" stroke="#443742" stroke-width="3.2" fill="none">{glasses}</g>
 </svg>'''
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--spec',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
 try: 
  s=load(json.loads(a.spec.read_text(encoding='utf-8')))
  if a.out.exists() and (not a.out.is_dir() or any(a.out.iterdir())):raise ValueError('使用新的输出目录')
  outputs=[(e,draw(s,e)) for e in s['expressions']]
  layers=[[n.get('id') for n in ET.fromstring(svg) if n.get('id')] for _,svg in outputs]
  assert layers[0]==layers[1]
 except (ValueError, OSError, TypeError, AttributeError) as e:p.error(str(e))
 a.out.mkdir(parents=True,exist_ok=True)
 for e,svg in outputs:(a.out/(e+'.svg')).write_text(svg,encoding='utf-8')
 card={**s,'layer_ids':layers[0],'states':{e:e+'.svg' for e,_ in outputs},'reference_notes':[REFS[s['headwear']],REFS[s['uniform']],('PL-Yro2meY4',37,'表情独立于外形与服装')],'color_note':'原创固有色；引用是形状和颜色面积关系，不是原片色值','status':'front-static-svg'}
 (a.out/'character.json').write_text(json.dumps(card,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
if __name__=='__main__':main()
