"""Pack mapped surface parking areas and explicitly tagged parallel curb parking.
Usage: python tools/pack-parking.py /tmp/marina-tiles
Source: OpenStreetMap contributors (ODbL), public map API tiles 24.12.2026.
Only mapped way IDs, geometry and non-personal parking classification are exported.
"""
import glob, json, math, sys
from pathlib import Path
bbox=(24.939570541324027,60.145,25.095,60.195)
nodes, ways={},{}
for f in glob.glob(str(Path(sys.argv[1])/'*.json')):
    for e in json.load(open(f))['elements']:
        if e['type']=='node': nodes[e['id']]=(e['lon'],e['lat'])
        elif e['type']=='way': ways[e['id']]=e
if len(nodes)<100000: raise ValueError('incomplete source tiles')
scale=111320*math.cos(math.radians(60.1695))
def points(way):
    ns=[nodes.get(k) for k in way['nodes']]
    if any(n is None or not(bbox[0]<=n[0]<=bbox[2] and bbox[1]<=n[1]<=bbox[3]) for n in ns): return []
    out=[]
    for lon,lat in ns:
        p=[round((lon-25.0515)*scale,1),round((lat-60.1695)*110574,1)]
        if not out or p!=out[-1]: out.append(p)
    return out
def area(p): return abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:]+p[:1]))/2)
def side(t,s):
    # Side-specific tags supersede both; prohibit older restrictions and
    # uncertain/conditional parking rather than filling an unmarked street.
    modern=t.get('parking:'+s,t.get('parking:both'))
    old=t.get('parking:lane:'+s,t.get('parking:lane:both'))
    qual=t.get('parking:'+s+':orientation',t.get('parking:both:orientation'))
    cond=t.get('parking:condition:'+s,t.get('parking:condition:both'))
    if modern in ('no','no_stopping','no_parking','separate','on_kerb','half_on_kerb') or old in ('no','no_stopping','no_parking','separate','diagonal','perpendicular') or qual not in (None,'parallel'): return False
    if cond not in (None,'free','ticket','disc','disk','residents','private','customers'): return False
    if any('conditional' in k and k.startswith('parking:') for k in t): return False
    for sfx in ('restriction','access'):
        v=t.get('parking:'+s+':'+sfx,t.get('parking:both:'+sfx))
        if v not in (None,'yes','permissive','private','customers','residents'): return False
    return modern in ('yes','lane','street_side','inline','parallel','on_street') or old=='parallel'
lots=[];streets=[]
for e in sorted(ways.values(),key=lambda i:i['id']):
    t=e.get('tags',{})
    if t.get('amenity')=='parking' and t.get('parking') in (None,'surface','street_side','lane') and t.get('access')!='no' and t.get('layer') in (None,'0') and t.get('covered')!='yes' and t.get('location') not in ('underground','roof','rooftop') and t.get('motorcar')!='no':
        p=points(e)
        if len(p)<4 or p[0]!=p[-1]: continue
        p.pop()
        if area(p)<16: continue
        surface=1 if t.get('surface') in ('unpaved','gravel','fine_gravel','compacted','ground','dirt','sand') else 0
        lots.append([e['id'],surface,p])
    elif t.get('highway') in ('residential','living_street','unclassified','tertiary','service') and t.get('bridge') not in ('yes','viaduct') and t.get('tunnel') not in ('yes','building_passage') and t.get('layer') in (None,'0') and t.get('access')!='no':
        mask=(1 if side(t,'left') else 0)+(2 if side(t,'right') else 0)
        if not mask: continue
        p=points(e)
        if len(p)>1 and sum(math.dist(a,b) for a,b in zip(p,p[1:]))>=16: streets.append([e['id'],mask,p])
out={'v':1,'source':'© OpenStreetMap contributors (ODbL), map API 2026-12-24','lots':lots,'streets':streets}
path=Path(__file__).resolve().parents[1]/'data'/'parking.json'
path.write_text(json.dumps(out,separators=(',',':'),ensure_ascii=False)+'\n')
print('surface lots',len(lots),'explicit curb ways',len(streets),'bytes',path.stat().st_size)
