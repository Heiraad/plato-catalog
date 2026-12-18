#!/usr/bin/env python3
"""Convert ~/workspace/plato-items-catalog.json -> data/items.json (compact).
Run weekly after intel refresh: python3 build_data.py
Item tuple: [id, name, typeIdx, price, currency(0=Coins,1=Pips), flagsMask, imageUri, hueIdx, animated]
info/audio live in details.json (string when no audio, [info, audio] otherwise)
flagsMask bits: 1 new, 2 discounted, 4 rare, 8 tournament, 16 ranked, 32 event
"""
import json, collections, os, sys
SRC = os.path.expanduser('~/workspace/plato-items-catalog.json')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'items.json')
DETAILS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'details.json')
FLAG_BITS = [('new',1),('discounted',2),('rare',4),('tournament',8),('ranked',16),('event',32)]
def main():
    src = sys.argv[sys.argv.index('--src')+1] if '--src' in sys.argv else SRC
    with open(src, encoding='utf-8') as f: d = json.load(f); rows = d['rows']
    bad = [r['id'] for r in rows if r.get('currency') not in ('Coins','Pips') or not isinstance(r.get('price'), int) or r['price'] < 0]
    assert not bad, f'invalid price/currency rows: {bad[:10]}'
    dual = [r['id'] for r in rows if r.get('price_pips') is not None]
    if dual:
        # UI tuple carries one price/currency; keep the primary price and
        # drop price_pips rather than crashing the whole weekly rebuild.
        print(f'WARNING: {len(dual)} dual-currency items; keeping primary '
              f'price/currency, price_pips dropped until UI supports it: {dual[:10]}')
    no_visual = sum(1 for r in rows if not r.get('visual'))
    if no_visual: print(f'WARNING: {no_visual} items without visual metadata; hue=grey, animated=0 until enrichment')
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
    details = {}
    for r in rows:
        mask = sum(b for k,b in FLAG_BITS if r.get('flags',{}).get(k))
        v = r.get('visual') or {}
        info = r.get('info') or ''  # full text, no mid-word truncation
        audio = (r.get('audios') or [[None,'']])[0][1] if r.get('audios') else ''
        if info or audio:
            details[r['id']] = [info, audio] if audio else info
        items.append([r['id'], r['name'], ti[r['type']], r['price'],
                      1 if r['currency']=='Pips' else 0, mask,
                      (r.get('images') or [''])[0], hi[hue_of(r)],
                      1 if v.get('animated') else 0])
    meta = {'count': len(items),
            'coins': sum(1 for i in items if i[4]==0),
            'pips': sum(1 for i in items if i[4]==1),
            'dataset_version': d.get('meta',{}).get('dataset_version'),
            'site_last_updated': d.get('meta',{}).get('site_last_updated'),
            'image_base': 'https://profile.platocdn.com/', 'audio_base': 'https://game-assets-prod.platocdn.com/'}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    for path, payload in [(OUT, {'meta':meta,'types':types,'hues':hues,'items':items}), (DETAILS, details)]:
        tmp = path + '.tmp'
        with open(tmp,'w',encoding='utf-8') as f:
            json.dump(payload, f, separators=(',',':'), ensure_ascii=False)
        with open(tmp,encoding='utf-8') as f: json.load(f)
        os.replace(tmp, path)
    print(f"wrote {OUT}: {meta} size={os.path.getsize(OUT)} bytes; details {len(details)} size={os.path.getsize(DETAILS)} bytes")
    assert meta['count'] > 10000
if __name__=='__main__': main()
