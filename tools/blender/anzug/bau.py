# Aermel vom Soldaten (Soldier.glb, three.js): Stoffaermel + Unterarmschale, glatter, dunkeloliv -> fp_anzug.glb
import sys,os; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__))]; from sold import *
from PIL import ImageFilter
key={}; vid=np.array([key.setdefault(tuple(np.round(p,3)),len(key)) for p in P]); par=list(range(len(key)))
def f(a):
    while par[a]!=a: par[a]=par[par[a]]; a=par[a]
    return a
for t in vid[T]: a,b_,c=map(f,t); par[b_]=a; par[f(c)]=a
co=np.array([f(v) for v in vid]); E0,H0=K['LeftForeArm'],K['LeftHand']; L=np.linalg.norm(H0-E0)
wo=np.zeros(len(P))
for k in range(4):
    nm=np.array(na)[JO[:,k].astype(int)]; wo+=WE[:,k]*np.array([n_.startswith('LeftForeArm') or n_.startswith('LeftHand') for n_ in nm])
def teil(box,starr):
    lo,hi=box; c=[c for c in np.unique(co) if np.allclose(P[co==c].min(0),lo,atol=.1) and np.allclose(P[co==c].max(0),hi,atol=.1)]; assert len(c)==1,c
    t=T[co[T[:,0]]==c[0]]; ix,inv=np.unique(t,return_inverse=True); t=inv.reshape(-1,3); p,n,u=P[ix],N[ix],U[ix]; w=np.ones(len(ix)) if starr else wo[ix]
    for _ in range(2): p,n,u,w,t=fein(p,n,u,w,t)
    # Rahmen: Ellbogen 0, Unterarm -z, Beugeseite +y, Einheit Unterarmlaenge
    q=(p-E0)/L; R=lambda a:np.stack([a[:,2],a[:,1],a[:,0]],1); return R(q),R(n),u,w,t[:,::-1]
def fein(p,n,u,w,t):
    k={}; v=np.array([k.setdefault(tuple(np.round(x,3)),len(k)) for x in p]); nn=np.zeros((len(k),3)); np.add.at(nn,v,n); nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9); g=nn[v]
    ed={}; P_,N_,U_,W_=[list(x) for x in(p,n,u,w)]
    def m(a,b):
        s=(min(a,b),max(a,b))
        if s not in ed:
            q=(p[a]+p[b])/2; pa=q-g[a]*((q-p[a])@g[a]); pb=q-g[b]*((q-p[b])@g[b]); ed[s]=len(P_); P_.append(q*.25+(pa+pb)*.375); x=n[a]+n[b]; N_.append(x/max(np.linalg.norm(x),1e-9)); U_.append((u[a]+u[b])/2); W_.append((w[a]+w[b])/2)
        return ed[s]
    T_=[]
    for a,b,c in t: x,y,z=m(a,b),m(b,c),m(c,a); T_+=[(a,x,z),(x,b,y),(z,y,c),(x,y,z)]
    return np.array(P_),np.array(N_),np.array(U_),np.array(W_),np.array(T_)
S=teil(([-56.6,-16.4,134.6],[-17.0,3.1,154.9]),False); F=teil(([-70.5,-15.9,141.0],[-42.9,.9,155.1]),True)
p=np.vstack([S[0],F[0]]); n=np.vstack([S[1],F[1]]); u=np.vstack([S[2],F[2]]); w=np.concatenate([S[3],F[3]]); t=np.vstack([S[4],F[4]+len(S[0])])
fl=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]); s=(fl*n[t].sum(1)).sum(1); print('Seite richtig',(s>0).mean()); t=t if (s>0).mean()>.5 else t[:,::-1]
u0,u1=u.min(0)-.004,np.minimum(u.max(0)+.004,1); print('uv',u0,u1,'Dreiecke',len(t),'z',p[:,2].min(),p[:,2].max(),'Schale',F[0].min(0),F[0].max(0)); u=(u-u0)/(u1-u0)
Z=2048
def karte(i): b=img(i); s=b.size[0]; return np.asarray(b.resize((Z,Z),Image.LANCZOS,box=(u0[0]*s,u0[1]*s,u1[0]*s,u1[1]*s))).astype(float)/255
c=karte(1); no=karte(0); st=lambda a,b,x:(lambda y:y*y*(3-2*y))(np.clip((x-a)/(b-a),0,1)); rng=np.random.default_rng(4)
def wolke(z,seed): r=np.random.default_rng(seed); a=np.zeros((Z,Z)); 
def wolke(z,seed):
    r=np.random.default_rng(seed); a=np.zeros((Z,Z))
    for k,g in((z,1),(z*2,.5),(z*4,.22)): a+=g*np.asarray(Image.fromarray((r.random((k,k))*255).astype('u1')).resize((Z,Z),Image.BICUBIC)).astype(float)/255
    return (a-a.mean())/a.std()
lum=c@[.2126,.7152,.0722]; sand=st(.10,.20,c[...,0]-c[...,2])*st(.25,.42,lum); weich=np.asarray(Image.fromarray((sand*255).astype('u1')).filter(ImageFilter.GaussianBlur(26))).astype(float)/255
rel=np.clip(lum/np.maximum(np.asarray(Image.fromarray((lum*255).astype('u1')).filter(ImageFilter.GaussianBlur(40))).astype(float)/255,.05),.6,1.35)
oliv,dunkel,braun=[np.array(x)/255 for x in((78,84,58),(47,53,39),(62,68,48))]
a,b=wolke(7,1),wolke(8,2); m1=st(.25,.45,a)[...,None]; m2=st(.75,.95,b)[...,None]; tarn=oliv*(1-m1)+dunkel*m1; tarn=tarn*(1-m2)+braun*m2
platte=tarn*(.72+.28*rel[...,None])*(1+.025*rng.standard_normal((Z,Z,1))); stoff=np.clip(c*1.25*np.array([1.02,1.03,.92]),0,1)*(1+.04*rng.standard_normal((Z,Z,1)))
warm=st(.03,.09,c[...,0]-c[...,2])[...,None]; stoff=stoff*(1-warm)+(lum[...,None]*np.array([.50,.57,.40]))*warm; kratz=st(.35,.7,weich)*(1-sand); aus=stoff*(1-sand[...,None])+platte*sand[...,None]; aus=aus*(1-.0*kratz[...,None])
# Sven, 26.12.2026: "die optik soll vom kampfanzug kommen" -> Farben des Soldaten wie im Original, nur schaerfer (vorher dunkeloliv mit Tarnmuster)
un=np.asarray(Image.fromarray((np.clip(c,0,1)*255).astype('u1')).filter(ImageFilter.GaussianBlur(3))).astype(float)/255; sch=np.clip(c+(c-un)*1.6,0,1)
korn=rng.standard_normal((Z,Z,1)); aus=sch*(1+(.018*sand+.05*(1-sand))[...,None]*korn)*(1+.05*np.clip(a,-1.5,1.5)[...,None]*sand[...,None]); aus=aus*(1-sand[...,None])*1.15+aus*sand[...,None]
Image.fromarray((np.clip(aus,0,1)*255).astype('u1')).save('farbe.png'); Image.fromarray((no*255).astype('u1')).save('normal.png')
ro=np.clip(.92-.17*sand,0,1); Image.fromarray(np.stack([np.ones_like(ro),ro,np.zeros_like(ro)],2).__mul__(255).astype('u1')).resize((1024,1024)).save('mr.png')
B=bytearray(); BV=[]; AC=[]
def view(d,tgt=None):
    while len(B)%4: B.append(0)
    BV.append({'buffer':0,'byteOffset':len(B),'byteLength':len(d),**({'target':tgt} if tgt else {})}); B.extend(d); return len(BV)-1
def ac(a,ty,ct,dt,tgt,mm=False): a=np.ascontiguousarray(a,dt); AC.append({'bufferView':view(a.tobytes(),tgt),'componentType':ct,'count':len(a) if ty!='SCALAR' or a.ndim==1 else a.size,'type':ty,**({'min':a.min(0).tolist(),'max':a.max(0).tolist()} if mm else {})}); return len(AC)-1
me=[]
for nam,sp in(('Anzug_L',1),('Anzug_R',-1)):
    v=np.array([sp,1,1]); tt=t if sp>0 else t[:,::-1]
    me.append({'name':nam,'primitives':[{'attributes':{'POSITION':ac(p*v,'VEC3',5126,'<f4',34962,True),'NORMAL':ac(n*v,'VEC3',5126,'<f4',34962),'TEXCOORD_0':ac(u,'VEC2',5126,'<f4',34962),'_UNTER':ac(w,'SCALAR',5126,'<f4',34962)},'indices':ac(tt.ravel(),'SCALAR',5123,'<u2',34963),'material':0}]})
def web(d,q): o=io.BytesIO(); Image.open(d).save(o,'WEBP',quality=q,method=6); return view(o.getvalue())
im=[{'bufferView':web(d,q),'mimeType':'image/webp','name':d[:-4]} for d,q in(('farbe.png',88),('normal.png',88),('mr.png',80))]
G={'asset':{'version':'2.0','generator':'tools/blender/anzug','extras':{'Quelle':'Soldier.glb (Vanguard, Mixamo) aus den Beispielen von three.js'}},'scene':0,'scenes':[{'nodes':[0,1]}],'nodes':[{'name':m['name'],'mesh':i} for i,m in enumerate(me)],'meshes':me,'materials':[{'name':'anzug','doubleSided':True,'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicRoughnessTexture':{'index':2},'metallicFactor':0},'normalTexture':{'index':1}}],'samplers':[{'magFilter':9729,'minFilter':9987}],'textures':[{'sampler':0,'extensions':{'EXT_texture_webp':{'source':i}}} for i in range(3)],'images':im,'extensionsUsed':['EXT_texture_webp'],'extensionsRequired':['EXT_texture_webp'],'accessors':AC,'bufferViews':BV}
while len(B)%4: B.append(0)
G['buffers']=[{'byteLength':len(B)}]; j=json.dumps(G).encode(); j+=b' '*(-len(j)%4); open(sys.argv[1],'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(B))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(B),0x4E4942)+bytes(B)); print('KB',(len(j)+len(B))//1000)
