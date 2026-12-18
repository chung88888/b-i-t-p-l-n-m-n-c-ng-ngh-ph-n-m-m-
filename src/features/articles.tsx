import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, BookOpen, Newspaper } from 'lucide-react'
import { snapshotForRequest } from './snapshot'

const sections = {
  guide: { href: '/huong-dan', title: 'Hướng dẫn lắp ráp', intro: 'Tìm hiểu cách chuẩn bị dụng cụ, xử lý chi tiết và bảo quản mô hình.', icon: BookOpen },
  news: { href: '/tin-tuc', title: 'Tin tức', intro: 'Theo dõi các bài viết và cập nhật từ Gundam Forge.', icon: Newspaper },
}

export async function ArticleIndex({ type }: { type: keyof typeof sections }) {
  const { articles } = await snapshotForRequest()
  const section = sections[type]
  const list = articles.filter(article => article.type === type)
  return <div className="page-shell"><div className="page-heading"><h1>{section.title}</h1><p>{section.intro}</p></div>
    {list.length ? <div className="article-index">{list.map(article => <article className="article-preview" key={article.id}><section.icon aria-hidden="true" /><div><h2><Link href={`${section.href}/${article.id}`}>{article.title}</Link></h2><p>{article.body.length > 160 ? `${article.body.slice(0, 160).trimEnd()}…` : article.body}</p></div><Link href={`${section.href}/${article.id}`} aria-label={`Đọc ${article.title}`}><ArrowRight /></Link></article>)}</div> : <p>Chưa có bài viết.</p>}
  </div>
}

export async function ArticlePage({ type, id }: { type: keyof typeof sections; id: string }) {
  const { articles } = await snapshotForRequest()
  const article = articles.find(item => item.id === id && item.type === type)
  if (!article) notFound()
  return <article className="page-shell article"><Link href={sections[type].href} className="text-link">{sections[type].title}</Link><h1>{article.title}</h1><div className="article-body">{article.body.split(/\r?\n\s*\r?\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div></article>
}
