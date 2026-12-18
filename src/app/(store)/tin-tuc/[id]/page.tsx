import { ArticlePage } from '@/features/articles'
export default async function NewsDetail({ params }: { params: Promise<{ id: string }> }) { return <ArticlePage type="news" id={(await params).id} /> }
