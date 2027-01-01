import { useCallback, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useShop } from '../context/shop'
import { rememberPlace } from '../services/returnTo'
import type { ShopState } from '../types'

interface Request {
  /** Completes "Đăng nhập hoặc tạo tài khoản …". */
  reason: string
  action: (state: ShopState) => void
  /** For a whole page, so that the back button does not lead into it again. */
  replace: boolean
  /** Someone without an account may do it too, such as filling the cart. */
  guests: boolean
}

/**
 * Does something for a signed-in person, and sends a guest to sign in and back here. While the account is still being
 * loaded nobody is a guest yet, so it waits; without a connection it stays here.
 */
export function useRequireAccount() {
  const { state, status, setNotice } = useShop()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const waiting = useRef<Request | null>(null)

  const decide = useCallback(
    (request: Request) => {
      if (state.account || (request.guests && status === 'ready')) request.action(state)
      else if (status === 'loading') waiting.current = request
      else if (status === 'error') setNotice('Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.')
      else {
        // From the cart opened over the account page: the place remembered earlier still counts.
        if (pathname !== '/account') rememberPlace(pathname + search, request.reason)
        navigate('/account', { replace: request.replace })
      }
    },
    [state, status, setNotice, navigate, pathname, search],
  )

  useEffect(() => {
    const request = waiting.current
    if (!request || status === 'loading') return
    waiting.current = null
    decide(request)
  }, [status, decide])

  return useCallback(
    (reason: string, action: Request['action'], { replace = false, guests = false } = {}) => decide({ reason, action, replace, guests }),
    [decide],
  )
}
