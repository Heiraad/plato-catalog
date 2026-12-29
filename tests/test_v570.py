import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V570(unittest.TestCase):
 def test_cart_copied_one_line_short(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  for txt in ["cartLinkCopied:'Cart link copied'",
              "cartLinkCopied:'لینک سبد کپی شد'",
              "cartLinkCopied:'Enlace copiado'",
              "cartLinkCopied:'Lien du panier copié'",
              "cartLinkCopied:'تم نسخ رابط السلة'"]:
   self.assertIn(txt,app)
  self.assertNotIn('Share it with anyone',app)
  self.assertIn("String(msg)===t('cartLinkCopied')",app)
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  self.assertIn('#toast.toast-oneline>span{display:block;-webkit-line-clamp:1}',css)
 def test_copy_toast_once_per_cart_link(self):
  v=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertIn("let cartCopiedLink='';",v)
  self.assertIn("if(link!==cartCopiedLink){cartCopiedLink=link;toast(t('cartLinkCopied'))}",v)
  # copy still runs on every press; only the success toast is once-only
  self.assertIn('const ok=await copy(link);',v)
  # failure is never silenced
  self.assertIn("if(!ok){toast(t('copyFailed'));return}",v)
 def test_ring_flush_with_border_no_extra_layer(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  self.assertIn('#toast .toast-ring{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;pointer-events:none}',css)
  self.assertNotIn('#toast .toast-ring{position:absolute;inset:-2px',css)
  self.assertIn('const w=el.offsetWidth,h=el.offsetHeight;',app)
  self.assertNotIn('el.offsetWidth+4',app)
  self.assertIn("(parseFloat(getComputedStyle(el).borderTopLeftRadius)||0)-1",app)
 def test_version(self):
  self.assertIn("VERSION='v570'",(R/'sw.js').read_text(encoding='utf-8'))
  self.assertIn('?v=570',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("SITE_VERSION='v570'",(R/'app.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
