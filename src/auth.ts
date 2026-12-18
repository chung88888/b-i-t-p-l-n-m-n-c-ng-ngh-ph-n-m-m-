import NextAuth, { type DefaultSession } from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import { db } from './lib/db'
import { verifyPassword } from './lib/password'
import { clientKey, rateLimit } from './lib/rate-limit'
import { credentialsSchema } from './validators/forge'

declare module 'next-auth' {
  interface Session {
    user: DefaultSession['user'] & { id: string }
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: 'jwt' },
  pages: { signIn: '/tai-khoan' },
  providers: [
    Credentials({
      credentials: { email: { type: 'email' }, password: { type: 'password' } },
      async authorize(input, request) {
        if (!await rateLimit(`login:ip:${clientKey(request.headers)}`, 60, 900_000)) return null
        const credentials = credentialsSchema.safeParse(input)
        if (!credentials.success) return null
        const { email, password } = credentials.data
        if (!await rateLimit(`login:email:${email}`, 10, 900_000)) return null
        const user = await db.user.findUnique({
          where: { email }, select: { id: true, name: true, email: true, disabled: true, passwordHash: true },
        })
        const valid = await verifyPassword(password, user?.passwordHash)
        if (!user || user.disabled || !valid) return null
        return { id: user.id, email: user.email, name: user.name }
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      session.user.id = token.sub ?? ''
      return session
    },
  },
})
