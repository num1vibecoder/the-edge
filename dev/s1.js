module.exports = async (run, snap) => {
  console.log('build ms', await run('V.build'), await run(`(()=>{const g=V.post.r.getContext();const e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()`));
  const S = async (n, a) => { console.log(n, JSON.stringify(await run(`V.shot(${a})`))); await snap(n); };
  await S('a_title', `[30,120,330],[0,10,-60],{hour:10,focus:[0,0,-100]}`);
  await run(`(()=>{const t=V.put(V.SH.makeTug('white_falls',{player:true}),210,-640,-2.2);t.wake=1;})()`);
  await S('b_tug', `[17,11,20],[0,4,0],{hour:10,follow:1,frames:260,focus:[200,0,-660]}`);
  await S('c_port', `[260,30,-360],[80,18,-300],{hour:10}`);
};
