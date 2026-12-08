"""Reuse crops of actual registered editable SVG layers, not a whole frame or a blank stand-in."""
import copy,hashlib,json,sys,xml.etree.ElementTree as E
from pathlib import Path
src,out=map(Path,sys.argv[1:])
root=E.parse(src).getroot()
layers={x.get('id'):x for x in root if x.get('id')}
ns='http://www.w3.org/2000/svg'
E.register_namespace('',ns)
export=Path('public/native-mine');export.mkdir(parents=True,exist_ok=True)
spec=[('plank','side-retaining-wall','38 284 59 56'),('rock','irregular-rock-vault','160 10 133 74')]
result={}
for slot,name,viewbox in spec:
    if name not in layers:raise SystemExit('缺少素材原图层 '+name)
    r=E.Element('{'+ns+'}svg',{'viewBox':viewbox,'width':'512','height':'288'})
    for d in root:
        if d.tag.endswith('}defs'):r.append(copy.deepcopy(d))
    r.append(copy.deepcopy(layers[name]))
    payload=E.tostring(r,encoding='utf-8',xml_declaration=True)
    file=export/('cave-'+slot+'.svg');file.write_bytes(payload)
    result[slot]={'file':str(file.relative_to(Path('public'))),'layer':name,'sha256':hashlib.sha256(payload).hexdigest()}
out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
