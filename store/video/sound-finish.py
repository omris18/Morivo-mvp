import wave,numpy as np
SR=44100
def load(f):
    w=wave.open(f); return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).astype(float)/32768
def bubble(rise):
    """rising bubble (rise seconds) then the pop; returns (signal, index of the pop)"""
    rng=np.random.default_rng(4); n=int((rise+1.6)*SR); s=np.zeros(n); p=int(rise*SR)
    def blip(t,f0,f1,d,g):   # one water blip: a tone that slides up quickly
        k=int(d*SR); x=np.arange(k)/k; y=np.sin(2*np.pi*np.cumsum(f0+(f1-f0)*x**.7)/SR)*np.exp(-2.6*x)*np.minimum(1,x*25)
        i=int(t*SR); s[i:i+k]+=y[:n-i]*g
    # small blips that get higher and closer together as the bubble rises
    t=0.0; j=0
    while t<rise-0.12:
        q=t/rise; blip(t,260+420*q,(260+420*q)*1.7,0.09,0.10+0.16*q); t+=0.26-0.14*q+rng.uniform(-.02,.02); j+=1
    # soft air under the rise
    k=p; x=np.arange(k)/k; air=np.convolve(rng.normal(0,1,k),np.ones(30)/30,'same'); s[:k]+=air*x**2*0.5
    # the pop: sharp, pitched up fast, with a tiny click on top
    blip(rise,480,1900,0.20,1.0); blip(rise,240,950,0.20,0.6); c=int(.012*SR); s[p:p+c]+=rng.normal(0,1,c)*np.linspace(1,0,c)**2*0.5
    blip(rise+0.035,900,300,0.16,0.35)                      # the hollow "p" after it
    for i in range(9):                                       # droplets flying off
        blip(rise+0.12+0.07*i+rng.uniform(0,.03),rng.uniform(1500,3200),rng.uniform(1800,3800),0.05,0.16*(1-i/10))
    # a little room so it does not sound dry
    for dly,g in ((0.045,.22),(0.097,.14),(0.171,.08)):
        k=int(dly*SR); s[k:]+=s[:-k]*g
    return s/np.abs(s).max(),p
def finish(name,pop,rise,gain_db,fin,fout_start,pop_db,duck):
    a=load(f'in-{name}-ext.wav' if name=='short' else f'in-{name}.wav'); n=len(a); t=np.arange(n)/SR
    env=np.full(n,10**(gain_db/20))
    env*=np.clip(t/fin,0,1)**1.5 if fin else 1               # clean start
    env*=np.clip((t[-1]-t)/(t[-1]-fout_start),0,1)**1.5 if fout_start else 1   # smooth end
    if duck: env*=1-(1-10**(-duck/20))*np.exp(-((t-pop-0.15)/0.45)**2)        # make room for the pop
    a=a*env[:,None]
    b,p=bubble(rise); i=int(pop*SR)-p; g=10**(pop_db/20)
    for ch,pan in ((0,.95),(1,1.0)): a[i:i+len(b),ch]+=b[:n-i]*g*pan
    a=np.where(np.abs(a)>0.7,np.sign(a)*(0.7+0.25*np.tanh((np.abs(a)-0.7)/0.25)),a)   # soft ceiling, no clipping
    w=wave.open(f'out-{name}.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a*32767).astype('<i2').tobytes()); w.close()
    m=a.mean(1); seg=m[int((pop-.05)*SR):int((pop+.25)*SR)]; pre=m[int((pop-3)*SR):int((pop-1.3)*SR)]
    print(name,'peak',round(20*np.log10(np.abs(a).max()),1),'pop rms',round(20*np.log10(np.sqrt((seg**2).mean())),1),'before',round(20*np.log10(np.sqrt((pre**2).mean())+1e-6),1),'all',round(20*np.log10(np.sqrt((m**2).mean())),1))
finish('short',35.4,1.1,+6,0.35,None,-1,5)
finish('demo',73.65,1.15,-5,None,75.2,-0.5,11)
