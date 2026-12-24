#!/usr/bin/env python3
"""Correct the generalized municipal land mask under Finkensilta using
Helsinki's precise Merialue_kantakartasta WFS (CC BY 4.0).
Run after pack-west.py. Only existing marine pixels within the mapped bridge
footprint are changed; keep land at the abutments and the rest of the map.
"""
import json, math, sys, urllib.parse, urllib.request
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

root=Path(__file__).resolve().parents[1]
folder=root/'data/west'; manifest=json.loads((folder/'manifest.json').read_text())
origin_lat,origin_lon=60.1695,25.0515
mlon=111320*math.cos(math.radians(origin_lat)); mlat=110574
left=(25.010-origin_lon)*mlon-3900; hi=(60.195-origin_lat)*mlat
W,H=manifest['width'],manifest['height']
bridge=json.loads((root/'js/bridge-footprints.mjs').read_text().split('export const BRIDGES = ')[1].split(';')[0])
fp=next(b['footprint'] for b in bridge if b['name']=='Finkensilta')
to_px=lambda lat,lon: (((lon-origin_lon)*mlon-left)/3-.5,(hi-(lat-origin_lat)*mlat)/3-.5)
poly=[to_px(*p) for p in fp]
mins=[max(0,math.floor(min(p[k] for p in poly))-1) for k in (0,1)]
maxs=[math.ceil(max(p[k] for p in poly))+1 for k in (0,1)]
x0,y0=mins; x1,y1=maxs; size=(x1-x0+1,y1-y0+1)
local=lambda p:(p[0]-x0,p[1]-y0)
foot=Image.new('L',size);ImageDraw.Draw(foot).polygon([local(p) for p in poly],fill=1)
params={'service':'WFS','version':'2.0.0','request':'GetFeature','typeNames':'avoindata:Merialue_kantakartasta','srsName':'EPSG:4326','outputFormat':'application/json','bbox':'60.1767,24.9768,60.1788,24.982,urn:ogc:def:crs:EPSG::4326'}
source=json.load(open(sys.argv[1])) if len(sys.argv)>1 else json.load(urllib.request.urlopen('https://kartta.hel.fi/ws/geoserver/avoindata/wfs?'+urllib.parse.urlencode(params),timeout=30))
sea=Image.new('L',size);d=ImageDraw.Draw(sea)
for feature in source['features']:
 g=feature['geometry']; polygons=[g['coordinates']] if g['type']=='Polygon' else g['coordinates']
 for outer,*holes in polygons:
  d.polygon([local(to_px(lat,lon)) for lon,lat in outer],fill=1)
  for ring in holes:d.polygon([local(to_px(lat,lon)) for lon,lat in ring],fill=0)
clear=np.asarray(foot,dtype=bool)&np.asarray(sea,dtype=bool)
assert clear.sum()>50
runs=[n for f in manifest['maskFiles'] for n in json.loads((folder/f).read_text())]; mask=np.zeros(W*H,dtype=np.uint8);at=0
for skip,count,value in zip(runs[::3],runs[1::3],runs[2::3]):at+=skip;mask[at:at+count]=value;at+=count
grid=mask.reshape(H,W); patch=grid[y0:y1+1,x0:x1+1]; changed=int(patch[clear].sum());patch[clear]=0
edges=np.flatnonzero(np.diff(np.r_[0,mask,0]));new=[];end=0
for a,b in zip(edges[::2],edges[1::2]):new.extend([int(a-end),int(b-a),1]);end=b
newFiles=[]
for i in range(0,len(new),12000):
 name=f'mask-{i//12000:02d}.json';(folder/name).write_text(json.dumps(new[i:i+12000],separators=(',',':')));newFiles.append(name)
assert newFiles==manifest['maskFiles'];print('Finkensilta marine grid cells corrected:',changed)
if 'Merialue_kantakartasta' not in manifest['source']:
 manifest['source']=manifest['source'].replace('Maavesi,','Maavesi, Merialue_kantakartasta,')
(folder/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':')))
