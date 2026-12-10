from pathlib import Path
import math
from io import BytesIO
from PIL import Image, ImageStat, ImageChops
root=Path("zeekr-9x/photos")
for name in ['cabin','dashboard','exterior']:
    p=root/(name+'.webp')
    data=p.read_bytes()
    orig=Image.open(BytesIO(data)).convert('RGB')
    best=None
    for q in (73,69,65,61,57,54):
        dest=BytesIO()
        orig.save(dest,'WEBP',method=6,quality=q)
        payload=dest.getvalue()
        decoded=Image.open(BytesIO(payload)).convert('RGB')
        rms=ImageStat.Stat(ImageChops.difference(orig,decoded)).rms
        mse=sum(x*x for x in rms)/3
        psnr=10*math.log10(255**2/max(.000001,mse))
        if psnr>=36 and len(payload) < len(data)*.86:
            best=(payload,q,psnr)
    if best:
        (root/'originals').mkdir(exist_ok=True)
        (root/'originals'/p.name).write_bytes(data)
        p.write_bytes(best[0])
        print('PHOTO',name,orig.size,len(data),len(best[0]),best[1],round(best[2],1))
    else: print('ORIGINAL',name,len(data))
