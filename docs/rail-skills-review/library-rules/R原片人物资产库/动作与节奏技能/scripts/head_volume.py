import numpy as np
from PIL import Image,ImageFilter
W,H=540,960
def vec(x,y,z):return np.array([x,y,z],float)
def unit(x):return x/np.linalg.norm(x)
def ease(t):t=max(0,min(1,t));return t*t*(3-2*t)
def proj(cam,p):
 X=p-cam[0];z=np.dot(X,cam[3]);assert z>0
 return (float(W/2+cam[4]*np.dot(X,cam[1])/z),float(H*.50-cam[4]*np.dot(X,cam[2])/z))
def rounded_head(im,tex,cam,right,up,front,neck):
 # Trace camera rays through a rounded head (depth 0.94 world units).
 # Sample only the existing art on the front hemisphere; continue hair/skin around the side.
 ctr=neck+.558*up+.045*front
 rgb=np.asarray(tex.convert('RGBA'))
 ypos,xpos=np.where(rgb[:,:,3]>220)
 ymax,ymin=int(ypos.max())-6,int(ypos.min())+6
 starts,ends=[],[]
 for y in range(ymin,ymax+1):
  xs=np.where(rgb[y,:,3]>220)[0]
  starts.append(xs[0]+5 if len(xs)>10 else int(np.median(xpos)))
  ends.append(xs[-1]-5 if len(xs)>10 else int(np.median(xpos)))
 starts=np.array(starts);ends=np.array(ends)
 # Bounding geometry projected with a margin; only rasterize the relevant pixels.
 sx,sy=proj(cam,ctr)
 z=np.dot(ctr-cam[0],cam[3])
 margin=int(cam[4]*.87/(z-.50))+7
 l,t=max(0,int(sx)-margin),max(0,int(sy)-margin)
 rr,bb=min(W,int(sx)+margin+1),min(H,int(sy)+margin+1)
 if l>=rr or t>=bb:return
 yy,xx=np.mgrid[t:bb,l:rr].astype(np.float32)
 x=(xx+.5-W/2)/cam[4];y=(H*.50-yy-.5)/cam[4]
 # Make each pixel ray in the same camera coordinate convention as the set.
 rays=cam[3][None,None,:]+x[:,:,None]*cam[1]+y[:,:,None]*cam[2]
 basis=np.stack((right,up,front),axis=1)
 radii=np.array([.625,.665,.465])
 ray=(rays@basis)/radii
 start=((cam[0]-ctr)@basis)/radii
 A=(ray*ray).sum(axis=2);B=(ray*start).sum(axis=2);C=(start*start).sum()-1
 disc=B*B-A*C
 ox=np.sqrt(np.maximum(disc,0))
 hit=(-B-ox)/A
 mask=(disc>0)&(hit>0)
 pt=start+hit[:,:,None]*ray
 xq,yq,zq=pt.transpose(2,0,1)
 v=np.clip((1-yq)*.5,0,1)
 ly=np.rint(v*(ymax-ymin)).astype(int)
 u=np.clip(.5+.5*xq/np.sqrt(np.maximum(1-yq*yq,.015)),0,1)
 xf=starts[ly]+(ends[ly]-starts[ly])*u
 yf=v*(ymax-ymin)+ymin
 lx=np.floor(xf).astype(int);ly2=np.floor(yf).astype(int)
 hx=np.minimum(lx+1,rgb.shape[1]-1);hy=np.minimum(ly2+1,rgb.shape[0]-1)
 a=(xf-lx)[:,:,None];b=(yf-ly2)[:,:,None]
 cols=(rgb[ly2,lx,:3]*(1-a)+rgb[ly2,hx,:3]*a)*(1-b)+(rgb[hy,lx,:3]*(1-a)+rgb[hy,hx,:3]*a)*b
 # A narrow fallback wrapping the near edge, not another drawn face.
 hair=(yq>(.12-.18*np.abs(xq)))
 side=np.where(hair[:,:,None],np.array([72,62,65]),np.array([241,231,222]))
 w=np.clip((zq+.09)/.31,0,1)
 cols=cols*w[:,:,None]+side*(1-w[:,:,None])
 # Face opacity never comes from the planar texture. Both views share the same 3D hull.
 norm=(pt/radii)
 norm/=np.maximum(np.linalg.norm(norm,axis=2,keepdims=True),1e-6)
 lit=np.clip(.82+.22*(norm@unit(vec(-.48,.70,.76)))+.04*np.maximum(0,norm[:,:,2]),.72,1.05)
 cols*=lit[:,:,None]
 rgba=np.zeros((bb-t,rr-l,4),dtype=np.uint8)
 rgba[:,:,:3]=np.clip(cols,0,255).astype('uint8')
 rgba[:,:,3]=mask.astype(np.uint8)*255
 surf=Image.fromarray(rgba).convert('RGBA')
 sil=surf.getchannel('A').filter(ImageFilter.GaussianBlur(.46))
 surf.putalpha(sil)
 # Simple cartoon line: contour follows volume and retains thickness from either camera.
 rim=Image.new('RGBA',surf.size,(43,35,41,255));rim.putalpha(sil.filter(ImageFilter.MaxFilter(9)))
 im.alpha_composite(rim,(l,t));im.alpha_composite(surf,(l,t))
