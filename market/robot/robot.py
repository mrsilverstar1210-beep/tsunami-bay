"""Rasm roboti: tovar nomi -> internetdan aniq modelning toza rasmi. Ishonchsiz bo'lsa rasm qo'ymaydi."""
import re,json,html,io,time,hashlib,sys,os
from concurrent.futures import ThreadPoolExecutor
import urllib.parse as U
import requests
from PIL import Image
UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140 Safari/537.36','Accept-Language':'ru,en;q=0.8'}
SKIP=re.compile(r'nvent|invertar|\bINV\b|salfetka|merkan|reklama|magnit tanga|pastavka|humo|cleaner|brono plyonka|signaliz|kranshteyn|podarka|led lampa',re.I)
OWN=re.compile(r'\(copy\)|average|simple steklo|steve|b/u$^',re.I)   # nusxa va nomsiz tovar: original rasmini qo'yish aldov bo'ladi
COL='black|blue|gold|green|silver|white|red|purple|pink|gray|grey|bluee|titanium|platinium|ink|aurora|halo|misty|neo|space|черный|белый|серый|стальной|синий|розовый|голубой|жемчужный|никель|коричневый|бирюзовый|золотой|чугун'
norm=lambda s:re.sub(r'[^a-zа-я0-9]','',s.lower())
def plan(n,cat):
    s=n
    s=re.sub(r'\bB/U\b|\d+%|\((org|touch)\)|mish\+klav|с ГК, духовка','',s,flags=re.I)
    q=re.sub(r'Ominbook','OmniBook',s); q=re.sub(r'Тефаль','чайник электрический',q); q=re.sub(r'IOS Steklo','iPhone screen protector',q)
    q=re.sub(r'\b(\d+)/(\d+)(gb)?',r'\1/\2GB',q,flags=re.I)
    b=re.sub(r'\b\d+(/\d+)?\s?gb\b|\b\d+/\d+\b|\b\d+([.,]\d+)?\s?(inch|l|л|kg|mm|m|w|mah|″|")\b|″|\b\d+(th|nd|rd)\s*gen\b',' ',s,flags=re.I)
    must=[t for t in re.findall(r'[A-Za-zА-Яа-я0-9][A-Za-zА-Яа-я0-9\-.:]*',b) if re.search(r'\d',t) and len(norm(t))>=2]
    brand=[t for t in re.findall(r'[A-Za-z]{3,}',b) if not re.search('^('+COL+'|pro|max|plus|ultra|mini|case|cable|charger|car|holder|keyboard|mouse|speaker|smart|watch|headphones|microphone|power|bank|for|usb|type|copy|the|tablet|kids)$',t,re.I)]
    return ' '.join(q.split()),must,brand[:2]
def white(im):
    w,h=im.size;px=im.load();n=k=0
    for i in range(40):
        for x,y in((i*(w-1)//39,1),(i*(w-1)//39,h-2),(1,i*(h-1)//39),(w-2,i*(h-1)//39)):
            n+=1;k+=min(px[x,y])>238
    return k/n
UA={'User-Agent':'Mozilla/5.0 (compatible; FiveTechRasmBot/1.0)'}
OWN=re.compile(r'\(copy\)|average|simple steklo|steve|steklo|\(org\)|premium|camera lens|monoblock|сборка|mish\+',re.I)
C={'black':'black|chern|cher|qora|graphite|midnight','черный':'black|chern','blue':'blue|sin|golub|kok','bluee':'blue|sin','white':'white|bel|oq','белый':'white|bel','grey':'grey|gray|ser','серый':'grey|gray|ser','gold':'gold|zolot','green':'green|zel','silver':'silver|sereb','purple':'purple|fiolet','pink':'pink|roz','red':'red|krasn','стальной':'steel|stal|silver|sereb','синий':'blue|sin','розовый':'pink|roz','голубой':'golub|blue','titanium':'titan'}
norm2=lambda s:re.sub(r'[^a-z0-9]+',' ',U.unquote(s).lower())
TYPE={'кондиц':'kondic|kondits|condition|split','кондитц':'kondic|kondits|condition|split','пылесос':'piles|pyles|vacuum|changyut','холод':'holod|xolod|refrig|muzlat','стирал':'stira|kir|wash','телевизор':'televiz|tv','тефаль':'chayn|chajn|kettle|choynak|chainik|elektrochay','телафь':'chayn|chajn|kettle|elektrochay','чайник':'chayn|chajn|chainik|kettle','утюг':'utyug|utjug|utiug|dazmol|iron','блендер':'blender','фен':'fen','миксер':'mikser|mixer','соковыж':'sokov|juic','мясоруб':'myasor|miasor|mjasor|goshtq|meat','projector':'proek|proyek|project','keyboard':'klav|keyb','mouse':'mish|mysh|mouse|sichqon','kids tablet':'planshet|tablet','car holder':'derzh|holder|avtoder','smart watch':'watch|chas|soat','духовка':'duhov|pech|oven','аэрогриль':'aero|air','кофемаш':'kofe|coffee','куллер':'kuler|kuller|cooler|water','вытяжка':'vityaz|vytyaz|vitjaz|vytjaz|hood','плит':'plit','микровол':'mikrov|microw','hair trimmer':'trim|mashin','wi-fi router':'router|marshrut|rout','microphone':'mikrof|micro','power bank':'power|vneshn'}
ALIAS={'Speaker Yandex Midi':'stanciya midi|stansiya midi|station midi','Speaker Yandex Stansiya Lite':'stanciya lajt|stanciya layt|stantsiya layt|station lite|stansiya layt|stanciya lite','Speaker Yandex Stansiya 3':'(stanciya|stantsiya|station|stansiya) 3','Speaker Yandex Stansiya Duo Maks':'(stanciya|stantsiya|station|stansiya) duo ma','Speaker Yandex Stansiya Maks':'(stanciya|stantsiya|station|stansiya) ma(ks|x)','Dyson Airwrap Ceramic Pop':'airwrap.*ceramic pop|ceramic pop.*airwrap','Dyson Airwrap Red Velvert':'airwrap.*red velvet|red velvet.*airwrap','Smart Watch Apple 11 46mm Space Gray':'apple watch (series )?11( 46| gps)','Smart Watch Google Fitbit Air Blue':'fitbit air','Smart Watch Google Fitbit Air Black':'fitbit air','Smart Watch Google Fitbit Air Pink':'fitbit air','Microphone DJI Mic 3':'dji mic 3','Microphone DJI Mic 2':'dji mic 2','Smartphone Gimbal Osmo Mobile 8P':'osmo mobile 8p','Smartphone Gimbal Osmo Mobile 8':'osmo mobile 8(?!p)','Smartphone Gimbal Osmo Mobile 7P':'osmo mobile 7p','Smartphone Gimbal Osmo Mobile Se':'osmo mobile se','Xiaomi Tv Stick':'xiaomi (mi )?tv stick(?! 4k)','Xiaomi TV Stick 4k':'tv stick 4k(?! 2)','Xiaomi TV Stick 4k 2nd Gen':'tv stick 4k 2','Air Purifier Mijia Smart 6':'(mijia|xiaomi).*air purifier 6|air purifier 6(?! pro)'}
def typ(n):
    for k,v in TYPE.items():
        if k in n.lower():return re.compile(v)
RET=('alifshop','openshop','radius','glotr')
def gsm(n):
    s=re.sub(r'\bB/U\b|\d+%|\d+mm','',n);s=re.sub(r'\b\d+(/\d+)?\s?gb\b.*|\b\d+/\d+.*|\b128\b.*|\b256gb.*','',s,flags=re.I).strip().lower().replace('+',' plus')
    s=re.sub('honor choise','honor',s)
    b={'iphone':'apple','ipad':'apple','samsung a':'samsung','realme':'realme','honor':'honor','vivo':'vivo','tecno':'tecno','infinix':'infinix','huawei':'huawei','redmi':'xiaomi','xiaomi redmi':'xiaomi'}
    for k,v in b.items():
        if s.startswith(k):
            s=s.replace('samsung a','samsung galaxy a');s=s if s.startswith((v,'redmi')) else v+' '+s
            sl=re.sub('[^a-z0-9]+','-',s).strip('-');o=[]
            for t in(sl,sl+'-4g',sl+'-5g',sl.replace('xiaomi-','')):
                o+=[f'https://fdn2.gsmarena.com/vv/pics/{v}/{t}-{i}.jpg' for i in(1,2)]
            return o
    return[]
def rx(n):
    if n in ALIAS:return [re.compile('(?<![a-z0-9])(?:'+ALIAS[n]+')')],[],True,''
    if re.search(r'intel n150|^hp i3|^dell r5|athlon|cable (hdmi|lan|printer)|lan cable|\d+tb$',n,re.I):return None
    q,m,b=plan(n,'');m=[x for x in m if not re.fullmatch(r'\d+mm|\d+w',x,re.I)]
    m=[re.sub(r'(?i)^(art|avl|bt|vl)-','',x) for x in m]
    if not m:return None
    t=max(m,key=lambda x:(bool(re.search('[A-Za-z]',x)),len(norm(x))));P=[]
    strong=len(norm(t))>=7 and re.search('[A-Za-z]',t) and re.search(r'\d',t)
    for x in m:
        e=' ?'.join(re.findall(r'[a-z]+|\d+',x.lower()));i=n.split().index(x) if x in n.split() else -1
        if len(norm(x))<4 and i>0:e=' '.join(re.findall('[a-z0-9]+',n.split()[i-1].lower()))+' ?'+e
        if x is t and strong:P.append(re.compile((r'(?<!\d)' if x[0].isdigit() else r'(?<![a-z])')+e+(r'(?!\d)' if x[-1].isdigit() else '')))
        else:P.append(re.compile(r'(?<![a-z0-9])'+e+r'(?![a-z0-9])'+('' if re.search(r'pro|plus|max|ultra|lite',n,re.I) else '(?! (pro|plus|max|ultra|lite))')))
    return P,[x.lower() for x in b if x.lower() not in('art','avl')],strong,norm(t)
OFF=('ziffler.com','immer.uz','avalon.uz','lg.com','samsung.com','hisense','lenyes.com','nillkin','rapoo.com','anker.com','hollyland','dyson','dji.com','borofone','hocotech','kukmara','artelelectronics')
def light(im):
    w,h=im.size;P=[im.getpixel((x,y)) for i in range(20) for x,y in((i*(w-1)//19,1),(i*(w-1)//19,h-2),(1,i*(h-1)//19),(w-2,i*(h-1)//19))]
    return sum(min(p)>214 and max(p)-min(p)<22 for p in P)/len(P)
def pic(u):
    r=requests.get(u,headers=UA,timeout=20);t=r.text;h=U.urlparse(u).netloc
    if 'ziffler' in h:return re.findall(r'https://ziffler.com/storage/product/[^" )]+\.(?:webp|png|jpg)',t)[:2]
    if 'immer.uz' in h:return [x for x in re.findall(r'https://immer.uz/storage/products/[^" )]+',t)][:2]
    L=re.findall(r'<meta[^>]+(?:property|name)="(?:og|twitter):image"[^>]+content="([^"]+)"',t)+re.findall(r'content="([^"]+)"[^>]+property="og:image"',t)+re.findall(r'"image"\s*:\s*\[?\s*"([^"]+)"',t)
    L+=[x for x in re.findall(r'(?:src|href|data-src)="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"',t) if re.search('product|upload|offer|item',x)][:4]
    return [U.urljoin(u,html.unescape(x).replace('\\/','/')) for x in dict.fromkeys(L) if not re.search('logo|favicon|banner',x)][:5]
def load(u):
    r=requests.get(u,headers=UA,timeout=15)
    if not r.ok:return
    im=Image.open(io.BytesIO(r.content));im.load()
    if im.mode!='RGB':
        a=im.convert('RGBA');bg=Image.new('RGBA',a.size,'white');bg.alpha_composite(a);im=bg.convert('RGB')
    if min(im.size)<240 or max(im.size)/min(im.size)>3.6:return
    if sum(im.convert('L').resize((60,60)).histogram()[:236])<130:return
    return im
def save(it,im,src):
    f=hashlib.md5(it['id'].encode()).hexdigest()[:12]+'.jpg';im=im.copy();im.thumbnail((800,800));im.thumbnail((640,640));im.save(IMG+f,quality=80,optimize=True);return dict(it,st='topildi',f=f,src=src)
def one(it):
    n=it['name']
    if SKIP.search(n) or SKIP.search(it['cat']):return dict(it,st='chiqmaydi')
    if 'Decor' in it['org'] or (OWN.search(n)):return dict(it,st='suratga olinadi')
    if not re.search('case|cover',n,re.I):
        for u in gsm(n):
            try:
                im=load(u)
                if im:return save(it,im,u)
            except Exception:pass
    T=typ(n);br=rx(n);b0=(br or [0,[]])[1]
    it['hits']=[u for u in it['hits'] if n in ALIAS or (not T or T.search(norm2(u)) or not any(r in u for r in RET)) and (not b0 or b0[0] in norm2(u) or not any(r in u for r in RET))]
    c=[w for w in re.findall(COL,n.lower())];cr='|'.join(C.get(w,w) for w in c)
    H=sorted(it['hits'],key=lambda u:(-(bool(cr) and bool(re.search(cr,norm2(u)))),'glotr' in u,any(r in u for r in RET),len(u)))
    best=None
    for u in H[:12]:
        try:
            for p in pic(u)[:3]:
                im=load(p)
                if not im:continue
                w=1.0 if any(o in u for o in OFF) else max(white(im),light(im)*.9);v=w*3+(2 if cr and re.search(cr,norm2(u)) else 0)-('glotr' in u)
                if best is None or v>best[0]:best=(v,im,u,w)
                if w>.9:break
        except Exception:continue
        if best and best[3]>.95 and (not cr or best[0]>4):break
    if best and best[3]>.5:return save(it,best[1],best[2])
    return dict(it,st='topilmadi',nh=len(H))

COLR=re.compile(COL+r'|\d+/\d+.*|128.*')

API=os.environ['MARKET_API'];ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','');IMG=ROOT+'img/'
def main():
    items=requests.get(API+'?f=katalog',timeout=90).json()['items']
    man=json.load(open(ROOT+'rasm.json'));P=ROOT+'robot/urinish.json';ur=json.load(open(P)) if os.path.exists(P) else {}
    t=int(time.time());L=[]
    for x in items:
        if x['f'] or x['id'] in man or t-ur.get(x['id'],0)<14*86400:continue
        L.append(dict(id=x['id'],name=x['n'],cat='',org='',hits=[]))
    print('rasmsiz, tekshiriladi:',len(L));L=L[:120]
    if not L:return
    import subprocess,sys;subprocess.run([sys.executable,ROOT+'robot/index.py'],timeout=1500)
    X=[]
    for it in L:
        if not OWN.search(it['name']):
            r=rx(it['name'])
            if r:X.append((it,*r))
    for l in open('index.txt',errors='ignore'):
        u=l.strip()
        if re.search(r'/(us|fr|de|be|sg|au|in|tr|es|it)/|category|/collections/|support|onder',u):continue
        s=norm2(u.split('//',1)[-1].split('/',1)[-1]);z=s.replace(' ','')
        for it,Q,b,strong,k in X:
            if k in z and len(it['hits'])<60 and (strong or not b or b[0] in l.lower()) and all(p.search(s) for p in Q):it['hits'].append(u)
    with ThreadPoolExecutor(5) as ex:R=list(ex.map(one,L))
    G={}
    for r in R:
        ur[r['id']]=t
        if r['st']=='topildi':G.setdefault(hashlib.md5(open(IMG+r['f'],'rb').read()).hexdigest(),[]).append(r)
    n=0
    for g in G.values():
        for r in g:
            if len({norm(COLR.sub('',q['name'].lower()))[:12] for q in g})>1:os.remove(IMG+r['f']);continue
            man[r['id']]=dict(f='img/'+r['f'],n=r['name'],ok=False);n+=1   # ok=False: xodim tasdiqlamaguncha marketga chiqmaydi
    json.dump(man,open(ROOT+'rasm.json','w'),ensure_ascii=False,indent=0);json.dump(ur,open(P,'w'));print('yangi rasm:',n)
if __name__=='__main__':main()
