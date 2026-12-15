"""Waffen fuer die Waffenkammer 2: Sketchfab-Pakete (scene.gltf + scene.bin + textures/) zu schlanken GLB.

Was passiert:
- Hilfsteile weg: Posen-Huelle (shape_pose) und Fadenkreuz-Flaeche (crosshair) haben im Spiel nichts zu suchen.
- Alte Materialart KHR_materials_pbrSpecularGlossiness (M4-Paket) wird zu Metall/Rauheit umgeschrieben;
  three.js kann die alte Art nicht mehr und zeigt sonst alles grau.
- Nur noch benutzte Netze, Materialien, Texturen und Bilder bleiben drin.
- Texturen: verkleinert (Arme --arme, Waffe --tex, Metall/Rauheit --mr Pixel) und als WebP (EXT_texture_webp).
- Animationen: Spuren ohne Bewegung (Position/Skalierung bleiben gleich) fallen weg, die Bewegung bleibt gleich.

Aufruf: python tools/waffen2_bauen.py ORDNER AUS.glb [--tex 2048] [--arme 1024] [--mr 1024]
ORDNER ist ein entpacktes Paket (weapon/entpackt/<name>).
"""
import io, json, os, struct, sys
from PIL import Image

HILFSTEIL = ('shape_pose', 'crosshair')
ARM_WORTE = ('arm', 'hand', 'glove', 'sleeve', 'knuckle', 'shirt', 'soldier_gear', 'tp5003')


def main():
    args = sys.argv[1:]
    ordner, aus = args[0], args[1]
    def opt(name, std):
        return int(args[args.index(name) + 1]) if name in args else std
    tex, arme, mr = opt('--tex', 2048), opt('--arme', 1024), opt('--mr', 1024)

    j = json.load(open(os.path.join(ordner, 'scene.gltf'), encoding='utf-8'))
    bins = [open(os.path.join(ordner, b['uri']), 'rb').read() for b in j['buffers']]
    bv, acc, nodes = j['bufferViews'], j['accessors'], j['nodes']

    # 1. Hilfsteile ausblenden: Netz vom Knoten nehmen
    for n in nodes:
        if 'mesh' in n and any(h in (n.get('name') or '').lower() for h in HILFSTEIL):
            del n['mesh']
            n.pop('skin', None)

    # 2. Alte Materialart umschreiben
    for m in j.get('materials', []):
        sg = (m.get('extensions') or {}).pop('KHR_materials_pbrSpecularGlossiness', None)
        if sg is None:
            continue
        pbr = m.setdefault('pbrMetallicRoughness', {})
        if 'diffuseTexture' in sg:
            pbr['baseColorTexture'] = sg['diffuseTexture']
        if 'diffuseFactor' in sg:
            pbr['baseColorFactor'] = sg['diffuseFactor']
        pbr['metallicFactor'] = 0.0
        pbr['roughnessFactor'] = round(max(0.35, 1.0 - float(sg.get('glossinessFactor', 0.4)) * 0.6), 3)
        if not m['extensions']:
            del m['extensions']
    for k in ('extensionsUsed', 'extensionsRequired'):
        if k in j:
            j[k] = [e for e in j[k] if e != 'KHR_materials_pbrSpecularGlossiness']
            if not j[k]:
                del j[k]

    # 3. Was wird noch benutzt?
    meshes_b = sorted({n['mesh'] for n in nodes if 'mesh' in n})
    mesh_map = {alt: neu for neu, alt in enumerate(meshes_b)}
    for n in nodes:
        if 'mesh' in n:
            n['mesh'] = mesh_map[n['mesh']]
    j['meshes'] = [j['meshes'][i] for i in meshes_b]

    mats_b = sorted({p['material'] for m in j['meshes'] for p in m['primitives'] if 'material' in p})
    mat_map = {alt: neu for neu, alt in enumerate(mats_b)}
    for m in j['meshes']:
        for p in m['primitives']:
            if 'material' in p:
                p['material'] = mat_map[p['material']]
    j['materials'] = [j['materials'][i] for i in mats_b]

    # Texturverweise in Materialien finden (auch in Erweiterungen)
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
    tex_art = {}   # Texturindex -> 'arm' | 'mr' | 'waffe'
    for m in j['materials']:
        r = []
        tex_refs(m, r)
        ist_arm = any(w in (m.get('name') or '').lower() for w in ARM_WORTE)
        mr_ref = (m.get('pbrMetallicRoughness') or {}).get('metallicRoughnessTexture')
        for ref in r:
            art = 'arm' if ist_arm else ('mr' if ref is mr_ref else 'waffe')
            alt = tex_art.get(ref['index'])
            # eine Textur, die Arm und Waffe teilen, bekommt die groessere Aufloesung
            tex_art[ref['index']] = 'waffe' if alt and alt != art else art
        refs += r
    tex_b = sorted({r['index'] for r in refs})
    tex_map = {alt: neu for neu, alt in enumerate(tex_b)}
    for r in refs:
        r['index'] = tex_map[r['index']]
    texturen = [j['textures'][i] for i in tex_b]
    tex_art = {tex_map[k]: v for k, v in tex_art.items()}
    img_b = sorted({t['source'] for t in texturen if 'source' in t})
    img_map = {alt: neu for neu, alt in enumerate(img_b)}
    img_art = {}
    for i, t in enumerate(texturen):
        if 'source' in t:
            t['source'] = img_map[t['source']]
            a = tex_art.get(i, 'waffe')
            b = img_art.get(t['source'])
            img_art[t['source']] = 'waffe' if b and b != a else a
    j['textures'] = texturen
    bilder = [j['images'][i] for i in img_b]

    # 4. Animationen ausduennen (Spuren ohne Bewegung)
    def werte(ai):
        a = acc[ai]; v = bv[a['bufferView']]
        n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        f = struct.unpack_from('<' + 'f' * (a['count'] * n), bins[v['buffer']], off)
        return [f[k * n:(k + 1) * n] for k in range(a['count'])]
    kan_vorher = sum(len(a['channels']) for a in j.get('animations', []))
    anims = []
    for a in j.get('animations', []):
        kan, samp, neu_idx = [], [], {}
        for c in a['channels']:
            path = c['target']['path']
            if path in ('translation', 'scale') and 'node' in c['target']:
                rest = nodes[c['target']['node']].get(path, [0, 0, 0] if path == 'translation' else [1, 1, 1])
                vals = werte(a['samplers'][c['sampler']]['output'])
                if max(max(abs(v[k] - rest[k]) for k in range(3)) for v in vals) < 1e-5:
                    continue
            si = c['sampler']
            if si not in neu_idx:
                neu_idx[si] = len(samp); samp.append(dict(a['samplers'][si]))
            kan.append({**c, 'sampler': neu_idx[si]})
        anims.append({**a, 'channels': kan, 'samplers': samp})
    j['animations'] = anims
    kan_nachher = sum(len(a['channels']) for a in anims)

    # 5. Benutzte Accessoren neu nummerieren
    benutzt = []
    def merk(ai):
        if ai is not None and ai not in benutzt:
            benutzt.append(ai)
    for m in j['meshes']:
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
    for m in j['meshes']:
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
    for a in neue_acc:
        if 'sparse' in a:
            raise SystemExit('sparse-Accessoren werden nicht unterstuetzt')

    # 6. Puffer neu packen: Accessor-Views und Bilder, je 4 Byte ausgerichtet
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
            vmap[alt] = view_neu(bins[v['buffer']][o:o + v['byteLength']], extra)
        a['bufferView'] = vmap[alt]
    bild_vorher = bild_nachher = 0
    for i, im in enumerate(bilder):
        if 'uri' in im:
            roh = open(os.path.join(ordner, im['uri']), 'rb').read()
        else:
            v = bv[im['bufferView']]; o = v.get('byteOffset', 0)
            roh = bins[v['buffer']][o:o + v['byteLength']]
        bild_vorher += len(roh)
        img = Image.open(io.BytesIO(roh)); img.load()
        grenze = {'arm': arme, 'mr': mr}.get(img_art.get(i), tex)
        if max(img.size) > grenze:
            f = grenze / max(img.size)
            img = img.resize((max(1, round(img.width * f)), max(1, round(img.height * f))), Image.LANCZOS)
        if img.mode == 'RGBA' and img.getchannel('A').getextrema() == (255, 255):
            img = img.convert('RGB')
        if img.mode not in ('RGB', 'RGBA'):
            img = img.convert('RGBA' if 'A' in img.mode else 'RGB')
        name = (im.get('name') or im.get('uri') or '').lower()
        q = 92 if 'normal' in name else 86
        out = io.BytesIO(); img.save(out, 'WEBP', quality=q, method=6)
        daten = out.getvalue(); bild_nachher += len(daten)
        neu = {'bufferView': view_neu(daten, {}), 'mimeType': 'image/webp'}
        if im.get('name'): neu['name'] = im['name']
        bilder[i] = neu
    j['images'] = bilder
    for t in j['textures']:
        if 'source' in t:
            t.setdefault('extensions', {})['EXT_texture_webp'] = {'source': t.pop('source')}
    if bilder:
        for k in ('extensionsUsed', 'extensionsRequired'):
            j[k] = sorted(set(j.get(k, [])) | {'EXT_texture_webp'})
    j['accessors'] = neue_acc
    j['bufferViews'] = views
    while len(puffer) % 4: puffer.append(0)
    j['buffers'] = [{'byteLength': len(puffer)}]

    js = json.dumps(j, separators=(',', ':')).encode('utf-8')
    while len(js) % 4: js += b' '
    gesamt = 12 + 8 + len(js) + 8 + len(puffer)
    os.makedirs(os.path.dirname(os.path.abspath(aus)), exist_ok=True)
    tmp = aus + '.neu'
    with open(tmp, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, gesamt))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(puffer), 0x004E4942)); f.write(puffer)
    os.replace(tmp, aus)
    print(f'{os.path.basename(aus)}: {gesamt / 1e6:.1f} MB  (Bilder {bild_vorher / 1e6:.1f} -> {bild_nachher / 1e6:.1f} MB, '
          f'Spuren {kan_vorher} -> {kan_nachher}, Netze {len(j["meshes"])}, Bilder {len(bilder)})')


if __name__ == '__main__':
    main()
