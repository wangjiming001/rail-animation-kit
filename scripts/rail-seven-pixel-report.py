"""Compare one changed skill at a time against the identical native baseline frame."""
from pathlib import Path
import json,sys
from PIL import Image,ImageChops
d=Path(sys.argv[1])
proof=json.loads((d/'runtime.json').read_text())
for skill,row in proof.items():
    before=Image.open(d/f"baseline-{row['frame']}.png").convert('RGB')
    after=Image.open(d/f"{skill}.png").convert('RGB')
    if before.size!=after.size: raise SystemExit('wrong comparison size')
    channels=ImageChops.difference(before,after).split()
    max_diff=ImageChops.lighter(channels[0],ImageChops.lighter(channels[1],channels[2]))
    count=sum(max_diff.histogram()[9:])
    if count<20: raise SystemExit(f'{skill}: fewer than 20 visibly changed pixels')
    row['changedPixelsGt8']=count
    row['width'],row['height']=after.size
print(json.dumps(proof,indent=2))
