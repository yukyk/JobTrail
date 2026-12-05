import { createApi, type FetchArgs, type FetchBaseQueryError } from '@reduxjs/toolkit/query/react'
import { baseQueryWithReauth } from './baseApi'
import type {
  Application,
  ApplicationSummary,
  CreateApplicationRequest,
  Job,
  JobsSearchParams,
  SavedSearch,
  SavedSearchInput,
  SearchMatch,
  UpdateApplicationRequest,
} from './contract'

interface CursorPage<T> {
  data: T[]
  nextCursor: string | null
}

type Request = (
  args: FetchArgs,
) =>
  | PromiseLike<{ data?: unknown; error?: FetchBaseQueryError }>
  | { data?: unknown; error?: FetchBaseQueryError }

/** Follows every cursor. One failed page fails the whole list, so nothing is silently missing. */
async function allPages<T>(request: Request, url: string, limit: number) {
  const items: T[] = []
  let cursor: string | null = null
  do {
    const result = await request({ url, params: { limit, ...(cursor && { cursor }) } })
    if (result.error) return { error: result.error }
    const page = result.data as CursorPage<T>
    items.push(...page.data)
    cursor = page.nextCursor
  } while (cursor)
  return { data: items }
}

export const appApi = createApi({
  reducerPath: 'appApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Applications', 'SavedSearches', 'Matches'],
  endpoints: (builder) => ({
    searchJobs: builder.query<CursorPage<Job> & { partial?: boolean }, JobsSearchParams>({
      query: (params) => ({ url: '/jobs/search', params }),
    }),
    getJob: builder.query<Job, string>({
      query: (id) => `/jobs/${id}`,
    }),

    listSavedSearches: builder.query<SavedSearch[], void>({
      query: () => '/saved-searches',
      providesTags: ['SavedSearches'],
    }),
    createSavedSearch: builder.mutation<SavedSearch, SavedSearchInput>({
      query: (body) => ({ url: '/saved-searches', method: 'POST', body }),
      invalidatesTags: ['SavedSearches', 'Matches'],
    }),
    updateSavedSearch: builder.mutation<
      SavedSearch,
      { id: string; patch: Partial<SavedSearchInput> }
    >({
      query: ({ id, patch }) => ({ url: `/saved-searches/${id}`, method: 'PATCH', body: patch }),
      invalidatesTags: ['SavedSearches', 'Matches'],
    }),
    deleteSavedSearch: builder.mutation<void, string>({
      query: (id) => ({ url: `/saved-searches/${id}`, method: 'DELETE' }),
      invalidatesTags: ['SavedSearches', 'Matches'],
    }),
    listMatches: builder.query<SearchMatch[], string>({
      queryFn: (savedSearchId, _api, _extraOptions, baseQuery) =>
        allPages<SearchMatch>(baseQuery, `/saved-searches/${savedSearchId}/matches`, 50),
      providesTags: ['Matches'],
    }),
    markMatchesSeen: builder.mutation<void, string>({
      query: (savedSearchId) => ({
        url: `/saved-searches/${savedSearchId}/matches/seen`,
        method: 'POST',
      }),
      invalidatesTags: ['Matches'],
    }),

    getApplicationsSummary: builder.query<ApplicationSummary, void>({
      query: () => '/applications/summary',
      providesTags: ['Applications'],
    }),
    /** The board and dashboard need every application, so all pages are followed. */
    listAllApplications: builder.query<Application[], void>({
      queryFn: (_arg, _api, _extraOptions, baseQuery) =>
        allPages<Application>(baseQuery, '/applications', 100),
      providesTags: ['Applications'],
    }),
    createApplication: builder.mutation<
      Application,
      CreateApplicationRequest & { idempotencyKey?: string }
    >({
      query: ({ idempotencyKey, ...body }) => ({
        url: '/applications',
        method: 'POST',
        body,
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      }),
      invalidatesTags: ['Applications'],
    }),
    getApplication: builder.query<Application, string>({
      query: (id) => `/applications/${id}`,
      providesTags: ['Applications'],
    }),
    updateApplication: builder.mutation<
      Application,
      { id: string; patch: UpdateApplicationRequest }
    >({
      query: ({ id, patch }) => ({ url: `/applications/${id}`, method: 'PATCH', body: patch }),
      invalidatesTags: ['Applications'],
    }),
    deleteApplication: builder.mutation<void, string>({
      query: (id) => ({ url: `/applications/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Applications'],
    }),
    addApplicationNote: builder.mutation<Application, { id: string; text: string }>({
      query: ({ id, text }) => ({
        url: `/applications/${id}/notes`,
        method: 'POST',
        body: { text },
      }),
      invalidatesTags: ['Applications'],
    }),
  }),
})

export const {
  useSearchJobsQuery,
  useLazySearchJobsQuery,
  useGetJobQuery,
  useListSavedSearchesQuery,
  useCreateSavedSearchMutation,
  useUpdateSavedSearchMutation,
  useDeleteSavedSearchMutation,
  useListMatchesQuery,
  useMarkMatchesSeenMutation,
  useGetApplicationsSummaryQuery,
  useListAllApplicationsQuery,
  useCreateApplicationMutation,
  useGetApplicationQuery,
  useUpdateApplicationMutation,
  useDeleteApplicationMutation,
  useAddApplicationNoteMutation,
} = appApi
