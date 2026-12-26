"""Carry lines that stop early further, so a review can test a full line.
  python3 tools/extend.py     apply tools/extend.json to vendor/courses.json and vendor/ln.json (safe to run again)
extend.json: "lines" maps a line of a course to the moves to add; "notes" explains each of your moves that is new,
as [why, the short reason used in Predict]. Lines are only carried on while there is a clear best move worth knowing
(usual replies from the Lichess explorer, moves checked with Stockfish). Needs `pip install chess`.
Then run tools/mistakes.py (fetch, analyse, write) and tools/freq.js."""
import json,os
import chess
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V=ROOT+'/vendor/'
load=lambda f:json.load(open(f,encoding='utf-8'))
pos=lambda b:' '.join(b.fen(en_passant='fen').split()[:3])
def main():
    X=load(ROOT+'/tools/extend.json');courses=load(V+'courses.json');LN=load(V+'ln.json');new=0
    for c in courses:
        side=c['side']=='w';todo=X['lines'].get(c['id'],{});book={};nodes={}
        for m in c['modules']:
            for l in m['lessons']:
                for line in l['lines']:
                    b=chess.Board();path=[]
                    for san in line.split():
                        path.append(san);k=pos(b)
                        if b.turn==side and not m.get('nocards'):book[k]=san
                        n=LN.get(' '.join(path))
                        if n and len(n)>len(nodes.get((k,san),{})):nodes[k,san]=n
                        b.push_san(san)
        have={x for m in c['modules'] for l in m['lessons'] for x in l['lines']}
        for line,tail in todo.items():
            if line not in have:
                if line+' '+tail not in have:print('not in the course:',line)
                continue
            b=chess.Board();path=line.split()
            for san in path:b.push_san(san)
            for san in tail.split():
                k=pos(b);path.append(san);p=' '.join(path)
                if b.turn==side:
                    assert book.get(k,san)==san,f'{p}: the course plays {book[k]} here'
                if p not in LN:
                    # a position the course already has keeps its notes, whichever move order got there
                    n={x:y for x,y in nodes.get((k,san),{}).items() if x!='w'}
                    if b.turn==side and not n.get('why'):n['why'],n['r']=X['notes'][p];new+=1
                    LN[p]=n;nodes.setdefault((k,san),n)
                b.push_san(san)
            for m in c['modules']:
                for l in m['lessons']:
                    if line in l['lines']:
                        full=' '.join(path);l['lines']=list(dict.fromkeys(full if x==line else x for x in l['lines']))
    dump=lambda f,x:open(V+f,'w',encoding='utf-8').write(json.dumps(x,separators=(',',':'),ensure_ascii=False))
    dump('courses.json',courses);dump('ln.json',LN);print(new,'new moves')
if __name__=='__main__':main()
