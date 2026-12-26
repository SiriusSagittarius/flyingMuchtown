# Neue Raygun (animiert) im Waffenraum: Teile, Drehpunkte, Lage der Teile, Einbau in Bilder
import numpy as np, json, os
H=os.path.dirname(os.path.abspath(__file__)).replace('\\','/'); COD=os.path.dirname(H)+'/cod'
E=json.load(open(COD+'/cod_mass.json')); _z=np.load(COD+'/cod_netz.npz'); TEILE=[k[:-2] for k in _z.files if k.endswith('_P')]
NE={n:dict(P=_z[n+'_P'].astype(float),N=_z[n+'_N'].astype(float),U=_z[n+'_U'].astype(float),T=_z[n+'_T'].astype(int)) for n in TEILE}
_c=np.load(H+'/zelle_netz.npz'); _f=E['RZ']/np.hypot(_c['zelle_P'][:,0],_c['zelle_P'][:,1]).max(); ZL=dict(P=_c['zelle_P'].astype(float)*_f,N=_c['zelle_N'].astype(float),U=_c['zelle_U'].astype(float),T=_c['zelle_T'].astype(int)); ZLANG=float(np.ptp(ZL['P'][:,2]))
AN={'duese':'duese','schale':'duese','trommel':'trommel','abzug':'abzug','zeiger':'zeiger'}       # was sich dreht; der Rest gehört zum Körper
def um(p,w,achse=(1,0,0)):
    """Drehung um die x-Achse durch p (Bogenmaß)"""
    c,s=np.cos(w),np.sin(w); R=np.array([[1,0,0],[0,c,-s],[0,s,c]]); M=np.eye(4); M[:3,:3]=R; M[:3,3]=np.array(p)-R@np.array(p); return M
def teil(n,duese=0,trommel=0,abzug=0,zeiger=0):
    """Lage eines Teils im Waffenraum; Winkel in Grad"""
    a=AN.get(n); 
    return np.eye(4) if a is None else um(E['dreh'][a],np.radians({'duese':-duese,'trommel':trommel,'abzug':abzug,'zeiger':zeiger}[a]))
def zelle_sitz(raus=0.):
    """Zelle im Lauf, raus Meter nach vorn; Zellenachse +z = Pol nach hinten zum Kontakt"""
    M=np.eye(4); M[:3,3]=(0,E['bohrung'],E['sitz']-raus); return M
STOFF={'ray':{'farbe':COD+'/cod_farbe2.png','mr':COD+'/cod_mr.png','normal':COD+'/cod_normal.png','lbild':COD+'/cod_leucht.png','leucht':1.6},'kammer':{'rgb':(.05,.055,.065),'rauh':.38,'metall':.85},'messing':{'rgb':(.62,.40,.12),'rauh':.28,'metall':1.},'zelle':{'farbe':H+'/zelle_farbe.png','mr':H+'/zelle_mr.png','normal':H+'/zelle_normal.png'}}
STN={'lippe':'kammer','kammer':'kammer','schale':'kammer','kontakt':'messing'}
def tr(M,P): return P@M[:3,:3].T+M[:3,3]
def dazu(b):
    """Teile einmal in den Bau legen -> {Name: Objektnummer}"""
    b.S.update(STOFF); o={n:b.netz(e['P'],e['T'],STN.get(n,'ray'),e['U'],e['N']) for n,e in NE.items()}; o['zelle']=b.netz(ZL['P'],ZL['T'],'zelle',ZL['U'],ZL['N']); return o
def lagen(o,W,Z=None,**w):
    """Objektnummer -> Lage in der Welt; Z: Lage der Zelle (None = unsichtbar)"""
    L={i:W@teil(n,**w) for n,i in o.items() if n!='zelle'}
    if Z is not None: L[o['zelle']]=Z
    return L
def netz(namen,**w):
    P=[];T=[];k=0
    for n in namen: e=NE[n]; P.append(tr(teil(n,**w),e['P'])); T.append(e['T']+k); k+=len(e['P'])
    return np.concatenate(P),np.concatenate(T)
