#!/usr/bin/env python3
"""Lightweight browser E2E smoke: real headless Chrome, zero dependencies.

Serves the repo locally, loads key routes with --dump-dom (JS executed),
and asserts the rendered DOM. Catches boot crashes, broken data loading,
and dead routes that unit tests cannot. Set CHROME_BIN to override the
browser binary; exits 2 (skip) when no Chrome/Chromium is available
unless E2E_REQUIRED=1 (CI), where a missing browser is a failure.
"""
import functools
import html
import http.server
import json
import os
import re
import shutil
import base64
import os as _os
import select
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def find_chrome():
    for cand in (os.environ.get("CHROME_BIN"), "google-chrome",
                 "google-chrome-stable", "chromium", "chromium-browser",
                 "chrome-headless-shell"):
        if cand and shutil.which(cand):
            return shutil.which(cand)
        if cand and os.path.isfile(cand) and os.access(cand, os.X_OK):
            return cand
    return None


def dump_dom(chrome, url):
    cmd = [chrome, "--headless=new", "--disable-gpu", "--no-sandbox",
           "--virtual-time-budget=8000",
           # external CDN/fonts must not hang or flake the smoke test
           "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
           "--dump-dom", url]
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
    if r.returncode != 0:
        raise RuntimeError(f"chrome exited {r.returncode}: {r.stderr[-500:]}")
    return r.stdout


class _WS:
    """Minimal RFC6455 client, just enough for CDP in CI."""
    def __init__(self, url):
        m = re.match(r'ws://([^:/]+):(\d+)(/.*)', url)
        self.sock = socket.create_connection((m.group(1), int(m.group(2))), timeout=20)
        key = base64.b64encode(_os.urandom(16)).decode()
        req = (f"GET {m.group(3)} HTTP/1.1\r\nHost: {m.group(1)}:{m.group(2)}\r\n"
               "Upgrade: websocket\r\nConnection: Upgrade\r\n"
               f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n")
        self.sock.sendall(req.encode())
        buf = b''
        while b'\r\n\r\n' not in buf:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise RuntimeError('CDP websocket handshake closed')
            buf += chunk
        if b' 101 ' not in buf.split(b'\r\n', 1)[0]:
            raise RuntimeError('CDP websocket handshake failed')
        self.buf = buf.split(b'\r\n\r\n', 1)[1]
        self.next_id = 0

    def _read(self, n):
        while len(self.buf) < n:
            chunk = self.sock.recv(65536)
            if not chunk:
                raise RuntimeError('CDP websocket closed')
            self.buf += chunk
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def _send_frame(self, opcode, payload):
        mask = _os.urandom(4)
        head = bytearray([0x80 | opcode])
        ln = len(payload)
        if ln < 126:
            head.append(0x80 | ln)
        elif ln < 65536:
            head.append(0x80 | 126); head += struct.pack('>H', ln)
        else:
            head.append(0x80 | 127); head += struct.pack('>Q', ln)
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
        self.sock.sendall(bytes(head) + mask + masked)

    def _recv_msg(self):
        parts = []
        while True:
            b0, b1 = self._read(2)
            fin, opcode = b0 & 0x80, b0 & 0x0f
            ln = b1 & 0x7f
            if ln == 126:
                ln = struct.unpack('>H', self._read(2))[0]
            elif ln == 127:
                ln = struct.unpack('>Q', self._read(8))[0]
            mask = self._read(4) if b1 & 0x80 else None
            payload = self._read(ln) if ln else b''
            if mask:
                payload = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
            if opcode == 9:
                self._send_frame(0x0a, payload); continue
            if opcode == 8:
                raise RuntimeError('CDP websocket close frame')
            parts.append(payload)
            if fin:
                return b''.join(parts).decode('utf-8', 'replace')

    def call(self, method, params=None, session=None):
        self.next_id += 1
        mid = self.next_id
        msg = {'id': mid, 'method': method, 'params': params or {}}
        if session:
            msg['sessionId'] = session
        self._send_frame(1, json.dumps(msg).encode())
        while True:
            reply = json.loads(self._recv_msg())
            if reply.get('id') == mid:
                if 'error' in reply:
                    raise RuntimeError(f"CDP {method}: {reply['error']}")
                return reply.get('result', {})

    def close(self):
        try:
            self.sock.close()
        except OSError:
            pass


def animation_checks(chrome, base):
    """v336: computed-style proof in a real browser that the Star
    Skin / ID colour menus expand and collapse (grid rows sampled
    mid-flight, fully opaque, no transform), the chevron rotates on a .34s
    transition, a colour tap transitions the ring/dot, and the
    profile tab dot sits inline beside a centred label."""
    failures = []
    proc = subprocess.Popen(
        [chrome, '--headless=new', '--disable-gpu', '--no-sandbox',
         '--remote-debugging-port=0', '--window-size=390,844',
         '--user-data-dir=' + tempfile.mkdtemp(prefix='plato-e2e-'),
         '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
         'about:blank'],
        stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    ws = None
    try:
        ws_url = ''
        deadline = time.time() + 20
        while time.time() < deadline and not ws_url:
            ready, _, _ = select.select([proc.stderr], [], [], 1)
            if ready:
                line = proc.stderr.readline()
                m = re.search(r'DevTools listening on (ws://\S+)', line or '')
                if m:
                    ws_url = m.group(1)
        if not ws_url:
            return ['animation: Chrome DevTools endpoint never appeared']
        ws = _WS(ws_url)
        targets = ws.call('Target.getTargets')['targetInfos']
        page = next(t for t in targets if t['type'] == 'page')
        sid = ws.call('Target.attachToTarget',
                      {'targetId': page['targetId'], 'flatten': True})['sessionId']
        ws.call('Page.enable', session=sid)
        ws.call('Runtime.enable', session=sid)
        ws.call('Emulation.setDeviceMetricsOverride',
                {'width': 390, 'height': 844, 'deviceScaleFactor': 2,
                 'mobile': True}, session=sid)
        ws.call('Page.navigate', {'url': base + '#profile'}, session=sid)
        time.sleep(3.5)
        expr = r"""(async()=>{
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const sample=(pop,tog)=>{const cs=getComputedStyle(pop),ch=getComputedStyle(tog.querySelector('.chev'));
  return {h:Math.round(pop.getBoundingClientRect().height),opacity:+cs.opacity,transform:cs.transform,rows:cs.gridTemplateRows,
   chevTransform:ch.transform,chevDur:ch.transitionDuration,
   anims:pop.getAnimations().map(a=>({dur:a.effect.getTiming().duration,
     frames:a.effect.getKeyframes().map(k=>({rows:k.gridTemplateRows}))}))}};
 document.querySelector('[data-pb-tab="identity"]').click(); await sleep(600);
 const star=document.querySelector('#pbStarSkinToggle'),starPop=document.querySelector('#pbStarSkinPop');
 star.scrollIntoView({block:'center'}); await sleep(300); star.click();
 const starOpen=[]; for(let i=0;i<7;i++){await sleep(50);starOpen.push(sample(starPop,star))}
 await sleep(300); star.click();
 const starClose=[]; for(let i=0;i<6;i++){await sleep(45);starClose.push(sample(starPop,star))}
 await sleep(400);
 const col=document.querySelector('#pbColorToggle'),colPop=document.querySelector('#pbColorPop');
 col.scrollIntoView({block:'center'}); await sleep(300); col.click();
 const colOpen=[]; for(let i=0;i<8;i++){await sleep(50);colOpen.push(sample(colPop,col))}
 await sleep(300);
 const target=[...colPop.querySelectorAll('.pb2-color')].find(c=>!c.classList.contains('active'));
 const before={dur:getComputedStyle(target).transitionDuration,
  dotDur:getComputedStyle(target.querySelector('.pb2-color-dot')).transitionDuration,
  dotTransform:getComputedStyle(target.querySelector('.pb2-color-dot')).transform};
 target.scrollIntoView({block:'center'}); await sleep(200); target.click();
 const tap=[]; for(let i=0;i<7;i++){await sleep(45);tap.push({active:target.classList.contains('active'),
  dotTransform:getComputedStyle(target.querySelector('.pb2-color-dot')).transform,
  shadow:getComputedStyle(target).boxShadow})}
 col.click();
 const colClose=[]; for(let i=0;i<6;i++){await sleep(45);colClose.push(sample(colPop,col))}
 await sleep(400);
 document.querySelectorAll('[data-pb-tab]').forEach(b=>b.classList.add('has-slot'));
 await sleep(80);
 const tabs=[...document.querySelectorAll('[data-pb-tab]')].map(b=>{
  const l=b.querySelector('.pb-tab-label'),br=b.getBoundingClientRect(),lr=l.getBoundingClientRect(),
   after=getComputedStyle(l,'::after');
  return {tab:b.dataset.pbTab,labelH:Math.round(lr.height),
   centre:Math.abs((lr.left+lr.right)/2-(br.left+br.right)/2),
   display:getComputedStyle(l).display,whiteSpace:getComputedStyle(l).whiteSpace,
   dotW:after.width,dotH:after.height}});
 document.querySelector('[data-pb-tab="set"]').click(); await sleep(500);
 const trow=document.querySelector('#pbSummary .pb2-summary-row.total');
 const tcs=getComputedStyle(trow),tr=trow.getBoundingClientRect();
 const parts=[...trow.querySelectorAll('.pb2-total-part')].map(part=>{
  const kids=[...part.children].map(k=>k.getBoundingClientRect());
  return {gaps:kids.slice(1).map((r,i)=>Math.round((r.left-kids[i].right)*10)/10),
   centres:kids.map(r=>Math.round(((r.top+r.bottom)/2-tr.top)*10)/10)}});
 const dot=trow.querySelector('.pb2-total-dot').getBoundingClientRect();
 const total={h:Math.round(tr.height),padTop:tcs.paddingTop,padBottom:tcs.paddingBottom,
  parts,dotCentre:Math.round(((dot.top+dot.bottom)/2-tr.top)*10)/10,
  rowCentre:Math.round(tr.height/2*10)/10};
 /* v447 Identity keyboard: no pad, no forced pull down, panel stays. */
 document.querySelector('[data-pb-tab="identity"]').click(); await sleep(500);
 const idUser=document.querySelector('#pbUsername'),idBio=document.querySelector('#pbBio');
 idUser.scrollIntoView({block:'center'}); await sleep(300); idUser.focus(); await sleep(250);
 document.documentElement.style.setProperty('--pb-kb-pad','360px');
 try{Object.defineProperty(window.visualViewport,'height',{configurable:true,get:()=>500})}catch(e){}
 visualViewport.dispatchEvent(new Event('resize')); await sleep(250);
 const idPad=getComputedStyle(document.querySelector('#view-profile')).paddingBottom;
 idUser.value='Heiraad'; idUser.dispatchEvent(new Event('input',{bubbles:true})); await sleep(120);
 const idPreview=document.querySelector('#pbName').textContent;
 scrollBy(0,-260); await sleep(120);
 idUser.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[new Touch({identifier:1,target:idUser,clientY:500})]}));
 idUser.dispatchEvent(new TouchEvent('touchmove',{bubbles:true,touches:[new Touch({identifier:1,target:idUser,clientY:380})]}));
 const idManualY=Math.round(scrollY);
 visualViewport.dispatchEvent(new Event('resize')); await sleep(350);
 const idAfterResizeY=Math.round(scrollY);
 idBio.focus(); await sleep(350);
 const idAfterBioY=Math.round(scrollY);
 const idPanel=document.querySelector('[data-pb-panel="identity"]');
 const idState={pad:idPad,preview:idPreview,manualY:idManualY,afterResizeY:idAfterResizeY,
  afterBioY:idAfterBioY,panelHidden:idPanel.hidden,panelH:Math.round(idPanel.getBoundingClientRect().height),
  footerTop:Math.round(document.querySelector('footer').getBoundingClientRect().top),
  panelBottom:Math.round(idPanel.getBoundingClientRect().bottom)};
 try{Object.defineProperty(window.visualViewport,'height',{configurable:true,get:()=>844})}catch(e){}
 visualViewport.dispatchEvent(new Event('resize')); await sleep(200);
 idBio.blur(); await sleep(500);
 idState.afterCloseHidden=idPanel.hidden;
 idState.afterCloseH=Math.round(idPanel.getBoundingClientRect().height);
 document.querySelector('[data-pb-tab="banner"]').click(); await sleep(600);
 scrollTo(0,0); await sleep(700);
 const bar=document.querySelector('.pb2-tabs');
 const barSample=()=>({h:Math.round(bar.getBoundingClientRect().height),
  compact:document.body.classList.contains('pb-compact'),
  morphing:document.body.classList.contains('pb-morphing'),
  btnTransform:getComputedStyle(document.querySelector('[data-pb-tab="badge"]')).transform,
  anims:[...document.querySelectorAll('.pb-bar *')].flatMap(el=>el.getAnimations().map(a=>({dur:a.effect.getTiming().duration,
   keys:a.effect.getKeyframes().flatMap(k=>Object.keys(k))})))});
 const compactIn=[]; scrollTo(0,520);
 for(let i=0;i<10;i++){await sleep(35);compactIn.push(barSample())}
 await sleep(500);
 const compactOut=[]; scrollTo(0,0);
 for(let i=0;i<10;i++){await sleep(35);compactOut.push(barSample())}
 await sleep(500);
 const tile=document.querySelector('[data-picker="banner"] .pb2-item');
 tile.scrollIntoView({block:'center'}); await sleep(300); tile.click(); await sleep(350);
 const toastEl=document.querySelector('#toast');
 const toastAdded={text:toastEl.textContent.trim(),shown:toastEl.classList.contains('show'),
  selected:tile.classList.contains('selected')};
 tile.click(); await sleep(350);
 const toastRemoved={text:toastEl.textContent.trim(),shown:toastEl.classList.contains('show'),
  selected:tile.classList.contains('selected')};
 const sort=document.querySelector('.pb2-sort[data-slot="banner"]');
 sort.scrollIntoView({block:'center'}); await sleep(300);
 sort.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));
 await sleep(300);
 const opt=document.querySelector('.sort-menu button[aria-selected="false"]');
 if(opt)opt.click(); await sleep(300);
 const sortAfter={focused:document.activeElement===sort,
  outlineW:getComputedStyle(sort).outlineWidth,outlineColor:getComputedStyle(sort).outlineColor};
 sort.focus(); await sleep(80);
 const sortFocus={focused:document.activeElement===sort,
  outlineW:getComputedStyle(sort).outlineWidth,outlineStyle:getComputedStyle(sort).outlineStyle,
  outlineColor:getComputedStyle(sort).outlineColor};
 scrollTo(0,scrollY+40); await sleep(200);
 const search=document.querySelector('.pb2-search[data-slot="banner"]')||document.querySelector('#search');
 const searchToggle=document.querySelector('.pb2-search-toggle[data-slot="banner"]');
 if(searchToggle&&search.offsetParent===null){searchToggle.click();await sleep(300)}
 search.focus(); await sleep(120);
 const searchFocus={focused:document.activeElement===search,
  outlineW:getComputedStyle(search).outlineWidth,outlineStyle:getComputedStyle(search).outlineStyle,
  shadow:getComputedStyle(search).boxShadow,border:getComputedStyle(search).borderColor};
 /* v382: previous compact search (no side circles) docked fully
    at the top while typing and scrolling down, never clipped. */
 const compactFinal=document.body.classList.contains('pb-compact');
 const compactFinalY=Math.round(scrollY); /* v545 fixed bar preserves flow: no anchor shift, compact may stay on */
 search.blur(); await sleep(500);
 scrollTo(0,900); await sleep(900);
 const dockTools=document.querySelector('.pb-bar .pb2-picker-tools');
 const dockToggle=dockTools&&dockTools.querySelector('.pb2-search-toggle');
 if(dockToggle&&!dockTools.classList.contains('search-open')){dockToggle.click();await sleep(500)}
 const dockInput=dockTools&&dockTools.querySelector('.pb2-search');
 if(dockInput){dockInput.focus();dockInput.value='gold';
  dockInput.dispatchEvent(new Event('input',{bubbles:true}));await sleep(500);
  /* headless focus can drop on the results rebuild; a real tap
     refocuses, so blur+focus once before scrolling */
  dockInput.blur();await sleep(150);dockInput.focus();await sleep(400)}
 const dockMeas=()=>{const bar=document.querySelector('.pb-bar');
  const br=bar.getBoundingClientRect();
  const tg=dockTools.querySelector('.pb2-search-toggle'),cl=dockTools.querySelector('.pb2-search-close');
  const so=dockTools.querySelector('.pb2-sort');const tr=tg.getBoundingClientRect(),cr=cl.getBoundingClientRect(),ir=dockInput.getBoundingClientRect(),sr=so.getBoundingClientRect();
  return {compact:document.body.classList.contains('pb-compact'),
   keyboard:document.body.classList.contains('pb-keyboard'),
   open:dockTools.classList.contains('search-open'),scrollY:Math.round(scrollY),active:document.activeElement&&document.activeElement.className,
   barTop:Math.round(br.top),barBottom:Math.round(br.bottom),barH:Math.round(br.height),
   barPos:getComputedStyle(bar).position,barDisplay:getComputedStyle(bar).display,
   barTopCss:getComputedStyle(bar).top,innerW:innerWidth,
   selMatch:document.body.matches('body.pb-keyboard.pb-compact:has(.pb-bar .pb2-picker-tools.search-open)'),tabsDisplay:getComputedStyle(document.querySelector('.pb-bar .pb2-tabs')).display,
   toolsInBar:!!dockTools.closest('.pb-bar'),inputInBar:!!dockInput.closest('.pb-bar'),
   toggle:{w:Math.round(tr.width),h:Math.round(tr.height),display:getComputedStyle(tg).display,radius:getComputedStyle(tg).borderRadius},
   close:{w:Math.round(cr.width),h:Math.round(cr.height),left:Math.round(cr.left),right:Math.round(cr.right),display:getComputedStyle(cl).display,radius:getComputedStyle(cl).borderRadius},
   sort:{w:Math.round(sr.width),h:Math.round(sr.height),left:Math.round(sr.left),right:Math.round(sr.right),display:getComputedStyle(so).display},
   input:{top:Math.round(ir.top),bottom:Math.round(ir.bottom),h:Math.round(ir.height)}}};
 /* headless Chrome dismisses its virtual keyboard on scroll and
    blurs the field; on a real phone the keyboard stays open while
    scrolling (owner screenshot). Refocus without scrolling after
    each scroll down to measure the real focused+docked state. */
 const dockRefocus=async()=>{dockInput.blur();await sleep(120);
  dockInput.focus({preventScroll:true});
  dockInput.dispatchEvent(new FocusEvent('focusin',{bubbles:true}));
  await sleep(80)};
 scrollBy(0,700); await sleep(700); await dockRefocus(); const dock1=dockMeas();
 scrollBy(0,700); await sleep(700); await dockRefocus(); const dock2=dockMeas();
 /* v383 Android Back model: blur/keyboard-down keeps scroll and dock. */
 const backField=document.activeElement&&document.activeElement.classList.contains('pb2-search')?document.activeElement:dockInput;
 backField.dispatchEvent(new FocusEvent('focusout',{bubbles:true}));
 backField.dispatchEvent(new FocusEvent('blur',{bubbles:true}));
 if(backField.blur)backField.blur(); await sleep(700); const dockBack=dockMeas();
 /* v465 owner v465: Banner search "Gold" (few cards) + keyboard
    open left a giant empty black area below the results. The
    keyboard-height pad under Profile Builder is gone for picker
    search too: pad 0 and footer nav follows results closely. */
 document.querySelector('[data-pb-tab="banner"]').click(); await sleep(600);
 const kbInput=document.querySelector('.pb-bar .pb2-search')||document.querySelector('.pb2-search[data-slot="banner"]');
 kbInput.focus(); kbInput.value='Gold';
 kbInput.dispatchEvent(new Event('input',{bubbles:true})); await sleep(700);
 kbInput.blur(); await sleep(150); kbInput.focus(); await sleep(300);
 try{Object.defineProperty(window.visualViewport,'height',{configurable:true,get:()=>500})}catch(e){}
 visualViewport.dispatchEvent(new Event('resize')); await sleep(500);
 const kbResults=document.querySelector('[data-pb-panel="banner"] .pb2-results');
 const kbNav=document.querySelector('#categoryNav');
 const kbGap={pad:getComputedStyle(document.querySelector('#view-profile')).paddingBottom,
  cards:kbResults?kbResults.querySelectorAll('.pb2-item').length:-1,
  gap:kbResults&&kbNav?Math.round(kbNav.getBoundingClientRect().top-kbResults.getBoundingClientRect().bottom):-1,
  scrollY:Math.round(scrollY)};
 try{Object.defineProperty(window.visualViewport,'height',{configurable:true,get:()=>844})}catch(e){}
 visualViewport.dispatchEvent(new Event('resize')); await sleep(200);
 kbInput.blur(); await sleep(500);
 /* v448: flow gap under compact bar in every tab (offsetTop, sticky-proof). */
 const pbGaps={};
 for(const tab of ['identity','banner','frame','bubble','badge','set']){
   document.querySelector(`[data-pb-tab="${tab}"]`).click(); await sleep(450);
   scrollTo(0,520); await sleep(650);
   const barEl=document.querySelector('.pb-bar'),panelEl=document.querySelector(`[data-pb-panel="${tab}"]`);
   pbGaps[tab]={gap:Math.round(parseFloat(getComputedStyle(barEl).marginBottom)+parseFloat(getComputedStyle(barEl.parentElement).rowGap||13)),
     compact:document.body.classList.contains('pb-compact'),y:Math.round(scrollY)};
 }
 scrollTo(0,0); await sleep(500);
 /* v625: cart Undo restore must actually animate (tile kill switch
    in styles.css cancelled it until v625). Sample paused frames. */
 const cr=document.createElement('div');cr.className='cart-row cart-row-restoring';cr.textContent='Restored';document.body.appendChild(cr);
 const cartRestore={name:getComputedStyle(cr).animationName,frames:[]};
 for(const ms of [0,180,400,720]){cr.getAnimations().forEach(a=>{a.pause();a.currentTime=ms});const cs=getComputedStyle(cr);cartRestore.frames.push({ms,opacity:+cs.opacity,transform:cs.transform})}
 cr.remove();
 /* v626: Your set Clear must animate at phone width (390px here);
    the mobile anti-ghost kill cancelled it until v626. */
 document.querySelector('[data-pb-tab="set"]').click(); await sleep(500);
 const srow=document.querySelector('#pbSummary .pb2-summary-row:not(.total)');
 const setClear={frames:[],inFrames:[]};
 srow.classList.add('pb-clearing'); setClear.name=getComputedStyle(srow).animationName;
 for(const ms of [0,250,500]){srow.getAnimations().forEach(a=>{a.pause();a.currentTime=ms});const cs=getComputedStyle(srow);setClear.frames.push({ms,opacity:+cs.opacity,transform:cs.transform})}
 srow.classList.remove('pb-clearing'); srow.classList.add('pb-cleared-in'); setClear.inName=getComputedStyle(srow).animationName;
 for(const ms of [0,300,600]){srow.getAnimations().forEach(a=>{a.pause();a.currentTime=ms});const cs=getComputedStyle(srow);setClear.inFrames.push({ms,opacity:+cs.opacity,transform:cs.transform})}
 srow.classList.remove('pb-cleared-in');
 return {setClear,cartRestore,idState,pbGaps,kbGap,starOpen,starClose,colOpen,colClose,before,tap,tabs,total,toastAdded,toastRemoved,
  sortAfter,sortFocus,searchFocus,dock1,dock2,dockBack,
  compactIn,compactOut,compactFinal,compactFinalY,
  starHidden:starPop.hidden,colHidden:colPop.hidden};
})()"""
        res = ws.call('Runtime.evaluate',
                      {'expression': expr, 'awaitPromise': True,
                       'returnByValue': True}, session=sid)
        if 'exceptionDetails' in res:
            return ['animation: page script failed: ' +
                    json.dumps(res['exceptionDetails'])[:400]]
        out = res['result']['value']
        print('E2E animation samples:', json.dumps(out)[:1200])
        sc=out['setClear']
        if 'pbSetClearOut' not in sc['name'] or sc['frames'][1]['opacity']>0.8 or 'matrix' not in sc['frames'][1]['transform'] or sc['frames'][-1]['opacity']>0.05 or 'pbSetClearIn' not in sc['inName'] or sc['inFrames'][0]['opacity']>0.05 or sc['inFrames'][-1]['opacity']<0.99:
            failures.append(f"Your set Clear animation not visible at phone width: {sc}")
        cr=out['cartRestore']
        if 'cartRowRestore' not in cr['name'] or cr['frames'][0]['opacity']>0.05 or 'matrix' not in cr['frames'][1]['transform'] or cr['frames'][-1]['opacity']<0.99:
            failures.append(f"cart Undo restore animation not visible: {cr}")
        ids=out['idState']
        if ids['pad'] not in ('0px','') or ids['preview']!='Heiraad' or ids['panelHidden'] or ids['panelH']<500 or ids['afterCloseHidden'] or ids['afterCloseH']<500 or ids['footerTop']<ids['panelBottom']-2:
            failures.append(f"identity keyboard pad/panel/preview wrong: {ids}")
        if abs(ids['afterResizeY']-ids['manualY'])>2 or abs(ids['afterBioY']-ids['manualY'])>2:
            failures.append(f"identity manual scroll was forced down: {ids}")
        kbg=out.get('kbGap') or {}
        if kbg.get('pad') not in ('0px','') or not (0 <= kbg.get('gap',-1) <= 80):
            failures.append(f"picker search keyboard empty space below results: {kbg}")
        gaps=out.get('pbGaps') or {}
        bad={t:g for t,g in gaps.items() if not (0 <= g['gap'] <= 20)}
        if len(gaps)!=6 or bad:
            failures.append(f"profile builder empty gap under tab bar: {gaps}")
        def grew(samples):
            hs = [s['h'] for s in samples]
            return max(hs) > 80 and any(5 < h < max(hs) - 5 for h in hs)
        def shrank(samples):
            hs = [s['h'] for s in samples]
            return max(hs) > 80 and any(5 < h < max(hs) - 5 for h in hs)
        if not grew(out['starOpen']):
            failures.append(f"star menu did not expand by height: {out['starOpen']}")
        if not shrank(out['starClose']) or not out['starHidden']:
            failures.append(f"star menu did not collapse by height: {out['starClose']}")
        if not grew(out['colOpen']):
            failures.append(f"colour menu did not expand by height: {out['colOpen']}")
        if not shrank(out['colClose']) or not out['colHidden']:
            failures.append(f"colour menu did not collapse by height: {out['colClose']}")
        ghost = [s for s in out['starOpen'] + out['starClose'] +
                 out['colOpen'] + out['colClose']
                 if s['opacity'] != 1 or s['transform'] != 'none']
        if ghost:
            failures.append(f'menus ghosted mid-flight: {ghost}')
        if not any('0.34s' in s['chevDur'] for s in out['starOpen'] + out['colOpen']):
            failures.append('chevron transition is not .34s')
        if not any(s['chevTransform'] != 'none' for s in out['starOpen']):
            failures.append('chevron did not rotate')
        if '0.28s' not in out['before']['dur'] or '0.28s' not in out['before']['dotDur']:
            failures.append(f"colour transition durations wrong: {out['before']}")
        if not out['tap'][-1]['active'] or \
                out['tap'][-1]['dotTransform'] == out['before']['dotTransform']:
            failures.append(f"colour tap did not move the ring/dot: {out['tap']}")
        def bar_morph(samples, want_compact):
            # v523 transform-only morph: no height/min/max-height
            # keyframes (layout thrash), buttons FLIP on transform
            # for 280ms, final compact state reached.
            keys = [k for x in samples for a in x['anims'] for k in a['keys']]
            return samples[-1]['compact'] is want_compact and \
                any(a['dur'] == 280 for x in samples for a in x['anims']) and \
                'transform' in keys and \
                not ({'height', 'minHeight', 'maxHeight', 'width', 'padding'} & set(keys)) and \
                any(x['btnTransform'] != 'none' for x in samples)
        if not bar_morph(out['compactIn'], True):
            failures.append(f"compact controller did not animate in: {out['compactIn']}")
        if not bar_morph(out['compactOut'], False) or (out['compactFinal'] and out['compactFinalY'] <= 70):
            failures.append(f"compact controller did not animate out: {out['compactOut']}")
        if out['toastAdded']['shown'] or not out['toastAdded']['selected']:
            failures.append(f"profile add should select silently: {out['toastAdded']}")
        if out['toastRemoved']['shown'] or out['toastRemoved']['selected']:
            failures.append(f"profile remove should deselect silently: {out['toastRemoved']}")
        if out['sortAfter']['focused']:
            failures.append(f"sort kept focus ring after select: {out['sortAfter']}")
        # programmatic focus is not :focus-visible, so the ring is
        # intentionally absent; keyboard focus gets the 1px ring
        # locked by the v339/v342 unit tests.
        if not out['sortFocus']['focused'] or \
                (out['sortFocus']['outlineStyle'] != 'none' and
                 out['sortFocus']['outlineW'] != '1px'):
            failures.append(f"sort focus ring too thick: {out['sortFocus']}")
        if not out['searchFocus']['focused'] or \
                out['searchFocus']['outlineStyle'] != 'none' or \
                'inset' not in out['searchFocus']['shadow']:
            failures.append(f"search focus ring not single inner: {out['searchFocus']}")
        for dock in (out['dock1'], out['dock2']):
            if not dock['compact'] or not dock['keyboard'] or not dock['open'] \
                    or dock['barPos'] != 'sticky' \
                    or not 0 <= dock['barTop'] <= 24 \
                    or dock['barBottom'] != dock['barTop'] + dock['barH'] \
                    or dock['toggle']['display'] != 'none' \
                    or dock['close']['w'] != 38 or dock['close']['h'] != 38 \
                    or dock['close']['radius'] != '10px' \
                    or dock['input']['h'] != 42 \
                    or dock['input']['top'] < dock['barTop'] \
                    or dock['sort']['display'] == 'none' or dock['sort']['w'] < 70 \
                    or dock['sort']['left'] < dock['close']['right'] - 1 \
                    or dock['tabsDisplay'] != 'none' or dock['input']['bottom'] <= dock['input']['top']:
                failures.append(f"compact search not docked/previous-model: {dock}")
        if out['dock1']['barTop'] != out['dock2']['barTop']:
            failures.append(f"compact search dock moved: {out['dock1']} {out['dock2']}")
        back = out['dockBack']
        if back['keyboard'] or not back['open'] or back['barPos'] != 'sticky' \
                or abs(back['scrollY'] - out['dock2']['scrollY']) > 2 \
                or back['barTop'] != out['dock2']['barTop'] \
                or back['sort']['display'] == 'none':
            failures.append(f"keyboard back jumped/undocked compact search: {out['dock2']} {back}")
        tot = out['total']
        if tot['h'] > 42 or tot['padTop'] != tot['padBottom']:
            failures.append(f"total row not compact/balanced: {tot}")
        gaps = [g for part in tot['parts'] for g in part['gaps']]
        if not gaps or max(gaps) - min(gaps) > 1:
            failures.append(f"total icon-text gaps unequal: {tot}")
        centres = [c for part in tot['parts'] for c in part['centres']]
        if max(centres + [tot['dotCentre']]) - min(centres + [tot['dotCentre']]) > 1.5 \
                or abs(tot['dotCentre'] - tot['rowCentre']) > 1.5:
            failures.append(f"total dot/items not centred: {tot}")
        for t in out['tabs']:
            if t['labelH'] > 20 or t['centre'] > 1.5 or t['dotW'] != '6px' \
                    or t['whiteSpace'] != 'nowrap' or 'flex' not in t['display']:
                failures.append(f"tab dot not inline/centred: {t}")
        # v444 EXPERIMENTAL preload on v443 baseline (v436/v438/v442
        # black on owner Brave phone): repeated fast flings always
        # land on rendered cards, DOM capped, footer/Load more
        # hidden until true end, catalog thumbs stay lazy. Blank
        # visible thumbs and weserv resource count are measured.
        ws.call('Page.navigate', {'url': base}, session=sid)
        time.sleep(3.5)
        cexpr = r"""(async()=>{
         const sleep=ms=>new Promise(r=>setTimeout(r,ms));
         const grid=document.querySelector('#grid');
         const snap=()=>{const cards=[...grid.children];
          const vis=cards.filter(c=>{const r=c.getBoundingClientRect();
           return r.bottom>0&&r.top<innerHeight});
          const foot=document.querySelector('#siteFooter').getBoundingClientRect();
          const more=document.querySelector('#loadMore').getBoundingClientRect();
          return {children:cards.length,visible:vis.length,
           padBottom:parseFloat(grid.style.paddingBottom||0),
           padTop:parseFloat(grid.style.paddingTop||0),
           gridH:Math.round(grid.getBoundingClientRect().height),
           footerTop:Math.round(foot.top),moreTop:Math.round(more.top),footerDisplay:getComputedStyle(document.querySelector('#siteFooter')).display,moreDisplay:getComputedStyle(document.querySelector('#loadMore')).display,
           moreHidden:document.querySelector('#loadMore').hidden,
           scrollY:Math.round(scrollY),docH:document.documentElement.scrollHeight,
           firstVisible:vis[0]?vis[0].querySelector('.name').textContent.trim():null,
           eager:[...grid.querySelectorAll('.thumb img')].filter(i=>i.loading==='eager').length,
           lazy:[...grid.querySelectorAll('.thumb img')].filter(i=>i.loading==='lazy').length,
           blankVisible:vis.filter(c=>{const i=c.querySelector('.thumb img');
            return !i||!i.complete||!i.naturalWidth}).length,
           weservResources:performance.getEntriesByType('resource')
            .filter(r=>r.name.includes('images.weserv.nl')).length}};
         const initial=snap();
         const flings=[];
         for(let i=0;i<14;i++){
           scrollTo(0,scrollY+4200);
           await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
           await sleep(70);
           flings.push(snap());
         }
         const deep=snap();
         await sleep(1200);
         const settled=snap();
         for(let i=0;i<12;i++){scrollTo(0,0); await sleep(180);}
         await sleep(500);
         const back=snap();
         document.querySelector('#filterBtn').click(); await sleep(700);
         for(const idx of [12,28]){
           const inp=document.querySelector('#typeList input[data-type="'+idx+'"]');
           if(inp&&!inp.checked)inp.click();
           await sleep(250);
         }
         const applyText=document.querySelector('#applyBtn').textContent.trim();
         document.querySelector('#applyBtn').click(); await sleep(900);
         const filtered=snap();
         filtered.result=document.querySelector('#resultCount').textContent.trim();
         filtered.applyText=applyText;
         filtered.sidebarOpen=document.querySelector('#sidebar').classList.contains('open');
         const firstCard=grid.querySelector('.card');
         if(firstCard){firstCard.click(); await sleep(700)}
         filtered.drawerOpen=!document.querySelector('#drawer').hidden;
         return {initial,flings,deep,settled,back,filtered};
        })()"""
        cres = ws.call('Runtime.evaluate',
                       {'expression': cexpr, 'awaitPromise': True,
                        'returnByValue': True}, session=sid)
        if 'exceptionDetails' in cres:
            failures.append('catalog scroll script failed: ' +
                            json.dumps(cres['exceptionDetails'])[:400])
        else:
            c = cres['result']['value']
            print('E2E catalog scroll:', json.dumps(c))
            if c['initial']['children'] > 72 or \
                    c['initial']['padBottom'] != 0 or \
                    c['initial']['footerDisplay'] != 'none' or \
                    c['initial']['moreDisplay'] != 'none' or \
                    c['initial']['eager'] > 6:
                failures.append(f"catalog bounded window wrong: {c['initial']}")
            for i, fl in enumerate(c['flings']):
                if fl['visible'] < 2 or fl['children'] > 96 or \
                        fl['padBottom'] != 0 or \
                        fl['footerDisplay'] != 'none' or \
                        fl['eager'] > 6:
                    failures.append(f"catalog fling {i} black/unbounded: {fl}")
            if c['deep']['visible'] < 2 or \
                    c['deep']['firstVisible'] == c['initial']['firstVisible']:
                failures.append(f"catalog deep fling did not advance: {c['deep']}")
            if c['back']['visible'] < 2 or c['back']['children'] > 96:
                failures.append(f"catalog return-to-top wrong: {c['back']}")
            f = c['filtered']
            with open(os.path.join(ROOT, 'data/items.json'),
                      encoding='utf-8') as _fh:
                _items = json.load(_fh)['items']
            _want = f"{sum(1 for r in _items if r[2] in (12, 28))} items"
            if f['result'] != _want or f['sidebarOpen'] or \
                    f['visible'] < 2 or not f['drawerOpen']:
                failures.append(f"catalog filter apply wrong: {f}")

        # v445 EXPERIMENTAL picker preload: Profile Builder pickers
        # keep lazy tiles/prices, DOM capped, fast flings land on
        # rendered tiles for every priced slot.
        ws.call('Page.navigate', {'url': base + '#profile'}, session=sid)
        time.sleep(3.5)
        pexpr = r"""(async()=>{
         const sleep=ms=>new Promise(r=>setTimeout(r,ms));
         const out={};
         for(const slot of ['banner','frame','bubble','badge']){
           document.querySelector('[data-pb-tab="'+slot+'"]').click();
           await sleep(900); scrollTo(0,0); await sleep(250);
           const box=document.querySelector('#results-'+slot);
           const snap=()=>{const tiles=[...box.querySelectorAll('.pb2-item')];
            const vis=tiles.filter(c=>{const r=c.getBoundingClientRect();
             return r.bottom>0&&r.top<innerHeight});
            return {children:box.children.length,visible:vis.length,
             prices:vis.filter(c=>c.querySelector('.pb2-item-price')?.textContent.trim()).length,
             lazy:[...box.querySelectorAll('img')].filter(i=>i.loading==='lazy').length,
             eager:[...box.querySelectorAll('img')].filter(i=>i.loading==='eager').length,
             blankVisible:vis.filter(c=>{const i=c.querySelector('img');
              return !i||!i.complete||!i.naturalWidth}).length,
             docH:document.documentElement.scrollHeight,
             weservResources:performance.getEntriesByType('resource')
              .filter(r=>r.name.includes('images.weserv.nl')).length}};
           const initial=snap();
           const previewEl={banner:'#pbBanner',frame:'#pbFrame',bubble:'#pbBubble',badge:'#pbBadgeArt'}[slot];
           const tiles=[...box.querySelectorAll('.pb2-item')].slice(0,5);
           const applies=[];
           for(const tile of tiles){
             const t0=performance.now(); tile.click();
             await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
             const summary=document.querySelector('[data-summary-slot="'+slot+'"] strong')?.textContent.trim();
             applies.push({ms:Math.round(performance.now()-t0),
               name:tile.querySelector('.pb2-item-name')?.textContent.trim(),
               summary,selected:tile.classList.contains('selected'),
               setValue:document.querySelector('#pbSetValuePill')?.textContent.trim(),
               previewArt:!!document.querySelector(previewEl+' img, '+previewEl+' canvas')});
           }
           const rapidTiles=[...box.querySelectorAll('.pb2-item')].slice(5,10);
           const rapidT0=performance.now();
           for(const tile of rapidTiles){tile.click();
             await new Promise(r=>requestAnimationFrame(r));}
           await sleep(900);
           const rapid={ms:Math.round(performance.now()-rapidT0),
             lastName:rapidTiles.at(-1)?.querySelector('.pb2-item-name')?.textContent.trim(),
             summary:document.querySelector('[data-summary-slot="'+slot+'"] strong')?.textContent.trim(),
             setValue:document.querySelector('#pbSetValuePill')?.textContent.trim(),
             previewArt:!!document.querySelector(previewEl+' img, '+previewEl+' canvas')};
           let animatedBanner=null;
           if(slot==='banner'){
             const animTile=[...box.querySelectorAll('.pb2-item')]
               .find(c=>c.querySelector('.pb2-video'));
             if(animTile){const t0=performance.now();animTile.click();
               await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
               const img=document.querySelector('#pbBanner img');
               animatedBanner={ms:Math.round(performance.now()-t0),
                 poster:img?.dataset.poster||'',prio:img?.getAttribute('fetchpriority')||'',
                 hasSrc:!!img?.getAttribute('src'),
                 summary:document.querySelector('[data-summary-slot="banner"] strong')?.textContent.trim(),
                 name:animTile.querySelector('.pb2-item-name')?.textContent.trim()};}
           }
           const flings=[];
           for(let i=0;i<8;i++){scrollTo(0,scrollY+3600);
             await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
             await sleep(70); flings.push(snap());}
           await sleep(900);
           const inp=document.querySelector('.pb2-search[data-slot="'+slot+'"]');
           const firstName=box.querySelector('.pb2-item-name')?.textContent.trim()||'';
           if(inp){inp.value=firstName.split(/\s+/)[0]||'a';
             inp.dispatchEvent(new Event('input',{bubbles:true})); await sleep(500);}
           const searched=snap();
           if(inp){inp.value='';inp.dispatchEvent(new Event('input',{bubbles:true}));await sleep(500);}
           out[slot]={initial,applies,rapid,animatedBanner,flings,searched,afterClear:snap()};
         }
         return out;
        })()"""
        pres = ws.call('Runtime.evaluate',
                       {'expression': pexpr, 'awaitPromise': True,
                        'returnByValue': True}, session=sid)
        if 'exceptionDetails' in pres:
            failures.append('picker preload script failed: ' +
                            json.dumps(pres['exceptionDetails'])[:400])
        else:
            p = pres['result']['value']
            print('E2E picker preload:', json.dumps(p))
            for slot, data in p.items():
                if data['initial']['children'] > 96 or \
                        data['initial']['visible'] < 1 or \
                        data['initial']['prices'] < 1 or \
                        data['initial']['eager'] != 0:
                    failures.append(f"picker {slot} initial wrong: {data['initial']}")
                for i, fl in enumerate(data['flings']):
                    if fl['visible'] < 1 or fl['children'] > 96 or \
                            fl['prices'] < 1 or fl['eager'] != 0:
                        failures.append(f"picker {slot} fling {i} blank/unbounded: {fl}")
                if data['searched']['visible'] < 1 or \
                        data['afterClear']['visible'] < 1:
                    failures.append(f"picker {slot} search wrong: {data}")
                for a in data['applies']:
                    if a['ms'] > 1000 or a['summary'] != a['name'] or \
                            not a['selected'] or not a['setValue'] or \
                            not a['previewArt']:
                        failures.append(f"picker {slot} preview apply wrong: {a}")
                r = data['rapid']
                if r['summary'] != r['lastName'] or not r['previewArt']:
                    failures.append(f"picker {slot} rapid preview wrong: {r}")
                if slot == 'banner' and data['animatedBanner']:
                    ab = data['animatedBanner']
                    if ab['poster'] != '1' or ab['prio'] != 'high' or \
                            not ab['hasSrc'] or ab['summary'] != ab['name']:
                        failures.append(f"animated banner poster-first wrong: {ab}")
        # v427: desktop filter hide/show toggle (same button reverts).
        ws.call('Emulation.setDeviceMetricsOverride',
                {'width': 1366, 'height': 900, 'deviceScaleFactor': 1,
                 'mobile': False}, session=sid)
        ws.call('Page.navigate', {'url': base}, session=sid)
        time.sleep(3.5)
        dexpr = r"""(async()=>{
         const sleep=ms=>new Promise(r=>setTimeout(r,ms));
         const btn=document.querySelector('#desktopFilterToggle');
         const side=document.querySelector('#sidebar');
         const main=document.querySelector('#mainContent');
         const snap=()=>{const br=btn.getBoundingClientRect();
          const badge=btn.querySelector('.desktop-filter-count');
          const cr=badge?badge.getBoundingClientRect():null;
          return {label:btn.querySelector('.desktop-filter-label').textContent.trim(),
          aria:btn.getAttribute('aria-label'),
          expanded:btn.getAttribute('aria-expanded'),
          btnDisplay:getComputedStyle(btn).display,
          sideVisibility:getComputedStyle(side).visibility,
          sideOpacity:getComputedStyle(side).opacity,
          mainW:Math.round(main.getBoundingClientRect().width),
          stored:localStorage.getItem('plato-desktop-filters-hidden'),
          badge:badge?{text:badge.textContent,hidden:badge.hidden,
           w:Math.round(cr.width),h:Math.round(cr.height),
           dxRight:Math.round(cr.right-(br.right+6)),
           dyTop:Math.round(cr.top-(br.top-6))}:null}};
         const before=snap();
         document.querySelector('#typeList input[type=checkbox]').click();
         await sleep(500); const filtered=snap();
         btn.click(); await sleep(500);
         const hidden=snap(); btn.click(); await sleep(500);
         const shown=snap();
         return {before,filtered,hidden,shown};
        })()"""
        dres = ws.call('Runtime.evaluate',
                       {'expression': dexpr, 'awaitPromise': True,
                        'returnByValue': True}, session=sid)
        if 'exceptionDetails' in dres:
            failures.append('desktop filter toggle script failed: ' +
                            json.dumps(dres['exceptionDetails'])[:400])
        else:
            d = dres['result']['value']
            print('E2E desktop filter toggle:', json.dumps(d))
            if d['before']['btnDisplay'] == 'none' or \
                    d['before']['expanded'] != 'true':
                failures.append(f"desktop filter toggle not shown/open: {d}")
            if d['hidden']['expanded'] != 'false' or \
                    d['hidden']['sideVisibility'] != 'hidden' or \
                    d['hidden']['mainW'] - d['before']['mainW'] < 200 or \
                    d['hidden']['stored'] != 'true':
                failures.append(f"desktop filters did not hide: {d}")
            if d['shown']['expanded'] != 'true' or \
                    d['shown']['sideVisibility'] != 'visible' or \
                    abs(d['shown']['mainW'] - d['before']['mainW']) > 2 or \
                    d['shown']['stored'] != 'false':
                failures.append(f"desktop filters did not revert: {d}")
            # v428: count badge is a small corner pill, never the
            # full-width red bar the hit-area ::after used to stretch.
            fb = d['filtered']['badge']
            if not fb or fb['hidden'] or fb['text'] != '1' or \
                    fb['w'] > 30 or fb['h'] != 18 or \
                    abs(fb['dxRight']) > 1 or abs(fb['dyTop']) > 1 or \
                    '(1)' not in (d['filtered']['aria'] or ''):
                failures.append(f"desktop filter count badge wrong: {d}")
            if d['before']['badge'] and not d['before']['badge']['hidden']:
                failures.append(f"desktop filter badge shown with no filters: {d}")
    except Exception as e:  # browser proof must fail loudly in CI
        failures.append(f'animation check error: {e}')
    finally:
        if ws:
            ws.close()
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
    return failures


def main():
    chrome = find_chrome()
    if not chrome:
        print("E2E smoke: no Chrome/Chromium found")
        return 1 if os.environ.get("E2E_REQUIRED") == "1" else 2

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Quiet, directory=ROOT)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{port}/"

    with open(os.path.join(ROOT, "data", "items.json"),
              encoding="utf-8") as f:
        catalog = json.load(f)
    # Pick live data, never a hardcoded id/type/event that a refresh can
    # legitimately remove. Prefer a plain ASCII name for DOM matching.
    item = next((i for i in catalog["items"]
                 if i[1].isascii() and "<" not in i[1] and "&" not in i[1]),
                catalog["items"][0])
    total = f"{catalog['meta']['count']:,}"
    type_name = catalog["types"][item[2]]
    type_slug = re.sub(r"[^a-z0-9]+", "-", type_name.lower()).strip("-")
    with open(os.path.join(ROOT, "data", "events.json"),
              encoding="utf-8") as f:
        events = json.load(f).get("events", [])
    event_marker = (html.escape(events[0]["title"], quote=False)
                    if events else "Events")
    checks = [
        # (route, must-contain markers, must-not-contain)
        ("", ['<h1>Plato<span class="brand-dex">Dex</span></h1>', 'id="grid"', f"{total} items",
              "skip-link", "Content-Security-Policy",
              "object-src 'none'", "base-uri 'self'"],
         ["Loading…", "adaptive-toggle", "warnExpToggle", "motionExpToggle",
          "filterSheetToggle"]),
        # data-view/Username are static shell: the JS-only proof is
        # below (view unhidden, tab selected, picker tiles rendered).
        ("#profile", ['id="view-profile"', "Username"],
         ["adaptive-toggle"]),
        ("#events", ['data-view="events"', event_marker], []),
        # Real state, not shell ids: the drawer must show this item.
        (f"#item={item[0]}",
         [f'id="dName" dir="auto">{html.escape(item[1], quote=False)}<',
                              f"#{item[0]}"],
         ["Item not found"]),
        (f"#type={type_slug}",
         [html.escape(type_name.replace("Game - ", ""), quote=False)], []),
        ("#assistant", ['<h1>Plato<span class="brand-dex">Dex</span></h1>'], ["assistantBtn", "pbAssistantBtn", "Smart Set Assistant"]),
        (f"#cart={item[0]}", ['<h1>Plato<span class="brand-dex">Dex</span></h1>'], []),
        ("#profile?share=1&user=Test", ["Username"], []),
        ("categories/banner.html", ["Plato Banner items"], []),
    ]
    failures = []
    try:
        for route, want, ban in checks:
            dom = dump_dom(chrome, base + route)
            if len(dom) < 2000:
                failures.append(f"{route or '/'}: DOM too small ({len(dom)}B)")
                continue
            for marker in want:
                if marker not in dom:
                    failures.append(f"{route or '/'}: missing {marker!r}")
            for marker in ban:
                if marker in dom:
                    failures.append(f"{route or '/'}: unexpected {marker!r}")
            # catalog route must actually render item cards, not just shell
            if route == "" and dom.count("quick-add") < 10:
                failures.append("catalog: fewer than 10 item cards rendered")
            if route == "#profile" or route.startswith("#profile?"):
                sec = re.search(r'<section id="view-profile"[^>]*>', dom)
                if not sec or "hidden" in sec.group(0):
                    failures.append("profile: view-profile still hidden "
                                    "(JS view switch did not run)")
                tab = re.search(r'<button[^>]*id="tab-profile"[^>]*>', dom)
                if not tab or 'aria-selected="true"' not in tab.group(0):
                    failures.append("profile: tab-profile not selected")
                # v376: Profile Builder opens on Identity, so picker
                # tiles are not rendered until a picker tab is tapped.
                # JS proof = Identity tab active + its panel unhidden
                # + JS-built star picker present.
                if 'data-pb-tab="identity" aria-selected="true"' not in dom:
                    failures.append("profile: Identity is not the default tab")
                if 'data-pb-panel="identity" hidden' in dom:
                    failures.append("profile: Identity panel hidden by default")
                if "pb2-star-btn" not in dom and "pbStarPicker" not in dom:
                    failures.append("profile: identity controls missing "
                                    "(profile JS/data dead)")
            if route.startswith("#item="):
                tag = re.search(r'<div id="drawer"[^>]*>', dom)
                if not tag or "hidden" in tag.group(0):
                    failures.append("item: drawer is not open")
            if route.startswith("#type="):
                rc = re.search(r'id="resultCount"[^>]*>([^<]*)<', dom)
                if not rc or rc.group(1).strip() == f"{total} items":
                    failures.append("type filter did not narrow")
                if dom.count("quick-add") < 10:
                    failures.append("type filter: fewer than 10 cards")
            print(f"E2E {route or '/'}: {len(dom)}B DOM")
        failures += animation_checks(chrome, base)
    finally:
        srv.shutdown(); srv.server_close()

    if failures:
        print("E2E smoke FAILED:")
        for f in failures:
            print(" -", f)
        return 1
    print("E2E smoke passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
