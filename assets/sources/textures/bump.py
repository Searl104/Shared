# The slopes of basalt and of black sand, for bumps that turn with the light: four grey sheets one above another, 0.5 = level.
# Basalt across and down, then sand across and down. They match grain.py's swatches spot for spot, so each bump lies on its own painted pit.
import numpy as np, base64, io, sys
from PIL import Image
STEEP=0.9 # the steepest slope kept; the loader and the shaders call this 1
def slopes(m,wide):
    n=np.asarray(Image.open(f'maps/{m}/normal.png').convert('RGB'),float)/255*2-1
    for s in (n[...,0]/np.maximum(n[...,2],.2),-n[...,1]/np.maximum(n[...,2],.2)):
        s=(s-s.mean())*wide; print('spread %.3f, cut off %.3f%%'%(s.std(),(abs(s)>STEEP).mean()*100),end=' | '); yield np.clip(.5+s/STEEP*.5,0,1)
sheet=np.concatenate([*slopes('volcanic_basalt_rock',1.35),*slopes('black_volcanic_sand',1.5)])
im=Image.fromarray((sheet*255).round().astype('uint8')); b=io.BytesIO(); im.save(b,'WEBP',quality=int(sys.argv[1]) if len(sys.argv)>1 else 30,method=6); print('KB',len(b.getvalue())//1024)
back=np.asarray(Image.open(b).convert('L'),float)/255; print('kept after packing %.2f'%np.corrcoef(back.ravel(),sheet.ravel())[0,1])
open('bump.js','w').write('const BUMP = "data:image/webp;base64,%s"; // slopes of stone and sand, from assets/sources/textures/bump.py\n'%base64.b64encode(b.getvalue()).decode())
