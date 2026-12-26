"""Ochiq sitemap'lardan tovar sahifalari ro'yxatini yig'adi -> index.txt"""
import requests,gzip,re,time,html
from concurrent.futures import ThreadPoolExecutor
UA={'User-Agent':'Mozilla/5.0 (compatible; FiveTechRasmBot/1.0)'}
H='ziffler.com kukmara.com www.lg.com hisense.com hocotech.com www.lenyes.com www.nillkin.com www.rapoo.com www.borofone.com www.anker.com www.hollyland.com www.dyson.com www.tp-link.com www.transcend-info.com earldom.com www.baseus.com www.wiwu.com www.toshiba-storage.com www.asus.com maxcom.uz radius.uz alifshop.uz glotr.uz openshop.uz ishonch.uz www.westerndigital.com www.dji.com'.split()
BAD=re.compile(r'blog|news|article|support|career|/(de|fr|es|it|pl|nl|pt|jp|kr|tr|cz|hu|ro|se|dk|no|fi|gr|bg|vn|th|id|tw|cn|ar|br|mx|he|il)(-|_|/)|sitemap[-_](de|fr|es|it|pl|nl|pt)',re.I)
def get(u):
    r=requests.get(u,headers=UA,timeout=25);b=r.content
    if b[:2]==b'\x1f\x8b':b=gzip.decompress(b)
    return b.decode('utf8','ignore') if r.ok else ''
def host(h):
    t0=time.time();rob=''
    try:rob=get(f'https://{h}/robots.txt')
    except Exception:pass
    q=re.findall(r'(?i)sitemap:\s*(\S+)',rob) or [f'https://{h}/sitemap.xml'];seen=set();out=set();n=0
    while q and n<130 and time.time()-t0<170:
        u=q.pop(0)
        if u in seen:continue
        seen.add(u);n+=1
        try:t=get(u)
        except Exception:continue
        L=[html.unescape(x.strip()) for x in re.findall(r'<loc>\s*(?:<!\[CDATA\[)?([^<\]]+)',t)]
        if '<sitemapindex' in t[:600]:q=[x for x in L if not BAD.search(x)]+q
        else:out|={x for x in L if not BAD.search(x)}
        time.sleep(.15)
    return h,out,n,len(q)
with ThreadPoolExecutor(14) as e,open('index.txt','w') as f:
    for h,o,n,l in e.map(host,H):
        print(h,len(o),'fayl',n,'qoldi',l);f.writelines(x.replace('\n','')+'\n' for x in o)
