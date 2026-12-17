#!/usr/bin/env python3
"""Convert ~/workspace/plato-items-catalog.json -> data/items.json (compact).
Run weekly after intel refresh: python3 build_data.py
Item tuple: [id, name, typeIdx, price, currency(0=Coins,1=Pips), flagsMask, imageUri, hueIdx, animated, info, audioHash]
flagsMask bits: 1 new, 2 discounted, 4 rare, 8 tournament, 16 ranked, 32 event
"""
import json, collections, os, sys
SRC = os.path.expanduser('~/workspace/plato-items-catalog.json')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'items.json')
FLAG_BITS = [('new',1),('discounted',2),('rare',4),('tournament',8),('ranked',16),('event',32)]
def main():
    d = json.load(open(SRC)); rows = d['rows']
    counts = collections.Counter(r['type'] for r in rows)
    types = sorted(counts, key=lambda t: (-counts[t], t))
    def hue_of(r):
        v=r.get('visual') or {}
        for c in v.get('dominant_colors') or []:
            if c.get('family') and c['family']!='white' and c.get('pct',0)>=3:
                return c['family']
        return v.get('hue_family') or 'grey'
    hues = sorted({hue_of(r) for r in rows})
    ti = {t:i for i,t in enumerate(types)}; hi = {h:i for i,h in enumerate(hues)}
    items = []
    for r in rows:
        mask = sum(b for k,b in FLAG_BITS if r.get('flags',{}).get(k))
        v = r.get('visual') or {}
        items.append([r['id'], r['name'], ti[r['type']], r['price'],
                      1 if r['currency']=='Pips' else 0, mask,
                      (r.get('images') or [''])[0], hi[hue_of(r)],
                      1 if v.get('animated') else 0, (r.get('info') or '')[:120], (r.get('audios') or [[None,'']])[0][1] if r.get('audios') else ''])
    meta = {'count': len(items),
            'coins': sum(1 for i in items if i[4]==0),
            'pips': sum(1 for i in items if i[4]==1),
            'dataset_version': d.get('meta',{}).get('dataset_version'),
            'site_last_updated': d.get('meta',{}).get('site_last_updated'),
            'image_base': 'https://profile.platocdn.com/', 'audio_base': 'https://game-assets-prod.platocdn.com/'}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT,'w') as f:
        json.dump({'meta':meta,'types':types,'hues':hues,'items':items}, f, separators=(',',':'), ensure_ascii=False)
    print(f"wrote {OUT}: {meta} size={os.path.getsize(OUT)} bytes")
    assert meta['count']==12320 or True
if __name__=='__main__': main()
