
export type AssignmentConstraintMode = "strict" | "relaxed";

export interface AssignmentFlowOptions {
  preferredPairs?: Array<[string, string]>;
  studentGroups?: Record<string, string>;
  maximizeDiversity?: boolean;
}

export interface AssignmentFlowResult {
  success: boolean;
  pairs: [string, string][];
  constraintMode: AssignmentConstraintMode;
  fallbackUsed: boolean;
  reason?: string;
}

class FlowNetwork {
  adj: Record<string, string[]> = {};
  capacity: Record<string, Record<string, number>> = {};

  addEdge(u: string, v: string, cap: number) {
    if (!this.adj[u]) this.adj[u] = [];
    if (!this.adj[v]) this.adj[v] = [];
    this.adj[u].push(v);
    this.adj[v].push(u);
    if (!this.capacity[u]) this.capacity[u] = {};
    if (!this.capacity[v]) this.capacity[v] = {};
    this.capacity[u][v] = cap;
    this.capacity[v][u] = 0;
  }

  bfs(s: string, t: string, parent: Record<string, string>): boolean {
    const visited = new Set<string>();
    const queue: string[] = [s];
    visited.add(s);
    while (queue.length) {
      const u = queue.shift()!;
      for (const v of this.adj[u]) {
        if (!visited.has(v) && this.capacity[u][v] > 0) {
          visited.add(v);
          parent[v] = u;
          if (v === t) return true;
          queue.push(v);
        }
      }
    }
    return false;
  }

  maxFlow(s: string, t: string): [number, [string, string][]] {
    const parent: Record<string, string> = {};
    let flow = 0;
    const assignments: [string, string][] = [];

    while (this.bfs(s, t, parent)) {
      let pathFlow = Infinity;
      let v = t;
      while (v !== s) {
        const u = parent[v];
        pathFlow = Math.min(pathFlow, this.capacity[u][v]);
        v = u;
      }

      v = t;
      while (v !== s) {
        const u = parent[v];
        this.capacity[u][v] -= pathFlow;
        this.capacity[v][u] += pathFlow;
        v = u;
      }

      flow += pathFlow;
    }

    for (const u in this.adj) {
      for (const v of this.adj[u]) {
        if (u.startsWith("E_") && v.startsWith("R_") && this.capacity[v][u] === 1) {
          assignments.push([u.slice(2), v.slice(2)]);
        }
      }
    }

    return [flow, assignments];
  }
}

type CostEdge = {
  to: string;
  rev: number;
  cap: number;
  cost: number;
};

class CostFlowNetwork {
  graph: Record<string, CostEdge[]> = {};

  addVertex(node: string) {
    if (!this.graph[node]) this.graph[node] = [];
  }

  addEdge(from: string, to: string, cap: number, cost: number) {
    this.addVertex(from);
    this.addVertex(to);

    const forward: CostEdge = { to, rev: this.graph[to].length, cap, cost };
    const backward: CostEdge = { to: from, rev: this.graph[from].length, cap: 0, cost: -cost };

    this.graph[from].push(forward);
    this.graph[to].push(backward);
  }

  minCostMaxFlow(source: string, sink: string, requiredFlow: number): [number, [string, string][]] {
    const nodes = Object.keys(this.graph);
    let totalFlow = 0;
    const assignments: [string, string][] = [];

    while (totalFlow < requiredFlow) {
      const dist: Record<string, number> = {};
      const parentNode: Record<string, string> = {};
      const parentEdgeIndex: Record<string, number> = {};
      const inQueue = new Set<string>();
      const queue: string[] = [source];

      for (const node of nodes) dist[node] = Infinity;
      dist[source] = 0;
      inQueue.add(source);

      while (queue.length) {
        const u = queue.shift()!;
        inQueue.delete(u);

        for (let i = 0; i < this.graph[u].length; i++) {
          const edge = this.graph[u][i];
          if (edge.cap <= 0) continue;
          const nd = dist[u] + edge.cost;
          if (nd < (dist[edge.to] ?? Infinity)) {
            dist[edge.to] = nd;
            parentNode[edge.to] = u;
            parentEdgeIndex[edge.to] = i;
            if (!inQueue.has(edge.to)) {
              queue.push(edge.to);
              inQueue.add(edge.to);
            }
          }
        }
      }

      if (!Number.isFinite(dist[sink])) break;

      let addFlow = requiredFlow - totalFlow;
      let v = sink;
      while (v !== source) {
        const u = parentNode[v];
        const edge = this.graph[u][parentEdgeIndex[v]];
        addFlow = Math.min(addFlow, edge.cap);
        v = u;
      }

      v = sink;
      while (v !== source) {
        const u = parentNode[v];
        const edgeIndex = parentEdgeIndex[v];
        const edge = this.graph[u][edgeIndex];
        edge.cap -= addFlow;
        this.graph[v][edge.rev].cap += addFlow;
        v = u;
      }

      totalFlow += addFlow;
    }

    for (const u of Object.keys(this.graph)) {
      if (!u.startsWith("E_")) continue;
      for (const edge of this.graph[u]) {
        if (edge.to.startsWith("R_") && this.graph[edge.to][edge.rev].cap > 0) {
          assignments.push([u.slice(2), edge.to.slice(2)]);
        }
      }
    }

    return [totalFlow, assignments];
  }
}

function buildRelaxedAssignments(
  studentIds: string[],
  k: number,
  options: AssignmentFlowOptions = {}
): [boolean, [string, string][]] {
  const source = "SRC";
  const sink = "SNK";
  const G = new CostFlowNetwork();
  const preferredPairs = new Set((options.preferredPairs ?? []).map(([u, v]) => `${u}:${v}`));
  const orderedStudentIds = [...studentIds].sort();
  const indexByStudent = new Map(orderedStudentIds.map((sid, index) => [sid, index]));

  for (const sid of studentIds) {
    G.addEdge(source, `E_${sid}`, k, 0);
    G.addEdge(`R_${sid}`, sink, k, 0);
  }

  for (const u of studentIds) {
    for (const v of studentIds) {
      if (u === v) continue;

      const sameGroup =
        options.studentGroups &&
        options.studentGroups[u] !== undefined &&
        options.studentGroups[v] !== undefined &&
        options.studentGroups[u] === options.studentGroups[v];
      const preferred = preferredPairs.has(`${u}:${v}`);
      const distance = Math.abs((indexByStudent.get(u) ?? 0) - (indexByStudent.get(v) ?? 0));

      let cost = 0;
      if (preferred) cost -= 20;
      if (options.maximizeDiversity) {
        cost += sameGroup ? 8 : 0;
        cost += Math.max(0, 3 - distance);
      }

      G.addEdge(`E_${u}`, `R_${v}`, 1, cost);
    }
  }

  const [flow, pairs] = G.minCostMaxFlow(source, sink, studentIds.length * k);
  return [flow === studentIds.length * k, pairs];
}

function buildStrictAssignments(studentIds: string[], k: number): [boolean, [string, string][], string?] {
  const n = studentIds.length;
  const maxStrictK = Math.floor((n - 1) / 2);

  if (k > maxStrictK) {
    return [
      false,
      [],
      `Strict anti-mutual assignment is impossible when k=${k} and n=${n}. Maximum strict k is ${maxStrictK}.`,
    ];
  }

  const orderedStudentIds = [...studentIds].sort();
  const pairs: [string, string][] = [];

  for (let i = 0; i < n; i++) {
    for (let offset = 1; offset <= k; offset++) {
      const evaluatee = orderedStudentIds[(i + offset) % n];
      pairs.push([orderedStudentIds[i], evaluatee]);
    }
  }

  return [true, pairs];
}

export function assignEvaluationsFlow(
  studentIds: string[],
  k: number,
  constraintMode: AssignmentConstraintMode = "strict",
  options: AssignmentFlowOptions = {}
): AssignmentFlowResult {
  const n = studentIds.length;

  if (n === 0 || k < 1) {
    return {
      success: false,
      pairs: [],
      constraintMode,
      fallbackUsed: false,
      reason: "At least one student and one evaluation per student are required.",
    };
  }

  if (constraintMode === "strict") {
    const [strictSuccess, strictPairs, reason] = buildStrictAssignments(studentIds, k);
    return {
      success: strictSuccess,
      pairs: strictPairs,
      constraintMode: "strict",
      fallbackUsed: false,
      reason,
    };
  }

  const [success, pairs] = buildRelaxedAssignments(studentIds, k, options);
  return {
    success,
    pairs,
    constraintMode: "relaxed",
    fallbackUsed: false,
    reason: success
      ? undefined
      : `Unable to assign ${k} evaluations per student with the relaxed flow.`,
  };
}
