import sys
from PIL import Image
d, out, *names = sys.argv[1:]
ims=[Image.open(f"{d}/{n}.png").convert("RGB") for n in names]
h=ims[0].height//2; ims=[i.resize((i.width//2,h)) for i in ims]
W=sum(i.width for i in ims)+10*(len(ims)-1)
c=Image.new("RGB",(W,h),(30,30,40)); x=0
for i in ims: c.paste(i,(x,0)); x+=i.width+10
c.save(out)
