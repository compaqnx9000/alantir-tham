import { Request, Response, Router } from 'express';
import * as tasks from './tasks.service';

const router = Router();

/** GET /api/tasks?alertId=&objectId=&status=&limit= */
router.get('/', async (req: Request, res: Response) => {
  try {
    const data = await tasks.listTasks({
      alertId: typeof req.query.alertId === 'string' ? req.query.alertId : undefined,
      objectId: typeof req.query.objectId === 'string' ? req.query.objectId : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      limit: req.query.limit ? Number(req.query.limit) : 50,
    });
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** POST /api/tasks */
router.post('/', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const row = await tasks.createTask({
      title: body.title,
      alertId: body.alertId ?? body.alert_id,
      objectId: body.objectId ?? body.object_id,
      assignee: body.assignee,
      dueAt: body.dueAt ?? body.due_at,
      notes: body.notes,
      status: body.status,
    });
    res.status(201).json({ ok: true, data: row });
  } catch (err: any) {
    res.status(400).json({ ok: false, message: err.message });
  }
});

/** POST /api/tasks/from-alert/:alertId */
router.post('/from-alert/:alertId', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const row = await tasks.createTaskFromAlert(req.params.alertId, {
      assignee: body.assignee,
      notes: body.notes,
      objectId: body.objectId ?? body.object_id,
    });
    res.status(201).json({ ok: true, data: row });
  } catch (err: any) {
    const status = /not found/i.test(err.message) ? 404 : 400;
    res.status(status).json({ ok: false, message: err.message });
  }
});

/** PATCH /api/tasks/:id */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const row = await tasks.updateTask(req.params.id, {
      title: body.title,
      status: body.status,
      assignee: body.assignee,
      dueAt: body.dueAt ?? body.due_at,
      notes: body.notes,
      objectId: body.objectId ?? body.object_id,
    });
    if (!row) return res.status(404).json({ ok: false, message: 'Not found' });
    res.json({ ok: true, data: row });
  } catch (err: any) {
    res.status(400).json({ ok: false, message: err.message });
  }
});

export default router;
