"""Build the trainer.
  python3 build.py            -> dist/ (installable offline app for GitHub Pages)
  python3 build.py --artifact out.html  -> single page for the Claude artifact prototype
"""
import re,sys,os,json,shutil,hashlib
root=os.path.dirname(os.path.abspath(__file__))
V=root+'/vendor/';A=root+'/app/';W=root+'/pwa/'
read=lambda f:open(f,encoding='utf-8').read()
js=lambda f:read(f).replace('</script','<\\/script')
APP=['sched.js','course.js','insight.js','plan.js','judge.js','store.js','queue.js','board.js','lesson.js','session.js','home.js']
def page(pwa):
    css=read(V+'chessground.cburnett.css')
    names={'pawn':'P','bishop':'B','knight':'N','rook':'R','queen':'Q','king':'K'}
    pieces=[".%s%s{background-image:%s}"%(m.group(2)[0],names[m.group(1)],m.group(3)) for m in re.finditer(r"\.cg-wrap piece\.(\w+)\.(white|black) \{\s*background-image: (url\('[^']+'\));",css)]
    assert len(pieces)==12
    pieces+=['.mat i.%s{-webkit-mask-image:%s;mask-image:%s}'%(p[2],p[p.index('url('):-1],p[p.index('url('):-1]) for p in pieces if p[1]=='b']  # silhouettes for captured pieces
    h=read(A+'app.html')
    files=[A+f for f in APP]
    if pwa:files[-1:-1]=[A+'cloud.js',W+'config.js',A+'games.js',A+'games_ui.js']  # sync and Lichess only in the app; the artifact keeps Claude sync and can't reach Lichess
    app='\n'.join(js(f) for f in files)
    for k,v in [('/*PIECES*/','\n'.join(pieces)),('/*CHESSJS*/',js(V+'chess.js')),('/*FSRS*/',js(V+'ts-fsrs.umd.js')),('/*COURSES*/',read(V+'courses.json')),('/*LN*/',read(V+'ln.json')),('/*ALTS*/',read(V+'alts.json')),('/*FREQ*/',read(V+'freq.json')),('/*EVALS*/',read(V+'evals.json')),('/*MISTAKES*/',read(V+'mistakes.json')),('/*APP*/',app)]:
        assert k in h,k;h=h.replace(k,v,1)
    if pwa:
        head=('<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#16181d">'
              '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png"><link rel="icon" href="icons/icon-192.png">'
              '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">'
              '<meta name="apple-mobile-web-app-title" content="Openings"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'
              '<style>@font-face{font-family:"Inter";font-style:normal;font-weight:100 900;font-display:swap;src:url(fonts/inter.woff2) format("woff2")}</style>')
        h=re.sub(r'<!--HEAD-->.*?<!--/HEAD-->',lambda m:head,h,flags=re.S)
        h=h.replace('<!--PWA-->','<script>'+js(W+'register.js')+'</script>')
    else:
        h=h.replace('<!--HEAD-->','').replace('<!--/HEAD-->','').replace('<!--PWA-->','')
    return h
if '--artifact' in sys.argv:
    dst=sys.argv[sys.argv.index('--artifact')+1]
    os.makedirs(os.path.dirname(os.path.abspath(dst)),exist_ok=True);open(dst,'w',encoding='utf-8').write(page(False));print(dst)
    sys.exit()
out=root+'/dist/'
shutil.rmtree(out,ignore_errors=True)
shutil.copytree(W+'icons',out+'icons');shutil.copytree(W+'fonts',out+'fonts')
shutil.copy(W+'manifest.webmanifest',out)
open(out+'index.html','w',encoding='utf-8').write(page(True))
open(out+'.nojekyll','w').close()
files=['./','index.html','manifest.webmanifest']+sorted('icons/'+f for f in os.listdir(out+'icons'))+['fonts/inter.woff2']
hsh=hashlib.sha256()
for f in files[1:]:hsh.update(open(out+f,'rb').read())
open(out+'sw.js','w').write(read(W+'sw.js').replace('__VERSION__',hsh.hexdigest()[:12]).replace('__FILES__',json.dumps(files)))
print(out,'version',hsh.hexdigest()[:12])
