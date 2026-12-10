"""Turns the single-file app into an installable iPhone web app (PWA): adds manifest, icons,
safe-area padding, a download fallback and service-worker registration."""
import sys
src,dst=sys.argv[1],sys.argv[2]
s=open(src,encoding='utf-8').read()
s=s.replace('<meta name="viewport" content="width=device-width,initial-scale=1">','''<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,maximum-scale=1,user-scalable=no">
<link rel="manifest" href="manifest.webmanifest">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Finora">
<meta name="theme-color" content="#f2f2f7" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="icon" type="image/png" href="icon-192.png">''',1)
s=s.replace('</style>','''body.full .tabbar{height:calc(64px + env(safe-area-inset-bottom));padding-bottom:env(safe-area-inset-bottom)}
body.full .toast{bottom:calc(80px + env(safe-area-inset-bottom))}
body.full .sheet .sb{padding-bottom:calc(34px + env(safe-area-inset-bottom))}
body.full .lock,body.full .ob{padding-top:calc(30px + env(safe-area-inset-top))}
html,body{overscroll-behavior:none;-webkit-text-size-adjust:100%}
body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
input,textarea,select,[contenteditable]{-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}
img,svg,button,a{-webkit-user-drag:none;-webkit-touch-callout:none}
</style>''',1)
a=" if(typeof data!='string'){ask("
assert a in s, 'download hook not found'
s=s.replace(a,"""if(window.top===window){try{const bl=data instanceof Blob?data:new Blob([data],{type:mime||'text/plain'});const fl=new File([bl],filename,{type:bl.type});if(navigator.canShare&&navigator.canShare({files:[fl]})){await navigator.share({files:[fl],title:filename});return true}const u=URL.createObjectURL(bl),a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);toast('Saved '+filename);return true}catch(e){if(e&&e.name=='AbortError')return false}}
"""+a,1)
s=s.replace('</body></html>','''<script>if('serviceWorker' in navigator&&location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));['gesturestart','gesturechange','gestureend'].forEach(e=>document.addEventListener(e,x=>x.preventDefault()));document.addEventListener('contextmenu',x=>{if(!/^(INPUT|TEXTAREA)$/.test((x.target||{}).tagName))x.preventDefault()});</script>
</body></html>''')
open(dst,'w',encoding='utf-8').write(s)
