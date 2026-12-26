# Raygun, Zelle und beide Arme samt Nachladebewegung als eine GLB, alles im Raum der ruhenden Waffe
import os
import sys; from ablauf import *; import glb, json, struct
ziel=sys.argv[1]; Q=glb.quat; s=glb.Schreiber(); nodes=[]; meshes=[]; skins=[]; WI=np.linalg.inv(WR0); wr=WI[:3,:3]
MAT={'ray':0,'kammer':1,'messing':2,'zelle':3,'hand':4,'aermel':5}
def prim(P,N,U,T,m,extra={}):
    N=np.asarray(N,float); N=N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9); return {'attributes':{'POSITION':s.zahl(P,'VEC3',5126,34962,mm=True),'NORMAL':s.zahl(N,'VEC3',5126,34962),'TEXCOORD_0':s.zahl(U,'VEC2',5126,34962),**extra},'indices':s.zahl(np.asarray(T).ravel(),'SCALAR',5125,34963),'material':MAT[m]}
def knoten(name,prims,pos=(0,0,0),**k):
    n={'name':name,'translation':[float(x) for x in pos],**k}
    if prims: meshes.append({'name':name,'primitives':prims}); n['mesh']=len(meshes)-1
    nodes.append(n); return len(nodes)-1
kid=[]
for n in ('koerper','roehre','abzug','trommel','zeiger','duese'):
    p0=np.array(E['dreh'].get(n,(0,0,0))); L=[n]+({'koerper':['lippe','kammer','kontakt'],'duese':['schale']}.get(n,[])); kid.append(knoten(n,[prim(G2.NE[x]['P']-p0,G2.NE[x]['N'],G2.NE[x]['U'],G2.NE[x]['T'],G2.STN.get(x,'ray')) for x in L],p0))
waffe_n=knoten('waffe',None,children=kid); duese_n=kid[-1]
zelle_n=knoten('zelle',[prim(G2.ZL['P'],G2.ZL['N'],G2.ZL['U'],G2.ZL['T'],'zelle')]); oben=[waffe_n,zelle_n]
nh,th=int(A['nh']),int(A['th']); w8=np.round(A['W']*255).astype(int); w8[:,0]+=255-w8.sum(1); k0=takt(0.); nr={}
def rig(W): return {k:(wr@R,wr@T+WI[:3,3]) for k,(R,T) in W.items()}
for seite,W,Sp in (('R',k0['WR'],np.ones(3)),('L',k0['WL'],np.array([-1.,1,1]))):
    b=len(nodes); lo=lokale(rig(W))
    for i,k in enumerate(KNO): R,T=lo[k]; nr[k+'_'+seite]=b+i; nodes.append({'name':k+'_'+seite,'translation':T.tolist(),'rotation':Q(R).tolist()})
    for i in range(len(KNO)):
        c=[b+j for j in range(len(KNO)) if A['elt'][j]==i]
        if c: nodes[b+i]['children']=c
    ib=np.stack([np.block([[np.eye(3),-(KOPF[k]*Sp)[:,None]],[np.zeros((1,3)),np.ones((1,1))]]).T.ravel() for k in KNO]); skins.append({'joints':[b+i for i in range(len(KNO))],'inverseBindMatrices':s.zahl(ib,'MAT4',5126),'skeleton':b})
    TT=A['T'] if seite=='R' else A['T'][:,::-1]; pr=[prim((A['P']*Sp)[a:e],(A['N']*Sp)[a:e],A['UV'][a:e],t,m,{'JOINTS_0':s.zahl(A['J'][a:e],'VEC4',5121,34962),'WEIGHTS_0':s.zahl(w8[a:e],'VEC4',5121,34962,norm=True)}) for a,e,t,m in ((0,nh,TT[:th],'hand'),(nh,len(A['P']),TT[th:]-nh,'aermel'))]
    meshes.append({'name':'Arm_'+seite,'primitives':pr}); nodes.append({'name':'Arm_'+seite,'mesh':len(meshes)-1,'skin':len(skins)-1}); oben+=[b,len(nodes)-1]
# Bewegung
Z=np.arange(0,int(ENDE*60)+1)/60.; tr_={}; TI=s.zahl(Z,'SCALAR',5126,mm=True); ch=[]; sa=[]
for t in Z:
    k=takt(t); W=WI@k['W']; ZM=WI@k['Z']; tr_.setdefault(waffe_n,[]).append((W[:3,:3],W[:3,3])); tr_.setdefault(zelle_n,[]).append((ZM[:3,:3],ZM[:3,3])); D=G2.teil('duese',**k['teile']); tr_.setdefault(duese_n,[]).append((D[:3,:3],np.array(E['dreh']['duese'])))
    for se_,X in (('R',k['WR']),('L',k['WL'])):
        for n,(R,T) in lokale(rig(X)).items(): tr_.setdefault(nr[n+'_'+se_],[]).append((R,T))
for n,l in tr_.items():
    q=np.array([Q(R) for R,_ in l]); p=np.array([T for _,T in l])
    for i in range(1,len(q)):
        if q[i]@q[i-1]<0: q[i]=-q[i]
    nodes[n]['rotation']=q[0].tolist(); nodes[n]['translation']=p[0].tolist()
    for a,typ,pf in ((q,'VEC4','rotation'),(p,'VEC3','translation')):
        if np.ptp(a,axis=0).max()<2e-5: continue
        sa.append({'input':TI,'output':s.zahl(a,typ,5126),'interpolation':'LINEAR'}); ch.append({'sampler':len(sa)-1,'target':{'node':n,'path':pf}})
# Zeigefinger am Abzug
qz=qR.copy(); qz[6]+=g(4); qz[8]+=g(12); qz[9]+=g(8); lz=lokal(auf(qz)); zug={f'index_0{i}_R':Q(lz[f'index_0{i}']).tolist() for i in (1,2,3)}
nodes.append({'name':'raygun','children':oben,'extras':{'zug':zug}})
B=[('../cod/cod_farbe2.png',90,2048),('../cod/cod_mr.png',88,1024),('../cod/cod_normal.png',90,1024),('../cod/cod_leucht.png',85,512),('zelle_farbe.png',88,1024),('zelle_mr.png',85,512),('zelle_normal.png',88,512),('arm_farbe.png',88,2048),('arm_mr2.png',85,1024),('arm_normal.png',88,1024),('aermel_farbe.png',86,1024),('aermel_normal.png',86,1024)]
im=[{'name':os.path.basename(f)[:-4],'mimeType':'image/webp','bufferView':s.view(glb.bild(f,q,gr))} for f,q,gr in B]
tx=lambda i:{'index':i}; ma=lambda n,c,m,no,**k:{'name':n,'pbrMetallicRoughness':{'baseColorTexture':tx(c),**({'metallicRoughnessTexture':tx(m)} if m is not None else {'metallicFactor':0,'roughnessFactor':.82})},'normalTexture':tx(no),**k}
G_={'asset':{'version':'2.0','generator':'tools/blender/raygun','extras':{'Raygun':'"Ray Gun - Call of Duty" by Louis Beveridge, sketchfab.com/3d-models/ray-gun-call-of-duty-ff19e433523341d9b0b18708ab324cf0, Farben und Kammer geaendert','Arm und Zelle':'Meshy, von Sven'}},'scene':0,'scenes':[{'nodes':[len(nodes)-1]}],'nodes':nodes,'meshes':meshes,'skins':skins,'materials':[ma('ray',0,1,2,emissiveTexture=tx(3),emissiveFactor=[1,1,1]),{'name':'kammer','pbrMetallicRoughness':{'baseColorFactor':[.05,.055,.065,1],'roughnessFactor':.38,'metallicFactor':.85}},{'name':'messing','pbrMetallicRoughness':{'baseColorFactor':[.62,.40,.12,1],'roughnessFactor':.28,'metallicFactor':1}},ma('zelle',4,5,6),ma('hand',7,8,9),ma('aermel',10,None,11)],
 'textures':[{'sampler':0,'extensions':{'EXT_texture_webp':{'source':i}}} for i in range(len(im))],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}],'images':im,'extensionsUsed':['EXT_texture_webp'],'extensionsRequired':['EXT_texture_webp'],'animations':[{'name':'nachladen','channels':ch,'samplers':sa}],'accessors':s.acc,'bufferViews':s.views}
while len(s.b)%4: s.b.append(0)
G_['buffers']=[{'byteLength':len(s.b)}]; j=json.dumps(G_,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(ziel,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(s.b))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(s.b),0x4E4942)+bytes(s.b)); print('MB',round((len(j)+len(s.b))/1e6,2))
from math import atan2,asin; R=WR0[:3,:3]; print('hipRot XYZ',[round(float(x),4) for x in (atan2(-R[1,2],R[2,2]),asin(R[0,2]),atan2(-R[0,1],R[0,0]))])
P=G2.NE['koerper']['P']; m=(abs(P[:,0])<.012)&(P[:,2]>-.06)&(P[:,2]<.0); print('Oberkante',P[m,1].max().round(4))
