"""GLB verschlanken, ohne Skelett, Skin oder Schluesselwerte anzufassen (kein Blender-Durchlauf).

- Texturen: auf hoechstens --tex Pixel verkleinern und als WebP speichern (EXT_texture_webp).
- Animationen: Spuren weglassen, die nie vom Ruhewert abweichen (Skalierung, Positionen fester Knochen).
  three.js nimmt dafuer den Ruhewert des Knotens - die Bewegung bleibt gleich.
- Optional --nur NAME,NAME: nur diese Animationen behalten.

Aufruf: python tools/glb_schlank.py EIN.glb AUS.glb [--tex 1024] [--nur Walking,Running]
Schreibt erst AUS.glb.neu und benennt dann um.
"""
import io, json, os, struct, sys
from PIL import Image

def lade(p):
    data = open(p, 'rb').read()
    magic, ver, _ = struct.unpack_from('<III', data, 0)
    assert magic == 0x46546C67, 'kein GLB'
    clen = struct.unpack_from('<I', data, 12)[0]
    j = json.loads(data[20:20 + clen])
    blen = struct.unpack_from('<I', data, 20 + clen)[0]
    return j, data[20 + clen + 8:20 + clen + 8 + blen]

def main():
    args = sys.argv[1:]
    ein, aus = args[0], args[1]
    tex = int(args[args.index('--tex') + 1]) if '--tex' in args else 1024
    nur = args[args.index('--nur') + 1].split(',') if '--nur' in args else None
    j, binbuf = lade(ein)
    bv, acc, nodes = j['bufferViews'], j['accessors'], j['nodes']

    def werte(ai):
        a = acc[ai]; v = bv[a['bufferView']]
        n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        assert a['componentType'] == 5126, 'nur float-Spuren'
        off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        f = struct.unpack_from('<' + 'f' * (a['count'] * n), binbuf, off)
        return [f[k * n:(k + 1) * n] for k in range(a['count'])]

    # 1. Animationen ausduennen
    vorher = sum(len(a['channels']) for a in j.get('animations', []))
    anims = []
    for a in j.get('animations', []):
        if nur and a.get('name') not in nur:
            continue
        kan, samp, neu_idx = [], [], {}
        for c in a['channels']:
            path = c['target']['path']
            if path in ('translation', 'scale'):
                rest = nodes[c['target']['node']].get(path, [0, 0, 0] if path == 'translation' else [1, 1, 1])
                vals = werte(a['samplers'][c['sampler']]['output'])
                if max(max(abs(v[k] - rest[k]) for k in range(3)) for v in vals) < 1e-5:
                    continue
            si = c['sampler']
            if si not in neu_idx:
                neu_idx[si] = len(samp); samp.append(a['samplers'][si])
            kan.append({**c, 'sampler': neu_idx[si]})
        anims.append({**a, 'channels': kan, 'samplers': samp})
    j['animations'] = anims
    nachher = sum(len(a['channels']) for a in anims)

    # 2. Benutzte Accessoren sammeln und neu nummerieren
    benutzt = []
    def merk(ai):
        if ai is not None and ai not in benutzt: benutzt.append(ai)
    for m in j.get('meshes', []):
        for pr in m['primitives']:
            for ai in pr['attributes'].values(): merk(ai)
            merk(pr.get('indices'))
            for t in pr.get('targets', []):
                for ai in t.values(): merk(ai)
    for s in j.get('skins', []):
        merk(s.get('inverseBindMatrices'))
    for a in anims:
        for s in a['samplers']:
            merk(s['input']); merk(s['output'])
    amap = {alt: neu for neu, alt in enumerate(benutzt)}
    for m in j.get('meshes', []):
        for pr in m['primitives']:
            pr['attributes'] = {k: amap[v] for k, v in pr['attributes'].items()}
            if 'indices' in pr: pr['indices'] = amap[pr['indices']]
            if 'targets' in pr: pr['targets'] = [{k: amap[v] for k, v in t.items()} for t in pr['targets']]
    for s in j.get('skins', []):
        if 'inverseBindMatrices' in s: s['inverseBindMatrices'] = amap[s['inverseBindMatrices']]
    for a in anims:
        for s in a['samplers']:
            s['input'] = amap[s['input']]; s['output'] = amap[s['output']]
    neue_acc = [dict(acc[i]) for i in benutzt]

    # 3. Puffer neu packen: Accessor-Views und Bilder, je 4 Byte ausgerichtet
    puffer = bytearray(); views = []; vmap = {}
    def view_neu(daten, extra):
        while len(puffer) % 4: puffer.append(0)
        views.append({'buffer': 0, 'byteOffset': len(puffer), 'byteLength': len(daten), **extra})
        puffer.extend(daten)
        return len(views) - 1
    for a in neue_acc:
        alt = a['bufferView']
        if alt not in vmap:
            v = bv[alt]; o = v.get('byteOffset', 0)
            extra = {k: v[k] for k in ('byteStride', 'target') if k in v}
            vmap[alt] = view_neu(binbuf[o:o + v['byteLength']], extra)
        a['bufferView'] = vmap[alt]
    bild_vorher = bild_nachher = 0
    for im in j.get('images', []):
        v = bv[im['bufferView']]; o = v.get('byteOffset', 0)
        roh = binbuf[o:o + v['byteLength']]
        bild_vorher += len(roh)
        img = Image.open(io.BytesIO(roh))
        img.load()
        if max(img.size) > tex:
            f = tex / max(img.size)
            img = img.resize((max(1, round(img.width * f)), max(1, round(img.height * f))), Image.LANCZOS)
        if img.mode not in ('RGB', 'RGBA'): img = img.convert('RGBA' if 'A' in img.mode else 'RGB')
        name = (im.get('name') or '').lower()
        q = 92 if 'normal' in name else 86
        out = io.BytesIO(); img.save(out, 'WEBP', quality=q, method=6)
        daten = out.getvalue(); bild_nachher += len(daten)
        im['bufferView'] = view_neu(daten, {})
        im['mimeType'] = 'image/webp'
        im.pop('uri', None)
    for t in j.get('textures', []):
        if 'source' in t:
            t.setdefault('extensions', {})['EXT_texture_webp'] = {'source': t.pop('source')}
    if j.get('images'):
        for k in ('extensionsUsed', 'extensionsRequired'):
            j[k] = sorted(set(j.get(k, [])) | {'EXT_texture_webp'})
    j['accessors'] = neue_acc
    j['bufferViews'] = views
    while len(puffer) % 4: puffer.append(0)
    j['buffers'] = [{'byteLength': len(puffer)}]

    js = json.dumps(j, separators=(',', ':')).encode('utf-8')
    while len(js) % 4: js += b' '
    gesamt = 12 + 8 + len(js) + 8 + len(puffer)
    tmp = aus + '.neu'
    with open(tmp, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, gesamt))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(puffer), 0x004E4942)); f.write(puffer)
        f.flush(); os.fsync(f.fileno())
    os.replace(tmp, aus)
    print(f'Spuren {vorher} -> {nachher}, Animationen {len(anims)}, Bilder {bild_vorher // 1024} -> {bild_nachher // 1024} KB, '
          f'Datei {os.path.getsize(ein) // 1024} -> {os.path.getsize(aus) // 1024} KB')

if __name__ == '__main__':
    main()
