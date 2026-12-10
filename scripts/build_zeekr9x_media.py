"""Build responsive copies from the site's original 9X media (Pillow and ffmpeg)."""
import json
import re
import subprocess
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1] / "zeekr-9x"
OEM = ROOT / "oem"
MOBILE = OEM / "mobile"


def mobile_photo(path, frame):
    with Image.open(path) as original:
        width = original.width
        if width <= 900 or path.stat().st_size < 18000:
            return None
        image = ImageOps.exif_transpose(original)
        target = 960 if frame or width < 1400 else 1200
        image.thumbnail((target, target), Image.Resampling.LANCZOS)
        destination = MOBILE / path.parent.name / path.name
        destination.parent.mkdir(exist_ok=True, parents=True)
        image.save(destination, 'WEBP', quality=76, method=5)
        if destination.stat().st_size > path.stat().st_size * .82:
            destination.unlink()
            return None
        return ['./' + destination.relative_to(OEM).as_posix(), image.width, width]


def mobile_video(path):
    if path.stat().st_size < 1200000:
        return None
    target = MOBILE / "media" / path.name
    target.parent.mkdir(exist_ok=True, parents=True)
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(path),
        '-map','0:v:0','-map','0:a:0?','-map_metadata','-1','-vf',
        "scale=w='min(iw,1280)':h='min(ih,720)':force_original_aspect_ratio=decrease:force_divisible_by=2",
        '-c:v','libx264','-preset','veryfast','-crf','25','-maxrate','1600k','-bufsize','3200k',
        '-threads','2','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k',
        '-movflags','+faststart',str(target)],check=True)
    if target.stat().st_size > path.stat().st_size * .82:
        target.unlink()
        return None
    return './' + target.relative_to(OEM).as_posix()


def build():
    data_file = OEM / 'content.json'
    data = json.loads(data_file.read_text())
    data['sequence'].pop('ossUrl', None)
    for section in data['sections']:
        section['source'].pop('ossUrl', None)
    frames = set(data['frames'].values())
    photos = {}
    videos = {}
    for folder in ('media','posters'):
        for path in sorted((OEM / folder).glob('*.webp')):
            key = './' + path.relative_to(OEM).as_posix()
            variant = mobile_photo(path, key in frames)
            if variant:
                photos[key] = variant
    for path in sorted((OEM / 'media').glob('*.mp4')):
        key = './' + path.relative_to(OEM).as_posix()
        variant = mobile_video(path)
        if variant:
            videos[key] = variant
    data['responsivePhotos'] = photos
    data['mobileVideos'] = videos
    data_file.write_text(json.dumps(data,ensure_ascii=False,indent=2))
    index = OEM / 'index.html'
    def add_sources(match):
        tag = match.group()
        source = re.search(r' src="([^"]+)"', tag)
        if not source or source[1] not in photos:
            return tag
        tag = re.sub(r' (?:srcset|sizes)="[^"]*"', '', tag)
        small, w, full = photos[source[1]]
        return tag.replace(' src=', f' sizes="auto, 100vw" srcset="{small} {w}w, {source[1]} {full}w" src=', 1)
    index.write_text(re.sub(r'<img\b[^>]*>', add_sources, index.read_text()))
    print('Mobile photos:',len(photos),'mobile videos:',len(videos))
    for group in (photos,videos):
        keys = list(group)
        old = sum((OEM / k).stat().st_size for k in keys)
        new = sum((OEM / (v[0] if isinstance(v,list) else v)).stat().st_size for v in group.values())
        print('Original and mobile bytes:',old,new)

if __name__ == '__main__':
    build()
