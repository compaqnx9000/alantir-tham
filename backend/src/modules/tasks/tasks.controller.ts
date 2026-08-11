import { Request, Response, Router } from 'express';
import * as tasks from './tasks.service';
import { listSopTemplates } from '../sop/sop.service';
import { requireAuth } from '../../middleware/auth.middleware';

const router = Router();
router.use(requireAuth);

/** GET /api/tasks/assignees — operators available for assignment */
router.get('/assignees', async (_req: Request, res: Response) => {
  try {
    const data = await tasks.listAssignees();
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** GET /api/tasks/sop-templates */
router.get('/sop-templates', async (_req: Request, res: Response) => {
  try {
    const data = await listSopTemplates();
    res.json({ ok: true, data });
  } catch (err: any) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/** GET /api/tasks?alertId=&objectId=&investigationId=&status=&limit= */
router.get('/', async (req: Request, res: Response) => {
  try {
    const data = await tasks.listTasks({
      alertId: typeof req.query.alertId === 'string' ? req.query.alertId : undefined,
      objectId: typeof req.query.objectId === 'string' ? req.query.objectId : undefined,
      investigationId:
        typeof req.query.investigationId === 'string' ? req.query.investigationId : undefined,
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
      investigationId: body.investigationId ?? body.investigation_id,
      assignee: body.assignee,
      dueAt: body.dueAt ?? body.due_at,
      notes: body.notes,
      status: body.status,
      sopTemplateId: body.sopTemplateId ?? body.sop_template_id,
      sopProgress: body.sopProgress ?? body.sop_progress,
      priority: body.priority,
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
      investigationId: body.investigationId ?? body.investigation_id,
      sopTemplateId: body.sopTemplateId ?? body.sop_template_id,
    });
    res.status(201).json({ ok: true, data: row });
  } catch (err: any) {
    const status = /not found/i.test(err.message) ? 404 : 400;
    res.status(status).json({ ok: false, message: err.message });
  }
});

/** PATCH /api/tasks/:id/sop/:stepId — toggle checklist step */
router.patch('/:id/sop/:stepId', async (req: Request, res: Response) => {
  try {
    const done = req.body?.done;
    const row = await tasks.toggleSopStep(
      req.params.id,
      req.params.stepId,
      typeof done === 'boolean' ? done : undefined
    );
    if (!row) return res.status(404).json({ ok: false, message: 'Not found' });
    res.json({ ok: true, data: row });
  } catch (err: any) {
    res.status(400).json({ ok: false, message: err.message });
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
      investigationId: body.investigationId ?? body.investigation_id,
      sopProgress: body.sopProgress ?? body.sop_progress,
      priority: body.priority,
    });
    if (!row) return res.status(404).json({ ok: false, message: 'Not found' });
    res.json({ ok: true, data: row });
  } catch (err: any) {
    res.status(400).json({ ok: false, message: err.message });
  }
});

export default router;
