import { Router } from 'express'
import { requireAuth } from '../../middleware/auth.js'
import { validateBody } from '../../middleware/validate.js'
import { toJobResponse } from '../jobs/jobs.routes.js'
import type { SavedSearchDocument } from './savedSearch.model.js'
import { inputSchema, matchesQuerySchema, patchSchema } from './savedSearches.schemas.js'
import * as service from './savedSearches.service.js'

/** Matches savedSearchSchema in client/src/api/contract.ts. */
const toResponse = (s: SavedSearchDocument) => ({
  id: s.id,
  name: s.name,
  query: s.get('query') as string,
  location: s.location,
  remoteOnly: s.remoteOnly,
  sources: [...s.sources],
  notifyEmail: s.notifyEmail,
  lastRunAt: s.lastRunAt?.toISOString() ?? null,
})

export function savedSearchRoutes(jwtSecret: string) {
  const router = Router()
  router.use('/saved-searches', requireAuth(jwtSecret))

  router.get('/saved-searches', async (_req, res) => {
    res.json((await service.listSavedSearches(res.locals.userId)).map(toResponse))
  })

  router.post('/saved-searches', validateBody(inputSchema), async (req, res) => {
    const search = await service.createSavedSearch(res.locals.userId, req.body)
    res.status(201).json(toResponse(search))
  })

  router.patch('/saved-searches/:id', validateBody(patchSchema), async (req, res) => {
    const id = String(req.params.id)
    res.json(toResponse(await service.updateSavedSearch(res.locals.userId, id, req.body)))
  })

  router.delete('/saved-searches/:id', async (req, res) => {
    await service.removeSavedSearch(res.locals.userId, String(req.params.id))
    res.json({})
  })

  router.get('/saved-searches/:id/matches', async (req, res) => {
    const { limit, cursor } = matchesQuerySchema.parse(req.query)
    const id = String(req.params.id)
    const page = await service.listMatches(res.locals.userId, id, limit, cursor)
    res.json({
      data: page.matches.map(({ match, job }) => ({
        id: match.id,
        savedSearchId: String(match.savedSearchId),
        job: toJobResponse(job),
        seen: match.seen,
        createdAt: match.createdAt.toISOString(),
      })),
      nextCursor: page.nextCursor,
    })
  })

  router.post('/saved-searches/:id/matches/seen', async (req, res) => {
    await service.markSeen(res.locals.userId, String(req.params.id))
    res.json({})
  })

  return router
}
