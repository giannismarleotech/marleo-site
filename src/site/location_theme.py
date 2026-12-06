"""Reuse the main site's navigation, identity and footer on location pages."""
import re

def theme(g,lang):
 if lang in ('en','nl','fr'):
  header=re.sub(r'<div class="langs">.*?</div>','<div class="langs">__LOCAL_LANGS__</div>',g['header'](lang,''),flags=re.S)
  footer=g['footer'](lang).replace('</body></html>','')
 else:
  logo=g['LOGO']+'<span>marleo<span class="gt">.tech</span></span>'
  header=f'<a class="skip" href="#main">Zum Inhalt</a><header class="hdr"><div class="wrap"><a class="logo" href="/de/" aria-label="Marleo">{logo}</a><nav class="nav" aria-label="Navigation"><div class="it"><a class="lk" href="/de/">Leistungen</a></div><div class="it"><a class="lk" href="/en/projecten/">Projekte (EN)</a></div></nav><div class="langs">__LOCAL_LANGS__</div><a class="btn btn-p" href="mailto:info@marleo.tech?subject=Projektanfrage">Projekt besprechen</a></div></header>'
  header=header.replace('</div></header>','<button class="burger" type="button" aria-label="Menü"><i></i></button></div></header>')
  header+=f'<div class="sheet" aria-hidden="true"><div class="sheet-top"><a class="logo" href="/de/">{logo}</a><button class="x" type="button" aria-label="Schließen">×</button></div><a class="sl" href="/de/">Leistungen</a><a class="sl" href="/en/projecten/">Projekte (EN)</a><a class="sl" href="mailto:info@marleo.tech">Kontakt</a><div class="sb"><div class="langs">__LOCAL_LANGS__</div><a class="btn btn-p" href="mailto:info@marleo.tech?subject=Projektanfrage">Projekt besprechen</a></div></div>'
  footer=f'<footer class="ftr"><div class="wrap"><div class="top"><div><a class="logo" href="/de/">{logo}</a><p class="claim">KI-Systeme, individuelle Software und IT für Unternehmen.</p></div><div><h4>Marleo</h4><ul><li><a href="/de/">Leistungen</a></li><li><a href="/de/belgium/">Belgien</a></li><li><a href="/de/netherlands/">Niederlande</a></li><li><a href="/de/germany/">Deutschland</a></li><li><a href="/de/france/">Frankreich</a></li></ul></div><div><h4>Kontakt</h4><ul><li><a href="mailto:info@marleo.tech">info@marleo.tech</a></li><li><a href="tel:+32456920025">+32 456 92 00 25</a></li><li>Nevele, Belgien</li></ul></div></div><div class="bot"><span>© Marleo Tech</span><a href="/privacy/">Datenschutz (NL)</a></div></div></footer>'
 # Every inline gradient has a unique ID across header, mobile menu and footer.
 count=0
 def unique(match):
  nonlocal count
  svg=match.group(0)
  for ident in re.findall(r'<(?:linearGradient|radialGradient)\b[^>]*\bid="([^"]+)"',svg):
   count+=1;name='local-brand-'+str(count)
   svg=svg.replace('id="'+ident+'"','id="'+name+'"').replace('url(#'+ident+')','url(#'+name+')')
  return svg
 markup=re.sub(r'<svg\b.*?</svg>',unique,header+'__FOOTER_SPLIT__'+footer,flags=re.S)
 header,footer=markup.split('__FOOTER_SPLIT__')
 return {'header':header,'footer':footer,'mark':g['LOGO'].replace('id="g"','id="local-hero-mark"').replace('url(#g)','url(#local-hero-mark)')}

def enhance(markup,g,lang,language_links):
 t=theme(g,lang)
 markup=re.sub(r'<header\b.*?</header>',t['header'].replace('__LOCAL_LANGS__',language_links),markup,count=1,flags=re.S)
 markup=re.sub(r'<footer\b.*?</footer>',t['footer'],markup,count=1,flags=re.S)
 assets='<link rel="stylesheet" href="/assets/ai-positioning.css"><link rel="stylesheet" href="/assets/europe.css?v=20261124-quality"><link rel="stylesheet" href="/assets/local-pages.css?v=20261206"><script defer src="/assets/site.js"></script>'
 markup=markup.replace('</head>',assets+'</head>').replace('<body>','<body class="local-pages">')
 markup=markup.replace('<main id="main">','<main id="main" class="eu-inner">')
 markup=markup.replace('<p class="eyebrow">MARLEO / EUROPE</p>','<div class="local-signature" aria-hidden="true">'+t['mark']+'<span>marleo<span class="gt">.tech</span></span></div><p class="eyebrow">MARLEO / EUROPE</p>')
 return markup
