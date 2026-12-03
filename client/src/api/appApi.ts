import { createApi } from '@reduxjs/toolkit/query/react'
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

export const appApi = createApi({
  reducerPath: 'appApi',
  baseQuery: baseQueryWithReauth,
  endpoints: (builder) => ({
    searchJobs: builder.query<CursorPage<Job>, JobsSearchParams>({
      query: (params) => ({ url: '/jobs/search', params }),
    }),
    getJob: builder.query<Job, string>({
      query: (id) => `/jobs/${id}`,
    }),

    listSavedSearches: builder.query<SavedSearch[], void>({
      query: () => '/saved-searches',
    }),
    createSavedSearch: builder.mutation<SavedSearch, SavedSearchInput>({
      query: (body) => ({ url: '/saved-searches', method: 'POST', body }),
    }),
    updateSavedSearch: builder.mutation<SavedSearch, { id: string; patch: Partial<SavedSearchInput> }>({
      query: ({ id, patch }) => ({ url: `/saved-searches/${id}`, method: 'PATCH', body: patch }),
    }),
    deleteSavedSearch: builder.mutation<void, string>({
      query: (id) => ({ url: `/saved-searches/${id}`, method: 'DELETE' }),
    }),
    listMatches: builder.query<CursorPage<SearchMatch>, string>({
      query: (savedSearchId) => `/saved-searches/${savedSearchId}/matches`,
    }),
    markMatchesSeen: builder.mutation<void, string>({
      query: (savedSearchId) => ({
        url: `/saved-searches/${savedSearchId}/matches/seen`,
        method: 'POST',
      }),
    }),

    getApplicationsSummary: builder.query<ApplicationSummary, void>({
      query: () => '/applications/summary',
    }),
    listApplications: builder.query<CursorPage<Application>, { status?: string } | void>({
      query: (params) => ({ url: '/applications', params: params ?? undefined }),
    }),
    createApplication: builder.mutation<Application, CreateApplicationRequest>({
      query: (body) => ({ url: '/applications', method: 'POST', body }),
    }),
    getApplication: builder.query<Application, string>({
      query: (id) => `/applications/${id}`,
    }),
    updateApplication: builder.mutation<Application, { id: string; patch: UpdateApplicationRequest }>({
      query: ({ id, patch }) => ({ url: `/applications/${id}`, method: 'PATCH', body: patch }),
    }),
    deleteApplication: builder.mutation<void, string>({
      query: (id) => ({ url: `/applications/${id}`, method: 'DELETE' }),
    }),
    addApplicationNote: builder.mutation<Application, { id: string; text: string }>({
      query: ({ id, text }) => ({ url: `/applications/${id}/notes`, method: 'POST', body: { text } }),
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
  useListApplicationsQuery,
  useCreateApplicationMutation,
  useGetApplicationQuery,
  useUpdateApplicationMutation,
  useDeleteApplicationMutation,
  useAddApplicationNoteMutation,
} = appApi
