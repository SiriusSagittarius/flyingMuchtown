# Ruhelage der Raygun im Kameraraum und Schultern (wie im Spiel)
import numpy as np
from posen import *
WR0=np.eye(4); _R=np.array([[.993,-.100,.065],[.102,.994,-.030],[-.062,.036,.997]]); _u,_,_v=np.linalg.svd(_R); WR0[:3,:3]=_u@_v; WR0[:3,3]=(.05,-.065,-.38)
SR=v((.205,-.2,.06)); PR_=norm(v((.8,-.6,.05)))
# Sven 26.12.: Handgelenk war 66 Grad geknickt ("bricht gleich"). Unterarm jetzt hinter der Waffe (Variante C, 20 Grad). In jeder Bewegung unter KNICK_MAX bleiben.
KNICK_MAX=35.
SR=v((.319,-.004,.225)); _hg=v((.099,-.106,-.292)); _e=v((.236,-.185,-.038)); _t=norm(SR-_hg); PR_=norm((_e-_hg)-_t*((_e-_hg)@_t))
def knick(Rh,hg,ell): return float(np.degrees(np.arccos(np.clip(norm(ell-hg)@norm(Rh@zd),-1,1))))
# Sven 26.12. (rote Linie): Lauf in Flucht mit dem Unterarm, 28 Grad nach links
FLUCHT=28.3; _f=-WR0[:3,2]; _w=np.radians(FLUCHT)-np.arctan2(-_f[0],-_f[2]); WR0[:3,:3]=rot((0,1.,0),_w)@WR0[:3,:3]; WR0[:3,3]=(.085,-.065,-.38)
