import re, json, yaml, os
B="/home/claude/lkr/kr/"
SRC=[("기준규칙","산업안전보건기준에 관한 규칙","산업안전보건기준에관한규칙/고용노동부령.md"),
("법","산업안전보건법","산업안전보건법/법률.md"),("령","산업안전보건법 시행령","산업안전보건법/시행령.md"),
("칙","산업안전보건법 시행규칙","산업안전보건법/시행규칙.md"),
("중처법","중대재해 처벌 등에 관한 법률","중대재해처벌등에관한법률/법률.md"),("중처령","중대재해 처벌 등에 관한 법률 시행령","중대재해처벌등에관한법률/시행령.md"),
("전안법","전기안전관리법","전기안전관리법/법률.md"),("전안령","전기안전관리법 시행령","전기안전관리법/시행령.md"),("전안칙","전기안전관리법 시행규칙","전기안전관리법/시행규칙.md")]
laws=[]; arts=[]
for key,name,f in SRC:
    s=open(B+f,encoding="utf-8").read()
    fm,body=s.split("\n---\n",1) if s.startswith("---") else ("",s)
    meta=yaml.safe_load(fm.strip("-\n")) or {}
    laws.append({"k":key,"n":name,"eff":str(meta.get("시행일자","")),"pub":str(meta.get("공포일자",""))})
    path={1:"",2:"",3:"",4:""}; cur=None; buf=[]
    def flush():
        if cur:
            t="\n".join(buf).strip()
            t=re.sub(r"\*\*(.+?)\*\*",r"\1",t); t=re.sub(r"\\([.\-*_()\[\]])",r"\1",t); t=re.sub(r"\n{2,}","\n",t)
            cur["t"]=t; arts.append(cur)
    for line in body.split("\n"):
        m=re.match(r"^(#{1,5}) (.+)$",line)
        if m:
            lv=len(m.group(1)); h=m.group(2).strip()
            if lv==5:
                flush(); buf=[]
                a=re.match(r"제(\d+)조(?:의(\d+))?\s*(?:\((.*)\))?",h)
                if not a: cur=None; continue
                cur={"l":key,"n":int(a.group(1)),"s":int(a.group(2) or 0),"h":(a.group(3) or "").strip(),"c":" › ".join(v for v in [path[1],path[2],path[3]] if v)}
            else:
                flush(); cur=None; buf=[]
                if "부칙" in h: break
                if lv==1 and h==name: continue
                path[lv]=h
                for j in range(lv+1,5): path[j]=""
        elif cur is not None: buf.append(line)
    flush()
    for b in meta.get("첨부파일") or []:
        arts.append({"l":key,"n":0,"s":0,"bx":f"{b.get('별표구분','별표')} {int(b.get('별표번호','0'))}"+(f"의{int(b['별표가지번호'])}" if b.get('별표가지번호','00')!='00' else ""),"h":b.get("제목",""),"c":"별표·서식","t":"","u":b.get("PDF링크") or b.get("파일링크","")})
# drop deleted articles
arts=[a for a in arts if not re.match(r"^삭제",a.get("t","")) or a.get("bx")]
json.dump({"laws":laws,"a":arts},open("laws.json","w"),ensure_ascii=False,separators=(",",":"))
print(len(arts), os.path.getsize("laws.json"))
from collections import Counter; print(Counter(a["l"] for a in arts))
