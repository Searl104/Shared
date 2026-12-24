# Turns hypbr maps into three greyscale swatches (0.5 = leave the paint alone): basalt relief, sand relief, basalt face.
import numpy as np, base64, io, sys
from PIL import Image
H='maps/'; N=512
g=lambda m,f:np.asarray(Image.open(f'{H}{m}/{f}.png').convert('RGB'),float)/255
sun=np.array([.74,.46,-.46]); sun/=np.linalg.norm(sun)
lum=lambda a:a@[.3,.59,.11]
def relief(m,bump,mottle,ao):
    n=g(m,'normal')*2-1; w=np.stack([n[...,0]*bump,n[...,2],-n[...,1]*bump],-1); w/=np.linalg.norm(w,axis=-1,keepdims=True)
    lit=w@sun/sun[1]; a=lum(g(m,'albedo_delit')); return lit*(a/a.mean())**mottle*g(m,'ao')[...,0]**ao
def even(x,spread):
    x=x/x.mean()-1; return np.clip(.5+x/(x.std()+1e-6)*spread,0,1)
a=lum(g('volcanic_basalt_rock','albedo_delit')); s=lum(g('honed_basalt_slab','albedo_delit'))
face=(a/a.mean())**1.6*g('volcanic_basalt_rock','ao')[...,0]*(s/s.mean())**.8*(.7+.6*g('volcanic_basalt_rock','height')[...,0])
rows=[even(relief('volcanic_basalt_rock',.9,1.5,1.2),.15),even(relief('black_volcanic_sand',.55,1.3,.5),.13),even(face,.14)]
for r in rows: # seam check: wrap-around step against ordinary neighbouring steps
    print('seam ratio %.2f %.2f'%(abs(r[0]-r[-1]).mean()/abs(np.diff(r,axis=0)).mean(),abs(r[:,0]-r[:,-1]).mean()/abs(np.diff(r,axis=1)).mean()),end=' | ')
im=Image.fromarray((np.concatenate(rows)*255).astype('uint8'))
b=io.BytesIO(); im.save(b,'WEBP',quality=int(sys.argv[1]) if len(sys.argv)>1 else 22,method=6); print('KB',len(b.getvalue())//1024)
im.save('grain.png'); open('grain.js','w').write('const GRAIN = "data:image/webp;base64,%s";\n'%base64.b64encode(b.getvalue()).decode())
