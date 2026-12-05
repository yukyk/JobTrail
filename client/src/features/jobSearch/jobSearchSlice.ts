import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Job } from '../../api/contract'
import { clearCredentials, sessionExpired } from '../auth/authSlice'

export interface SearchFilters {
  q?: string
  location?: string
  remote?: boolean
  sources?: string[]
}

interface JobSearchState {
  /** The filters that produced `results`. */
  filters: SearchFilters
  results: Job[]
  nextCursor: string | null
  partial: boolean
  loaded: boolean
}

const initialState: JobSearchState = {
  filters: { q: '', location: '', remote: false, sources: [] },
  results: [],
  nextCursor: null,
  partial: false,
  loaded: false,
}

interface Page {
  filters: SearchFilters
  data: Job[]
  nextCursor: string | null
  partial: boolean
  append: boolean
}

/** Keeps the last search in memory, so returning from a job does not start over. */
const jobSearchSlice = createSlice({
  name: 'jobSearch',
  initialState,
  reducers: {
    pageReceived(state, { payload }: PayloadAction<Page>) {
      state.filters = payload.filters
      state.results = payload.append ? [...state.results, ...payload.data] : payload.data
      state.nextCursor = payload.nextCursor
      state.partial = payload.partial
      state.loaded = true
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(clearCredentials, () => initialState)
      .addCase(sessionExpired, () => initialState)
  },
})

export const { pageReceived } = jobSearchSlice.actions
export default jobSearchSlice.reducer
