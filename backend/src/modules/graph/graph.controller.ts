import { Request, Response, Router } from 'express';
import * as graph from './graph.service';
import type { GraphSource } from './graph.service';
import { requireAuth, requireAnyPermission } from '../../middleware/auth.middleware';

const router = Router();
router.use(requireAuth);
router.use(requireAnyPermission('analysis:read', 'view:all'));

function parseSource(raw: unknown): GraphSource {
  if (raw === 'legacy' || raw === 'all' || raw === 'ontology') return raw;
  return 'ontology';
}

function parseRelTypes(raw: unknown): string[] | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseAsOf(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

router.get('/', async (req: Request, res: Response) => {
  try {
    const source = parseSource(req.query.source);
    const center =
      typeof req.query.center === 'string'
        ? req.query.center
        : typeof req.query.object === 'string'
          ? req.query.object
          : undefined;
    const depth = req.query.depth != null ? Number(req.query.depth) : undefined;
    const limit = req.query.limit != null ? Number(req.query.limit) : undefined;
    const relTypes = parseRelTypes(req.query.relTypes);
    const asOf = parseAsOf(req.query.asOf);
    const minConfidenceRaw =
      req.query.minConfidence != null ? Number(req.query.minConfidence) : undefined;
    const minConfidence = Number.isFinite(minConfidenceRaw) ? minConfidenceRaw : undefined;
    const data = await graph.buildGraph(source, {
      centerId: center,
      depth: Number.isFinite(depth) ? depth : undefined,
      limit: Number.isFinite(limit) ? limit : undefined,
      relTypes,
      asOf,
      minConfidence,
    });
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/context', async (req: Request, res: Response) => {
  try {
    const { type, id } = req.query;
    if (!type || !id) {
      return res.status(400).json({ message: 'type and id are required' });
    }
    const asOf = parseAsOf(req.query.asOf);
    const data = await graph.getEntityContext(String(type), String(id), asOf);
    res.json(data);
  } catch (err: any) {
    const status = /not found/i.test(err.message) ? 404 : 500;
    res.status(status).json({ message: err.message });
  }
});

/** Shortest path on object_links between two ontology objects. */
router.get('/path', async (req: Request, res: Response) => {
  try {
    const from =
      typeof req.query.from === 'string'
        ? req.query.from
        : typeof req.query.fromId === 'string'
          ? req.query.fromId
          : '';
    const to =
      typeof req.query.to === 'string'
        ? req.query.to
        : typeof req.query.toId === 'string'
          ? req.query.toId
          : '';
    if (!from.trim() || !to.trim()) {
      return res.status(400).json({ message: 'from and to are required' });
    }
    const maxDepth = req.query.maxDepth != null ? Number(req.query.maxDepth) : undefined;
    const relTypes = parseRelTypes(req.query.relTypes);
    const asOf = parseAsOf(req.query.asOf);
    const minConfidenceRaw =
      req.query.minConfidence != null ? Number(req.query.minConfidence) : undefined;
    const minConfidence = Number.isFinite(minConfidenceRaw) ? minConfidenceRaw : undefined;
    const data = await graph.findOntologyPath({
      fromId: from.trim(),
      toId: to.trim(),
      maxDepth: Number.isFinite(maxDepth) ? maxDepth : undefined,
      relTypes,
      asOf,
      minConfidence,
    });
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
