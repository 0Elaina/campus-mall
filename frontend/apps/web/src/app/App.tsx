import { useEffect } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import { RouterProvider } from 'react-router'
import { Toaster } from 'sonner'
import { http, queryClient, useAuthStore } from '@/lib/runtime'
import { router } from '@/router'

export default function App() {
  useEffect(() => {
    http.setUnauthorizedHandler(() => {
      void router.navigate('/login', { replace: true })
    })
    useAuthStore.getState().setSessionResetHandler(() => {
      void queryClient.cancelQueries({ queryKey: ['private'] })
      queryClient.removeQueries({ queryKey: ['private'] })
    })
  }, [])

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <RouterProvider router={router} />
        <Toaster position="top-center" richColors closeButton />
      </MotionConfig>
    </QueryClientProvider>
  )
}
