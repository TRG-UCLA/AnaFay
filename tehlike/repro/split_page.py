import re
s=open('site/index.html').read()
a,rest=s.split('<script>{',1);js,_=rest.split('}</script>',1)
a=re.sub(r'<header class="band">.*?</header>\n','',a,flags=re.S)
a=re.sub(r'<section class="band" id="modules".*?</section>\n','',a,flags=re.S)
a=re.sub(r'\nul\.mod\{.*?\n','\n',a); a=re.sub(r'ul\.mod li\{grid-template-columns:1fr;gap:2px\}','',a); a=re.sub(r'\nheader\{.*?\n','\n',a)
a=re.sub(r'<title>.*?</title>','<title>Site hazard for Türkiye</title>',a)
js=re.sub(r"const NAME=.*?\n",'',js); js=re.sub(r"const MOD=.*?\n",'',js); js=re.sub(r"\$\('ml'\)\.innerHTML=.*?\n",'',js)
assert 'MOD' not in js and 'NAME' not in js
def R(x,y):
    global js; assert js.count(x)==1,(x,js.count(x)); js=js.replace(x,y)
R("fetch('hazard.json')","fetch('data/hazard.json')")
R("h:r[2].map(q=>q.map(v=>v/100))})","h:r[2].map(q=>q.map(v=>v/100)),x:r[3]})")
R("const v=N.map(n=>gm(n,imt,rp))","const G=N.filter(n=>!n.x),v=G.map(n=>gm(n,imt,rp))")
R("<g clip-path=\"url(#cl)\">`+N.map(","<g clip-path=\"url(#cl)\">`+G.map(")
R("const G=N.filter(n=>!n.x)","const G=N.filter(n=>n.x!==1).sort((a,b)=>(a.x||0)-(b.x||0)),ds=n=>n.x===2?D.fineStep/D.step:1")
R("(x(n.lon)-w/2)","(x(n.lon)-w*ds(n)/2)");R("(y(n.lat)-h/2)","(y(n.lat)-h*ds(n)/2)")
R('width="${w.toFixed(1)}" height="${h.toFixed(1)}"','width="${(w*ds(n)).toFixed(1)}" height="${(h*ds(n)).toFixed(1)}"')
R("pick(C[0][1],C[0][2],'0');","const q=new URLSearchParams(location.search),qa=parseFloat(q.get('lat')),qb=parseFloat(q.get('lon'));if(!(isFinite(qa)&&isFinite(qb)&&pick(qa,qb,''))){pick(C[0][1],C[0][2],'0');if(q.has('lat')||q.has('lon'))$('msg').textContent='The link did not point to a place inside the Türkiye grid, so Istanbul is shown.'}")
R("Choose a place inside the country.';return}","Choose a place inside the country.';return false}")
R("$('city').value=c;site();map()}","$('city').value=c;site();map();return true}")
a+='<script src="lib/tehlike.js"></script></body></html>\n'
open('tehlike/index.html','w').write(a);open('tehlike/lib/tehlike.js','w').write('// AnaFay site hazard module. Reads data/hazard.json. Accepts ?lat=&lon=.\n{'+js+'}\n')
