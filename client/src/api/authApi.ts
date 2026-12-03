import { createApi } from '@reduxjs/toolkit/query/react'
import { baseQueryWithReauth } from './baseApi'
import type {
  ForgotPasswordRequest,
  LoginRequest,
  LoginResponse,
  Me,
  RefreshResponse,
  RegisterRequest,
  ResendVerificationRequest,
  ResetPasswordRequest,
  VerifyEmailRequest,
} from './contract'

/**
 * These two fields are a mock-only convenience, never part of the real contract
 * (contract.ts stays a faithful mirror of the real API — it never returns a
 * verification/reset token in a response body, for obvious security reasons). The mock
 * handlers include them so the dev-only UI can render a clickable link instead of
 * requiring a real mailbox; a real backend response simply won't have these fields.
 */
interface DevOnlyVerifyTokenResponse {
  devVerifyToken?: string
}
interface DevOnlyForgotPasswordResponse {
  devResetToken?: string
}

export const authApi = createApi({
  reducerPath: 'authApi',
  baseQuery: baseQueryWithReauth,
  endpoints: (builder) => ({
    register: builder.mutation<DevOnlyVerifyTokenResponse, RegisterRequest>({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
    }),
    verifyEmail: builder.mutation<void, VerifyEmailRequest>({
      query: (body) => ({ url: '/auth/verify-email', method: 'POST', body }),
    }),
    resendVerification: builder.mutation<DevOnlyVerifyTokenResponse, ResendVerificationRequest>({
      query: (body) => ({ url: '/auth/resend-verification', method: 'POST', body }),
    }),
    login: builder.mutation<LoginResponse, LoginRequest>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
    }),
    // Also called imperatively from AuthBootstrap on app load. baseQueryWithReauth
    // separately calls POST /auth/refresh directly (not through this endpoint) when
    // retrying a 401 — hooks can't be used from inside a base query function.
    refresh: builder.mutation<RefreshResponse, void>({
      query: () => ({ url: '/auth/refresh', method: 'POST' }),
    }),
    logout: builder.mutation<void, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
    }),
    forgotPassword: builder.mutation<DevOnlyForgotPasswordResponse, ForgotPasswordRequest>({
      query: (body) => ({ url: '/auth/forgot-password', method: 'POST', body }),
    }),
    resetPassword: builder.mutation<void, ResetPasswordRequest>({
      query: (body) => ({ url: '/auth/reset-password', method: 'POST', body }),
    }),
    getMe: builder.query<Me, void>({
      query: () => '/me',
    }),
  }),
})

export const {
  useRegisterMutation,
  useVerifyEmailMutation,
  useResendVerificationMutation,
  useLoginMutation,
  useRefreshMutation,
  useLogoutMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useGetMeQuery,
  useLazyGetMeQuery,
} = authApi
