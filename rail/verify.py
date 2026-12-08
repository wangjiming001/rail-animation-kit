import json,sys,math,subprocess as sp
from pathlib import Path
p=Path(sys.argv[1]); q=json.loads((p/'shot-plan.json').read_text()); trace=json.loads((p/'render-trace.json').read_text()); e=q['eventFrames']; tr={x['f']:x for x in trace}
f=p/'picture.mp4'
pr=json.loads(sp.check_output(['ffprobe','-v','error','-count_frames','-show_entries','stream=codec_type,codec_name,nb_read_frames,r_frame_rate,duration','-of','json',str(f)]))['streams']
video=next(x for x in pr if x['codec_type']=='video'); assert int(video['nb_read_frames'])==q['frames'] and video['r_frame_rate']==f"{q['fps']}/1"
assert any(x['codec_type']=='audio' for x in pr)
assert not tr[e['reveal']-1]['revealed'] and tr[e['reveal']]['revealed']
assert tr[e['look']]['expression']>tr[e['reveal']]['expression']
for d in q['decisions'][1:]:
 a,b=(tr[d['in']-1],tr[d['in']]); assert a['view']!=b['view']
 assert all(a[k]==b[k] for k in ('set','palette','lighting','actor','prop','action'))
 assert math.dist(a['pan'],b['pan'])<.10
 assert max(a['supportGap']+b['supportGap'])<1e-7 and a['grip'] and b['grip']
for x in trace:
 if x['grip']:
  assert all(y>.029 for y in x['palmBelow']),x
  assert max(x['supportGap'])<1e-7,x
  assert x['tiltDeg']<12,x
assert not tr[e['held']-1]['grip'] and tr[e['held']]['grip']
# Listen for the tone using the decoded audio samples. Speech is allowed underneath.
import array
samples=array.array('f');samples.frombytes(sp.check_output(['ffmpeg','-v','error','-i',str(f),'-map','0:a:0','-ac','1','-ar','48000','-f','f32le','-']))
def energy(frm):
 s=0j
 for i in range(1600):
  # Chirp rate matches prepare.py's fixture; skip initial audio-envelope attack.
  n=i+400; s+=samples[round(frm*48000/q['fps'])+n]*complex(math.cos(math.tau*n/48000*(870-24*n/5100)),math.sin(math.tau*n/48000*(870-24*n/5100)))
 return abs(s)
a=[energy(x) for x in range(e['reveal']-3,e['reveal']+4)]
assert a[3]>1.35*max(a[:3])
skill_file=p/'resolved-shot-plan.json'
if skill_file.exists():
 q2=json.loads(skill_file.read_text()); skill=q2['appliedShotSkill']
 rows=[tr[i]['pov'] for i in range(skill['in'],skill['out'])]
 assert all(r['rule']==skill['id'] for r in rows)
 assert all(abs(n)<1 for xy in rows[0]['hands'] for n in xy)
 assert all(b['progress']>=a['progress'] and math.dist(a['camera'],b['camera'])<.23 for a,b in zip(rows,rows[1:]))
 first,near=(tr[skill[k]]['pov'] for k in ('pushIn','pushOut'))
 assert math.dist(near['camera'],near['target'])<.82*math.dist(first['camera'],first['target'])
result={'frames':q['frames'],'fps':q['fps'],'seconds':q['frames']/q['fps'],'cuts':[d['in'] for d in q['decisions'][1:]],'events':e,'streams':pr,'scope':'单片的源文件、渲染状态及解码校验；非全库资产覆盖。'}
(p/'qa.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');print(json.dumps(result,ensure_ascii=False))
