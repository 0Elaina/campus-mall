import { useEffect } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import { RouterProvider } from 'react-router'
import { Toaster } from 'sonner'
import { setUnauthorizedHandler } from '@/lib/http'
import { queryClient } from '@/lib/query-client'
import { router } from '@/router'
import { loginPathFor, setSessionResetHandler } from '@/stores/auth'

export default function App() {
  useEffect(() => {
    setUnauthorizedHandler((scope) => {
      void router.navigate(loginPathFor(scope), { replace: true })
    })
    setSessionResetHandler((scope) => {
      void queryClient.cancelQueries({ queryKey: [scope] })
      queryClient.removeQueries({ queryKey: [scope] })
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
