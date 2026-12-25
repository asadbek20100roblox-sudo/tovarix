"""Original, synthetic smartphone-shaped test product, not a branded product."""
import math,struct,json,pathlib
B=bytearray();views=[];accessors=[];meshes=[];nodes=[]
materials=[{'name':n,'pbrMetallicRoughness':{'baseColorFactor':c,'metallicFactor':m,'roughnessFactor':r}} for n,c,m,r in [('Blue aluminum',[.07,.15,.25,1],.75,.25),('Screen glass',[.018,.026,.047,1],.55,.17),('Slate camera island',[.10,.17,.25,1],.65,.23),('Black lens',[.012,.023,.026,1],.25,.08),('Lens rings',[.38,.48,.55,1],.85,.24),('Flash',[.92,.91,.75,1],.2,.4),('Screen accent',[.06,.38,.57,1],.3,.28)]]
def array(values,fmt,typ,component,count,target):
 while len(B)%4:B.append(0)
 start=len(B);B.extend(struct.pack('<'+fmt*len(values),*values));v=len(views);views.append({'buffer':0,'byteOffset':start,'byteLength':len(B)-start,'target':target});a={'bufferView':v,'componentType':component,'count':count,'type':typ};
 if typ=='VEC3' and target==34962:a.update(min=[min(values[i::3]) for i in range(3)],max=[max(values[i::3]) for i in range(3)])
 accessors.append(a);return len(accessors)-1
def add(name,points,faces,mat):
 # Nonshared vertices for hard planar faces; glTF loader computes normals if absent.
 coords=[];norm=[]
 for x,y,z in faces:
  p,q,r=[points[i] for i in (x,y,z)];u=[q[i]-p[i] for i in range(3)];v=[r[i]-p[i] for i in range(3)];n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];l=math.sqrt(sum(a*a for a in n)) or 1;n=[a/l for a in n]
  for o in (p,q,r):coords.extend(o);norm.extend(n)
 p=array(coords,'f','VEC3',5126,len(coords)//3,34962);n=array(norm,'f','VEC3',5126,len(norm)//3,34962);meshes.append({'name':name,'primitives':[{'attributes':{'POSITION':p,'NORMAL':n},'material':mat}]});nodes.append({'name':name,'mesh':len(meshes)-1})
def slab(name,cx,cy,z0,z1,w,h,r,mat,segments=12):
 pts=[]
 for z in (z0,z1):
  for i,(x,y) in enumerate(((cx+w/2-r,cy+h/2-r),(cx-w/2+r,cy+h/2-r),(cx-w/2+r,cy-h/2+r),(cx+w/2-r,cy-h/2+r))):
   for k in range(segments):
    a=(i*90+k*90/segments)*math.pi/180;pts.append((x+r*math.cos(a),y+r*math.sin(a),z))
 n=4*segments;faces=[]
 for i in range(1,n-1):faces.extend([(0,i+1,i),(n,n+i,n+i+1)])
 for i in range(n):j=(i+1)%n;faces.extend([(i,j,n+j),(i,n+j,n+i)])
 add(name,pts,faces,mat)
def disk(name,cx,cy,z0,z1,r,mat):
 n=48;pts=[(cx+r*math.cos(i*2*math.pi/n),cy+r*math.sin(i*2*math.pi/n),z) for z in (z0,z1) for i in range(n)];faces=[]
 for i in range(1,n-1):faces.extend([(0,i+1,i),(n,n+i,n+i+1)])
 for i in range(n):j=(i+1)%n;faces.extend([(i,j,n+j),(i,n+j,n+i)])
 add(name,pts,faces,mat)
slab('Chassis',0,0,-.004,.004,.075,.151,.011,0);slab('Glass face',0,0,.004,.0048,.071,.147,.010,1)
slab('Screen',0,0,.00482,.00491,.064,.135,.009,1);slab('Home indicator',0,-.062,.00492,.005,.019,.0018,.0008,6)
slab('Receiver',0,.068,.00491,.005,.012,.0014,.0006,4)
slab('Camera bump',-.018,.052,-.0062,-.004,.026,.028,.006,2)
for i,(x,y) in enumerate(((-.023,.058),(-.012,.052),(-.023,.046))):
 disk('Lens ring '+str(i),x,y,-.0073,-.0062,.0052,4);disk('Lens glass '+str(i),x,y,-.0079,-.0073,.0044,3)
disk('Flash',-.009,.063,-.0066,-.0062,.0023,5)
G={'asset':{'version':'2.0','generator':'PixelForge synthetic product fixture'},'scene':0,'scenes':[{'nodes':list(range(len(nodes)))}],'nodes':nodes,'meshes':meshes,'materials':materials,'buffers':[{'byteLength':len(B)}],'bufferViews':views,'accessors':accessors}
J=json.dumps(G,separators=(',',':')).encode();J+=b' ' * (-len(J)%4);B+=b'\0'*(-len(B)%4);out=struct.pack('<III',0x46546c67,2,12+8+len(J)+8+len(B))+struct.pack('<II',len(J),0x4e4f534a)+J+struct.pack('<II',len(B),0x004e4942)+B
path=pathlib.Path('tests/fixtures/demo-phone.glb');path.write_bytes(out);print(path,len(out),'bytes',len(meshes),'parts')
