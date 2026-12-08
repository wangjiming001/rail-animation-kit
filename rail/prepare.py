import argparse,ast,json,math,shutil,subprocess,wave,struct,xml.etree.ElementTree as ET
from pathlib import Path
p=argparse.ArgumentParser()
for a in ['brief','library','out','piper','voice-model','director']:p.add_argument('--'+a,type=Path,required=True)
a=p.parse_args()
out=a.out.resolve()
out.mkdir(parents=True,exist_ok=True)
read=lambda p:json.loads(p.read_text(encoding='utf8'))
save=lambda p,x:p.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
b=read(a.brief); lib=a.library; ch=lib/'R原片人物资产库'; ob=lib/'R原片道具资产库'
styles=read(Path(__file__).with_name('styles.json'))
def lookup(d,k,where):
 if k not in d:raise SystemExit(f'{where}：找不到 {k}')
 return d[k]
selection=lookup(styles['intents'],b.get('intent'),'未指定已接入的剧情用途，不允许默认工作间')
for key in ('set','palette','lighting'):
 if key in b and b[key]!=selection[key]:raise SystemExit(f'剧情用途与 {key} 不匹配')
 b[key]=selection[key]
env=lookup(styles['sets'],b['set'],'镜1：场景未接')
candidate=lookup({c['id']:c for c in read(lib/'环境配置蒸馏'/'环境组件候选.json')['kits']},b['set'],'场景参考卡')
palette=lookup(styles['palettes'],b['palette'],'镜1：色卡未接')
lights=lookup(styles['lights'],b['lighting'],'镜1：灯光未接')
actors={c['id']:c for c in read(ch/'角色索引.json')['characters']}
actor=lookup(actors,b['role'],'镜1/3：人物未入库')
props={v['id']:v for v in read(ob/'道具索引.json')}
prop=lookup(props,b['prop'],'镜2：道具未入库')
motion=ch/'动作与节奏技能'
card=lookup({v['id']:v for v in read(motion/'身体动作卡.json')['cards']},b['action'],'镜2：没有动作卡')
if card['id']!='two_hand_sift' or card['actor']!=b['role'] or b['prop'] not in card['props']:
 raise SystemExit(f"镜2：{b['action']} 没有与 {b['role']} / {b['prop']} 一起校准的双手触点，禁止替用")
for k in env['contextProps']:lookup(props,k,'镜1：环境道具未入库')
if env.get('receiver'):
 receiver=lookup(props,env['receiver'],'镜1：缺接砂桶')
 env={**env,'receiverColors':receiver['color_area']}
 if len(env['receiverColors'])<3:raise SystemExit('接砂桶缺入库材质色样')
if len(b['voice'])!=3 or b['fps']!=24:raise SystemExit('本入口需要三句旁白、24fps')
# Pull the authoritative spline knots, not a hand-transcribed approximation.
tree=ast.parse((motion/'scripts'/'扩充动作.py').read_text())
node=next(n for n in ast.walk(tree) if isinstance(n,ast.If) and ast.unparse(n.test)=="id == 'two_hand_sift'" and any(isinstance(x,ast.Assign) and ast.unparse(x.targets[0])=='px' for x in n.body))
curves={ast.unparse(n.targets[0]):ast.literal_eval(n.value.args[1]) for n in node.body if isinstance(n,ast.Assign) and ast.unparse(n.targets[0]) in ('px','py','theta')}
assert len(curves)==3
public=out/'public'; public.mkdir(exist_ok=True)
ns='http://www.w3.org/2000/svg'; ET.register_namespace('',ns)
def split(src,dst,keep):
 root=ET.parse(src).getroot(); x,y,w,h=map(float,root.attrib['viewBox'].split())
 root.set('width',str(round(3*w)));root.set('height',str(round(3*h)))
 for item in list(root):
  if item.get('id') and item.get('id') not in keep:root.remove(item)
 ET.ElementTree(root).write(dst,encoding='utf-8')
src=ch/actor['asset']; split(src,public/'body.svg',{'outfit','legs'})
for i in range(13):
 name0,name1=('idle','focus') if i<=6 else ('focus','result')
 g=i/6 if i<=6 else (i-6)/6
 v0=b['expressions'][name0];v1=b['expressions'][name1]
 gxy=[str(x+(y-x)*g) for x,y in zip(v0['gaze'],v1['gaze'])]
 dst=out/f'expr-{i}.svg'
 if dst.exists():dst.unlink()
 subprocess.run(['python',str(ch/'表情技能'/'应用表情.py'),b['role'],'--library',str(ch),'--expression',v0['preset'],'--next',v1['preset'],'--blend',str(g),'--gaze',*gxy,'--fx',v1['fx'],'--out',str(dst)],check=True)
 split(dst,public/f'head-{i}.svg',{'face','headwear-or-hair','expression'})
shutil.copyfile(ob/prop['asset'],public/'hero.svg')
for i,k in enumerate(env['contextProps']):shutil.copyfile(ob/props[k]['asset'],public/f'context-{i}.svg')
length=[]
for i,line in enumerate(b['voice']):
 f=public/f'voice-{i}.wav'
 subprocess.run([str(a.piper),'-m',str(a.voice_model),'-f',str(f)],input=line+'\n',text=True,check=True,capture_output=True)
 with wave.open(str(f),'rb') as wf:length.append(math.ceil(24*wf.getnframes()/wf.getframerate()))
rate=48000
for fn,hz,amp in [('reveal',870,4900),('move',166,2900)]:
 with wave.open(str(public/f'{fn}.wav'),'wb') as f:
  f.setparams((1,2,rate,0,'NONE','not compressed'))
  f.writeframes(b''.join(struct.pack('<h',round(amp*math.sin(i/rate*math.tau*(hz-24*i/5100))*min(1,i/400,(5100-i)/850)*math.exp(-i/2500))) for i in range(5100)))
start=[6,6+length[0]+10,0]; start[2]=start[1]+length[1]+8
frames=start[2]+length[2]+10
cutA=start[1]-23; reveal=start[1]+14; cutB=start[2]-5
events={'held':cutA-11,'reveal':reveal,'look':start[2]+10}
I={'title':b['title'],'fps':24,'timing':'voice-aligned','events':events,
'views':[{'id':k,'angle':ang,'size':sz,'sees':sees,'leads':[lead]} for k,ang,sz,sees,lead in [
 ('setup','矿道斜面' if env.get('receiver') else '工作台正斜面','中景',['actor','pan','receiver' if env.get('receiver') else 'bench','hands'],'space'),
 ('hands','同侧较近、略俯','道具近景',['pan','hands','particle'],'reveal'),
 ('reaction','台边回看人物','人物中近景',['actor','pan','eyes'],'response')]],
'beats':[{'id':k,'in':lo,'out':hi,'phase':ph,'lead':l,'newInfo':note,'mustShow':must,'mustHide':hide,'when':ev,'readFrames':n} for k,lo,hi,ph,l,note,must,hide,ev,n in [
 ('pick',0,cutA,'建立','space','盘下有接砂桶，双手从桶沿托住同一件盘。' if env.get('receiver') else '盘先在台面，双手接住同一件东西。',['actor','pan','hands'],['particle'],'held',6),
 ('evidence',cutA,cutB,'操作与结果','reveal','镜头接住摇动，亮粒在盘内显露。',['hands','pan','particle'],[],'reveal',12),
 ('confirm',cutB,frames,'人物反馈','response','动作收住，眼睛落在盘上。',['actor','eyes','pan'],[],'look',15)]]}
save(out/'director-input.json',I)
decision=json.loads(subprocess.check_output(['node',str(a.director),str(out/'director-input.json')],text=True))
save(out/'shot-plan.json',{**decision,'frames':frames,'set':b['set'],'paletteId':b['palette'],'lightingId':b['lighting'],'actorId':b['role'],'propId':b['prop'],'actionId':b['action'],'surroundIds':env['contextProps'],'setConfig':env,'palette':palette,'lights':lights,'cameras':styles['mineCameras' if env.get('receiver') else 'cameras'],'selection':{'intent':b['intent'],**selection},'curves':curves,'eventFrames':{**events,'reach':cutA-31,'rock':cutA-2,'settle':cutB-1},'voices':[{'text':s,'start':t,'frames':n} for s,t,n in zip(b['voice'],start,length)],'sounds':[{'id':'move','frame':cutA-2},{'id':'reveal','frame':reveal}],'provenance':{'setReference':candidate['examples'],'motionReference':card['source'],'motionFrames':card['range'],'roleReference':actor['reference'],'propReference':prop['source_url'],'lightStatus':'按已确认法则制作的可运行参数，未声称恢复原片参数'}})
print(b['title'],frames,'frames',events, 'cuts',cutA,cutB)
