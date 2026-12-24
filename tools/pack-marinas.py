"""Pack only OSM pier, breakwater and leisure=marina features from local public map API tiles.
Data © OpenStreetMap contributors (ODbL), width and boat styling estimates.
Usage: python tools/pack-marinas.py /tmp/marina-tiles
"""
import sys,json,glob,math,pathlib
from collections import Counter
bbox=(24.939570541324027,60.145,25.095,60.195)
nodes,ways={},{}
for f in glob.glob(str(pathlib.Path(sys.argv[1])/'*.json')):
    for e in json.load(open(f))['elements']:
        if e['type']=='node':nodes[e['id']]=e
        elif e['type']=='way':ways[e['id']]=e
if len(nodes)<100000: raise ValueError('incomplete source tiles')
lon_scale=111320*math.cos(60.1695*math.pi/180)
def local(n):return [round((n['lon']-25.0515)*lon_scale,2),round((n['lat']-60.1695)*110574,2)]
def inside(n):return bbox[0]<=n['lon']<=bbox[2] and bbox[1]<=n['lat']<=bbox[3]
def pts(way):
    ns=[nodes.get(k) for k in way['nodes']]
    if any(n is None for n in ns) or not all(inside(n) for n in ns):return []
    xy=[]
    for n in ns:
        p=local(n)
        if not xy or math.dist(xy[-1],p)>.05:xy.append(p)
    return xy
def polygon_area(p):return abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:]+p[:1]))/2)
def name(t):return t.get('name:fi') or t.get('name') or ''
piers=[];marinas=[]
for e in sorted(ways.values(),key=lambda e:e['id']):
    t=e.get('tags',{})
    kind=t.get('man_made')
    if kind in ('pier','breakwater'):
        p=pts(e)
        if len(p)<2:continue
        area=len(p)>=4 and p[0]==p[-1] and t.get('area')!='no'
        if area:p.pop()
        length=sum(math.dist(a,b) for a,b in zip(p,p[1:]))
        if (area and polygon_area(p)<.2) or (not area and length<.8):continue
        mat='rock' if kind=='breakwater' else ('concrete' if t.get('surface') in ('asphalt','concrete','paved') or t.get('material')=='concrete' or (area and polygon_area(p)>300) else 'wood')
        width=0
        if not area:
            try:width=float(t.get('width','').split()[0])
            except (ValueError,IndexError):width=(3.5 if kind=='breakwater' else 1.5 if length<12 else 2.4)
            width=round(max(.8,min(width,12)),2)
        d={'id':e['id'],'kind':kind,'area':area,'mat':mat,'pts':p}
        if width:d['w']=width
        if name(t):d['name']=name(t)
        if t.get('floating')=='yes':d['floating']=True
        piers.append(d)
    elif t.get('leisure')=='marina':
        p=pts(e)
        if len(p)>3 and p[0]==p[-1]:
            p.pop();marinas.append({'id':'w'+str(e['id']),'name':name(t),'pts':p})
for e in sorted(nodes.values(),key=lambda e:e['id']):
    t=e.get('tags',{})
    if t.get('leisure')=='marina' and inside(e) and name(t):
        marinas.append({'id':'n'+str(e['id']),'name':name(t),'point':local(e)})
if len(piers)<300 or len(marinas)<15:raise ValueError('incomplete marine layer')
out={'v':1,'source':'© OpenStreetMap contributors (ODbL), map API 2026-12-24','piers':piers,'marinas':marinas}
path=pathlib.Path(__file__).resolve().parents[1]/'data'/'marinas.json'
path.write_text(json.dumps(out,separators=(',',':'),ensure_ascii=False)+'\n')
print('features',Counter(p['kind'] for p in piers),'marinas',len(marinas),'named',sum(bool(m['name']) for m in marinas),'size',path.stat().st_size)
