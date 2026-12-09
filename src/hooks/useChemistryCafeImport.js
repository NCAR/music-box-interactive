import { useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { useNotify } from '@/hooks/use-notify'
import {
  loadMusicBoxConfig,
  notifyLoadedConditionsIssues,
} from '../services/config/loadMusicBoxConfig'
import { parseUploadedMusicBoxConfig } from '../services/config/parseUploadedMusicBoxConfig'

export const READY_MESSAGE = 'chemistry-cafe:ready'
export const MECHANISM_MESSAGE = 'chemistry-cafe:mechanism'

// MBI accepts a mechanism only from these origins: local development, the two hosts of the
// Chemistry Cafe QA site, and the Chemistry Cafe production site. Set
// VITE_CHEMISTRY_CAFE_ORIGINS to a comma-separated list to change them.
const DEFAULT_ORIGINS = [
  'http://localhost:5173',
  'https://chemistrycafe-devel.acom.ucar.edu',
  'https://chemcafe-dev.k8s.ucar.edu',
  'https://chemistrycafe.acom.ucar.edu',
].join(',')

export const CHEMISTRY_CAFE_ORIGINS = (
  import.meta.env.VITE_CHEMISTRY_CAFE_ORIGINS ?? DEFAULT_ORIGINS
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

// Chemistry Cafe opens MBI with ?import=chemistry-cafe. MBI then tells Chemistry Cafe that it
// is ready, and Chemistry Cafe sends the mechanism file. MBI loads the file through the same
// path as an uploaded file.
export function useChemistryCafeImport() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const notify = useNotify()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('import') !== 'chemistry-cafe' || !window.opener) return

    const onMessage = async (event) => {
      if (event.source !== window.opener) return
      if (!CHEMISTRY_CAFE_ORIGINS.includes(event.origin)) return
      if (event.data?.type !== MECHANISM_MESSAGE) return
      // The file is a File that the browser copied from the Chemistry Cafe tab.
      if (typeof event.data.file?.text !== 'function') return
      window.removeEventListener('message', onMessage)

      const file = event.data.file
      try {
        const config = await parseUploadedMusicBoxConfig(file)
        const loadResult = await loadMusicBoxConfig(config, {
          dispatch,
          navigate,
          meta: {
            id: 'chemistry-cafe',
            name: `Chemistry Cafe: ${file.name}`,
            description: 'Mechanism sent from Chemistry Cafe',
          },
        })
        notify.success(
          'Mechanism Loaded',
          `Loaded ${config.mechanism.species?.length || 0} species and ` +
            `${config.mechanism.reactions?.length || 0} reactions from Chemistry Cafe.`
        )
        notifyLoadedConditionsIssues(notify, loadResult)
      } catch (err) {
        notify.error(
          'Failed to Load Mechanism',
          err?.message || 'MusicBox Interactive could not read the mechanism from Chemistry Cafe.'
        )
      }
    }

    window.addEventListener('message', onMessage)
    // The opener can have any of the allowed origins, so MBI sends "ready" to each one. The
    // browser delivers the message only to the origin that matches the opener.
    for (const origin of CHEMISTRY_CAFE_ORIGINS) {
      window.opener.postMessage({ type: READY_MESSAGE }, origin)
    }
    return () => window.removeEventListener('message', onMessage)
  }, [dispatch, navigate, notify])
}
