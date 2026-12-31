import pathlib, unittest
R = pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R / p).read_text(encoding='utf-8')

class V697Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.shop = read('assets/shop/index.html')
        cls.app = read('app.js')
        cls.views = read('assets/app-views.js')
        cls.profile = read('assets/app-profile.js')

    def test_shop_generation_guards(self):
        self.assertIn('let catalogGen=0;', self.shop)
        self.assertIn('const gen=++catalogGen;', self.shop)
        self.assertIn('let configGen=0;', self.shop)
        self.assertIn('const gen=++configGen;', self.shop)
        self.assertGreaterEqual(self.shop.count('if(gen!==catalogGen)return false;'), 3)
        self.assertGreaterEqual(self.shop.count('if(gen!==configGen)return false;'), 3)
        self.assertIn('if(gen!==configGen)return; /* superseded', self.shop)

    def test_shop_no_alert_payload_localized_toast(self):
        self.assertNotIn('alert(JSON.stringify(payload))', self.shop)
        self.assertNotIn('alert(', self.shop)
        self.assertEqual(self.shop.count('toast(t().openInBot)'), 4)
        for frag in ('برای ثبت سفارش، فروشگاه رو از داخل ربات تلگرام باز کن',
                     'Open the shop from inside the Telegram bot',
                     'افتح المتجر من داخل بوت تيليجرام'):
            self.assertIn(frag, self.shop)

    def test_shop_friend_link_not_persisted(self):
        self.assertNotIn("store.set('friendLink'", self.shop)
        self.assertNotIn("store.get('friendLink'", self.shop)
        self.assertIn("localStorage.removeItem('exq_friendLink')", self.shop)
        # in-session mirroring between the two inputs stays
        self.assertIn("$('packFriendLink').value=value", self.shop)

    def test_shop_search_label(self):
        self.assertIn("$('q').setAttribute('aria-label',t().searchLabel)", self.shop)
        self.assertIn("$('clearQ').setAttribute('aria-label',t().clearLabel)", self.shop)
        self.assertIn("$('sort').setAttribute('aria-label',t().sortLabel)", self.shop)

    def test_cart_clear_cross_tab_reread(self):
        handler = self.views[self.views.index("$('#cartClear')"):]
        self.assertIn('cart=latestCart();before=[...cart];', handler)
        # re-read lands after the confirm, before the actual clear
        self.assertLess(handler.index('darkConfirm'),
                        handler.index('cart=latestCart();before=[...cart];'))
        self.assertLess(handler.index('cart=latestCart();before=[...cart];'),
                        handler.index('cart=[];'))

    def test_weserv_breaker_proxy_class_only(self):
        self.assertIn('proxy-class only', self.views)
        self.assertIn("im.addEventListener('load',()=>{if(im.src===im.dataset.orig)weservFail()},{once:true})",
                      self.views)
        # the old unconditional count is gone
        self.assertNotIn("includes('images.weserv.nl'))weservFail()", self.views)

    def test_profile_late_arrival_auto_recover(self):
        self.assertIn('function recoverProfileLateArrival(){', self.views)
        self.assertIn('if(profileLoaded||profileLoadPromise||profileVersionStale)return;',
                      self.views)
        self.assertEqual(self.views.count('recoverProfileLateArrival();'), 2)
        # CSS timeout keeps the link so the late arrival can apply
        self.assertIn('on timeout keep the link', self.views)

    def test_boot_json_retry_covers_parse_and_validate(self):
        init = self.views[self.views.index('async function init()'):]
        self.assertIn("opts.cache='no-store'", init)
        self.assertIn('candidate=await res.json();', init)
        self.assertIn('validateItemsData(candidate);', init)
        self.assertIn("if(!candidate)throw bootErr", init)
        # parse/validate sit inside the retry loop
        loop = init[init.index('for(let i=0;i<3;i++)'):]
        self.assertLess(loop.index('candidate=await res.json();'),
                        loop.index('}catch(e){bootErr=e'))

    def test_cname_pb_clean_text(self):
        self.assertIn("const cn=pbCleanText(q.get('cname')).slice(0,60)",
                      self.views)
        self.assertNotIn("profile.colorName=q.get('cname').slice(0,60)",
                         self.views)

    def test_a11y_batch(self):
        # online return announced once via srLive
        self.assertIn("live.textContent=t('online')", self.views)
        self.assertIn('let wasOffline=!navigator.onLine;', self.views)
        # aria-controls on the three expander families that lacked it
        self.assertIn('aria-controls="typeRows-${key}"', self.views)
        self.assertIn('id="typeRows-${key}"', self.views)
        self.assertIn('aria-controls="pbSearch-${slot}"', self.profile)
        self.assertIn('id="pbSearch-${slot}"', self.profile)
        self.assertIn("sel.setAttribute('aria-controls','sortMenu')", self.views)
        self.assertIn("menu.id='sortMenu'", self.views)
        self.assertIn("a.removeAttribute('aria-controls')", self.views)

if __name__ == '__main__':
    unittest.main()
