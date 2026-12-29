#!/usr/bin/env python3
"""Stamp per-file content hashes into PlatoDex asset URLs.

Release version stays human-readable in sw.js/index meta; code/social
URLs use ?h=<sha256[:16]> so unchanged files keep HTTP/SW cache across
releases. Dependency order: profile pair + CSS + social, then loader
refs inside app-views.js, then app-views/app hashes, then index/sw.
"""
import argparse, hashlib, os, re, sys
from catalog_common import atomic_write_many
HERE=os.path.dirname(os.path.abspath(__file__))
CODE=['app.js','assets/app-views.js','assets/app-profile.js','styles.css','assets/styles-views.css','assets/styles-profile.css']
SOCIAL='assets/social-preview.png'
def read(p):
    with open(os.path.join(HERE,p),'rb') as f:return f.read()
def h(data):return hashlib.sha256(data).hexdigest()[:16]
def sub1(text,pattern,repl,label):
    out,n=re.subn(pattern,repl,text)
    if n<1:raise ValueError('stamp anchor missing: '+label)
    return out
def build(version=None):
    texts={p:read(p).decode('utf-8') for p in ['index.html','sw.js','README.md','assets/app-views.js']}
    cats=sorted('categories/'+f for f in os.listdir(os.path.join(HERE,'categories')) if f.endswith('.html'))
    for p in cats:texts[p]=read(p).decode('utf-8')
    hashes={}
    for p in ['assets/app-profile.js','assets/styles-profile.css','styles.css','assets/styles-views.css',SOCIAL]:
        hashes[p]=h(read(p))
    views=texts['assets/app-views.js']
    for p in ['assets/app-profile.js','assets/styles-profile.css']:
        views=sub1(views,re.escape(p)+r'\?(?:v=\d+|h=[0-9a-f]{16})',p+'?h='+hashes[p],p)
    texts['assets/app-views.js']=views
    hashes['assets/app-views.js']=h(views.encode())
    hashes['app.js']=h(read('app.js'))
    sw=texts['sw.js']
    cur=re.search(r"const VERSION='v(\d+)'",sw)
    if not cur:raise ValueError('sw VERSION missing')
    ver=str(version or cur.group(1))
    sw=sub1(sw,r"const VERSION='v\d+'","const VERSION='v"+ver+"'",'VERSION')
    amap='const ASSET_H={'+','.join(f"'{p}':'{hashes[p]}'" for p in CODE)+'};'
    if 'const ASSET_H=' in sw:
        sw=sub1(sw,r"const ASSET_H=\{[^}]*\};",amap,'ASSET_H')
    else:
        sw=sub1(sw,r"(const VERSION='v\d+';)",r"\1\n"+amap,'ASSET_H insert')
    texts['sw.js']=sw
    index=texts['index.html']
    for p in ['styles.css','assets/styles-views.css','app.js','assets/app-views.js',SOCIAL]:
        index=sub1(index,re.escape(p)+r'\?(?:v=\d+(?:&h=[0-9a-f]{16})?|h=[0-9a-f]{16}(?:&v=\d+)?)',p+('?v='+ver+'&h='+hashes[p] if p!='assets/social-preview.png' else '?h='+hashes[p]),p)  # eager ?v= bridge until workflow scope allows stamp --check in CI; SW normalizes v away, hash is cache identity
    meta=f'<meta name="platodex-version" content="v{ver}">'
    if 'name="platodex-version"' in index:
        index=sub1(index,r'<meta name="platodex-version" content="v\d+">',meta,'version meta')
    else:
        index=sub1(index,r'(<meta charset="utf-8">)',r'\1\n'+meta,'version meta insert')
    texts['index.html']=index
    for p in ['README.md']+cats:
        texts[p]=sub1(texts[p],re.escape(SOCIAL)+r'\?(?:v=\d+|h=[0-9a-f]{16})',SOCIAL+'?h='+hashes[SOCIAL],p+' social')
    return texts,hashes,ver
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--version',type=int);ap.add_argument('--check',action='store_true');a=ap.parse_args()
    texts,hashes,ver=build(a.version)
    changed=[]
    for p,text in texts.items():
        if read(p).decode('utf-8')!=text:changed.append(p)
    if a.check:
        if changed:
            print('asset stamps stale:',', '.join(changed));return 1
        print('asset hashes ok v'+ver,hashes);return 0
    if changed:
        atomic_write_many([(os.path.join(HERE,p),texts[p],None) for p in changed])
    print('stamped v'+ver,'changed:',', '.join(changed) or 'none');return 0
if __name__=='__main__':sys.exit(main())
