import { cache } from 'react'
import { getSnapshot } from '@/services/snapshot'
import type { Snapshot } from '@/types/forge'

export const snapshotForRequest = cache(async (): Promise<Snapshot> => getSnapshot())
