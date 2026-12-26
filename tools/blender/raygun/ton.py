# Zelle rastet ein: Klack, drei Zahnklicks vom Schaufelrad, Energie laeuft hoch (selbst erzeugt)
import numpy as np, wave, sys
f=44100; t=np.arange(int(1.15*f))/f; r=np.random.default_rng(5); y=np.zeros_like(t)
def klick(t0,tief,hell,st):
    x=t-t0; e=(x>=0); x=np.maximum(x,0); return st*e*(np.exp(-x*45)*np.sin(2*np.pi*tief*x)*.7+np.exp(-x*110)*np.sin(2*np.pi*hell*x)*.5+np.exp(-x*170)*r.standard_normal(len(t))*.45)
y+=klick(.0,120,1450,1.)
for a,h in ((.06,2300),(.17,2500),(.28,2750)): y+=klick(a,310,h,.6)
h=np.clip((t-.05)/.55,0,1); fr=140+760*h**1.8; ph=2*np.pi*np.cumsum(fr)/f; hu=(np.clip((t-.05)/.3,0,1)*np.exp(-np.maximum(t-.62,0)*7.5)); y+=hu*.34*(np.sin(ph)+.5*np.sin(2*ph+.4)+.25*np.sin(3.01*ph))*(1+.25*np.sin(2*np.pi*31*t)); y+=.16*np.where(t>.6,np.exp(-np.maximum(t-.6,0)*8),0)*np.sin(2*np.pi*1810*t)
y=np.tanh(y*1.1); y[-2000:]*=np.linspace(1,0,2000); y*=.85/abs(y).max(); w=wave.open('ton.wav','wb'); w.setparams((1,2,f,0,'NONE','')); w.writeframes((y*32767).astype('<i2').tobytes())
