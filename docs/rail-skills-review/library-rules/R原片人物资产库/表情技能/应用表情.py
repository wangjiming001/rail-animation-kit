import argparse,copy,csv,json,math
from pathlib import Path
from xml.etree import ElementTree as ET
DIR=Path(__file__).resolve().parent; LIB=DIR.parent
NS='http://www.w3.org/2000/svg'; ET.register_namespace('',NS)
def tag(x):return '{'+NS+'}'+x
def add(g,t,**kw):return ET.SubElement(g,tag(t),{k.replace('_','-'):(f'{v:.3f}' if isinstance(v,float) else str(v)) for k,v in kw.items()})
INK='#2F292A'
# opening, lid curve, eye ring, brow lift L/R, brow slopes L/R,
# mouth width, mouth aperture, smile curve, offset, teeth, eye squeeze, sweat, tears
F={
 'neutral':   [1,.2,0,0,0,0,0,8,0,0,0,0,0,0,0],
 'look-side': [.76,.1,0,1,2,-2,1,5,0,1,-3,0,0,0,0],
 'skeptical': [.48,.05,0,-1,3,2,-2,8,0,1,4,0,0,0,0],
 'smirk':     [.57,.25,0,0,3,0,4,10,0,4,5,0,0,0,0],
 'smile':     [0,6,0,1,1,0,0,9,0,6,1,0,0,0,0],
 'laugh':     [.96,.2,0,4,3,1,0,18,9,6,0,1,0,0,0],
 'closed':    [0,0,0,0,0,0,0,7,0,0,0,0,0,0,0],
 'frown':     [.52,0,0,-2,-2,5,-5,8,0,-6,0,0,0,0,0],
 'wide-look': [1.15,0,1,5,5,1,-1,7,2,-2,0,0,0,0,0],
 'worried':   [1.16,0,0,5,5,-3,3,7,10,-3,0,0,0,1,0],
 'grit':      [.4,0,0,1,-1,5,-4,11,5,-1,1,1,.1,0,0],
 'pain':      [0,0,0,1,1,1,-1,7,8,-2,0,1,1,1,0],
 'cry':       [0,0,0,3,3,-1,1,10,0,-9,0,0,1,.25,1],
 'nervous':   [0,0,0,1,-1,0,0,4,1,-1,0,0,0,1,0],
}
# Extension slots: tongue, wavy lip, lip tilt, squared teeth.
F={name: values+[0,0,0,0] for name,values in F.items()}
F.update({
 'tongue-grin':[1.07,.05,.8,2,2,0,0,13,7,5,2,.6,0,0,0,1,0,0,0],
 'wavy-worry':[1.10,0,.55,6,5,-6,6,7,0,0,1,0,0,1,0,0,1,0,0],
 'round-grit':[1,.1,.95,1,-1,7,-6,12,6,-1,1,1,0,1,0,0,0,0,1],
 'tiny-pout':[.54,.1,0,1,-4,1,-2,4,0,-1,5,0,0,0,0,0,0,5,0],
 'weary':[.30,0,0,-1,-1,2,-1,10,0,-6,1,0,0,0,0,0,.7,0,0],
 'soft-open-smile':[.96,.2,0,3,3,0,0,5,3,0,0,0,0,0,0,0,0,0,0],
})
FX={'sweat-single','sweat-double','tear-trails','blush','heat-red','steam-puffs','pain-rays','heat-spots','eye-glow'}
BACK={'r25-window-purple-back'}
EYEWEAR={
 'r25-lab-round-glasses':'glasses','r25-cashier-curls':'glasses',
 'r25-bell-stripe-cap':'mono','r25-bank-officer':'aviator','r25-tree-watch-middle':'shades',
}
HAIRFACE={
 'r25-driver-cowboy':'moustache','r25-mine-top-hat':'moustache','r25-draw-hat-moustache':'moustache','r25-hall-gold-smith':'moustache',
 'r25-red-robed':'goatee','r25-hall-red-crown':'goatee','r25-hall-teal-crown':'goatee','r25-cart-robed-right':'beard',
}
MAP={
 'r-edison':'translate(49 135) scale(.81 .82)',
 'r-blue-bald':'matrix(.56 .16 -.20 .60 76.44 135.84)',
 'r-rail-worker':'translate(123 85) scale(1.295 1.48)',
 'r-emperor':'translate(108 207) scale(1.265 1.65)',
 'r-blue-inventor':'translate(95 313) scale(1.24 1.38)',
}
def strokes(g,d,w=3.3,ink=INK,fill='none',opacity=1):
 return add(g,'path',d=d,fill=fill,stroke=ink,stroke_width=w,stroke_linejoin='round',stroke_linecap='round',opacity=opacity)
def oval(g,x,y,rx,ry,fill,opacity=1,stroke='none',w=0):
 return add(g,'ellipse',cx=x,cy=y,rx=rx,ry=ry,fill=fill,opacity=opacity,stroke=stroke,stroke_width=w)
def build(nxt,prev,q):
 a,b=F[prev],F[nxt];return [(1-q)*x+q*y for x,y in zip(a,b)]
def render(layer,preset,gaze,kind,keep,mouth_shift=0,ink=INK,blink=0,fx_modes=None,strength=1,phase=0):
 op,curve,ring,bL,bR,sL,sR,mw,mh,smirk,off,teeth,sq,sweat,tears,tongue,wavy,tilt,square=preset
 if kind=='mono':
  bR=max(-1,bR);curve=max(0,curve)
 op*=1-blink;curve*=1-blink
 brow=add(layer,'g',id='expression-brows')
 eyes=add(layer,'g',id='expression-eyes')
 mask=add(layer,'g',id='expression-identity-detail')
 for n in keep:
  mask.append(n)
 mouth=add(layer,'g',id='expression-mouth')
 fx=add(layer,'g',id='expression-effects')
 for j,(x,lift,tilt) in enumerate(((79,bL,sL),(124,bR,sR))):
  if j==0 and kind=='mono':continue
  if kind!='mono':
   by=(98 if kind not in ('aviator','shades') else 96)-lift
   strokes(brow,f'M{x-10} {by+tilt:.2f} Q{x} {by-4:.2f} {x+10} {by-tilt:.2f}',3.4,ink)
  if kind in ('aviator','shades'):continue
  y=110
  if ring and kind not in ('glasses','mono'):
   oval(eyes,x,y,10+ring,10+2*ring,'none',ring,ink,2.5)
  if sq>.025:
   # A small squeeze starts gently, crossing into the angular closed eye.
   flip=1 if j==0 else -1
   strokes(eyes,f'M{x-8*flip} {y-5*sq:.2f} L{x+5*flip} {y+1:.2f} L{x-8*flip} {y+7*sq:.2f}',3.4,ink,opacity=min(1,sq*1.8))
  if sq<.85:
   if curve>0 or op<.88:
    strokes(eyes,f'M{x-8.2} {y+1:.2f} Q{x} {y-curve:.2f} {x+8.2} {y+1:.2f}',2.7,ink,opacity=max(.2,1-sq))
   if op>.075:
    amount=min(1,op);xadj=gaze[0]*5.1*amount
    yadj=gaze[1]*3.1*amount+(.5 if op<.8 else 0)
    r=3.8-ring*1.1
    oval(eyes,x+xadj,y+1+yadj,r,max(.5,op*5.2),ink,(1-sq)*min(1,op*2.75))
 cx=101+off;cy=132+mouth_shift
 if mh<.45:
  if wavy>.05:
   strokes(mouth,f'M{cx-mw:.2f} {cy+1:.2f} q{mw*.47:.2f} {-wavy*7:.2f} {mw*.88:.2f} {-wavy*2.5:.2f} t{mw*1.12:.2f} {2+wavy:.2f}',2.9,ink)
  else:
   strokes(mouth,f'M{cx-mw:.2f} {cy+off*.15-tilt*.32:.2f} Q{cx:.2f} {cy+smirk:.2f} {cx+mw:.2f} {cy-off*.45+tilt*.54:.2f}',3,ink)
 else:
  shape=f'M{cx-mw:.2f} {cy-mh*.32:.2f} Q{cx:.2f} {cy-mh*1.50:.2f} {cx+mw:.2f} {cy-mh*.32:.2f} Q{cx+mw*.9:.2f} {cy+mh*1.30:.2f} {cx:.2f} {cy+mh*.95:.2f} Q{cx-mw*.9:.2f} {cy+mh*.90:.2f} {cx-mw:.2f} {cy-mh*.32:.2f}Z'
  if square>.57:
   shape=f'M{cx-mw:.2f} {cy-mh:.2f} Q{cx:.2f} {cy-mh*1.25:.2f} {cx+mw:.2f} {cy-mh:.2f} L{cx+mw*.92:.2f} {cy+mh:.2f} Q{cx:.2f} {cy+mh*1.22:.2f} {cx-mw*.94:.2f} {cy+mh:.2f}Z'
  strokes(mouth,shape,1.4,ink,'#3E272C')
  if teeth>.02:
   strokes(mouth,f'M{cx-mw*.76:.2f} {cy-mh*.32:.2f} Q{cx:.2f} {cy-mh*.68:.2f} {cx+mw*.76:.2f} {cy-mh*.32:.2f} L{cx+mw*.61:.2f} {cy+mh*.16:.2f} Q{cx:.2f} {cy+mh*.41:.2f} {cx-mw*.62:.2f} {cy+mh*.13:.2f}Z',.75,ink,'#F8EEE7',teeth)
   div=3 if mw<=12 else 4
   for j in range(1,div):
    x=cx-mw*.61+2*mw*.61*j/div
    strokes(mouth,f'M{x:.2f} {cy-mh*.39:.2f}v{mh*.53:.2f}',.82,ink,opacity=teeth)
  if tongue>.02:
   drop=10*tongue
   strokes(mouth,f'M{cx-4:.2f} {cy+mh*.44:.2f} Q{cx+1:.2f} {cy+mh*.08:.2f} {cx+7:.2f} {cy+mh*.42:.2f} L{cx+6:.2f} {cy+mh*.35+drop:.2f} Q{cx:.2f} {cy+mh*.56+drop:.2f} {cx-4:.2f} {cy+mh*.30+drop:.2f}Z',1.25,ink,'#E88495',tongue)
 if fx_modes is not None:
  apply_fx(layer,fx,fx_modes,strength,phase,kind,gaze)
  return
 if sweat>.02:
  strokes(fx,'M141 93 Q144 85 147 81 Q148 90 153 97 Q156 107 148 109 Q139 108 141 93Z',1.8,'#304B64','#99CDE0',sweat)
 if tears>.02:
  for x in (80,123):
   strokes(fx,f'M{x} 118q-4 14 -1 25',4.5,'#72B9D5','none',tears)
def apply_fx(layer,front,modes,amount,t,kind,gaze):
 if amount<=0:return
 t=max(0,min(1,t))
 under=ET.Element(tag('g'),{'id':'expression-fx-under'})
 layer.insert(0,under)
 defs=add(under,'defs')
 clip=add(defs,'clipPath',id='fx-safe-skin-clip')
 add(clip,'path',d='M53 107 Q81 98 102 90 Q124 97 148 104 Q156 129 140 146 Q122 160 101 159 Q66 158 54 139Z')
 skin=add(under,'g',clip_path='url(#fx-safe-skin-clip)')
 def fxg(name,back=False):
  return add(skin if back else front,'g',id='fx-'+name)
 def softspot(g,key,x,y,rx,ry,color,op):
  defs=add(g,'defs');grad=add(defs,'radialGradient',id='gradient-fx-'+key)
  add(grad,'stop',offset=0,stop_color=color,stop_opacity=op)
  add(grad,'stop',offset='.60',stop_color=color,stop_opacity=op*.82)
  add(grad,'stop',offset=1,stop_color=color,stop_opacity=0)
  oval(g,x,y,rx,ry,'url(#gradient-fx-'+key+')')
 if 'heat-red' in modes:
  softspot(fxg('heat-red',True),'heat',101,118,48,47,'#F03736',amount*.82)
 if 'blush' in modes:
  g=fxg('blush',True)
  for j,x in enumerate([66,137]):softspot(g,'cheek'+str(j),x,124,14,9,'#F27082',amount*.68)
 if 'heat-spots' in modes:
  g=fxg('heat-spots',True)
  for x,y,r in [(59,107,4),(147,110,4.8),(134,140,4.6),(72,137,3.5),(112,88,3.2)]:
   oval(g,x,y,r,r*.95,'#EE8F9D',amount*.78,'#AB536A',1.2)
 if 'sweat-single' in modes or 'sweat-double' in modes:
  g=fxg('sweat')
  for x,y,s in [(147,91,1)]+([(61,94,.72)] if 'sweat-double' in modes else []):
   z=add(g,'g',transform=f'translate({x+t*1.5:.2f} {y+t*12:.2f}) scale({s})')
   strokes(z,'M0 -12 Q1 -5 5 0 Q8 8 2 11 Q-6 13 -7 6 Q-8 -1 0 -12Z',1.8,'#314C64','#9BCFE6',amount)
   strokes(z,'M-3 2 q-1 4 2 5',1.35,'#E3F0F4',opacity=amount*.9)
 if 'tear-trails' in modes and kind not in ('shades','aviator'):
  g=fxg('tear-trails')
  for x in ([124] if kind=='mono' else [79,124]):
   y=117;end=1+23*t
   strokes(g,f'M{x} {y} q-2 {end*.43:.2f} 1 {end:.2f}',4.3,'#71B9DA',opacity=amount*(.88-.15*t))
   oval(g,x+1,y+end,2.8,3.3,'#AEDDED',amount*.82)
 if 'pain-rays' in modes:
  g=fxg('pain-rays')
  for i,(x,y,dx,dy) in enumerate([(142,65,8,-12),(151,78,11,-10),(157,92,13,-6)]):
   k=.6+.55*t
   strokes(g,f'M{x+6*t:.2f} {y-4*t:.2f} l{dx*k:.2f} {dy*k:.2f}',4.2,'#E35D55',opacity=amount*(1-t*.46))
 if 'steam-puffs' in modes:
  g=fxg('steam-puffs')
  for x,y,r in [(39,74,4.5),(29,64,5.5),(26,50,7),(160,74,3.8),(170,60,5.4),(174,45,7)]:
   yy=y-20*t
   oval(g,x,yy,r*(1+t*.21),r*.78,'#F4F1E9',amount*(1-.76*t),'#555764',1)
   oval(g,x-r*.51,yy+.8,r*.59,r*.66,'#F4F1E9',amount*(1-.76*t))
 if 'eye-glow' in modes and kind not in ('shades','aviator'):
  g=fxg('eye-glow')
  for x in ([124] if kind=='mono' else [79,124]):
   x+=gaze[0]*4; y=111+gaze[1]*2.3
   oval(g,x,y,6.5+t*1.2,6.5+t*1.2,'#42A4F6',amount*.33)
   oval(g,x,y,4.4,4.5,'#176DC9',amount,'#9EFAFF',1)
   oval(g,x-.9,y-.8,1.6,1.6,'#ECFFFF',amount)
def variant(asset,prev,after=None,q=0,gaze=(0,0),blink=0,library=LIB,fx_modes=None,strength=1,phase=0):
 rows={r['id']:r for r in json.loads((library/'角色索引.json').read_text())['characters']}
 if asset in BACK:raise ValueError('原资产是背影，没有可调用的可见五官')
 if asset not in rows:raise ValueError('只支持已入库的角色 ID，不会生成替代人物')
 src=library/rows[asset]['asset'];root=ET.parse(src).getroot()
 if prev=='original' and after is None:return root
 node=next((g for g in root if g.get('id')=='expression'),None)
 motion=''
 carry=[];kind=EYEWEAR.get(asset,'none')
 shift=4 if asset in HAIRFACE else 0
 if node is not None:
  target=node
  if not len(node):raise ValueError('当前视角没有原脸可改')
  if len(node)==1 and node[0].tag==tag('g'):
   target=node[0];motion=target.get('transform','')
  active=list(target)
  if kind in ('glasses','mono','aviator','shades'):
   n={'glasses':3,'mono':1,'aviator':4,'shades':2}[kind]
   carry=[copy.deepcopy(x) for x in active[:n]]
  if asset in HAIRFACE:
   num=2 if HAIRFACE[asset]=='beard' else 1
   carry.extend(copy.deepcopy(x) for x in active[-num:])
  for x in list(node):node.remove(x)
 else:
  if asset=='r-rail-worker':
   parent=next(x for x in root if x.get('id')=='face-and-hair')
   for x in list(parent)[-2:]:parent.remove(x)
   node=add(parent,'g',id='expression')
  elif asset in ('r-emperor','r-blue-inventor'):
   parent=[x for x in root if x.tag==tag('g')][-1]
   n=5 if asset=='r-emperor' else 3
   for x in list(parent)[-n:]:parent.remove(x)
   node=add(parent,'g',id='expression')
  else:raise ValueError('此旧版资产无独立表情定位；不能默认套脸')
 trans=MAP.get(asset,motion)
 inner=add(node,'g',transform=trans) if trans else node
 selected=build(after or prev,prev,q)
 render(inner,selected,gaze,kind,carry,mouth_shift=shift,blink=blink,fx_modes=fx_modes,strength=strength,phase=phase)
 return root
def main():
 p=argparse.ArgumentParser()
 p.add_argument('role')
 p.add_argument('--expression',choices=['original',*F],default='neutral')
 p.add_argument('--next',choices=list(F))
 p.add_argument('--blend',type=float,default=0)
 p.add_argument('--gaze',nargs=2,type=float,default=(0,0))
 p.add_argument('--blink',type=float,default=0)
 p.add_argument('--fx',default='auto',help='auto、none，或逗号分隔的独立效果：'+', '.join(sorted(FX)))
 p.add_argument('--fx-intensity',type=float,default=1)
 p.add_argument('--fx-phase',type=float,default=0)
 p.add_argument('--out',type=Path,required=True)
 p.add_argument('--library',type=Path,default=LIB)
 a=p.parse_args()
 if not (0<=a.blend<=1 and 0<=a.blink<=1 and all(-1<=n<=1 for n in a.gaze)):p.error('混合、眨眼取 0–1，视线取 −1～1')
 if a.out.exists():p.error('请使用新的输出文件，不覆盖任何已有角色')
 fx=None if a.fx=='auto' else [] if a.fx=='none' else list(dict.fromkeys(a.fx.split(',')))
 if fx is not None and set(fx)-FX:p.error('未知特效：'+str(set(fx)-FX))
 if not (0<=a.fx_intensity<=1 and 0<=a.fx_phase<=1):p.error('特效力度和动画阶段须在 0 到 1 之间')
 if a.expression=='original' and (a.next or a.blink or any(a.gaze) or fx is not None):p.error('original 只用于原样输出')
 lib=a.library.resolve()
 if a.out.resolve().is_relative_to(lib/'assets'):p.error('表情输出不要写进底稿资产目录')
 try:
  svg=variant(a.role,a.expression,a.next,a.blend,tuple(a.gaze),a.blink,lib,fx,a.fx_intensity,a.fx_phase)
 except (ValueError,KeyError,OSError) as e:p.error(str(e))
 a.out.write_text(ET.tostring(svg,encoding='unicode')+'\n',encoding='utf-8')
if __name__=='__main__':main()
