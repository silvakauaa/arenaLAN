# Converte um avatar VRM 0.x (100Avatars, CC0) para o formato que public/js/anime.js espera.
# Uso: python ferramentas/converte-vrm.py entrada.vrm public/assets/modelos/anime_<id>.glb
# Tira morphs e extensões, reduz as texturas para WebP e dá aos ossos os nomes do VRoid (J_Bip_*).
import io, json, struct, sys
from PIL import Image
ent, sai = sys.argv[1:3]; TAM = 1024
b = open(ent, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]
j = json.loads(b[20:20 + n]); bin_ = b[28 + n:]
v = j['extensions']['VRM']; assert v['meta']['licenseName'] == 'CC0', v['meta']['licenseName']
C = {'hips': 'Hips', 'spine': 'Spine', 'chest': 'Chest', 'upperChest': 'UpperChest', 'neck': 'Neck', 'head': 'Head'}
P = {'Shoulder': 'Shoulder', 'UpperArm': 'UpperArm', 'LowerArm': 'LowerArm', 'Hand': 'Hand', 'UpperLeg': 'UpperLeg', 'LowerLeg': 'LowerLeg', 'Foot': 'Foot', 'Toes': 'ToeBase'}
for d in ('Thumb', 'Index', 'Middle', 'Ring', 'Little'):
    for i, s in enumerate(('Proximal', 'Intermediate', 'Distal')): P[d + s] = d + str(i + 1)
for k, x in enumerate(j['nodes']): x['name'] = 'n%d_%s' % (k, x.get('name', ''))
osso = {}
for h in v['humanoid']['humanBones']:
    q = h['bone']
    if q in C: nome = 'J_Bip_C_' + C[q]
    else:
        lado = 'L' if q.startswith('left') else 'R'; r = q[4:] if lado == 'L' else q[5:]
        if r not in P: continue
        nome = 'J_Bip_%s_%s' % (lado, P[r])
    j['nodes'][h['node']]['name'] = nome; osso[nome] = h['node']
pai = {c: i for i, x in enumerate(j['nodes']) for c in x.get('children', [])}
nomeDe = {i: x['name'] for i, x in enumerate(j['nodes'])}
for a, p in (('Spine', 'Hips'), ('Chest', 'Spine'), ('UpperChest', 'Chest'), ('Neck', 'UpperChest'), ('Head', 'Neck')):
    if nomeDe.get(pai.get(osso['J_Bip_C_' + a])) != 'J_Bip_C_' + p: print('  aviso: pai de', a, 'e', nomeDe.get(pai.get(osso['J_Bip_C_' + a])))
out = bytearray(); views = []
def poe(dados, **k):
    while len(out) % 4: out.append(0)
    views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(dados), **k}); out.extend(dados); return len(views) - 1
def vista(i):
    x = j['bufferViews'][i]; o = x.get('byteOffset', 0); return bin_[o:o + x['byteLength']], x.get('byteStride')
BT = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
acc, mapa = [], {}
def acessor(i, alvo=None):
    if i in mapa: return mapa[i]
    a = dict(j['accessors'][i]); assert 'sparse' not in a
    d, passo = vista(a['bufferView']); tam = BT[a['componentType']] * NC[a['type']]; o = a.pop('byteOffset', 0); passo = passo or tam
    dados = b''.join(d[o + k * passo:o + k * passo + tam] for k in range(a['count']))
    a['bufferView'] = poe(dados, **({'target': alvo} if alvo else {})); acc.append(a); mapa[i] = len(acc) - 1; return mapa[i]
malhas = []
for m in j['meshes']:
    ps = []
    for p in m['primitives']:
        at = {k: acessor(x, 34962) for k, x in p['attributes'].items() if k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')}
        ps.append({'attributes': at, 'indices': acessor(p['indices'], 34963), 'material': p['material']})
    malhas.append({'name': m.get('name', 'corpo'), 'primitives': ps})
skins = [{**s, 'inverseBindMatrices': acessor(s['inverseBindMatrices'])} for s in j['skins']]
imgs, texs, jaT, mats = [], [], {}, []
def textura(i):
    if i in jaT: return jaT[i]
    im = j['images'][j['textures'][i]['source']]; d, _ = vista(im['bufferView']); x = Image.open(io.BytesIO(d)); x = x.convert('RGBA' if 'A' in x.getbands() else 'RGB')
    if x.mode == 'RGBA' and x.getchannel('A').getextrema()[0] > 250: x = x.convert('RGB')
    if max(x.size) > TAM: x = x.resize([max(1, s * TAM // max(x.size)) for s in x.size], Image.LANCZOS)
    f = io.BytesIO(); x.save(f, 'WEBP', quality=86, method=6)
    imgs.append({'mimeType': 'image/webp', 'bufferView': poe(f.getvalue())}); texs.append({'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': len(imgs) - 1}}}); jaT[i] = len(texs) - 1; return jaT[i]
for k, m in enumerate(j['materials']):
    mp = v['materialProperties'][k]; t = mp.get('textureProperties', {}); pb = m.get('pbrMetallicRoughness', {})
    base = t.get('_MainTex', pb.get('baseColorTexture', {}).get('index')); n_ = {'name': m['name'], 'pbrMetallicRoughness': {'baseColorFactor': pb.get('baseColorFactor', [1, 1, 1, 1]), 'metallicFactor': 0, 'roughnessFactor': 1}, 'doubleSided': m.get('doubleSided', False), 'alphaMode': m.get('alphaMode', 'OPAQUE')}
    if base is not None: n_['pbrMetallicRoughness']['baseColorTexture'] = {'index': textura(base)}
    if n_['alphaMode'] == 'MASK': n_['alphaCutoff'] = m.get('alphaCutoff', 0.5)
    e = mp.get('vectorProperties', {}).get('_EmissionColor', [0, 0, 0, 1])[:3]
    if '_EmissionMap' in t and max(e) > 0.01: n_['emissiveTexture'] = {'index': textura(t['_EmissionMap'])}; n_['emissiveFactor'] = [min(1, c) for c in e]
    mats.append(n_)
for x in j['nodes']: x.pop('extras', None); x.pop('extensions', None)
novo = {'asset': {'version': '2.0', 'generator': 'converte-vrm.py', 'copyright': 'CC0 - Polygonal Mind, 100Avatars'}, 'scene': j.get('scene', 0), 'scenes': j['scenes'], 'nodes': j['nodes'], 'meshes': malhas, 'skins': skins,
        'materials': mats, 'textures': texs, 'images': imgs, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'accessors': acc, 'bufferViews': views, 'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp']}
while len(out) % 4: out.append(0)
novo['buffers'] = [{'byteLength': len(out)}]; js = json.dumps(novo, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(sai, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(out)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
print(sai.split('/')[-1], round((28 + len(js) + len(out)) / 1e6, 2), 'MB', [(m['name'], m['alphaMode'], 'emissiveTexture' in m) for m in mats])
