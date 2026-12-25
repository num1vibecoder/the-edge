const A = {
 1: async (S, run) => { await S('a_title', `[30,120,330],[0,10,-60],{hour:10,focus:[0,0,-100]}`);
   await run(`(()=>{const T=V.put(V.SH.makeTug('white_falls',{player:true}),300,-60,-2.2);T.wake=1;const w=V.put(V.SH.makeWreck(3),322,-22,-2.2);w.wake=1;})()`); await S('b_wake', `[-14,30,52],[6,0,-4],{hour:10,follow:1,frames:400,focus:[300,0,-80]}`); await S('b_low', `[60,2.6,16],[0,0,-26],{hour:15,follow:1,frames:10,focus:[300,0,-80]}`); await S('b_deep', `[16,9,20],[-8,2,-16],{hour:14,follow:1,frames:10,focus:[300,0,-80]}`); },
 2: async (S, run) => { await S('d_night', `[70,60,190],[0,10,-60],{hour:23}`); await S('d_cloud', `[300,14,-500],[100,60,-200],{hour:11}`); 
   await run(`(()=>{const s=V.SH;V.put(s.makeFerry(),300,-700,-1.9);V.put(s.makeTug('cormorant'),340,-690,-1.9);})()`); await S('e_ferry', `[286,5,-716],[288,2.6,-705],{hour:10}`); await S('e_corm', `[322,9,-722],[338,4,-692],{hour:10}`); },
};
module.exports = async (run, snap) => { const S = async (n, a) => { console.log(n, JSON.stringify(await run(`V.shot(${a})`))); await snap(n); }; await A[process.env.PART](S, run); };
