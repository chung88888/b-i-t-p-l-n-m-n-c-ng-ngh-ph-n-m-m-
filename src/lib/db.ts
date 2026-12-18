import { Prisma, PrismaClient } from '@prisma/client'

const globalDb = globalThis as typeof globalThis & { forgeDb?: PrismaClient }
export const db = globalDb.forgeDb ?? new PrismaClient()
if (process.env.NODE_ENV !== 'production') globalDb.forgeDb = db

export async function serializable<T>(run: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.$transaction(run, { isolationLevel: 'Serializable' })
    } catch (error) {
      if (attempt >= 3 || !(error instanceof Prisma.PrismaClientKnownRequestError)
        || error.code !== 'P2034') throw error
    }
  }
}
