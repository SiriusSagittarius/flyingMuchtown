# Arme und Handgelenk kraeftiger: Querschnitt um die Knochenachsen aufweiten, zu den Fingern hin auslaufend. Immer aus arm_schlank.npz.
import numpy as np
K_UNTER,K_OBER,K_GELENK=1.48,1.45,1.36
A=dict(np.load('arm_schlank.npz')); P=A['P'].astype(float); kn=[str(k) for k in A['kn']]; K={k:A['kopf'][i] for i,k in enumerate(kn)}; w=lambda ns:(A['W']*np.isin(A['J'],[kn.index(n) for n in ns])).sum(1)
n_=lambda a:a/np.linalg.norm(a); st=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
zu=n_(K['forearm']-K['hand']); ob=n_(K['upperarm']-K['forearm']); rad=lambda c,d:(P-c)-np.outer((P-c)@d,d)
l=(P-K['hand'])@zu                                   # + = Unterarm, - = Hand
f=(K_GELENK-1)*st(-.055,-.005,l)+(K_UNTER-K_GELENK)*st(.02,.10,l); wo=w(['upperarm']); wd=w([k for k in kn if k[:5] in('thumb','index','middl','ring_','pinky')])
D=rad(K['hand'],zu)*(f*(1-wo)*(1-wd))[:,None]+rad(K['forearm'],ob)*((K_OBER-1)*wo)[:,None]
A['P']=(P+D).astype(A['P'].dtype)
for n,X in (('vorher',P),('jetzt',P+D)): print(n,'Umfang cm',{f'{int(m*100)}cm':round(float(2*np.pi*np.mean(np.linalg.norm((X-K['hand'])-np.outer((X-K['hand'])@zu,zu),axis=1)[(abs(l-m)<.008)&(wo<.05)])*100),1) for m in (0,.05,.1,.2)})
np.savez('arm.npz',**A)
