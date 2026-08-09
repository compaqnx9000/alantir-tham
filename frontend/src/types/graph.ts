export interface GraphNode {
  id: string;
  type: string;
  label: string;
  data?: Record<string, any>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  /** 0–1 when provided by ontology links. */
  confidence?: number;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  centerId?: string;
}
