"""Ein Teil aus einem Sketchfab-Paket (scene.gltf + scene.bin + textures/) als eigenes schlankes GLB.

Gedacht fuer Baukaesten, in denen mehrere Gegenstaende in einer Datei liegen (z. B.
"Sights Free Kit v2.0": sechs Visiere und zwei Kimmen in einer Szene). Geschrieben wird nur der
Teilbaum des genannten Knotens, mit genau den Netzen, Materialien, Texturen und Bildern, die er
braucht - alles andere faellt weg.

- Skelette und Animationen gibt es bei solchen Teilen nicht und werden nicht uebernommen.
- Texturen werden auf hoechstens --tex Pixel verkleinert und als WebP gespeichert (EXT_texture_webp).

Aufruf: python tools/teil_glb.py ORDNER "Knotenname" AUS.glb [--tex 1024]
"""
import io, json, os, struct, sys
from PIL import Image


def main():
    args = sys.argv[1:]
    if len(args) < 3:
        raise SystemExit(__doc__)
    ordner, knoten, aus = args[0], args[1], args[2]
    tex = int(args[args.index('--tex') + 1]) if '--tex' in args else 1024

    j = json.load(open(os.path.join(ordner, 'scene.gltf'), encoding='utf-8'))
    bins = [open(os.path.join(ordner, b['uri']), 'rb').read() for b in j['buffers']]
    bv, acc, nodes = j['bufferViews'], j['accessors'], j['nodes']

    # 1. Teilbaum einsammeln. Mehrere Knoten mit "+" trennen: sie kommen gemeinsam in die Datei
    #    (im Baukasten liegt z. B. das Glas eines Visiers als eigener Knoten daneben).
    gesucht = knoten.split('+')
    starts = []
    for name in gesucht:
        i = next((k for k, n in enumerate(nodes) if n.get('name') == name), None)
        if i is None:
            raise SystemExit(f'Knoten "{name}" nicht gefunden. Vorhanden: '
                             + ', '.join(sorted(repr(n.get("name")) for n in nodes if "name" in n)))
        starts.append(i)
    baum = []

    def sammle(i):
        baum.append(i)
        for c in nodes[i].get('children', []):
            sammle(c)
    for i in starts:
        sammle(i)
    nmap = {alt: neu + 1 for neu, alt in enumerate(baum)}   # Knoten 0 ist die gemeinsame Wurzel
    neue_nodes = [{'name': 'Teil', 'children': [nmap[i] for i in starts]}]
    for alt in baum:
        n = {k: v for k, v in nodes[alt].items() if k not in ('children', 'skin')}
        if nodes[alt].get('children'):
            n['children'] = [nmap[c] for c in nodes[alt]['children']]
        neue_nodes.append(n)
    j['nodes'] = neue_nodes
    j['scenes'] = [{'nodes': [0]}]
    j['scene'] = 0
    j.pop('skins', None)
    j.pop('animations', None)

    # 2. Netze, Materialien, Texturen, Bilder: nur noch die benutzten
    meshes_b = sorted({n['mesh'] for n in j['nodes'] if 'mesh' in n})
    mesh_map = {alt: neu for neu, alt in enumerate(meshes_b)}
    for n in j['nodes']:
        if 'mesh' in n:
            n['mesh'] = mesh_map[n['mesh']]
    j['meshes'] = [j['meshes'][i] for i in meshes_b]
    for m in j['meshes']:
        for pr in m['primitives']:
            pr.pop('targets', None)

    mats_b = sorted({p['material'] for m in j['meshes'] for p in m['primitives'] if 'material' in p})
    mat_map = {alt: neu for neu, alt in enumerate(mats_b)}
    for m in j['meshes']:
        for pr in m['primitives']:
            if 'material' in pr:
                pr['material'] = mat_map[pr['material']]
    j['materials'] = [j['materials'][i] for i in mats_b]

    def tex_refs(obj, out):
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k.endswith('Texture') and isinstance(v, dict) and 'index' in v:
                    out.append(v)
                tex_refs(v, out)
        elif isinstance(obj, list):
            for v in obj:
                tex_refs(v, out)
    refs = []
    for m in j['materials']:
        tex_refs(m, refs)
    tex_b = sorted({r['index'] for r in refs})
    tex_map = {alt: neu for neu, alt in enumerate(tex_b)}
    for r in refs:
        r['index'] = tex_map[r['index']]
    j['textures'] = [j['textures'][i] for i in tex_b]
    img_b = sorted({t['source'] for t in j['textures'] if 'source' in t})
    img_map = {alt: neu for neu, alt in enumerate(img_b)}
    for t in j['textures']:
        if 'source' in t:
            t['source'] = img_map[t['source']]
    bilder = [j['images'][i] for i in img_b]

    # 3. Accessoren neu nummerieren
    benutzt = []

    def merk(ai):
        if ai is not None and ai not in benutzt:
            benutzt.append(ai)
    for m in j['meshes']:
        for pr in m['primitives']:
            for ai in pr['attributes'].values():
                merk(ai)
            merk(pr.get('indices'))
    amap = {alt: neu for neu, alt in enumerate(benutzt)}
    for m in j['meshes']:
        for pr in m['primitives']:
            pr['attributes'] = {k: amap[v] for k, v in pr['attributes'].items()}
            if 'indices' in pr:
                pr['indices'] = amap[pr['indices']]
    neue_acc = [dict(acc[i]) for i in benutzt]

    # 4. Puffer neu packen
    puffer = bytearray()
    views = []

    def view_neu(daten, extra):
        while len(puffer) % 4:
            puffer.append(0)
        views.append({'buffer': 0, 'byteOffset': len(puffer), 'byteLength': len(daten), **extra})
        puffer.extend(daten)
        return len(views) - 1
    # Jeder Accessor bekommt seine eigenen, dicht gepackten Bytes. Im Baukasten liegen alle Netze
    # in einem einzigen grossen bufferView (verschraenkt, mit byteStride): wer den ganzen View
    # kopiert, schleppt in jeder Teil-Datei die Geometrie des ganzen Baukastens mit (1,8 MB je
    # Visier statt 20 kB).
    KOMP = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
    ANZ = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT2': 4, 'MAT3': 9, 'MAT4': 16}
    for a in neue_acc:
        v = bv[a['bufferView']]
        gross = KOMP[a['componentType']] * ANZ[a['type']]
        schritt = v.get('byteStride') or gross
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        roh = bins[v['buffer']]
        daten = b''.join(roh[o + i * schritt:o + i * schritt + gross] for i in range(a['count']))
        extra = {k: v[k] for k in ('target',) if k in v}
        a['bufferView'] = view_neu(daten, extra)
        a.pop('byteOffset', None)
    vorher = nachher = 0
    for i, im in enumerate(bilder):
        if 'uri' in im:
            roh = open(os.path.join(ordner, im['uri']), 'rb').read()
        else:
            v = bv[im['bufferView']]
            o = v.get('byteOffset', 0)
            roh = bins[v['buffer']][o:o + v['byteLength']]
        vorher += len(roh)
        img = Image.open(io.BytesIO(roh))
        img.load()
        if max(img.size) > tex:
            f = tex / max(img.size)
            img = img.resize((max(1, round(img.width * f)), max(1, round(img.height * f))), Image.LANCZOS)
        if img.mode == 'RGBA' and img.getchannel('A').getextrema() == (255, 255):
            img = img.convert('RGB')
        if img.mode not in ('RGB', 'RGBA'):
            img = img.convert('RGBA' if 'A' in img.mode else 'RGB')
        name = (im.get('name') or im.get('uri') or '').lower()
        out = io.BytesIO()
        img.save(out, 'WEBP', quality=92 if 'normal' in name else 86, method=6)
        daten = out.getvalue()
        nachher += len(daten)
        neu = {'bufferView': view_neu(daten, {}), 'mimeType': 'image/webp'}
        if im.get('name'):
            neu['name'] = im['name']
        bilder[i] = neu
    j['images'] = bilder
    for t in j['textures']:
        if 'source' in t:
            t.setdefault('extensions', {})['EXT_texture_webp'] = {'source': t.pop('source')}
    if bilder:
        for k in ('extensionsUsed', 'extensionsRequired'):
            j[k] = sorted(set(j.get(k, [])) | {'EXT_texture_webp'})
    else:
        for k in ('extensionsUsed', 'extensionsRequired'):
            j.pop(k, None)
    j['accessors'] = neue_acc
    j['bufferViews'] = views
    while len(puffer) % 4:
        puffer.append(0)
    j['buffers'] = [{'byteLength': len(puffer)}]

    js = json.dumps(j, separators=(',', ':')).encode('utf-8')
    while len(js) % 4:
        js += b' '
    gesamt = 12 + 8 + len(js) + 8 + len(puffer)
    os.makedirs(os.path.dirname(os.path.abspath(aus)), exist_ok=True)
    tmp = aus + '.neu'
    with open(tmp, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, gesamt))
        f.write(struct.pack('<II', len(js), 0x4E4F534A))
        f.write(js)
        f.write(struct.pack('<II', len(puffer), 0x004E4942))
        f.write(puffer)
    os.replace(tmp, aus)
    print(f'{os.path.basename(aus)}: {gesamt / 1e6:.2f} MB  (Bilder {vorher / 1e6:.1f} -> {nachher / 1e6:.1f} MB, '
          f'Netze {len(j["meshes"])}, Bilder {len(bilder)})')


if __name__ == '__main__':
    main()
