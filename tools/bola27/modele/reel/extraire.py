# extrait le corps réaliste (multires niveau N) et le pied, en npz, repère jeu (x gauche, y haut, z devant)
import bpy,sys,numpy as np
src,out,lv=sys.argv[-3],sys.argv[-2],int(sys.argv[-1])
bpy.ops.wm.open_mainfile(filepath=src,use_scripts=False)
def sortir(nom,fichier,niveau):
    o=bpy.data.objects[nom]
    for m in o.modifiers:
        if m.type=='MULTIRES': m.levels=min(niveau,m.total_levels)
    dg=bpy.context.evaluated_depsgraph_get(); dg.update()
    e=o.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles()
    v=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',v); v=v.reshape(-1,3)
    R=np.array(o.matrix_world)[:3,:3]; v=v@R.T
    t=np.empty(len(me.loop_triangles)*3,np.int64); me.loop_triangles.foreach_get('vertices',t); t=t.reshape(-1,3)
    p=np.stack([v[:,0],v[:,2],-v[:,1]],1)
    np.savez(fichier,v=p,t=t); print('OK',nom,p.shape,t.shape,p.min(0).round(3),p.max(0).round(3))
sortir('GEO-body_male_realistic',out+'/corps.npz',lv)
sortir('Foot - Realistic',out+'/pied.npz',1)
sortir('Hand  - Realistic',out+'/main.npz',1)
