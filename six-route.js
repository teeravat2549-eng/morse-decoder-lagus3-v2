/* Breadboard wire routing. Coordinates and clearances are in millimetres. */
(() => {
  'use strict';
  const GAP = 1.35, BODY = 0.65, BASE = 0.8, RISE = 1.6, LEVELS = 3, EPS = 1e-6;
  const WIRE_RADIUS = 0.65, LEAD_RADIUS = 0.26, LEAD_GAP = WIRE_RADIUS+LEAD_RADIUS;
  const BRIDGE_LIMIT = 25.4;
  const sq = n => n * n;
  const rounded = n => Math.round(n * 1e5) / 1e5;
  const intervalGap = (a, b, c, d) => Math.max(c - b, a - d, 0);
  const layerY = h => rounded(BASE + RISE * h);
  const allLevels = (1 << LEVELS) - 1;
  const flatDiagonal=(a,b)=>Math.abs(a[1]-b[1])<=EPS &&
    Math.abs(a[0]-b[0])>EPS && Math.abs(a[2]-b[2])>EPS;

  function box(a, b) {
    return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]),
      Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[2], b[2])];
  }
  function distance2(a, b) {
    return sq(intervalGap(a[0], a[1], b[0], b[1])) +
      sq(intervalGap(a[2], a[3], b[2], b[3])) + sq(intervalGap(a[4], a[5], b[4], b[5]));
  }
  function planDistance2(a, body) {
    return sq(intervalGap(a[0], a[1], body.x1, body.x2)) +
      sq(intervalGap(a[4], a[5], body.z1, body.z2));
  }
  function diagonalBodyDistance2(a,b,body) {
    if (inRegion(body,a[0],a[2]) || inRegion(body,b[0],b[2])) return 0;
    const {x1,x2,z1,z2}=body, y=a[1];
    const corners=[[x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2]];
    return Math.min(...corners.map((c,i)=>segmentDistance2(a,b,c,corners[(i+1)%4])));
  }

  function sixLeadPath(part,pin) {
    if (Array.isArray(pin.path)) return pin.path;
    const clamp = (v,a,b) => Math.max(Math.min(a,b),Math.min(Math.max(a,b),v));
    return [[pin.x,.06,pin.z],[pin.x,1,pin.z],
      [clamp(pin.x,part.x1,part.x2),1,clamp(pin.z,part.z1,part.z2)]];
  }
  function leadGeometry(model) {
    return (model.parts || []).flatMap(part => (part.pins || []).map(pin => {
      const path = sixLeadPath(part,pin);
      const segments = path.slice(1).map((b,i) => {
        const a = path[i];
        return {a,b,bounds:box(a,b),diagonal:[0,1,2].filter(k => Math.abs(a[k]-b[k])>EPS).length>1};
      });
      return {part,pin,segments};
    }));
  }
  function ownExternal(wire,end,lead) {
    const {pin,part} = lead;
    return part.kind==='module' && part.id===wire[end+'Board'] && pin.hole===wire[end+'Label'] &&
      pin.net===wire.net && Math.abs(wire[end][0]-pin.x)+Math.abs(wire[end][1]-pin.z)<EPS;
  }
  // Exact closest approach between arbitrary segments, including a diagonal
  // component lead. The constrained minimum lies inside both or at an endpoint.
  function segmentDistance2(a,b,c,d) {
    const sub = (p,q) => p.map((v,i) => v-q[i]);
    const dot = (p,q) => p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
    const u=sub(b,a),v=sub(d,c),w=sub(a,c);
    const uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),uw=dot(u,w),vw=dot(v,w);
    const at = (s,t) => sq(w[0]+s*u[0]-t*v[0])+sq(w[1]+s*u[1]-t*v[1])+sq(w[2]+s*u[2]-t*v[2]);
    const clamp = t => Math.max(0,Math.min(1,t));
    let best=Math.min(at(0,vv?clamp(vw/vv):0),at(1,vv?clamp((vw+uv)/vv):0),
      at(uu?clamp(-uw/uu):0,0),at(uu?clamp((uv-uw)/uu):0,1));
    const det=uu*vv-uv*uv;
    if(det>EPS*EPS) {
      const s=(uv*vw-vv*uw)/det, t=(uu*vw-uv*uw)/det;
      if(s>=0 && s<=1 && t>=0 && t<=1) best=Math.min(best,at(s,t));
    }
    return best;
  }

  const BOARD_WIDTH = 165, BOARD_DEPTH = 55;
  const boardRegion = board => ({x1:rounded(board.x+WIRE_RADIUS),x2:rounded(board.x+BOARD_WIDTH-WIRE_RADIUS),
    z1:rounded(board.z+WIRE_RADIUS),z2:rounded(board.z+BOARD_DEPTH-WIRE_RADIUS),axis:-1});
  // Fixed module harness lanes. Each pair of adjacent supply contacts has its own
  // approach, and the clock approaches PA8 from the clear side of its sleeve.
  const EXTERNAL_LANES = {'USB GND1':25.4,'USB VBUS1':22.86,'USB GND2':40.64,'USB VBUS2':38.1,'STM32 PA8':30.48};
  function footprintPolicy(model,wire) {
    const boards=model.boards || [];
    if (!boards.length) return null;
    const from=boards.find(b=>b.id===wire.fromBoard), to=boards.find(b=>b.id===wire.toBoard);
    const regions=[], seams=[];
    if (!from || !to) {
      const l1=from || to;
      const outsideAtStart=!from, ext=outsideAtStart ? wire.from : wire.to;
      const key=outsideAtStart ? wire.fromLabel : wire.toLabel, lane=EXTERNAL_LANES[key];
      if (lane===undefined || (l1 && l1.id!=='L1')) return {regions,seams,external:true,expected:0};
      const end=l1 ? [boardRegion(l1).x1,lane] : wire.to;
      const bends=[ext,[ext[0],lane],[end[0],lane],end];
      if (!outsideAtStart) bends.reverse();
      if (l1) regions.push(boardRegion(l1));
      for (let i=1;i<bends.length;i++) {
        const a=bends[i-1],b=bends[i];
        if (a[0]===b[0] && a[1]===b[1]) continue;
        const axis=a[0]!==b[0]?0:1;
        regions.push({x1:Math.min(a[0],b[0]),x2:Math.max(a[0],b[0]),
          z1:Math.min(a[1],b[1]),z2:Math.max(a[1],b[1]),axis,sign:Math.sign(b[axis]-a[axis]),lift:true});
      }
      return {regions,seams,external:true,expected:0};
    }
    const between=(p,a,b)=>p>=Math.min(a,b)-EPS && p<=Math.max(a,b)+EPS;
    const eligible=boards.filter(b=>between(b.x,from.x,to.x) && between(b.z,from.z,to.z));
    regions.push(...eligible.map(boardRegion));
    for (const a of eligible) for (const axis of [0,1]) {
      const along=axis===0?'x':'z', across=axis===0?'z':'x';
      const b=boards.filter(v=>v[across]===a[across] && v[along]>a[along])
        .sort((u,v)=>u[along]-v[along])[0];
      if (!b || !eligible.includes(b)) continue;
      const u=boardRegion(a), v=boardRegion(b), sign=Math.sign(to[along]-from[along]);
      const seam=axis===0 ? {x1:u.x2,x2:v.x1,z1:u.z1,z2:u.z2} : {x1:u.x1,x2:u.x2,z1:u.z2,z2:v.z1};
      Object.assign(seam,{axis,sign,mid:axis===0?(seam.x1+seam.x2)/2:(seam.z1+seam.z2)/2});
      regions.push(seam); seams.push(seam);
    }
    const expected=new Set(eligible.map(b=>b.x)).size+new Set(eligible.map(b=>b.z)).size-2;
    return {regions,seams,external:false,expected};
  }
  function permits(region,axis,sign) {
    return region.axis===-1 || (axis===2 ? region.lift : region.axis===axis && region.sign===sign);
  }
  function inRegion(r,x,z) {
    return x>=r.x1-EPS && x<=r.x2+EPS && z>=r.z1-EPS && z<=r.z2+EPS;
  }
  // Check the complete projected segment, including intervals between vertices.
  // A bend or height change in the open seam has no supporting board.
  function supportedSegment(policy,a,b) {
    if (flatDiagonal(a,b)) {
      // A single board is convex. Two points inside its insulated boundary
      // keep the entire straight shelf on that same board.
      return !policy.external && policy.regions.length===1 && policy.regions[0].axis===-1 &&
        [a,b].every(p=>inRegion(policy.regions[0],p[0],p[2]));
    }
    const axis=a[0]!==b[0]?0:a[2]!==b[2]?1:2;
    if (axis===2) return policy.regions.some(r=>permits(r,2,0) && inRegion(r,a[0],a[2]));
    const k=axis===0?0:2, sign=Math.sign(b[k]-a[k]);
    const lo=Math.min(a[k],b[k]), hi=Math.max(a[k],b[k]), intervals=[];
    for (const r of policy.regions) {
      if (!permits(r,axis,sign)) continue;
      if (axis===0 ? a[2]<r.z1-EPS || a[2]>r.z2+EPS : a[0]<r.x1-EPS || a[0]>r.x2+EPS) continue;
      intervals.push(axis===0?[r.x1,r.x2]:[r.z1,r.z2]);
    }
    intervals.sort((u,v)=>u[0]-v[0]);
    let end=lo;
    for (const [start,stop] of intervals) {
      if (start>end+EPS) break;
      end=Math.max(end,stop);
      if (end>=hi-EPS) return true;
    }
    return false;
  }
  function countSeams(policy,a,b) {
    return policy.seams.filter(s=>{
      const k=s.axis===0?0:2, across=s.axis===0?a[2]:a[0];
      const low=s.axis===0?s.z1:s.x1, high=s.axis===0?s.z2:s.x2;
      return across>=low-EPS && across<=high+EPS &&
        Math.min(a[k],b[k])<=s.mid && Math.max(a[k],b[k])>s.mid;
    }).length;
  }

  // Report on the final exported polylines independently of the search graph.
  function checkSixBoardRoutes(model, routes) {
    const report = {wireCount:model.wires.length, routed:0, maxHeight:0, minClearance:null,
      minBodyClearance:null, minLeadClearance:null, minRequiredLeadClearance:rounded(LEAD_GAP),
      maxBridgeLength:0, elevatedLength:0, totalLength:0,
      maxWireLength:0, boardCrossings:0, footprintViolations:0, errors:[], closestPair:null};
    const segments = [];
    const leads = leadGeometry(model);
    report.checkedPins = leads.length;
    let min2 = Infinity, bodyMin2 = Infinity, leadMin2 = Infinity;
    if (routes.length !== model.wires.length) report.errors.push({issue:'route count mismatch'});
    model.wires.forEach((wire, wi) => {
      const path = routes[wi];
      if (!Array.isArray(path) || path.length < 2) {
        report.errors.push({wire:wire.id, issue:'unrouted'}); return;
      }
      if (!path.every(p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))) {
        report.errors.push({wire:wire.id, issue:'invalid point'}); return;
      }
      report.routed++;
      const last = path.length - 1;
      for (const [p, terminal] of [[path[0],wire.from], [path[last],wire.to]]) {
        if (Math.abs(p[0]-terminal[0])+Math.abs(p[2]-terminal[1])+Math.abs(p[1]) > EPS)
          report.errors.push({wire:wire.id, issue:'terminal mismatch'});
      }
      const policy=footprintPolicy(model,wire);
      let wireLength = 0, bridge = 0, crossings=0;
      for (let j = 1; j <= last; j++) {
        const a = path[j-1], b = path[j], bounds = box(a,b);
        const changes = [0,1,2].filter(axis => Math.abs(a[axis]-b[axis]) > EPS);
        const diagonal=flatDiagonal(a,b);
        const directShelf=diagonal && last===3 && j===2 && wire.fromBoard===wire.toBoard &&
          policy && supportedSegment(policy,a,b);
        if ((changes.length !== 1 && !directShelf) || ((j === 1 || j === last) && changes[0] !== 1))
          report.errors.push({wire:wire.id, segment:j, issue:'invalid bend or insertion'});
        const length = Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
        wireLength += length;
        report.maxHeight = Math.max(report.maxHeight,bounds[3]);
        if (changes[0] !== 1 && bounds[2] > BASE+EPS) {
          bridge += length; report.elevatedLength += length;
          report.maxBridgeLength = Math.max(report.maxBridgeLength,bridge);
        }
        if (bounds[2] <= BASE+EPS) bridge = 0;
        if (bounds[2] < -EPS || (changes[0] !== 1 && bounds[2] < BASE-EPS))
          report.errors.push({wire:wire.id, segment:j, issue:'below routing plane'});
        if (policy) {
          if (!supportedSegment(policy,a,b)) {
            report.footprintViolations++;
            report.errors.push({wire:wire.id,segment:j,issue:policy.external?'outside module harness corridor':'outside board footprint or unsupported seam'});
          }
          crossings+=countSeams(policy,a,b);
        }
        const envelope = model.routeBounds;
        if (envelope && (bounds[0]<envelope.x1-EPS || bounds[1]>envelope.x2+EPS ||
            bounds[4]<envelope.z1-EPS || bounds[5]>envelope.z2+EPS))
          report.errors.push({wire:wire.id, segment:j, issue:'outside routing bounds'});
        for (const obstacle of model.obstacles || []) {
          const d = diagonal ? diagonalBodyDistance2(a,b,obstacle) : planDistance2(bounds,obstacle);
          bodyMin2 = Math.min(bodyMin2,d);
          if (d < sq(BODY)-EPS) report.errors.push({wire:wire.id, segment:j,
            issue:'component footprint', component:obstacle.id, clearance:Math.sqrt(d)});
        }
        for (const lead of leads) {
          const terminal = j===1 ? 'from' : j===last ? 'to' : null;
          if (terminal && changes[0]===1 && ownExternal(wire,terminal,lead)) continue;
          for (const leg of lead.segments) {
            const lower = distance2(bounds,leg.bounds);
            if (lower>Math.max(leadMin2,sq(LEAD_GAP))+EPS) continue;
            const d = diagonal || leg.diagonal ? segmentDistance2(a,b,leg.a,leg.b) : lower;
            if (d<leadMin2) {
              leadMin2 = d; report.closestLead = [wire.id,lead.part.id,lead.pin.label];
            }
            if (d<sq(LEAD_GAP)-EPS) report.errors.push({wire:wire.id, segment:j, issue:'component lead clearance',
              component:lead.part.id,pin:lead.pin.label,clearance:Math.sqrt(d)});
          }
        }
        segments.push({wi,bounds,j,a,b,diagonal});
      }
      report.boardCrossings+=crossings;
      if (policy && crossings!==policy.expected)
        report.errors.push({wire:wire.id,issue:'incorrect board crossing count',crossings,expected:policy.expected});
      report.totalLength += wireLength;
      report.maxWireLength = Math.max(report.maxWireLength,wireLength);
    });
    // Sort by x to prune distant pairs while retaining the exact global minimum.
    segments.sort((a,b) => a.bounds[0]-b.bounds[0]);
    for (let i = 0; i < segments.length; i++) {
      const a = segments[i];
      for (let j = i+1; j < segments.length; j++) {
        const b = segments[j], dx = Math.max(0,b.bounds[0]-a.bounds[1]);
        if (dx*dx > Math.max(min2,sq(GAP))+EPS) break;
        const d = a.diagonal || b.diagonal ? segmentDistance2(a.a,a.b,b.a,b.b) : distance2(a.bounds,b.bounds);
        if (a.wi === b.wi) {
          if (Math.abs(a.j-b.j)>1 && d<EPS*EPS)
            report.errors.push({wire:model.wires[a.wi].id, segments:[a.j,b.j], issue:'self-intersection'});
          continue;
        }
        if (d < min2) {
          min2 = d; report.closestPair = [model.wires[a.wi].id,model.wires[b.wi].id];
        }
        if (d < sq(GAP)-EPS) report.errors.push({wire:model.wires[a.wi].id,
          other:model.wires[b.wi].id, segments:[a.j,b.j], issue:'wire clearance', clearance:Math.sqrt(d)});
      }
    }
    if (Number.isFinite(min2)) report.minClearance = rounded(Math.sqrt(min2));
    if (Number.isFinite(bodyMin2)) report.minBodyClearance = rounded(Math.sqrt(bodyMin2));
    if (Number.isFinite(leadMin2)) report.minLeadClearance = rounded(Math.sqrt(leadMin2));
    for (const field of ['totalLength','elevatedLength','maxWireLength','maxBridgeLength'])
      report[field] = rounded(report[field]);
    if (report.maxBridgeLength>BRIDGE_LIMIT+EPS) report.errors.push({issue:'elevated span exceeds limit',length:report.maxBridgeLength});
    report.ok = report.errors.length === 0 && report.routed === report.wireCount;
    return report;
  }

  function axis(coords, low, high) {
    const values = new Set(coords.map(rounded));
    values.add(rounded(low)); values.add(rounded(high));
    const step = 2.54;
    for (let k = Math.ceil(low/step); k*step<=high+EPS; k++) values.add(rounded(k*step));
    return [...values].sort((a,b) => a-b);
  }
  function lowerBound(list,value) {
    let l = 0, r = list.length;
    while (l < r) {
      const m = (l+r) >> 1;
      if (list[m] < value) l = m+1; else r = m;
    }
    return l;
  }

  // Every edge is represented once, by its lower-coordinate node. Its bit mask
  // records the heights where a traversing segment would violate clearance.
  function makeGrid(model) {
    const ends = model.wires.flatMap(w => [w.from,w.to]);
    const xCoords = ends.map(p => p[0]), zCoords = ends.map(p => p[1]);
    const bounds = model.routeBounds || {x1:Math.min(...xCoords)-5.08, x2:Math.max(...xCoords)+5.08,
      z1:Math.min(...zCoords)-5.08, z2:Math.max(...zCoords)+5.08};
    for (const board of model.boards || []) {
      const r=boardRegion(board);
      xCoords.push(r.x1,r.x2); zCoords.push(r.z1,r.z2);
    }
    zCoords.push(...Object.values(EXTERNAL_LANES).filter(v=>v>=bounds.z1 && v<=bounds.z2));
    const x = axis(xCoords,bounds.x1,bounds.x2), z = axis(zCoords,bounds.z1,bounds.z2);
    const nx = x.length, nz = z.length, area = nx*nz;
    const masks = Array.from({length:3}, () => new Uint16Array(area));
    const occupation = Array.from({length:3}, () => new Uint16Array(area*LEVELS));
    const pins = Array.from({length:3}, () => new Uint16Array(area));
    const index = p => lowerBound(z,rounded(p[1]))*nx+lowerBound(x,rounded(p[0]));
    function visitEdges(x1,x2,z1,z2, radius,visit) {
      const ix0 = Math.max(0,lowerBound(x,x1-radius)-1), ix1 = Math.min(nx-1,lowerBound(x,x2+radius));
      const iz0 = Math.max(0,lowerBound(z,z1-radius)-1), iz1 = Math.min(nz-1,lowerBound(z,z2+radius));
      for (let iz = iz0; iz <= iz1; iz++) {
        const pointZ = sq(intervalGap(z[iz],z[iz],z1,z2));
        const edgeZ = iz+1<nz ? sq(intervalGap(z[iz],z[iz+1],z1,z2)) : Infinity;
        for (let ix = ix0; ix <= ix1; ix++) {
          const n = iz*nx+ix, pointX = sq(intervalGap(x[ix],x[ix],x1,x2));
          const edgeX = ix+1<nx ? sq(intervalGap(x[ix],x[ix+1],x1,x2)) : Infinity;
          const ds = [edgeX+pointZ,pointX+edgeZ,pointX+pointZ];
          for (let dir = 0; dir<3; dir++) if (ds[dir] < radius*radius-EPS) visit(n,dir,ds[dir]);
        }
      }
    }
    for (const o of model.obstacles || [])
      visitEdges(o.x1,o.x2,o.z1,o.z2,BODY,(n,dir) => { masks[dir][n] = allLevels; });
    const bodies = masks.map(mask => mask.slice());
    function terminal(p,delta) {
      visitEdges(p[0],p[0],p[1],p[1],GAP,(n,dir) => { pins[dir][n] += delta; });
    }
    function occupy(a,b,delta,gap=GAP,onlyColumn=-1,diagonal=false) {
      const s = box(a,b);
      const low = Math.max(0,Math.floor((s[2]-gap-BASE)/RISE)-1);
      const high = Math.min(LEVELS-1,Math.ceil((s[3]+gap-BASE)/RISE));
      visitEdges(s[0],s[1],s[4],s[5],gap,(n,dir,d2) => {
        if (onlyColumn>=0 && (n!==onlyColumn || dir!==2)) return;
        for (let h=low; h<=high; h++) {
          const y0 = layerY(h), y1 = dir === 2 ? layerY(h+1) : y0;
          if (d2 + sq(intervalGap(y0,y1,s[2],s[3])) >= sq(gap)-EPS) continue;
          if (diagonal) {
            const ix=n%nx, iz=Math.floor(n/nx), c=[x[ix],y0,z[iz]];
            const d=[x[ix+(dir===0?1:0)],y1,z[iz+(dir===1?1:0)]];
            if (segmentDistance2(a,b,c,d)>=sq(gap)-EPS) continue;
          }
          const count = occupation[dir][n*LEVELS+h] += delta;
          if (count) masks[dir][n] |= 1 << h;
          else if (!bodies[dir][n]) masks[dir][n] &= ~(1 << h);
        }
      });
    }
    const leads=leadGeometry(model);
    for (const lead of leads) for (const leg of lead.segments) occupy(leg.a,leg.b,1,LEAD_GAP,-1,leg.diagonal);
    function externalContact(wire,delta) {
      for (const end of ['from','to']) for (const lead of leads) if (ownExternal(wire,end,lead))
        for (const leg of lead.segments) occupy(leg.a,leg.b,delta,LEAD_GAP,index(wire[end]),leg.diagonal);
    }
    for (const p of ends) terminal(p,1);
    const supportCache=new Map();
    function supportFor(wire) {
      const policy=footprintPolicy(model,wire);
      if (!policy) return null;
      const key=policy.external ? wire.id : wire.fromBoard+'>'+wire.toBoard;
      if (supportCache.has(key)) return supportCache.get(key);
      const allowed=Array.from({length:3},()=>new Uint8Array(area));
      for (const r of policy.regions) {
        const firstX=lowerBound(x,r.x1-EPS),firstZ=lowerBound(z,r.z1-EPS);
        const lastX=lowerBound(x,r.x2+EPS)-1,lastZ=lowerBound(z,r.z2+EPS)-1;
        const bits=[0,1,2].map(d=>(permits(r,d,1)?1:0)|(permits(r,d,-1)?2:0));
        for(let iz=firstZ; iz<=lastZ; iz++) for(let ix=firstX; ix<=lastX; ix++) {
          const n=iz*nx+ix;
          if(ix<lastX) allowed[0][n]|=bits[0];
          if(iz<lastZ) allowed[1][n]|=bits[1];
          allowed[2][n]|=bits[2];
        }
      }
      supportCache.set(key,allowed);
      return allowed;
    }
    return {x,z,nx,nz,area,index,masks,pins,terminal,occupy,externalContact,supportFor};
  }

  class MinHeap {
    constructor() { this.nodes = []; this.cost = []; }
    push(node,priority) {
      const ns = this.nodes, ps = this.cost; let i = ns.length;
      ns.push(node); ps.push(priority);
      while (i) {
        const p = (i-1)>>1;
        if (ps[p] <= priority) break;
        ns[i] = ns[p]; ps[i] = ps[p]; i = p;
      }
      ns[i] = node; ps[i] = priority;
    }
    pop() {
      const ns = this.nodes, ps = this.cost, result = ns[0];
      const node = ns.pop(), priority = ps.pop(), count = ns.length;
      if (!count) return result;
      let i = 0;
      while (i*2+1 < count) {
        let c = i*2+1;
        if (c+1 < count && ps[c+1] < ps[c]) c++;
        if (ps[c] >= priority) break;
        ns[i] = ns[c]; ps[i] = ps[c]; i = c;
      }
      ns[i] = node; ps[i] = priority; return result;
    }
  }

  function simplify(points) {
    const path = [];
    for (const p of points) {
      if (path.length && p.every((v,i)=>v===path[path.length-1][i])) continue;
      if (path.length >= 2) {
        const a = path[path.length-2], b = path[path.length-1];
        const axis = [0,1,2].find(i => a[i]!==b[i]);
        if (axis !== undefined && [0,1,2].every(i => i===axis || b[i]===p[i]) &&
          (b[axis]-a[axis])*(p[axis]-b[axis])>0) path.pop();
      }
      path.push(p);
    }
    return path;
  }

  function continuousWire(path) {
    if (!path) return false;
    const boxes=[];
    for (let i=1; i<path.length; i++) {
      const bound=box(path[i-1],path[i]);
      if (boxes.slice(0,-1).some(prior=>distance2(bound,prior)<EPS*EPS)) return false;
      boxes.push(bound);
    }
    return true;
  }

  function makeSearch(grid) {
    const {x,z,nx,nz,area,index,masks,pins} = grid;
    const size = area*LEVELS*3;
    const g = new Float64Array(size), parent = new Int32Array(size);
    const seen = new Uint32Array(size), closed = new Uint32Array(size);
    const bridgeSpan = new Float64Array(size);
    const straight = new Float64Array(size);
    const modelBoard = id => /^[LR][1-3]$/.test(id);
    let run = 0;
    return function find(wire,guardLevels,bridgeLimit,reverse=false,minimumRun,bendCost=16,soft=null) {
      run++;
      const support=grid.supportFor(wire);
      const origin=reverse?wire.to:wire.from, dest=reverse?wire.from:wire.to;
      const minRun = minimumRun ?? (modelBoard(wire.fromBoard) && modelBoard(wire.toBoard) ? 2.54 : 0);
      const from = index(origin), to = index(dest), heap = new MinHeap();
      const start = from*3+2, tx = x[to%nx], tz = z[Math.floor(to/nx)];
      parent[start] = -1; seen[start] = run; g[start] = 0; straight[start] = 0; bridgeSpan[start] = 0; heap.push(start,0);
      while (heap.nodes.length) {
        const state = heap.pop();
        if (closed[state] === run) continue;
        closed[state] = run;
        const pos = Math.floor(state/3), dir = state%3, n = pos%area, h = Math.floor(pos/area);
        const ix = n%nx, iz = Math.floor(n/nx);
        if (n === to && h === 0 && (dir===2 || straight[state]>=minRun-EPS)) {
          const points = [[tx,0,tz]]; let s = state;
          while (s >= 0) {
            const i = Math.floor(s/3), v = i%area;
            points.push([x[v%nx],layerY(Math.floor(i/area)),z[Math.floor(v/nx)]]);
            s = parent[s];
          }
          points.push([origin[0],0,origin[1]]);
          const path=simplify(reverse?points:points.reverse());
          if (continuousWire(path)) return path;
          continue;
        }
        function move(next, nh, direction, edgeNode, level, length) {
          const sign=next>=n?1:-1, bits=(sign>0)!==reverse?1:2;
          let congestion=0;
          // Start a turn with the entire minimum straight run. Otherwise a
          // cheaper but too-short arrival at the same cell can hide a legal turn.
          for (;;) {
            if (support && !(support[direction][edgeNode]&bits)) return;
            const blocked=masks[direction][edgeNode] & (1<<level);
            if ((blocked && (!soft || soft.fixed[direction][edgeNode] & (1<<level))) ||
                (level<guardLevels && pins[direction][edgeNode])) return;
            if(blocked) congestion+=soft.penalty;
            if (minimumRun===undefined || dir===direction || direction===2 || length>=minRun-EPS) break;
            const coords=direction===0?x:z, idx=direction===0?next%nx:Math.floor(next/nx);
            if (idx+sign<0 || idx+sign>=coords.length) return;
            const step=direction===0?sign:sign*nx;
            edgeNode=Math.min(next,next+step); next+=step;
            length+=Math.abs(coords[idx+sign]-coords[idx]);
          }
          const child = (nh*area+next)*3+direction;
          if (closed[child] === run) return;
          // A down-and-back spur cannot split a bridge into two physical spans.
          if (parent[state]>=0 && Math.floor(parent[state]/3)===Math.floor(child/3)) return;
          if (dir !== 2 && dir !== direction && straight[state]<minRun-EPS) return;
          const span = nh===0 ? 0 : bridgeSpan[state]+(direction===2 ? 0 : length);
          if (span > bridgeLimit+EPS) return;
          const weight = direction === 2 ? 1.25 : 1+h*0.8;
          const bend = dir !== direction ? bendCost : 0;
          const ng = g[state]+weight*length+bend+congestion;
          if (seen[child] === run && ng >= g[child]-EPS) return;
          seen[child] = run; g[child] = ng; parent[child] = state; bridgeSpan[child] = span; straight[child] = (dir===direction ? straight[state] : 0) + length;
          const remaining = Math.abs(tx-x[next%nx])+Math.abs(tz-z[Math.floor(next/nx)])+nh*RISE;
          heap.push(child,ng+1.17*remaining);
        }
        if (ix+1<nx) move(n+1,h,0,n,h,x[ix+1]-x[ix]);
        if (ix>0) move(n-1,h,0,n-1,h,x[ix]-x[ix-1]);
        if (iz+1<nz) move(n+nx,h,1,n,h,z[iz+1]-z[iz]);
        if (iz>0) move(n-nx,h,1,n-nx,h,z[iz]-z[iz-1]);
        if (h+1<LEVELS) move(n,h+1,2,n,h,RISE);
        if (h>0) move(n,h-1,2,n,h-1,RISE);
      }
      return null;
    };
  }

  function wireCost(path) {
    let cost = 20*path.length;
    for (let j=1; j<path.length; j++) {
      const a = path[j-1], b = path[j];
      const h = Math.max(0,(a[1]-BASE)/RISE);
      cost += (Math.abs(b[0]-a[0])+Math.abs(b[2]-a[2]))*(1+2.8*h)+1.25*Math.abs(b[1]-a[1]);
    }
    return cost;
  }

  // Move complete runs in their plane, or replace a dogleg with a shortest
  // orthogonal connection. A moved corner must still clear the occupied grid.
  function polishRoute(grid,wire,initial,cost,accept=()=>true) {
    const support=grid.supportFor(wire), cache=new Map();
    const axes=[grid.x,[0,BASE,layerY(1),layerY(2)],grid.z];
    function clear(a,b) {
      const key=a.join(',')+'>'+b.join(',');
      if (cache.has(key)) return cache.get(key);
      const k=a.findIndex((v,i)=>v!==b[i]);
      if (k<0 || a.some((v,i)=>i!==k && v!==b[i])) return false;
      const dir=k===0?0:k===1?2:1, sign=Math.sign(b[k]-a[k]);
      const bits=sign>0?1:2;
      const start=sign>0?a:b, end=sign>0?b:a;
      let n=grid.index([start[0],start[2]]), h=Math.max(0,Math.round((start[1]-BASE)/RISE));
      let ok=true;
      const values=axes[k], step=k===0?1:grid.nx;
      for (let i=lowerBound(values,start[k]);values[i]<end[k]-EPS;i++) {
        if (k===1 && values[i]===0) continue;
        if ((support && !(support[dir][n]&bits)) || (grid.masks[dir][n]&(1<<h))) {ok=false;break;}
        if (k===1) h++;
        else n+=step;
      }
      cache.set(key,ok);
      return ok;
    }
    let path=initial, bestCost=cost(path);
    for (let pass=0;pass<12;pass++) {
      const source=path, last=source.length-1;
      function tryPath(points) {
        const candidate=simplify(points), final=candidate.length-1;
        if (final<3 || candidate[1][1]===0 || candidate[final-1][1]===0) return;
        const value=cost(candidate);
        if (value>=bestCost-EPS) return;
        let bridge=0;
        for (let j=1;j<=final;j++) {
          const a=candidate[j-1],b=candidate[j];
          if ((j===1 || j===final) && (a[0]!==b[0] || a[2]!==b[2])) return;
          if (j>1 && j<final && (a[1]===0 || b[1]===0)) return;
          if (!clear(a,b)) return;
          if (Math.min(a[1],b[1])<=BASE+EPS) bridge=0;
          else bridge+=Math.abs(a[0]-b[0])+Math.abs(a[2]-b[2]);
          if (bridge>BRIDGE_LIMIT+EPS) return;
        }
        if (!continuousWire(candidate) || !accept(candidate)) return;
        path=candidate; bestCost=value;
      }
      for(let i=1;i<last;i++) {
        for(let j=i+2;j<last;j++) {
          const a=source[i],b=source[j], moves=[0,1,2].filter(k=>a[k]!==b[k]);
          const prefix=source.slice(0,i+1), suffix=source.slice(j);
          function join(p,left,via) {
            if (left.length<2) {tryPath([...prefix,...via,...suffix]);return;}
            for (const k of left) {
              const corner=p.slice(); corner[k]=b[k];
              join(corner,left.filter(axis=>axis!==k),[...via,corner]);
            }
          }
          join(a,moves,[]);
        }
        const k=source[i].findIndex((v,axis)=>v!==source[i-1][axis]);
        let end=i;
        while (end<last && source[end+1][k]===source[i][k]) end++;
        if (end===last || end===i) continue;
        const v=source[i][k], values=axes[k], index=lowerBound(values,v);
        const options=new Set([source[i-1][k],source[end+1][k],...values.slice(Math.max(0,index-4),index+5)]);
        for (const dest of options) {
          if (dest===v || (k===1 && dest===0)) continue;
          const points=source.slice();
          for (let j=i;j<=end;j++) {points[j]=source[j].slice();points[j][k]=dest;}
          tryPath(points);
        }
      }
      if (source===path) break;
    }
    return path;
  }

  function routeSixBoard(model) {
    if (!model.wires.length) {
      const routes = []; routes.report = checkSixBoardRoutes(model,routes); return routes;
    }
    const routes = Array(model.wires.length).fill(null);
    const length = w => Math.abs(w.from[0]-w.to[0])+Math.abs(w.from[1]-w.to[1]);
    // Reserve long routes before local links occupy their approach lanes.
    const routeOrder=(a,b)=>(length(b.wire)>110)-(length(a.wire)>110) ||
      length(a.wire)-length(b.wire) || a.i-b.i;
    const order=model.wires.map((wire,i)=>({wire,i}));
    const failures=new Map();
    for (let trial=0;trial<40;trial++) {
      const guardLevels=LEVELS;
      order.sort((a,b)=>(failures.get(b.i)||0)-(failures.get(a.i)||0) || routeOrder(a,b));
      const grid = makeGrid(model), find = makeSearch(grid);
      const use = (p,delta) => {
        for (let j=1; j<p.length; j++) grid.occupy(p[j-1],p[j],delta);
      };
      routes.fill(null);
      for (const {wire,i} of order) {
        grid.terminal(wire.from,-1); grid.terminal(wire.to,-1);
        grid.externalContact(wire,-1);
        const path = find(wire,guardLevels,BRIDGE_LIMIT) || find(wire,guardLevels,BRIDGE_LIMIT,true);
        grid.externalContact(wire,1);
        if (path) {
          routes[i] = path;
          use(path,1);
        } else {
          grid.terminal(wire.from,1); grid.terminal(wire.to,1);
        }
      }
      if (routes.some(p => p === null)) {
        routes.forEach((p,i)=>{ if (!p) failures.set(i,(failures.get(i)||0)+1); });
        continue;
      }
      // Revisit the expensive routes after all insertion columns have been released.
      // Other wires remain in the occupancy grid throughout each replacement.
      for (let pass=0; pass<4; pass++) {
        let improved=false;
        const byCost=order.slice().sort((a,b)=>wireCost(routes[b.i])-wireCost(routes[a.i]));
        for (const {wire,i} of byCost) {
          use(routes[i],-1);
          grid.externalContact(wire,-1);
          for (const reverse of [false,true]) {
            const alternate=find(wire,0,BRIDGE_LIMIT,reverse);
            if (alternate && wireCost(alternate)<wireCost(routes[i])-EPS) {
              routes[i]=alternate;
              improved=true;
            }
          }
          grid.externalContact(wire,1);
          use(routes[i],1);
        }
        if (!improved) break;
      }
      break;
    }
    routes.report = checkSixBoardRoutes(model,routes);
    return routes;
  }

  // Keep the sockets fixed. A positive congestion penalty also searches through
  // occupied lanes, then attempts to relocate the displaced wires as one group.
  function refineSixBoardRoutes(model,seed,{
    minimumRun=5.08,bendCost=38,passes=4,congestionPenalty=0,shortPenalty=650,lengthWeight=0
  }={}) {
    const initial=checkSixBoardRoutes(model,seed);
    if (!initial.ok) throw new Error('The seed routes must pass the geometry check.');
    const grid=makeGrid(model), find=makeSearch(grid), routes=seed.slice();
    const occupy=(path,delta)=>{
      for (let j=1;j<path.length;j++) grid.occupy(path[j-1],path[j],delta,GAP,-1,flatDiagonal(path[j-1],path[j]));
    };
    function cost(path) {
      let value=wireCost(path)+42*(path.length-2)+90*Math.max(0,path.length-18);
      let total=0;
      for(let j=1;j<path.length;j++) total+=Math.abs(path[j][0]-path[j-1][0])+
        Math.abs(path[j][1]-path[j-1][1])+Math.abs(path[j][2]-path[j-1][2]);
      value+=lengthWeight*total+4*Math.max(0,total-320)+12*Math.max(0,total-440);
      for (let j=2;j<path.length-1;j++) {
        const a=path[j-1], b=path[j];
        const rise=Math.abs(a[1]-b[1]);
        if (rise) value+=rise<2?55:20;
        else {
          const length=Math.abs(a[0]-b[0])+Math.abs(a[2]-b[2]);
          if (length<=2.54+EPS) value+=shortPenalty;
          else if (length<5.08-EPS) value+=120;
        }
      }
      return value;
    }
    const fixed=grid.masks.map(mask=>mask.slice());
    const emptyGrid={...grid,masks:fixed};
    routes.forEach(path=>occupy(path,1));
    const segmentBoxes=path=>path.slice(1).map((p,j)=>box(p,path[j]));
    const bounds=routes.map(segmentBoxes);
    // The grid searches orthogonal moves. Leave validated direct diagonal
    // jumpers fixed as obstacles on every refinement pass.
    const fixedRoutes=routes.map(path=>path.length===4 && flatDiagonal(path[1],path[2]));
    function negotiate(i,candidate) {
      const boxes=segmentBoxes(candidate);
      const blocked=[];
      for(let j=0;j<routes.length;j++) if (j!==i && bounds[j].some(b=>boxes.some(c=>distance2(b,c)<GAP*GAP-EPS))) {
        if (fixedRoutes[j]) return false;
        blocked.push(j);
        if (blocked.length>7) return false;
      }
      blocked.sort((a,b)=>routes[b].length-routes[a].length);
      for(const j of blocked) occupy(routes[j],-1);
      occupy(candidate,1);
      const replacements=[];
      let delta=cost(candidate)-cost(routes[i]);
      for(const j of blocked) {
        const wire=model.wires[j];
        grid.externalContact(wire,-1);
        let next=null;
        for(const reverse of [false,true]) {
          const found=find(wire,0,BRIDGE_LIMIT,reverse,minimumRun,bendCost);
          if(found && (!next || cost(found)<cost(next))) next=found;
        }
        if(!next) for(const reverse of [false,true]) {
          next=find(wire,0,BRIDGE_LIMIT,reverse,2.54,bendCost);
          if(next) break;
        }
        grid.externalContact(wire,1);
        if(!next) break;
        replacements.push(next); occupy(next,1);
        delta+=cost(next)-cost(routes[j]);
      }
      const accept=replacements.length===blocked.length && delta<-EPS;
      occupy(candidate,-1);
      // The candidate is installed by the caller. Restore every displaced
      // original if even one of the replacement paths failed.
      blocked.forEach((j,k)=>{
        if (accept) {
          routes[j]=replacements[k];
          bounds[j]=segmentBoxes(routes[j]);
        } else {
          if(replacements[k]) occupy(replacements[k],-1);
          occupy(routes[j],1);
        }
      });
      return accept;
    }
    for (let pass=0;pass<passes;pass++) {
      let changed=false;
      const order=routes.map((path,i)=>({i,value:cost(path)})).sort((a,b)=>b.value-a.value);
      for (const {i} of order) {
        if (fixedRoutes[i]) continue;
        const wire=model.wires[i], original=routes[i];
        occupy(original,-1);
        grid.externalContact(wire,-1);
        routes[i]=polishRoute(grid,wire,original,cost);
        for (const reverse of [false,true]) {
          const candidate=find(wire,0,BRIDGE_LIMIT,reverse,minimumRun,bendCost);
          if (candidate && cost(candidate)<cost(routes[i])-EPS) routes[i]=candidate;
        }
        if(congestionPenalty) {
          grid.terminal(wire.from,-1);grid.terminal(wire.to,-1);
          for(const reverse of [false,true]) {
            const candidate=find(wire,1,BRIDGE_LIMIT,reverse,minimumRun,bendCost,{fixed,penalty:congestionPenalty});
            if(candidate && cost(candidate)<cost(routes[i])-EPS && negotiate(i,candidate)) routes[i]=candidate;
          }
          grid.terminal(wire.from,1);grid.terminal(wire.to,1);
          const hasShort=routes[i].some((b,j)=>{
            const a=routes[i][j-1];
            return a && a[1]===b[1] && Math.abs(a[0]-b[0])+Math.abs(a[2]-b[2])<=2.54+EPS;
          });
          if(hasShort) polishRoute(emptyGrid,wire,routes[i],cost,candidate=>{
            if(!negotiate(i,candidate)) return false;
            routes[i]=candidate;
            return true;
          });
        }
        grid.externalContact(wire,1);
        occupy(routes[i],1);
        bounds[i]=segmentBoxes(routes[i]);
        if (routes[i]!==original) changed=true;
      }
      if (!changed) break;
    }
    routes.report=checkSixBoardRoutes(model,routes);
    return routes;
  }

  const target = typeof window === 'undefined' ? globalThis : window;
  target.SIX_WIRE_RADIUS = WIRE_RADIUS;
  target.SIX_LEAD_RADIUS = LEAD_RADIUS;
  target.sixLeadPath = sixLeadPath;
  target.routeSixBoard = routeSixBoard;
  target.refineSixBoardRoutes = refineSixBoardRoutes;
  target.checkSixBoardRoutes = checkSixBoardRoutes;
})();
