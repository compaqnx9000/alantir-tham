import { Request, Response, Router } from 'express';
import * as graph from './graph.service';
import type { GraphSource } from './graph.service';

const router = Router();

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
    const data = await graph.buildGraph(source, {
      centerId: center,
      depth: Number.isFinite(depth) ? depth : undefined,
      limit: Number.isFinite(limit) ? limit : undefined,
      relTypes,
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
    const data = await graph.getEntityContext(String(type), String(id));
    res.json(data);
  } catch (err: any) {
    const status = /not found/i.test(err.message) ? 404 : 500;
    res.status(status).json({ message: err.message });
  }
});

export default router;
