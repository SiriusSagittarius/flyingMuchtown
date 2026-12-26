import struct,json,numpy as np,io
from PIL import Image
b=open('C:/Users/adm/Desktop/flying/assets/models/soldier/Soldier.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; J=json.loads(b[20:20+n]); D=b[28+n:]
def acc(i):
    a=J['accessors'][i]; v=J['bufferViews'][a['bufferView']]; t={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']]; k={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride') or k*np.dtype(t).itemsize; r=np.lib.stride_tricks.as_strided(np.frombuffer(D,t,offset=o,count=1) if 0 else np.frombuffer(D[o:o+st*(a['count']-1)+k*np.dtype(t).itemsize],'u1'),(a['count'],k*np.dtype(t).itemsize),(st,1)); r=np.ascontiguousarray(r).view(t).reshape(a['count'],k); return r.astype(float) if a.get('normalized') is None else r/np.iinfo(t).max
mesh=[m for m in J['meshes'] if m['name']=='vanguard_Mesh'][0]['primitives'][0]; at=mesh['attributes']
P,N,U,JO,WE=[acc(at[k]) for k in('POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0')]; T=acc(mesh['indices']).astype(int).reshape(-1,3)
nd=[x for x in J['nodes'] if x.get('mesh') is not None and J['meshes'][x['mesh']]['name']=='vanguard_Mesh'][0]; sk=J['skins'][nd['skin']]; na=[J['nodes'][i]['name'].split(':')[-1] for i in sk['joints']]; IB=acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
K={k:np.linalg.inv(IB[i])[:3,3] for i,k in enumerate(na)}
def img(i): v=J['bufferViews'][J['images'][i]['bufferView']]; return Image.open(io.BytesIO(D[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGB')
