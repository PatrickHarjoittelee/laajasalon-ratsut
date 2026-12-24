#!/usr/bin/env python3
"""Helsinki open WFS and WCS data, CC BY 4.0. Inputs fetched from
https://kartta.hel.fi/ws/geoserver/avoindata/wfs and Korkeusmalli_2021_1m.
Produces append-only static UTF8 chunks; original OSM files remain unchanged."""
import json, math, os, numpy as np, base64
from PIL import Image, ImageDraw
from collections import defaultdict
ORIGIN=(60.1695,25.0515); LAT=110574; LON=111320*math.cos(math.radians(ORIGIN[0]))
SEAM=(25.010-ORIGIN[1])*LON; LEFT=SEAM-3900; LO=(60.145-ORIGIN[0])*LAT; HI=(60.195-ORIGIN[0])*LAT
OUT='data/west'; SRC='source-west'; os.makedirs(OUT,exist_ok=True)
def load(name):return json.load(open(f'{SRC}/{name}.json'))['features']
def xy(c):return ((c[0]-ORIGIN[1])*LON,(c[1]-ORIGIN[0])*LAT)
def rnd(p):return [round(q,1) for q in p[:2]]
def area(p):return abs(sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(p,p[1:]+p[:1])))/2
def rdp(p,tol):
 if len(p)<3:return p
 a,b=p[0],p[-1];dx=b[0]-a[0];dy=b[1]-a[1];l2=dx*dx+dy*dy
 if l2<1e-8:
  i=len(p)//2;return rdp(p[:i+1],tol)[:-1]+rdp(p[i:],tol)
 def dist(q):
  t=max(0,min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/l2))
  return math.hypot(q[0]-a[0]-dx*t,q[1]-a[1]-dy*t)
 d,i=max((dist(p[i]),i) for i in range(1,len(p)-1))
 return rdp(p[:i+1],tol)[:-1]+rdp(p[i:],tol) if d>tol else [a,b]
def clip_poly(poly):
 for axis,v,sgn in [(0,LEFT,1),(0,SEAM,-1),(1,LO,1),(1,HI,-1)]:
  if len(poly)<3:return []
  out=[]
  for a,b in zip(poly[-1:]+poly[:-1],poly):
   ia=(a[axis]-v)*sgn>=0;ib=(b[axis]-v)*sgn>=0
   if ia!=ib:
    t=(v-a[axis])/(b[axis]-a[axis]);out.append((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))
   if ib:out.append(b)
  poly=out
 return poly
def clip_line(p):
 run=[]
 for a,b in zip(p,p[1:]):
  t0,t1=0,1
  for axis,v,sgn in [(0,LEFT,1),(0,SEAM,-1),(1,LO,1),(1,HI,-1)]:
   aa=(a[axis]-v)*sgn;bb=(b[axis]-v)*sgn
   if aa<0 and bb<0:t0,t1=1,0;break
   if aa<0:t0=max(t0,-aa/(bb-aa))
   elif bb<0:t1=min(t1,-aa/(bb-aa))
  if t0>=t1:
   if len(run)>1:yield run
   run=[];continue
  start=tuple(a[i]+(b[i]-a[i])*t0 for i in (0,1));end=tuple(a[i]+(b[i]-a[i])*t1 for i in (0,1))
  if run and math.dist(run[-1],start)>0.01:
   if len(run)>1:yield run
   run=[]
  if not run:run=[start]
  run.append(end)
 if len(run)>1:yield run
def polys(g):
 if not g:return []
 return g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']] if g['type']=='Polygon' else []
def packring(r,tol=.75):
 p=clip_poly([xy(c) for c in r[:-1]])
 if len(p)<3:return []
 p=rdp(p+[p[0]],tol)[:-1]
 return [rnd(q) for q in p] if len(p)>=3 else []
out=defaultdict(list)
for f in load('Liikennevaylat'):
 p=f['properties']; t=p['alatyyppi'] or ''; g=f['geometry']
 if not g or g['type']!='LineString' or p['silta_alikulku']=='Alikulku, tunneli' or t in ['Porras/portaat','Pyöräkaista','Väylälinkki']:continue
 if p['paatyyppi']=='Katu': kind='main' if t in ['Päätie','Moottoriväylä','Alueellinen kokoojakatu'] else 'road'
 elif p['paatyyppi']=='Jalankulku ja pyöräliikenne':kind='path'
 elif t=='Huoltotie':kind='minor'
 else:continue
 w={'main':7.0,'road':6.0,'minor':4.5,'path':2.4}[kind]
 if p.get('yksisuuntaisuus','').startswith('Yksisuuntainen') and kind!='path':w=min(w,4.2)
 for ln in clip_line([xy(c) for c in g['coordinates']]):
  pts=[rnd(c) for c in rdp(ln,.6)]
  if len(pts)<2 or math.dist(pts[0],pts[-1])<.5:continue
  r={'pts':pts,'kind':kind,'w':w}
  if kind=='path' and t not in ['Puistotie- tai väylä','Muu polku']:r['surface']='asphalt'
  if p['silta_alikulku']=='Silta, ylikulku':r['bridge']=True
  out['roads'].append(r)
for f in load('Rakennukset_alue_rekisteritiedot'):
 p=f['properties']
 if p.get('tyyppi')=='Räystäs (stereo)':continue
 for ring,*holes in polys(f['geometry']):
  pts=packring(ring,.55)
  if len(pts)<3 or area(pts)<10:continue
  floors=p.get('i_kerrlkm') or 0
  h=max(3,min(145,3.15*floors+.9)) if floors else 3.2 if area(pts)<85 else 7
  bid=-int(p.get('id') or 1)
  out['buildings'].append({'pts':pts,'h':round(h,1),'id':bid})
for f in load('YLRE_Viherosat_alue'):
 p=f['properties']; typ=p['alatyyppi']
 kind={'Metsä':'wood','Avokallio':'bare_rock','Nurmikko':'grass','Niityt':'meadow','Pelikenttä':'pitch','Koiranulkoilualue':'dog_park','Leikkikenttä':'playground','Hiekkaranta':'beach'}.get(typ)
 if not kind:continue
 for ring,*holes in polys(f['geometry']):
  pts=packring(ring,1.3)
  if len(pts)>2 and area(pts)>25:
   if kind=='wood':out['wood'].append(pts)
   elif kind=='dog_park':out['green'].append({'pts':pts,'kind':'park'})
   else:out['green'].append({'pts':pts,'kind':kind})
for f in load('Puurekisteri_piste'):
 p=xy(f['geometry']['coordinates'])
 if LEFT<=p[0]<SEAM and LO<=p[1]<=HI:out['trees'].append(rnd(p))
# raster actual official coastline, polygons include holes. West grid aligns old texture grid.
W,H=1300,math.ceil((HI-LO)/3)
im=Image.new('L',(W,H))
draw=ImageDraw.Draw(im)
def pixel(r):return [((x-LEFT)/3-.5,(HI-n)/3-.5) for x,n in map(xy,r)]
for f in load('Maavesi_maa_alueet_yleistetty'):
 for ring,*holes in polys(f['geometry']):
  draw.polygon(pixel(ring),fill=1)
  for h in holes:draw.polygon(pixel(h),fill=0)
  pts=packring(ring,2.0)
  if len(pts)>2 and area(pts)>30:out['land'].append(pts)
mask=np.asarray(im).ravel()
edges=np.flatnonzero(np.diff(np.r_[0,mask,0]));runs=[];end=0
for a,b in zip(edges[::2],edges[1::2]):runs.extend([int(a-end),int(b-a),1]);end=b
# Chunk feature sets and height rows; manifest exact counts.
manifest={'v':1,'source':'Helsingin kaupunki: Liikenneväylät, rakennusrekisteri, viheralueet, puurekisteri, Maavesi, Korkeusmalli 2021 1 m, CC BY 4.0','files':[],'counts':{},'width':W,'height':H,'maskFiles':[],'heightFiles':[]}
def write(name,obj):
 s=json.dumps(obj,ensure_ascii=False,separators=(',',':'));assert len(s.encode())<90000,(name,len(s));open(f'{OUT}/{name}','w').write(s)
for key,arr in out.items():
 manifest['counts'][key]=len(arr); batch=[];size=0;idx=0
 for a in arr:
  z=len(json.dumps(a,separators=(',',':')).encode())+2
  if batch and size+z>84000:
   name=f'{key}-{idx:02d}.json';write(name,{key:batch});manifest['files'].append(name);idx+=1;batch=[];size=0
  batch.append(a);size+=z
 if batch:
  name=f'{key}-{idx:02d}.json';write(name,{key:batch});manifest['files'].append(name)
for i in range(0,len(runs),12000):
 name=f'mask-{i//12000:02d}.json';write(name,runs[i:i+12000]);manifest['maskFiles'].append(name)
h=np.load(f'{SRC}/west-heights.npy').astype('<i2')
assert h.shape==(554,390)
for i in range(0,554,75):
 name=f'height-{i//75:02d}.json';write(name,base64.b64encode(h[i:i+75].tobytes()).decode());manifest['heightFiles'].append(name)
write('manifest.json',manifest);print(manifest['counts'],len(manifest['files']),len(manifest['heightFiles']),len(manifest['maskFiles']),int(mask.sum()))
