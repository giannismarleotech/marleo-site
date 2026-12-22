from body import *
import zipfile,struct,glob
from PIL import Image
z=zipfile.ZipFile("makehuman_system_assets.zip")
out=open('../../hq/portraits.bin','wb')
atlas=Image.new('RGBA',(1024,512))
for i,(race,sex,hair) in enumerate([('caucasian','male','short03'),('caucasian','female','bob02'),('african','male','afro01'),('asian','female','ponytail01'),('asian','male','short04'),('african','female','long01')]):
 a=target(race+'-'+sex+'-young');base=joint(a,'head')
 f=np.array(fs['body']); sub=f[(a[f[:,:,0],1].mean(axis=1)>base[1]-1.32)&(abs(a[f[:,:,0],0]).max(axis=1)<.98)]
 im=Image.open(z.open(next(n for n in z.namelist() if n.startswith('skins/young_'+race+'_'+sex+'/') and n.endswith('.png')))).convert('RGB')
 ids,first,tri=np.unique(sub[:,:,0].ravel(),return_index=True,return_inverse=True)
 UV=uv[sub[:,:,1].ravel()[first]]
 col=np.array(im)[((1-UV[:,1])*(im.height-1)).astype(int),(UV[:,0]*(im.width-1)).astype(int)]
 eye=(joint(a,'l-eye')-base)*8.2
 def add(pos,attr,indices):
  out.write(struct.pack('<II',len(pos),len(indices)))
  out.write(((pos-base)*820).astype('<i2').tobytes());out.write(attr.tobytes());out.write(indices.astype('<u2').tobytes())
 out.write(eye.astype('<f4').tobytes())
 add(a[ids],col,tri.reshape(-1,4)[:,[0,1,2,0,2,3]].ravel())
 name='hair/'+hair+'/'+hair
 lines=open(name+'.mhclo').read().splitlines();scale=np.ones(3)
 for l in lines:
  if '_scale ' in l:
   k,b,c,d=l.split();m='xyz'.index(k[0]);scale[m]=abs(a[int(b),m]-a[int(c),m])/float(d)
 obj=open(name+'.obj').read().splitlines();count=sum(l.startswith('v ') for l in obj)
 values=np.array([l.split() if len(l.split())==9 else [int(l),0,0,1,0,0,0,0,0] for l in [s for s in lines[lines.index('verts 0')+1:] if s.strip() and s.strip()[0].isdigit()][:count]],float)
 xyz=(a[values[:,:3].astype(int)]*values[:,3:6,None]).sum(1)+values[:,6:]*scale
 coords=np.array([l.split()[1:3] for l in obj if l.startswith('vt ')],float)
 tris=[]
 for l in obj:
  if l.startswith('f '):
   vs=[[int(x)-1 for x in part.split('/')[:2]] for part in l.split()[1:]]
   for k in range(2,len(vs)):tris.extend([vs[0],vs[k-1],vs[k]])
 pairs,idcs=np.unique(tris,axis=0,return_inverse=True)
 UV=(coords[pairs[:,1]]+[i%4,1-i//4])/[4,2]
 add(xyz[pairs[:,0]],(UV*65535).astype('<u2'),idcs.ravel())
 atlas.paste(Image.open(glob.glob(name.rsplit('/',1)[0]+'/*diffuse.png')[0]).convert('RGBA').resize((256,256)),(256*(i%4),256*(i//4)))
 print(i,len(ids),col.mean(0),eye)
atlas.save('../../hq/styles.webp',quality=83)
