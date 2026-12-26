# Nachladen der Raygun, 2,2 s, Kameraraum. Waffenteile nach der Animation aus Svens Datei; Handgelenke hoechstens KNICK_MAX.
import sys,json; sys.path.insert(0,'../cod')
import lies as L_
from posen import *; from greifen import auf; from ruhe import *; import gun2 as G2
g=np.radians; E=G2.E; ENDE=2.2
H4=lambda R,h: np.block([[R,np.asarray(h)[:,None]],[np.zeros((1,3)),np.ones((1,1))]])
lad=lambda n:[np.array(json.load(open(n))[k]) for k in 'Rhq']
RR,hR,qR=lad('griff_rechts.json'); RB,hB,qB=lad('griff_foto.json'); RP,hP,qP=lad('griff_druck.json')
qO=np.concatenate([g([24,22,-6,6,0,8]),g([12,5,18,10]),g([16,0,22,12]),g([20,-2,26,14]),g([24,-6,26,14]),g([3]),g([5])])
def se(a,b,t): x=np.clip((t-a)/(b-a),0,1); return x*x*x*(x*(6*x-15)+10)
def slerp(A_,B_,s):
    d=A_.T@B_; w=np.arccos(np.clip((np.trace(d)-1)/2,-1,1)); return A_ if w<1e-6 else A_@rot(np.array([d[2,1]-d[1,2],d[0,2]-d[2,0],d[1,0]-d[0,1]]),w*s)
# ---- Waffe ----
M_=E['M']; A4=np.eye(4); A4[:3,:3]*=M_; A4[:3,3]=(0,-E['YB']*M_+.0311,-E['ZG']*M_+.026); Ai=np.linalg.inv(A4); IX={x.get('name'):i for i,x in enumerate(L_.g['nodes'])}; BN=dict(gun='Gun_00',duese='Nozzle_01',trommel='Spinny_02',zeiger='Dial_04'); W0_={k:np.linalg.inv(L_.welt(IX[n],0.)) for k,n in BN.items()}
ZT=[0,.20,.30,.42,.50,1.56,1.66,1.80,2.2]; ZF=[2.875,3.21,3.35,3.50,3.60,4.25,4.47,4.675,5.6]
def datei(k,t): return A4@L_.welt(IX[BN[k]],float(np.interp(t,ZT,ZF)))@W0_[k]@Ai
def winkel(k,t): R=(np.linalg.inv(datei('gun',t))@datei(k,t))[:3,:3]; return float(np.degrees(np.arctan2(R[2,1],R[1,1])))
mu=norm(v((-.87,.20,-.20))); up=v((.12,.92,.38)); up=norm(up-mu*(up@mu)); WO=H4(np.array([np.cross(up,-mu),up,-mu]).T,(.105,-.075,-.43))
def waffe(t):
    s=se(.04,.44,t)*(1-se(1.62,2.08,t)); C=H4(slerp(WR0[:3,:3],WO[:3,:3],s),WR0[:3,3]*(1-s)+WO[:3,3]*s); return C@datei('gun',t)
def rad(t):
    """Schaufelrad: steht still, bis die Zelle einrastet (1,55 s), dann drei Zaehne weiter (Sven, 26.12.)"""
    return 22.5*sum(se(a,a+.085,t) for a in (1.55,1.66,1.77))
def teile(t):
    d=-winkel('duese',t); d=max(d,110*se(.44,.50,t)*(1-se(1.60,1.66,t))); return dict(duese=d,trommel=rad(t),zeiger=145*(1-se(1.55,1.92,t)),abzug=0)
# ---- Unterarm: vom Handgelenk weg in Richtung basis, aber nie weiter als LIM von der Handachse ----
LIM=30.; BR=norm(v((.137,-.079,.254))); BL_=norm(v((-.55,-.80,.42)))
def armlage(Rh,hg,p,links):
    ax=norm(Rh@((SP@zd) if links else zd)); ba=BL_ if links else BR; w=np.degrees(np.arccos(np.clip(ax@ba,-1,1))); li=34. if links else LIM; k=li*np.tanh(w/li); d=ax if w<1e-3 else rot(np.cross(ax,ba),g(k))@ax
    e=hg+L2*d; s=e+L1*norm(v((.25*(-1 if links else 1),.55,.80))); t=norm(s-hg); pol=norm((e-hg)-t*((e-hg)@t)); W,i=arm(Rh,hg,p,s,pol,links); i['knick']=knick(Rh,hg,i['ellbogen']) if not links else float(np.degrees(np.arccos(np.clip(norm(i['ellbogen']-hg)@ax,-1,1)))); return W,i
# ---- linke Hand an der Zelle ----
def hand_an(Z,phi,R=RB,h=hB):
    X=Z@H4(rot((0,0,1),phi),np.zeros(3)); return X[:3,:3]@(SP@R@SP),X[:3,:3]@(SP@h)+X[:3,3]
def sitz(raus,t=1.): return waffe(t)@G2.zelle_sitz(raus)
def bester(Z,Rv=None):
    L=[]
    for ph in np.linspace(0,2*np.pi,120,endpoint=False):
        R,h=hand_an(Z,ph); w=np.degrees(np.arccos(np.clip(norm(R@(SP@zd))@BL_,-1,1))); d=0 if Rv is None else np.degrees(np.arccos(np.clip((np.trace(Rv.T@R)-1)/2,-1,1))); L.append((max(0,w-25)+.35*d,ph,w,d))
    return min(L)
gb=json.load(open('foto_griff_alt.json')); RF=SP@np.array(gb['Rh_foto'])@SP
CH=np.linalg.inv(H4(SP@RB@SP,SP@hB)); hz=v((-.125,-.020,-.43)); X_=H4(RF,(0,0,0))@CH; ZEIG=H4(RF,hz-X_[:3,3])               # Zellenmitte bei hz
PHI=bester(sitz(.05),RF)
def an(raus,ab=0.,druck=False):
    R,h=hand_an(sitz(raus),PHI[1],*((RP,hP) if druck else (RB,hB))); return R,h+waffe(1.)[:3,:3]@v((0,0,-ab))
AUS=v((-.46,-.46,-.30)); RA=slerp(RF,an(.05)[0],.35); POP=.050
ST=[(0.,RA,AUS),(.20,RA,AUS),(.50,*an(POP,.030)),(.57,*an(POP)),(.64,*an(.100)),(.72,an(.1)[0],an(.13)[1]+v((-.03,-.02,.02))),(.92,RA,AUS),(.95,RF,AUS),(1.10,ZEIG[:3,:3],ZEIG[:3,3]),(1.17,ZEIG[:3,:3],ZEIG[:3,3]+v((.006,.003,0))),(1.30,*an(.102)),(1.40,*an(POP)),(1.455,*an(POP,.008,True)),(1.475,*an(POP,0,True)),(1.55,*an(0.,0,True)),(1.62,an(0,0,True)[0],an(0.,.045,True)[1]+v((-.02,.0,.02))),(1.88,RA,AUS),(2.2,RA,AUS)]
TS=np.array([s[0] for s in ST]); HS=np.array([s[2] for s in ST])
def steig():
    d=np.diff(HS,axis=0)/np.diff(TS)[:,None]; m=np.zeros_like(HS)
    for i in range(1,len(TS)-1): a,b=d[i-1],d[i]; ha,hb=TS[i]-TS[i-1],TS[i+1]-TS[i]; k=a*b>0; w1,w2=2*hb+ha,hb+2*ha; m[i][k]=((w1+w2)/(w1/np.where(k,a,1)+w2/np.where(k,b,1)))[k]
    return m
MS=steig()
def linke(t):
    i=int(np.clip(np.searchsorted(TS,t,side='right')-1,0,len(TS)-2)); H=TS[i+1]-TS[i]; x=(t-TS[i])/H; h=(2*x**3-3*x**2+1)*HS[i]+(x**3-2*x**2+x)*H*MS[i]+(-2*x**3+3*x**2)*HS[i+1]+(x**3-x**2)*H*MS[i+1]; return slerp(ST[i][1],ST[i+1][1],x*x*(3-2*x)),h
qW=qB.copy(); qW[0]-=.50; qW[1]+=.45; qW[3]=0; qW[5]=-.1; qW[6]-=.35; qW[10]-=.35                          # weit offen, noch um die Zelle herum
FI=[(0,qO),(.42,qO),(.48,qW),(.505,qW),(.572,qB),(1.40,qB),(1.425,qW),(1.445,qW),(1.475,qP),(1.555,qP),(1.63,qO),(9,qO)]
def finger(t):
    for (a,A_),(b,B_) in zip(FI,FI[1:]):
        if t<=b: s=se(a,b,t); return A_*(1-s)+B_*s
def raus(t):
    if t<.57: return POP*(1-(1-np.clip((t-.40)/.09,0,1))**2)
    return POP*(1-np.interp(t,[1.475,1.55],[0,1])**1) if t<1.55 else 0.
N1=np.linalg.inv(H4(*linke(.57)))@sitz(POP)
# neue Zelle: Etikett (Seite -y) zur Kamera
ZC=ZEIG@CH; bl=ZC[:3,:3].T@norm(-ZC[:3,3]); N2=CH@H4(rot((0,0,1),np.arctan2(bl[1],bl[0])+np.pi/2+g(12)),np.zeros(3)); ROLL=np.linalg.inv(sitz(POP))@H4(*linke(1.40))@N2
def zelle(t):
    if t<.57: return waffe(t)@G2.zelle_sitz(raus(t))
    if t<.935: return H4(*linke(t))@N1
    if t<1.40: return H4(*linke(t))@N2
    return waffe(t)@G2.zelle_sitz(raus(t))@H4(ROLL[:3,:3],np.zeros(3))
def takt(t):
    W=waffe(t); WR,ir=armlage(W[:3,:3]@RR,W[:3,:3]@hR+W[:3,3],auf(qR),False); R,h=linke(t); WL,il=armlage(R,h,auf(finger(t)),True); return dict(t=t,W=W,teile=teile(t),Z=zelle(t),WR=WR,WL=WL,ir=ir,il=il,h=h,R=R)
def im_bild(P): z=-P[:,2]; k=z>.01; return int((k&(abs(P[:,1])<z*.5774)&(abs(P[:,0])<z*1.0264)).sum())
if __name__=='__main__':
    print('Griffdrehung: Kosten, phi, Abstand zur Armrichtung, zur Zeigehaltung',[round(float(x),1) for x in PHI]); TT=np.arange(0,2.2001,1/60); K=[takt(t) for t in TT]
    print('Knick rechts max',round(max(k['ir']['knick'] for k in K),1),'links max',round(max(k['il']['knick'] for k in K),1),'Verdrehung rechts',[round(f(k['ir']['dreh'] for k in K)) for f in (min,max)],'links',[round(f(k['il']['dreh'] for k in K)) for f in (min,max)])
    print('Ellbogen rechts ueber der Hand bei',[round(k['t'],2) for k in K if k['ir']['ellbogen'][1]>(k['W'][:3,:3]@hR+k['W'][:3,3])[1]+.01])
    for n in ('h',): X=np.array([k[n] for k in K]); s=np.linalg.norm(np.diff(X,axis=0),axis=1)*60; print('Tempo max m/s',round(s.max(),2),'bei',round(TT[s.argmax()],2))
    b=[im_bild(haut(k['WL'],True)[::6]) for k in K]; print('linker Arm sichtbar bei',[round(float(t),2) for t,x in zip(TT,b) if x][:1],'...; unsichtbar bei',[round(float(t),2) for t,x in zip(TT,b) if not x])
