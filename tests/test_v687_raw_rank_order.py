import json, pathlib, subprocess, unittest
R = pathlib.Path(__file__).resolve().parents[1]

class V687(unittest.TestCase):
    def test_raw_rank_order_behaviour(self):
        app = (R / 'app.js').read_text()
        start = app.index('const nfsRankKey=')
        end = app.index('\n', app.index('const sourceCmp='))
        snippet = app[start:end]
        script = """
const fs=require('fs');
const DATA=JSON.parse(fs.readFileSync('data/items.json','utf8'));
const isPlaceholderPrice=(p,c)=>c===1?p===999:p===99999||p===999999;
const isNotForSale=it=>isPlaceholderPrice(it[3],it[4])&&(typeof it[9]!=='number'||isPlaceholderPrice(it[9],it[4]?0:1));
const nameCmp=(a,b)=>a[1]<b[1]?-1:a[1]>b[1]?1:0;
""" + snippet + """
const rows=DATA.items.map(it=>[0,it,it[3]]);
const desc=rows.slice().sort(sourceCmp(-1)).map(x=>x[1]);
const asc=rows.slice().sort(sourceCmp(1)).map(x=>x[1]);
const top=desc.slice(0,30).map(it=>it[1]);
const s23=top.filter(n=>n.startsWith('S23 '));
const tier=n=>n.includes(' Elite ')?0:n.includes(' Gold ')?1:n.includes(' Silver ')?2:3;
const firstNfs=desc.find(isNotForSale);if(!firstNfs[1].startsWith('S23 Elite'))throw new Error('first NFS not S23 Elite: '+firstNfs[1]);
// v690: NFS block is the very top of raw-desc; no sellable Hype above it
if(!desc[0][1].startsWith('S23 Elite'))throw new Error('raw-desc top not S23 Elite: '+desc[0][1]);
const nfsCount=desc.filter(isNotForSale).length;
if(desc.slice(0,nfsCount).some(it=>!isNotForSale(it)))throw new Error('sellable inside NFS top block');
if(desc.slice(0,nfsCount).some(it=>/ Hype$/.test(it[1])))throw new Error('Hype in NFS top block');
if(!desc[nfsCount][1].endsWith(' Hype'))throw new Error('first sellable after NFS block should be top Hype: '+desc[nfsCount][1]);
if(asc.slice(-nfsCount).some(it=>!isNotForSale(it)))throw new Error('asc NFS not the bottom block');
if(asc.slice(0,asc.length-nfsCount).some(isNotForSale))throw new Error('asc NFS leaked above sellable');
for(let i=1;i<s23.length;i++)if(tier(s23[i])<tier(s23[i-1]))throw new Error('S23 tier order '+s23);
const firstS22=desc.findIndex(it=>it[1].startsWith('S22 '));
const lastS23=desc.map((it,i)=>it[1].startsWith('S23 ')?i:-1).reduce((a,b)=>Math.max(a,b));
if(!(lastS23<firstS22))throw new Error('S23 block before S22');
// sellable relative order unchanged vs plain raw-desc
const plain=rows.slice().sort((a,b)=>b[2]-a[2]||nameCmp(a[1],b[1])).map(x=>x[1]).filter(it=>!isNotForSale(it));
const mine=desc.filter(it=>!isNotForSale(it));
if(JSON.stringify(plain.map(i=>i[0]))!==JSON.stringify(mine.map(i=>i[0])))throw new Error('sellable order changed');
// asc mirrors the NFS block at the end
const nfsAsc=asc.filter(isNotForSale).map(it=>it[1]);
if(!nfsAsc[nfsAsc.length-1].startsWith('S23 Elite'))throw new Error('asc mirror '+nfsAsc.slice(-3));
console.log(top.slice(0,18).join(' | '));
"""
        out = subprocess.run(['node', '-e', script], cwd=R, capture_output=True, text=True)
        self.assertEqual(out.returncode, 0, out.stderr + out.stdout)

    def test_profile_uses_same_raw_order(self):
        views = (R / 'assets/app-profile.js').read_text()
        self.assertIn("'source-desc':sourceCmp(-1)", views)
        app = (R / 'app.js').read_text()
        self.assertEqual(app.count('newest season first'), 2)

if __name__ == '__main__':
    unittest.main()
