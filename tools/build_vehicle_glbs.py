import json, math, struct
from pathlib import Path
import numpy as np

def _pack(buf, data, tgt, ct, at, mm=False):
    buf.extend(b"\x00" * ((4 - len(buf) % 4) % 4))
    off = len(buf); raw = data.tobytes(); buf.extend(raw)
    acc = {"componentType": ct, "count": int(data.shape[0]), "type": at}
    if mm:
        acc["min"] = [float(x) for x in np.min(data, axis=0)]
        acc["max"] = [float(x) for x in np.max(data, axis=0)]
    return off, len(raw), acc

class Glb:
    def __init__(self):
        self.buf = bytearray()
        self.bvs, self.accs, self.mats, self.meshes, self.nodes = [], [], [], [], []
    def mat(self, name, rgba, m=0.8, r=0.25, em=None, am=None, ds=True):
        d = {"name": name, "pbrMetallicRoughness": {"baseColorFactor": [float(c) for c in rgba], "metallicFactor": float(m), "roughnessFactor": float(r)}}
        if em: d["emissiveFactor"] = [float(c) for c in em]
        if am: d["alphaMode"] = am
        if ds: d["doubleSided"] = True
        self.mats.append(d); return len(self.mats) - 1
    def mesh(self, name, pos, nrm, idx, mi, tr=(0,0,0)):
        pos = np.asarray(pos, np.float32); nrm = np.asarray(nrm, np.float32); idx = np.asarray(idx, np.uint32).reshape(-1)
        if len(pos) == 0 or len(idx) == 0: return None
        l = np.linalg.norm(nrm, axis=1, keepdims=True)
        nrm = np.where(l > 1e-6, nrm / np.maximum(l, 1e-6), np.array([0,1,0], np.float32))
        ids = []
        for arr, tgt, ct, at, mm in [(pos,34962,5126,"VEC3",True),(nrm,34962,5126,"VEC3",False),(idx,34963,5125,"SCALAR",False)]:
            off, ln, acc = _pack(self.buf, arr, tgt, ct, at, mm)
            acc["bufferView"] = len(self.bvs); self.bvs.append({"buffer":0,"byteOffset":off,"byteLength":ln,"target":tgt})
            ids.append(len(self.accs)); self.accs.append(acc)
        self.meshes.append({"name":name,"primitives":[{"attributes":{"POSITION":ids[0],"NORMAL":ids[1]},"indices":ids[2],"material":mi,"mode":4}]})
        nd = {"name":name,"mesh":len(self.meshes)-1}
        if any(abs(v)>1e-6 for v in tr): nd["translation"] = [float(v) for v in tr]
        self.nodes.append(nd); return len(self.nodes)-1
    def grp(self, name, ch, tr=(0,0,0)):
        nd = {"name":name,"children":[c for c in ch if c is not None]}
        if any(abs(v)>1e-6 for v in tr): nd["translation"] = [float(v) for v in tr]
        self.nodes.append(nd); return len(self.nodes)-1
    def save(self, out_path, roots):
        self.buf.extend(b"\x00" * ((4 - len(self.buf) % 4) % 4))
        gltf = {"asset":{"version":"2.0","generator":"VelocityX build_vehicle_glbs.py v2 (MIT)"},"scene":0,"scenes":[{"nodes":roots}],"nodes":self.nodes,"meshes":self.meshes,"materials":self.mats,"accessors":self.accs,"bufferViews":self.bvs,"buffers":[{"byteLength":len(self.buf)}]}
        jb = json.dumps(gltf, separators=(",",":")).encode("utf-8")
        jb += b" " * ((4 - len(jb) % 4) % 4)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        with open(out_path, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, 12+8+len(jb)+8+len(self.buf)))
            f.write(struct.pack("<II", len(jb), 0x4E4F534A)); f.write(jb)
            f.write(struct.pack("<II", len(self.buf), 0x004E4942)); f.write(self.buf)

def smooth_out(v, i, center=None):
    v = np.asarray(v, np.float32); i = np.asarray(i, np.uint32)
    t = i.reshape(-1, 3)
    if center is None: center = np.mean(v, axis=0)
    # Enforce outward winding per triangle using centroid dot normal
    v0, v1, v2 = v[t[:,0]], v[t[:,1]], v[t[:,2]]
    fn = np.cross(v1 - v0, v2 - v0)
    mid = (v0 + v1 + v2) / 3.0 - center
    flip = np.sum(fn * mid, axis=1) < 0
    t[flip] = t[flip][:, [0, 2, 1]]
    fn = np.cross(v[t[:,1]] - v[t[:,0]], v[t[:,2]] - v[t[:,0]])
    n = np.zeros_like(v, np.float32)
    for k in range(3): np.add.at(n, t[:,k], fn)
    l = np.linalg.norm(n, axis=1, keepdims=True)
    return v, np.where(l > 1e-6, n / np.maximum(l, 1e-6), np.array([0,1,0], np.float32)), t.reshape(-1)

def box(cx,cy,cz,sx,sy,sz):
    hx,hy,hz = sx*0.5,sy*0.5,sz*0.5
    faces = [([(-hx,-hy,hz),(hx,-hy,hz),(hx,hy,hz),(-hx,hy,hz)],[0,0,1]),([(hx,-hy,-hz),(-hx,-hy,-hz),(-hx,hy,-hz),(hx,hy,-hz)],[0,0,-1]),
             ([(hx,-hy,hz),(hx,-hy,-hz),(hx,hy,-hz),(hx,hy,hz)],[1,0,0]),([(-hx,-hy,-hz),(-hx,-hy,hz),(-hx,hy,hz),(-hx,hy,-hz)],[-1,0,0]),
             ([(-hx,hy,hz),(hx,hy,hz),(hx,hy,-hz),(-hx,hy,-hz)],[0,1,0]),([(-hx,-hy,-hz),(hx,-hy,-hz),(hx,-hy,hz),(-hx,-hy,hz)],[0,-1,0])]
    v,n,ix = [],[],[]
    for fv,fn in faces:
        b = len(v)
        for vx,vy,vz in fv: v.append([cx+vx,cy+vy,cz+vz]); n.append(fn)
        ix.extend([b,b+1,b+2,b,b+2,b+3])
    return np.array(v,np.float32), np.array(n,np.float32), np.array(ix,np.uint32)

def cyl(cx,cy,cz,r,w,segs=20,ax="x"):
    v,ix = [],[]; hw = w*0.5
    for s in (-hw,hw):
        for k in range(segs):
            a = k/segs*math.pi*2; c,sn = math.cos(a)*r, math.sin(a)*r
            v.append([cx+s,cy+sn,cz+c] if ax=="x" else [cx+c,cy+sn,cz+s] if ax=="z" else [cx+c,cy+s,cz+sn])
    for k in range(segs):
        nk=(k+1)%segs; ix.extend([k,nk,segs+nk,k,segs+nk,segs+k])
    c0=len(v); v.append([cx-hw if ax=="x" else cx, cy-hw if ax=="y" else cy, cz-hw if ax=="z" else cz])
    c1=len(v); v.append([cx+hw if ax=="x" else cx, cy+hw if ax=="y" else cy, cz+hw if ax=="z" else cz])
    for k in range(segs):
        nk=(k+1)%segs; ix.extend([c0,nk,k,c1,segs+k,segs+nk])
    return smooth_out(v, ix, np.array([cx,cy,cz], np.float32))

def merge(gs):
    vs,ns,ix = [],[],[]
    o=0
    for v,n,i in gs: vs.append(v); ns.append(n); ix.append(i+o); o+=len(v)
    return np.concatenate(vs), np.concatenate(ns), np.concatenate(ix)

def hx(h,a=1.0):
    h=h.lstrip("#"); return [int(h[0:2],16)/255, int(h[2:4],16)/255, int(h[4:6],16)/255, a]

def build_body_parts(sp, hi=True):
    """Returns (body_geom, glass_geom, accent_geom, profile_fn) — ALL flush with zero floating boxes!"""
    L,W,H,st,wr = sp["length"], sp["width"], sp["height"], sp["style"], sp["wheel_r"]
    wbf, wbr, gnd = L*sp["fa"], L*sp["ra"], sp["cl"]
    nz, nt = (34, 22) if hi else (18, 12)
    hl, hw = L*0.5, W*0.5

    def prof(s):
        if st == "wedge":
            ws = 1 - 0.13*(s**4)
            if s > 0.56: t=(s-0.56)/0.44; top=gnd+0.50*H*(1-0.46*t**1.6); cab=0
            elif s > -0.34: t=(s+0.34)/0.9; top=gnd+H*(0.72+0.28*math.sin(t*math.pi)); cab=math.sin(t*math.pi)
            else: t=(-0.34-s)/0.66; top=gnd+H*(0.68-0.15*t); cab=0
            belt = gnd + H*(0.49 - 0.12*max(0,s))
        elif st == "hatch":
            ws = 0.98 - 0.08*(s**4)
            if s > 0.56: t=(s-0.56)/0.44; top=gnd+H*(0.58-0.22*t**1.5); cab=0
            elif s > -0.78: top=gnd+H*(0.98 if s<0.2 else 0.98-(s-0.2)*0.48); cab=1.0 if -0.60<s<0.36 else 0
            else: t=(-0.78-s)/0.22; top=gnd+H*(0.92-0.24*t); cab=0
            belt = gnd + H*0.56
        elif st == "longhood":
            ws = 1 - 0.11*(s**4) + (0.04 if abs(s+0.55)<0.3 else 0)
            if s > 0.24: t=(s-0.24)/0.76; top=gnd+H*(0.59-0.24*t**1.65); cab=0
            elif s > -0.62: t=(s+0.62)/0.86; top=gnd+H*(0.72+0.28*math.sin(t*math.pi)); cab=math.sin(t*math.pi)
            else: t=(-0.62-s)/0.38; top=gnd+H*(0.62-0.12*t); cab=0
            belt = gnd + H*(0.53 - 0.08*max(0,s))
        elif st == "classic":
            ws = 1.02 if s<0 else 0.92 - 0.1*s**2
            if s > 0.34: t=(s-0.34)/0.66; top=gnd+H*(0.51-0.24*t**1.4); cab=0
            elif s > -0.5: t=(s+0.5)/0.84; top=gnd+H*(0.68+0.31*math.sin(t*math.pi)); cab=math.sin(t*math.pi)
            else: top=gnd+H*0.58; cab=0
            belt = gnd + H*0.48
        else:
            ws = 1 - 0.10*(s**4) + (0.05 if abs(s-0.55)<0.22 or abs(s+0.55)<0.22 else 0)
            if s > 0.42: t=(s-0.42)/0.58; top=gnd+H*(0.60-0.24*t**1.5); cab=0
            elif s > -0.58:
                t=(s+0.58)/1.0; rq = 0.65 if st=="boxcoupe" else 1.0
                top=gnd+H*(0.66+0.34*(math.sin(t*math.pi)**rq)); cab=math.sin(t*math.pi)
            else: t=(-0.58-s)/0.42; top=gnd+H*(0.66-0.14*t); cab=0
            belt = gnd + H*(0.54 - 0.07*max(0,s))
        return top, belt, ws, cab

    verts = []
    meta = [] # (s, a) per vertex for material classification
    for iz in range(nz+1):
        s = -1 + 2*(iz/nz); z = s*hl
        yt, yb, ws, cab = prof(s)
        ac = 0.0
        for ax in (wbf, wbr):
            dz = abs(z - ax)
            if dz < wr*1.12: ac = max(ac, math.sqrt(max(0, (wr*1.12)**2 - dz**2)))
        for it in range(nt):
            side = -1 + 2*(it/(nt-1)); a = abs(side)
            if a < 0.50:
                tr = a/0.50
                x = side*hw*ws*(0.72 if cab>0.3 else 0.88)
                y = yt - (yt-yb)*(tr**2.0)*(0.86 if cab<0.2 else 0.16)
                if cab>0.25 and a>0.30: y = yt - (yt-yb)*((a-0.30)/0.2)*0.88
            else:
                tf = (a-0.50)/0.50; fl = 1.0 + (0.04 if ac>0.04 else 0)
                x = math.copysign(hw*ws*(0.88+0.12*math.sin(tf*math.pi*0.72))*fl, side)
                y = yb - (yb-(gnd+ac*0.78))*(tf**0.88)
            verts.append([x,y,z]); meta.append((s, side, a, cab))

    body_ix, glass_ix, acc_ix = [], [], []
    liv = sp["l"]
    for iz in range(nz):
        for it in range(nt-1):
            a=iz*nt+it; b=a+1; c=a+nt; d=c+1
            s_m = (meta[a][0]+meta[c][0])*0.5
            side_m = (meta[a][1]+meta[b][1])*0.5
            abs_m = abs(side_m)
            cab_m = (meta[a][3]+meta[c][3])*0.5
            is_glass = (cab_m > 0.34 and 0.30 <= abs_m <= 0.56 and -0.45 <= s_m <= 0.36) or (cab_m > 0.32 and abs_m < 0.32 and ((0.18 <= s_m <= 0.40) or (-0.52 <= s_m <= -0.26)))
            is_accent = False
            if not is_glass:
                if liv == "twinstripe" and 0.05 <= abs_m <= 0.20 and -0.92 <= s_m <= 0.92: is_accent = True
                elif liv == "diagonal" and ((-0.35 <= s_m <= 0.35 and 0.52 <= abs_m <= 0.88 and (s_m*0.6 + 0.1 > 0.0)) or (0.35 <= s_m <= 0.85 and abs_m <= 0.32)): is_accent = True
                elif liv in ("intake","sideblade") and -0.42 <= s_m <= 0.08 and 0.56 <= abs_m <= 0.84: is_accent = True
                elif liv == "skirt" and -0.42 <= s_m <= 0.42 and abs_m >= 0.82: is_accent = True
                elif liv == "strakes" and -0.38 <= s_m <= 0.18 and 0.58 <= abs_m <= 0.82 and (iz % 2 == 0): is_accent = True
                elif liv == "rally" and -0.5 <= s_m <= 0.55 and 0.54 <= abs_m <= 0.86: is_accent = True
                elif liv == "hood" and 0.25 <= s_m <= 0.82 and abs_m <= 0.26: is_accent = True
                elif liv == "sweep" and -0.4 <= s_m <= 0.35 and 0.58 <= abs_m <= 0.86: is_accent = True
            target = glass_ix if is_glass else (acc_ix if is_accent else body_ix)
            target.extend([a,c,b,b,c,d])

    # End caps belong to Body
    for iz, flip in ((0, True), (nz, False)):
        base = iz*nt; ci = len(verts); verts.append([0, gnd+H*0.28, (-1+2*iz/nz)*hl])
        for it in range(nt-1):
            body_ix.extend([ci, base+it+1, base+it] if flip else [ci, base+it, base+it+1])

    ctr = np.array([0, gnd + H*0.42, 0], np.float32)
    def slice_geom(ix_list):
        if not ix_list: return np.zeros((0,3),np.float32), np.zeros((0,3),np.float32), np.zeros((0,),np.uint32)
        arr = np.array(ix_list, np.uint32)
        used, inv = np.unique(arr, return_inverse=True)
        sub_v = np.array(verts, np.float32)[used]
        return smooth_out(sub_v, inv.astype(np.uint32), ctr)

    return slice_geom(body_ix), slice_geom(glass_ix), slice_geom(acc_ix), prof

DEFS = [
    {"id":"vanguard-gtr","style":"boxcoupe","length":4.49,"width":1.92,"height":1.32,"wheel_r":0.34,"cl":0.14,"fa":0.30,"ra":-0.30,"p":"#dce3ec","a":"#0e4fd8","r":"#d4dce6","c":"#ef4444","w":"gt","t":"dual","e":"quad","l":"diagonal"},
    {"id":"raijin-r34","style":"boxcoupe","length":4.60,"width":1.90,"height":1.34,"wheel_r":0.34,"cl":0.15,"fa":0.29,"ra":-0.29,"p":"#0d55e8","a":"#0f172a","r":"#d8dee9","c":"#f59e0b","w":"gt","t":"quadround","e":"dual","l":"skirt"},
    {"id":"kitsune-z35","style":"coupe","length":4.32,"width":1.88,"height":1.29,"wheel_r":0.33,"cl":0.14,"fa":0.30,"ra":-0.30,"p":"#d95b16","a":"#cbd5e1","r":"#cbd5e1","c":"#f97316","w":"gt","t":"bar","e":"dual","l":"sweep"},
    {"id":"aether-lm","style":"wedge","length":4.44,"width":1.96,"height":1.22,"wheel_r":0.35,"cl":0.13,"fa":0.29,"ra":-0.29,"p":"#c4cbd4","a":"#1e2430","r":"#94a3b8","c":"#e11d48","w":"lip","t":"blade","e":"dual","l":"sideblade"},
    {"id":"tempest-zr","style":"longhood","length":4.48,"width":1.96,"height":1.23,"wheel_r":0.35,"cl":0.13,"fa":0.31,"ra":-0.30,"p":"#0c6ca8","a":"#141820","r":"#bfc8d4","c":"#3b82f6","w":"lip","t":"quadround","e":"quadcenter","l":"hood"},
    {"id":"dominion-gt","style":"wedge","length":4.64,"width":2.00,"height":1.15,"wheel_r":0.35,"cl":0.12,"fa":0.29,"ra":-0.29,"p":"#0e2b5c","a":"#f1f5f9","r":"#dce3ec","c":"#2563eb","w":"lip","t":"quadround","e":"dual","l":"twinstripe"},
    {"id":"veleno-sv","style":"wedge","length":4.61,"width":2.06,"height":1.13,"wheel_r":0.36,"cl":0.12,"fa":0.29,"ra":-0.29,"p":"#f2c112","a":"#14161c","r":"#1f2430","c":"#facc15","w":"swan","t":"blade","e":"quadcenter","l":"intake"},
    {"id":"rosso-tr","style":"classic","length":4.49,"width":2.02,"height":1.14,"wheel_r":0.34,"cl":0.13,"fa":0.28,"ra":-0.28,"p":"#c81818","a":"#16181e","r":"#dce2e8","c":"#dc2626","w":"none","t":"bar","e":"quad","l":"strakes"},
    {"id":"venom-gts","style":"longhood","length":4.47,"width":1.98,"height":1.21,"wheel_r":0.35,"cl":0.13,"fa":0.31,"ra":-0.30,"p":"#9e1414","a":"#f8fafc","r":"#1e222b","c":"#ef4444","w":"gt","t":"bar","e":"side","l":"twinstripe"},
    {"id":"falcon-wrc","style":"hatch","length":4.22,"width":1.88,"height":1.42,"wheel_r":0.33,"cl":0.18,"fa":0.31,"ra":-0.31,"p":"#f2f5f9","a":"#1d4ed8","r":"#f1f5f9","c":"#ef4444","w":"rally","t":"bar","e":"dual","l":"rally"},
    {"id":"vortex-s1","style":"hatch","length":4.25,"width":1.88,"height":1.32,"wheel_r":0.33,"cl":0.15,"fa":0.30,"ra":-0.30,"p":"#1e88e5","a":"#00e5ff","r":"#aeb9c7","c":"#00e5ff","w":"lip","t":"bar","e":"dual","l":"skirt"},
    {"id":"falcon-gt","style":"longhood","length":4.48,"width":1.92,"height":1.26,"wheel_r":0.34,"cl":0.14,"fa":0.30,"ra":-0.30,"p":"#e53935","a":"#ffd54f","r":"#b8c2ce","c":"#ffd54f","w":"lip","t":"dual","e":"dual","l":"twinstripe"},
    {"id":"striker-r","style":"boxcoupe","length":4.35,"width":1.94,"height":1.28,"wheel_r":0.34,"cl":0.14,"fa":0.30,"ra":-0.30,"p":"#00bfa5","a":"#b2ff59","r":"#b8c2ce","c":"#00e676","w":"gt","t":"blade","e":"quad","l":"sweep"},
    {"id":"phantom-rs","style":"coupe","length":4.52,"width":1.98,"height":1.19,"wheel_r":0.35,"cl":0.13,"fa":0.29,"ra":-0.29,"p":"#cfd8dc","a":"#ff3d00","r":"#cfd8e3","c":"#ff3d00","w":"gt","t":"bar","e":"dual","l":"sideblade"},
    {"id":"cyclone-x","style":"coupe","length":4.56,"width":2.00,"height":1.18,"wheel_r":0.35,"cl":0.13,"fa":0.29,"ra":-0.29,"p":"#ff6d00","a":"#18ffff","r":"#cbd5e1","c":"#18ffff","w":"swan","t":"blade","e":"quad","l":"diagonal"},
    {"id":"venom-gt","style":"wedge","length":4.60,"width":2.02,"height":1.17,"wheel_r":0.35,"cl":0.13,"fa":0.29,"ra":-0.29,"p":"#6200ea","a":"#00e676","r":"#cbd5e1","c":"#00e676","w":"gt","t":"dual","e":"quadcenter","l":"hood"},
    {"id":"inferno-v8","style":"wedge","length":4.62,"width":2.04,"height":1.14,"wheel_r":0.36,"cl":0.12,"fa":0.29,"ra":-0.29,"p":"#d50000","a":"#ffd600","r":"#dce3ec","c":"#ffd600","w":"swan","t":"blade","e":"dual","l":"intake"},
    {"id":"tempest-r","style":"wedge","length":4.64,"width":2.06,"height":1.13,"wheel_r":0.36,"cl":0.12,"fa":0.29,"ra":-0.29,"p":"#0091ea","a":"#ffffff","r":"#dce3ec","c":"#00e5ff","w":"gt","t":"quadround","e":"quad","l":"twinstripe"},
    {"id":"spectre-xr","style":"wedge","length":4.68,"width":2.06,"height":1.12,"wheel_r":0.36,"cl":0.12,"fa":0.29,"ra":-0.29,"p":"#263238","a":"#ff1744","r":"#475569","c":"#ff1744","w":"swan","t":"bar","e":"quadcenter","l":"sideblade"},
    {"id":"titan-v12","style":"wedge","length":4.72,"width":2.10,"height":1.10,"wheel_r":0.37,"cl":0.12,"fa":0.29,"ra":-0.29,"p":"#f9a825","a":"#111111","r":"#1f2430","c":"#facc15","w":"gt","t":"blade","e":"dual","l":"intake"},
    {"id":"eclipse-rs","style":"coupe","length":4.74,"width":2.12,"height":1.09,"wheel_r":0.37,"cl":0.12,"fa":0.29,"ra":-0.29,"p":"#00b8d4","a":"#ff4081","r":"#cbd5e1","c":"#ff4081","w":"swan","t":"blade","e":"quadcenter","l":"sweep"},
    {"id":"thunderbolt-x","style":"wedge","length":4.76,"width":2.12,"height":1.08,"wheel_r":0.37,"cl":0.12,"fa":0.29,"ra":-0.29,"p":"#304ffe","a":"#00e5ff","r":"#dce3ec","c":"#00e5ff","w":"gt","t":"bar","e":"dual","l":"diagonal"},
    {"id":"apex-one","style":"wedge","length":4.82,"width":2.16,"height":1.06,"wheel_r":0.38,"cl":0.11,"fa":0.29,"ra":-0.29,"p":"#ec407a","a":"#00e5ff","r":"#cfd8e3","c":"#00e5ff","w":"swan","t":"blade","e":"quadcenter","l":"sideblade"},
    {"id":"nova-r","style":"wedge","length":4.86,"width":2.18,"height":1.05,"wheel_r":0.38,"cl":0.11,"fa":0.29,"ra":-0.29,"p":"#f5f5f5","a":"#00b0ff","r":"#dce3ec","c":"#00b0ff","w":"swan","t":"quadround","e":"dual","l":"twinstripe"},
]

def export_one(sp, out, hi=True):
    b = Glb()
    mp = b.mat("Paint 1", hx(sp["p"]), 0.85, 0.24); ma = b.mat("Paint 2", hx(sp["a"]), 0.72, 0.28)
    mc = b.mat("Carbon", [0.09,0.10,0.12,1], 0.25, 0.36); mg = b.mat("Glass", [0.07,0.10,0.16,0.72], 0.25, 0.06, am="BLEND")
    mt = b.mat("Tire", [0.06,0.06,0.07,1], 0.02, 0.88); mr = b.mat("Rim1", hx(sp["r"]), 0.92, 0.20)
    md = b.mat("Disc", [0.58,0.60,0.64,1], 0.94, 0.28); mcal = b.mat("Brake", hx(sp["c"]), 0.65, 0.28)
    mhl = b.mat("Headlight", [0.95,0.98,1,1], 0.1, 0.08, [0.85,0.94,1]); mtl = b.mat("Brakelight", [0.92,0.08,0.12,1], 0.1, 0.10, [0.9,0.06,0.08])
    mex = b.mat("Exhaust", [0.72,0.74,0.78,1], 0.95, 0.24)
    L,W,H,wr,gnd = sp["length"],sp["width"],sp["height"],sp["wheel_r"],sp["cl"]; hl,hw = L*0.5,W*0.5

    body_g, glass_g, acc_g, prof = build_body_parts(sp, hi)
    ns = [b.mesh("Body", *body_g, mp)]
    if len(glass_g[0]): ns.append(b.mesh("Glass", *glass_g, mg))
    if len(acc_g[0]): ns.append(b.mesh("Accent", *acc_g, ma))

    # Solid dark underbody plate so car never looks hollow underneath
    cb = [box(0, gnd+0.03, 0, W*0.86, 0.05, L*0.86), box(0, gnd+0.05, hl-0.14, W*0.92, 0.06, 0.30), box(0, gnd+0.08, -hl+0.12, W*0.88, 0.14, 0.28)]
    if sp["w"] in ("gt","swan","rally"):
        deck_y = prof(-0.88)[0]
        wy = deck_y + (0.30 if sp["w"]=="rally" else 0.24)
        cb.append(box(0, wy, -hl+0.18, W*0.92, 0.045, 0.26))
        for sx in (-W*0.26, W*0.26): cb.append(box(sx, (deck_y + wy)*0.5, -hl+0.22, 0.05, (wy - deck_y)+0.06, 0.18))
        for sx in (-W*0.46, W*0.46): cb.append(box(sx, wy, -hl+0.18, 0.035, 0.20, 0.34))
    elif sp["w"]=="lip":
        cb.append(box(0, prof(-0.92)[0]+0.03, -hl+0.10, W*0.80, 0.05, 0.16))
    # Flush door mirrors mounted right on the beltline!
    my = prof(0.24)[1]
    for sd in (-1, 1): cb.append(box(sd*(hw*0.92), my+0.05, hl*0.24, 0.22, 0.08, 0.13))
    ns.append(b.mesh("Carbon", *merge(cb), mc))

    # Headlights & Taillights
    ns.append(b.mesh("Headlight", *merge([box(-hw*0.60, gnd+H*0.30, hl-0.05, 0.34, 0.08, 0.08), box(hw*0.60, gnd+H*0.30, hl-0.05, 0.34, 0.08, 0.08)]), mhl))
    ty, tz = gnd+H*0.42, -hl+0.04
    if sp["t"]=="quadround": tg=[cyl(sx,ty,tz,0.08,0.07,12,"z") for sx in (-hw*0.66,-hw*0.46,hw*0.46,hw*0.66)]
    elif sp["t"]=="bar": tg=[box(0,ty,tz,W*0.78,0.09,0.07)]
    else: tg=[box(-hw*0.54,ty,tz,0.44,0.08,0.07), box(hw*0.54,ty,tz,0.44,0.08,0.07)]
    ns.append(b.mesh("Brakelight", *merge(tg), mtl))

    if sp["e"]=="side": eg=[cyl(sd*(hw*0.98),gnd+0.12,-0.3,0.05,0.16,10,"x") for sd in (-1,1)]
    elif sp["e"]=="quadcenter": eg=[cyl(sx,gnd+0.13,-hl+0.02,0.045,0.14,10,"z") for sx in (-0.18,-0.06,0.06,0.18)]
    elif sp["e"]=="quad": eg=[cyl(sx,gnd+0.13,-hl+0.02,0.042,0.14,10,"z") for sx in (-hw*0.60,-hw*0.46,hw*0.46,hw*0.60)]
    else: eg=[cyl(sx,gnd+0.13,-hl+0.02,0.052,0.14,10,"z") for sx in (-hw*0.50,hw*0.50)]
    ns.append(b.mesh("Exhaust", *merge(eg), mex))

    wtx, ww, segs = hw*0.91, 0.28, (22 if hi else 12)
    for wn, cn, wx, wy, wz in [("WheelFrontL","CaliperFL",-wtx,wr,L*sp["fa"]),("WheelFrontR","CaliperFR",wtx,wr,L*sp["fa"]),("WheelRearL","CaliperRL",-wtx,wr,L*sp["ra"]),("WheelRearR","CaliperRR",wtx,wr,L*sp["ra"])]:
        rg = [cyl(0,0,0,wr*0.64,ww*1.04,16 if hi else 10,"x")]
        for si in range(5 if hi else 3):
            a=si/(5 if hi else 3)*math.pi; sv,sn,six=box(0,0,0,ww*1.08,wr*1.16,0.048)
            cs,sa=math.cos(a),math.sin(a); rv=sv.copy(); rn=sn.copy()
            rv[:,1]=sv[:,1]*cs-sv[:,2]*sa; rv[:,2]=sv[:,1]*sa+sv[:,2]*cs
            rn[:,1]=sn[:,1]*cs-sn[:,2]*sa; rn[:,2]=sn[:,1]*sa+sn[:,2]*cs
            rg.append((rv,rn,six))
        nt_n=b.mesh(f"{wn}Tire",*cyl(0,0,0,wr,ww,segs,"x"),mt)
        nr_n=b.mesh(f"{wn}Rim",*merge(rg),mr)
        nd_n=b.mesh(f"{wn}BrakeDisc",*cyl(0,0,0,wr*0.50,0.05,12,"x"),md)
        ns.append(b.grp(wn,[nt_n,nr_n,nd_n],(wx,wy,wz)))
        ns.append(b.mesh(cn,*box(wx+(0.04 if wx<0 else -0.04),wy+wr*0.12,wz-wr*0.26,0.10,0.13,0.11),mcal))
    b.save(out, ns)

root = Path(__file__).resolve().parent.parent / "public" / "assets" / "vehicles"
for sp in DEFS:
    d = root / sp["id"]
    export_one(sp, d/"model.glb", True); export_one(sp, d/"lod1.glb", False)
print(f"DONE v2: {len(DEFS)} clean outward-normal flush-glass vehicles ({len(DEFS)*2} GLB files).")
