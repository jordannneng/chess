"""Data behind the eval bar and the mistake explanations.
  python3 tools/mistakes.py fetch     look up what 1000-1599 rapid players choose in every position you have to know
  python3 tools/mistakes.py analyse   rate those moves and fill in evals missing from the courses (Stockfish)
  python3 tools/mistakes.py write     vendor/evals.json and vendor/mistakes.json, with the notes in tools/mistake_notes.json
Needs explorer.lichess.ovh, Stockfish and `pip install chess`. Work files go to $WORK (default /tmp/mistakes), so each step can resume.
A move counts as common from 5% of at least 100 games."""
import json,os,subprocess,sys,time,urllib.parse
from concurrent.futures import ThreadPoolExecutor,ProcessPoolExecutor
import chess,chess.engine
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK=os.environ.get('WORK','/tmp/mistakes');os.makedirs(WORK,exist_ok=True)
V=ROOT+'/vendor/'
SHARE,GAMES,DEPTH=.05,100,18
load=lambda f,d=None:json.load(open(f)) if os.path.exists(f) or d is None else d
def save(f,x):
    json.dump(x,open(f+'.tmp','w'));os.replace(f+'.tmp',f)
def key(b):
    """the same position key the app uses: chess.js always names the en passant square after a double push"""
    f=b.fen(en_passant='fen').split();return ' '.join(f[:4])
def positions():
    """[(board before, san, path, mine)] for every course move"""
    seen=set()
    for c in load(V+'courses.json'):
        side=chess.WHITE if c['side']=='w' else chess.BLACK
        for m in c['modules']:
            for l in m['lessons']:
                for line in l['lines']:
                    b=chess.Board();path=[]
                    for san in line.split():
                        path.append(san);p=' '.join(path)
                        if (c['id'],p) not in seen:
                            seen.add((c['id'],p));yield b.copy(),san,p,b.turn==side
                        b.push_san(san)
def fetch():
    f=WORK+'/explorer.json';X=load(f,{})
    todo={key(b):b.fen() for b,_,_,mine in positions() if mine and key(b) not in X}
    print(len(todo),'positions to look up',flush=True)
    n=lambda x:x['white']+x['draws']+x['black']
    def look(item):
        k,fen=item
        url='https://explorer.lichess.ovh/lichess?variant=standard&speeds=rapid&ratings=1000,1200,1400&moves=12&topGames=0&recentGames=0&fen='+urllib.parse.quote(fen)
        for _ in range(8):
            r=subprocess.run(['curl','-s','-m','30','-w','\n%{http_code}',url],capture_output=True,text=True)
            body,code=r.stdout.rsplit('\n',1)
            if code=='200':break
            time.sleep(65 if code=='429' else 3)
        else:raise SystemExit('explorer failed for '+fen)
        d=json.loads(body);return k,{'n':n(d),'m':[[m['san'],n(m)] for m in d['moves']]}
    with ThreadPoolExecutor(3) as ex:
        for i,(k,x) in enumerate(ex.map(look,todo.items())):
            X[k]=x
            if i%25==24:save(f,X);print(i+1,flush=True)
    save(f,X);print('done',len(X))
LN=load(V+'ln.json')
def cp(info):return info['score'].white().score(mate_score=10000)
def rate(chunk):
    """[(fen, moves to force or None)] -> {fen|san or fen: [white cp, best line]}"""
    out={}
    with chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish') as e:
        e.configure({'Threads':1,'Hash':128})
        for k,fen in chunk:
            b=chess.Board(fen)
            if b.is_game_over():out[k]=[(-10000 if b.turn else 10000) if b.is_checkmate() else 0,[]];continue
            i=e.analyse(b,chess.engine.Limit(depth=DEPTH));bb=b.copy();pv=[]
            for m in i.get('pv',[])[:8]:pv.append(bb.san(m));bb.push(m)
            out[k]=[cp(i),pv]
    return out
def rate_all(todo):
    f=WORK+'/engine.json';E=load(f,{});todo=[(k,fen) for k,fen in todo.items() if k not in E]
    print(len(todo),'positions to rate',flush=True)
    chunks=[todo[i:i+20] for i in range(0,len(todo),20)]
    with ProcessPoolExecutor(os.cpu_count()) as ex:
        for i,r in enumerate(ex.map(rate,chunks)):
            E.update(r);save(f,E);print((i+1)*20,flush=True)
    return E
def common():
    """[(key, board, course san, path, wrong san, share %)]"""
    X=load(WORK+'/explorer.json',{});alts=load(V+'alts.json');out={}
    course={}
    for b,san,p,mine in positions():
        if mine:course.setdefault(key(b),set()).add(san)
    for b,san,p,mine in positions():
        k=key(b)
        if not mine or k not in X or X[k]['n']<GAMES:continue
        ok={a[0] for a in alts.get(k,[])}|course[k]
        for m,n in X[k]['m']:
            if m not in ok and n/X[k]['n']>=SHARE:out.setdefault((k,m),(k,b,san,p,m,round(100*n/X[k]['n'])))
    return list(out.values())
def shown():
    """positions the bar needs beyond the rated course moves: the start, unrated moves and the Why not? lines"""
    todo={key(chess.Board()):chess.STARTING_FEN}
    for b,san,p,mine in positions():
        nd=LN.get(p,{})
        if 'e' not in nd:
            a=b.copy();a.push_san(san);todo[key(a)]=a.fen()
        if mine and nd.get('w'):
            a=b.copy()
            for s in [nd['w']['san']]+nd['w']['pv'][:6]:a.push_san(s);todo[key(a)]=a.fen()
    return todo
def analyse():
    todo=shown()
    for k,b,san,p,m,share in common():
        for s in (san,m):a=b.copy();a.push_san(s);todo[key(a)]=a.fen()
    rate_all(todo)
def hid(k):
    """hashStr in app/course.js"""
    h=5381
    for c in k:h=((h*33)^ord(c))&0xffffffff
    d='0123456789abcdefghijklmnopqrstuvwxyz';o=''
    while h:h,r=divmod(h,36);o=d[r]+o
    return o or '0'
def drops():
    """common wrong moves with how many centipawns they give up against the course move"""
    E=load(WORK+'/engine.json');out=[]
    for k,b,san,p,m,share in common():
        a=b.copy();a.push_san(san);w=b.copy();w.push_san(m)
        (good,_),(bad,pv)=E[key(a)],E[key(w)]
        out.append({'id':k+'|'+m,'fen':b.fen(),'path':p,'best':san,'san':m,'share':share,'good':good,'bad':bad,'drop':(good-bad) if b.turn else (bad-good),'pv':pv})
    return out
CLOSE=50   # below this a move gets a plain "it's close" line instead of a written note
def write():
    E=load(WORK+'/engine.json');notes=load(ROOT+'/tools/mistake_notes.json',{});ev={};seen={}
    def put(k,cp):
        h=hid(k);assert seen.setdefault(h,k)==k,'hash clash';ev.setdefault(h,cp);return ev[h]
    for b,san,p,mine in positions():
        a=b.copy();a.push_san(san);nd=LN.setdefault(p,{});k=key(a)
        # one eval per position, so the bar and the facts under a move agree whichever move order got there
        nd['e']=put(k,nd['e'] if 'e' in nd else E[k][0])
    for k in shown():put(k,E[k][0])
    M={};missing=[]
    for d in drops():
        n=notes.get(d['id'],'')
        if d['drop']<CLOSE:n=n or ("The engine likes it as much as the course move, so it's a fine move, just not your line." if d['drop']<15 else f"It's not a blunder: the engine puts it only {d['drop']/100:.1f} pawns behind the course move.")
        elif not n:missing.append(d['id'])
        M.setdefault(hid(d['id'].rsplit('|',1)[0]),{})[d['san']]=[d['share'],n,max(0,d['drop'])]
    dump=lambda f,x:open(V+f,'w').write(json.dumps(x,separators=(',',':'),ensure_ascii=False))
    dump('evals.json',ev);dump('mistakes.json',M);dump('ln.json',LN)
    print(len(ev),'evals,',sum(map(len,M.values())),'common moves,',len(missing),'without a note')
    stale=set(notes)-{d['id'] for d in drops()}
    if stale:print(len(stale),'notes no longer used')
if __name__=='__main__':
    {'fetch':fetch,'analyse':lambda:analyse(),'write':lambda:write()}[sys.argv[1]]()
