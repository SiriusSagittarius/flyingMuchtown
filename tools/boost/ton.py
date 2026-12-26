# Töne für den Boost: Zünden, Düse (nahtlose Schleife 0,3–3,3 s) und Zusammenstoß.
#   python ton.py <Ordner Kenney „Sci-fi Sounds“ Audio (CC0)> <Zielordner>
import subprocess, sys, os
import numpy as np
Q, Z = sys.argv[1:3]; SR = 44100; rng = np.random.default_rng(7)
def lad(n):
    r = subprocess.run(['ffmpeg','-loglevel','error','-i',os.path.join(Q,n+'.ogg'),'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout
    x = np.frombuffer(r,'<f4').astype(float); return x/np.abs(x).max()
def band(x,t,h):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); f[0]=1e-3
    return np.fft.irfft(X/(1+(t/f)**4)/(1+(f/h)**4),len(x))
norm=lambda x:x/np.abs(x).max()
def raus(n,y,db=-1.5):
    y=norm(np.tanh(1.6*norm(y)))*10**(db/20)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','96k','-map_metadata','-1',os.path.join(Z,n+'.mp3')],input=y.astype('<f4').tobytes(),check=True)
P=3*SR                                               # Rauschen über FFT gefiltert ist von selbst periodisch
t=np.arange(P)/SR; r=rng.standard_normal(P)
jet=norm(band(r,250,1100))+.55*norm(band(rng.standard_normal(P),1500,6000))*(1+.25*np.sin(2*np.pi*17*t))
k=SR//2; e=lad('spaceEngineLow_000')[:P+k]; c=np.linspace(0,1,k); s=e[:P].copy(); s[:k]=s[:k]*c+e[P:P+k]*(1-c)
schl=norm(jet)+.6*norm(s); m=int(.4*SR); raus('boost_loop',np.concatenate([schl[-m:],schl,schl[:m]])[int(.1*SR):],-4)   # Schleifenpunkt = 0,3 s
n=int(1.1*SR); t=np.arange(n)/SR; w=rng.standard_normal(n)
y=norm(band(w,120,900))*np.exp(-6*t)*1.3+norm(band(w,1200,7000))*np.exp(-4*t)*np.clip(t/.05,0,1)*.8+np.sin(2*np.pi*(150*t-55*t*t))*np.exp(-7*t)
raus('boost_start',y*np.clip(t/.004,0,1))
n=int(1.4*SR); t=np.arange(n)/SR; y=np.zeros(n)
for f,g,ab in(('explosionCrunch_002',1,0),('impactMetal_003',.9,0),('impactMetal_001',.5,.09)):
    x=lad(f); a=int(ab*SR); l=min(len(x),n-a); y[a:a+l]+=g*x[:l]
y+=norm(band(rng.standard_normal(n),900,6500))*np.exp(-9*t)*.9
raus('boost_crash',y*np.clip((1.4-t)/.3,0,1))
