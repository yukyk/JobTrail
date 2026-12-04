import { Router, type RequestHandler } from 'express'
import { requireAuth } from '../../middleware/auth.js'
import { validateBody } from '../../middleware/validate.js'
import type { Reminders } from '../../queues/reminders.js'
import type { ApplicationDocument } from './application.model.js'
import { createSchema, listSchema, noteSchema, updateSchema } from './applications.schemas.js'
import * as service from './applications.service.js'

/** Matches applicationSchema in client/src/api/contract.ts. */
const toResponse = (a: ApplicationDocument) => ({
  id: a.id,
  jobId: a.jobId ? String(a.jobId) : null,
  title: a.title,
  company: a.company,
  url: a.url ?? null,
  location: a.location ?? null,
  status: a.status,
  appliedAt: a.appliedAt?.toISOString() ?? null,
  followUpAt: a.followUpAt?.toISOString() ?? null,
  resumeVersion: a.resumeVersion ?? null,
  contact: a.contact ?? null,
  notes: a.notes.map(({ text, at }) => ({ text, at: at.toISOString() })),
  statusHistory: a.statusHistory.map(({ from, to, at }) => ({
    from: from ?? null,
    to,
    at: at.toISOString(),
  })),
  updatedAt: a.updatedAt.toISOString(),
})

export function applicationRoutes(jwtSecret: string, once: RequestHandler, reminders: Reminders) {
  const router = Router()
  router.use('/applications', requireAuth(jwtSecret))

  router.get('/applications/summary', async (_req, res) => {
    res.json(await service.summarize(res.locals.userId))
  })

  router.get('/applications', async (req, res) => {
    const page = await service.listApplications(res.locals.userId, listSchema.parse(req.query))
    res.json({ data: page.applications.map(toResponse), nextCursor: page.nextCursor })
  })

  router.post('/applications', validateBody(createSchema), once, async (req, res) => {
    const { application, created } = await service.createApplication(res.locals.userId, req.body)
    res.status(created ? 201 : 200).json(toResponse(application))
  })

  router.get('/applications/:id', async (req, res) => {
    res.json(toResponse(await service.findOwned(res.locals.userId, String(req.params.id))))
  })

  router.patch('/applications/:id', validateBody(updateSchema), async (req, res) => {
    const id = String(req.params.id)
    const application = await service.updateApplication(res.locals.userId, id, req.body)
    if (req.body.followUpAt !== undefined) {
      await reminders.schedule(application.id, application.followUpAt ?? null)
    }
    res.json(toResponse(application))
  })

  router.post('/applications/:id/notes', validateBody(noteSchema), async (req, res) => {
    const id = String(req.params.id)
    res.json(toResponse(await service.addNote(res.locals.userId, id, req.body.text)))
  })

  router.delete('/applications/:id', async (req, res) => {
    const id = String(req.params.id)
    await service.removeApplication(res.locals.userId, id)
    await reminders.cancel(id)
    res.json({})
  })

  return router
}
