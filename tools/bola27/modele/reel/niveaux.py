import bpy,sys,numpy as np
src,out=sys.argv[-2:]
bpy.ops.wm.open_mainfile(filepath=src,use_scripts=False)
o=bpy.data.objects['GEO-body_male_realistic']; m=[m for m in o.modifiers if m.type=='MULTIRES'][0]
for lv in (0,1):
    m.levels=lv; dg=bpy.context.evaluated_depsgraph_get(); dg.update(); e=o.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles()
    v=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); p=np.stack([v[:,0],v[:,2],-v[:,1]],1)
    ls=np.empty(len(me.polygons),int); lt=np.empty(len(me.polygons),int); me.polygons.foreach_get('loop_start',ls); me.polygons.foreach_get('loop_total',lt); li=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',li)
    t=np.empty(len(me.loop_triangles)*3,np.int64); me.loop_triangles.foreach_get('vertices',t)
    np.savez(f'{out}/corps_n{lv}.npz',v=p,t=t.reshape(-1,3),q=np.array([li[a:a+4] for a,n in zip(ls,lt) if n==4])); print('OK',lv,p.shape,set(lt))
